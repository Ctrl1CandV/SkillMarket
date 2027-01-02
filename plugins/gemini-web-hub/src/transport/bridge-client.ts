import { spawn } from "node:child_process";
import fs from "node:fs/promises";
import http from "node:http";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import type {
  BridgeAskRequest,
  BridgeAskResponse,
  BridgeCapabilities,
  BridgeConversationDetail,
  BridgeConversationSummary,
  BridgeConversationTurn,
  BridgeModelOption,
  BridgeNotebook,
  BridgeSourceLink,
  FailedImageArtifact,
  NotebookSourceSummary,
  NotebookUploadResult,
  SavedImageArtifact,
} from "../types.js";
import {
  BRIDGE_INLINE_SOFT_LIMIT_BYTES,
  clampBridgeAskTimeoutMs,
  mapTierToBridgeModel,
  normalizeBridgeModelAlias,
  resolveOverallTimeoutMs,
} from "./schema-mapper.js";

export const DEFAULT_BRIDGE_PORT = 17_321;
const DEFAULT_POLL_WAIT_MS = 30_000;
const DEFAULT_HEARTBEAT_MS = 15_000;
const BRIDGE_PROTOCOL_VERSION = "2025-03-26";
const DAEMON_START_LOCK_STALE_MS = 15_000;

export interface EnsureDaemonResult {
  running: boolean;
  port: number;
  token?: string;
  startedByGuh: boolean;
  bridgeDir?: string;
  error?: string;
}

function isPidAlive(pid: number): boolean {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (err) {
    return (err as NodeJS.ErrnoException)?.code === "EPERM";
  }
}

async function tryAcquireDaemonStartLock(lockPath: string): Promise<boolean> {
  await fs.mkdir(path.dirname(lockPath), { recursive: true }).catch(() => {});
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const fh = await fs.open(lockPath, "wx");
      await fh.writeFile(JSON.stringify({ pid: process.pid, at: Date.now() }), "utf8");
      await fh.close();
      return true;
    } catch (err) {
      if ((err as NodeJS.ErrnoException)?.code !== "EEXIST") return false;
      const info = await fs.stat(lockPath).catch(() => null);
      if (info && Date.now() - info.mtimeMs > DAEMON_START_LOCK_STALE_MS) {
        let holderAlive = false;
        try {
          const parsed = JSON.parse(await fs.readFile(lockPath, "utf8")) as { pid?: number };
          if (typeof parsed?.pid === "number") {
            holderAlive = isPidAlive(parsed.pid);
          }
        } catch {
          holderAlive = false;
        }
        if (!holderAlive) {
          await fs.unlink(lockPath).catch(() => {});
          continue;
        }
      }
      return false;
    }
  }
  return false;
}

export interface BridgeClientOptions {
  port?: number;
  token?: string;
  bridgeDir?: string;
  bridgeConfigPath?: string;
  autoStartDaemon?: boolean;
  extensionReconnectWaitMs?: number;
  pollWaitMs?: number;
  heartbeatIntervalMs?: number;
  env?: NodeJS.ProcessEnv;
  platform?: NodeJS.Platform;
}

export function getBridgeAppDataDir(
  env: NodeJS.ProcessEnv = process.env,
  platform: NodeJS.Platform = process.platform,
): string {
  if (platform === "win32") {
    const base = env.LOCALAPPDATA || path.join(os.homedir(), "AppData", "Local");
    return path.join(base, "gemini-app-mcp");
  }
  if (platform === "darwin") {
    return path.join(os.homedir(), "Library", "Application Support", "gemini-app-mcp");
  }
  const base = env.XDG_DATA_HOME || path.join(os.homedir(), ".local", "share");
  return path.join(base, "gemini-app-mcp");
}

export function getDefaultBridgeDir(env: NodeJS.ProcessEnv = process.env): string {
  if (env.GUH_BRIDGE_DIR?.trim()) {
    return path.resolve(env.GUH_BRIDGE_DIR.trim());
  }
  return path.join(os.homedir(), ".gemini", "bridges", "gemini-app-bridge");
}

export function getDefaultBridgeConfigPath(
  env: NodeJS.ProcessEnv = process.env,
  platform: NodeJS.Platform = process.platform,
): string {
  if (env.GEMINI_BRIDGE_CONFIG_PATH?.trim()) {
    return path.resolve(env.GEMINI_BRIDGE_CONFIG_PATH.trim());
  }
  return path.join(getBridgeAppDataDir(env, platform), "bridge.json");
}

interface StoredBridgeJson {
  token?: string;
  port?: number;
  authUser?: string;
}

async function readBridgeJson(configPath: string): Promise<StoredBridgeJson | null> {
  try {
    const raw = await fs.readFile(configPath, "utf8");
    const parsed = JSON.parse(raw) as StoredBridgeJson;
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
}

async function fileExists(targetPath: string): Promise<boolean> {
  try {
    await fs.access(targetPath);
    return true;
  } catch {
    return false;
  }
}

export async function locateBridgeInstallation(
  preferredDir?: string,
  env: NodeJS.ProcessEnv = process.env,
): Promise<{ dir: string; distIndexPath: string; extensionDir: string } | null> {
  const candidates = Array.from(
    new Set(
      [
        preferredDir,
        env.GUH_BRIDGE_DIR,
        path.join(os.homedir(), ".gemini", "bridges", "gemini-app-bridge"),
        path.join(os.homedir(), "gemini-app-bridge"),
      ].filter((v): v is string => Boolean(v && v.trim())),
    ),
  );

  for (const dir of candidates) {
    const resolved = path.resolve(dir);
    const distIndexPath = path.join(resolved, "dist", "index.js");
    const extensionDir = path.join(resolved, "extension");
    if (await fileExists(distIndexPath)) {
      return { dir: resolved, distIndexPath, extensionDir };
    }
  }
  return null;
}

function probeLoopbackPort(port: number, timeoutMs = 300): Promise<boolean> {
  return new Promise((resolve) => {
    const sock = net.createConnection({ host: "127.0.0.1", port });
    const done = (ok: boolean) => {
      sock.removeAllListeners();
      sock.destroy();
      resolve(ok);
    };
    sock.setTimeout(timeoutMs, () => done(false));
    sock.once("connect", () => done(true));
    sock.once("error", () => done(false));
  });
}

interface JsonRpcResponseEnvelope {
  jsonrpc?: string;
  id?: string | number;
  result?: unknown;
  error?: { code?: number; message?: string; data?: unknown };
  method?: string;
  params?: Record<string, unknown>;
}

interface McpToolCallResult {
  isError?: boolean;
  content?: Array<{ type: string; text?: string }>;
}

function extractJsonFromToolResult(raw: unknown): Record<string, unknown> {
  const res = raw as McpToolCallResult | undefined;
  const textBlocks = (res?.content ?? [])
    .filter((b) => b.type === "text" && typeof b.text === "string")
    .map((b) => b.text as string);
  const joined = textBlocks.join("\n").trim();

  if (res?.isError) {
    try {
      const parsed = JSON.parse(joined) as Record<string, unknown>;
      const msg =
        typeof parsed.error === "string"
          ? parsed.error
          : typeof parsed.message === "string"
            ? parsed.message
            : joined || "Bridge tool returned error";
      throw new Error(msg);
    } catch (err) {
      if (err instanceof Error && err.message !== joined && joined.startsWith("{")) {
        throw err;
      }
      throw new Error(joined || "Bridge tool returned error");
    }
  }

  if (!joined) return {};
  try {
    const parsed = JSON.parse(joined);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
    return { value: parsed };
  } catch {
    return { text: joined };
  }
}

export function parseConversationTarget(raw: string): {
  conversationId: string;
  authUser?: string;
} {
  const trimmed = raw.trim();
  if (!trimmed) {
    throw new Error("conversationId must be a non-empty Gemini conversation ID or /app/<id> URL.");
  }
  const urlMatch = trimmed.match(
    /^https?:\/\/gemini\.google\.com\/(?:u\/(\d+)\/)?app\/([a-zA-Z0-9_-]+)(?:[/?#].*)?$/i,
  );
  if (urlMatch) {
    return {
      conversationId: urlMatch[2]!.replace(/^c_/, ""),
      ...(urlMatch[1] ? { authUser: urlMatch[1] } : {}),
    };
  }
  const pathMatch = trimmed.match(/^\/?(?:u\/(\d+)\/)?app\/([a-zA-Z0-9_-]+)(?:[/?#].*)?$/i);
  if (pathMatch) {
    return {
      conversationId: pathMatch[2]!.replace(/^c_/, ""),
      ...(pathMatch[1] ? { authUser: pathMatch[1] } : {}),
    };
  }
  const cleaned = trimmed.replace(/^c_/, "");
  if (!/^[a-zA-Z0-9][a-zA-Z0-9_-]{3,}$/.test(cleaned)) {
    throw new Error(
      `Invalid conversationId "${raw}". Expected a Gemini conversation ID or https://gemini.google.com/app/<id> URL.`,
    );
  }
  return { conversationId: cleaned };
}

export class BridgeClient {
  private readonly env: NodeJS.ProcessEnv;
  private readonly platform: NodeJS.Platform;
  private readonly explicitPort?: number;
  private readonly explicitToken?: string;
  private readonly preferredBridgeDir?: string;
  private readonly bridgeConfigPath: string;
  private readonly autoStartDaemon: boolean;
  private readonly extensionReconnectWaitMs: number;
  private readonly pollWaitMs: number;
  private readonly heartbeatIntervalMs: number;
  private rpcSeq = 1;
  private cachedCapabilities: { data: BridgeCapabilities; at: number } | null = null;
  private readonly httpAgent: http.Agent;
  private lastDaemonStartedByGuhAt = 0;
  private inFlightEnsureDaemon: Promise<EnsureDaemonResult> | null = null;

  constructor(options: BridgeClientOptions = {}) {
    this.env = options.env ?? process.env;
    this.platform = options.platform ?? process.platform;
    this.explicitPort = options.port;
    this.explicitToken = options.token;
    this.preferredBridgeDir = options.bridgeDir;
    this.bridgeConfigPath =
      options.bridgeConfigPath ?? getDefaultBridgeConfigPath(this.env, this.platform);
    this.autoStartDaemon =
      options.autoStartDaemon ?? this.env.GUH_NO_AUTO_SERVE !== "1";
    this.extensionReconnectWaitMs =
      options.extensionReconnectWaitMs ?? (this.autoStartDaemon ? 35_000 : 0);
    this.pollWaitMs = options.pollWaitMs ?? DEFAULT_POLL_WAIT_MS;
    this.heartbeatIntervalMs = options.heartbeatIntervalMs ?? DEFAULT_HEARTBEAT_MS;
    this.httpAgent = new http.Agent({
      keepAlive: true,
      keepAliveMsecs: 30_000,
      maxSockets: 8,
    });
  }

  dispose(): void {
    this.httpAgent.destroy();
  }

  async resolveConnection(): Promise<{
    port: number;
    token?: string;
    bridgeConfigPath: string;
    bridgeInstall: { dir: string; distIndexPath: string; extensionDir: string } | null;
  }> {
    const stored = await readBridgeJson(this.bridgeConfigPath);
    const envPortRaw = this.env.GUH_BRIDGE_PORT || this.env.GEMINI_EXTENSION_PORT;
    const envPort = envPortRaw ? Number.parseInt(envPortRaw, 10) : undefined;
    const port =
      this.explicitPort ??
      (envPort && Number.isInteger(envPort) ? envPort : undefined) ??
      (typeof stored?.port === "number" ? stored.port : undefined) ??
      DEFAULT_BRIDGE_PORT;
    const token =
      this.explicitToken?.trim() ||
      this.env.GUH_BRIDGE_TOKEN?.trim() ||
      this.env.GEMINI_EXTENSION_TOKEN?.trim() ||
      (typeof stored?.token === "string" && stored.token.trim().length > 0
        ? stored.token.trim()
        : undefined);
    const bridgeInstall = await locateBridgeInstallation(this.preferredBridgeDir, this.env);
    return { port, token, bridgeConfigPath: this.bridgeConfigPath, bridgeInstall };
  }

  async ensureDaemonRunning(): Promise<EnsureDaemonResult> {
    if (this.inFlightEnsureDaemon) {
      return this.inFlightEnsureDaemon;
    }
    const task = this.ensureDaemonRunningInner().finally(() => {
      if (this.inFlightEnsureDaemon === task) {
        this.inFlightEnsureDaemon = null;
      }
    });
    this.inFlightEnsureDaemon = task;
    return task;
  }

  private async ensureDaemonRunningInner(): Promise<EnsureDaemonResult> {
    const conn = await this.resolveConnection();
    if (await probeLoopbackPort(conn.port)) {
      return {
        running: true,
        port: conn.port,
        token: conn.token,
        startedByGuh: false,
        bridgeDir: conn.bridgeInstall?.dir,
      };
    }

    if (!this.autoStartDaemon) {
      return {
        running: false,
        port: conn.port,
        token: conn.token,
        startedByGuh: false,
        bridgeDir: conn.bridgeInstall?.dir,
        error: `Bridge daemon is not listening on 127.0.0.1:${conn.port} (auto-start disabled).`,
      };
    }

    if (!conn.bridgeInstall) {
      return {
        running: false,
        port: conn.port,
        token: conn.token,
        startedByGuh: false,
        error:
          "gemini-app-bridge is not installed locally. Run `guh bridge-setup` to clone, build, and pair the Chrome MV3 extension bridge.",
      };
    }

    const lockSuffix = conn.port === DEFAULT_BRIDGE_PORT ? "" : `-${conn.port}`;
    const lockPath = path.join(
      path.dirname(conn.bridgeConfigPath),
      `daemon-start${lockSuffix}.lock`,
    );
    const acquired = await tryAcquireDaemonStartLock(lockPath);
    let spawnedByThisCall = false;

    try {
      if (acquired && !(await probeLoopbackPort(conn.port))) {
        const serveArgs = [
          conn.bridgeInstall.distIndexPath,
          "--serve",
          "--extension-port",
          String(conn.port),
        ];
        const child = spawn(process.execPath, serveArgs, {
          cwd: conn.bridgeInstall.dir,
          detached: true,
          windowsHide: true,
          stdio: "ignore",
          env: {
            ...this.env,
            GEMINI_DRIVER: "extension",
            GEMINI_EXTENSION_PORT: String(conn.port),
          },
        });
        child.unref();
        spawnedByThisCall = true;
      }

      for (let i = 0; i < 30; i++) {
        await new Promise((r) => setTimeout(r, 150));
        if (await probeLoopbackPort(conn.port)) {
          if (spawnedByThisCall) {
            this.lastDaemonStartedByGuhAt = Date.now();
          }
          const refreshed = await this.resolveConnection();
          return {
            running: true,
            port: refreshed.port,
            token: refreshed.token,
            startedByGuh: spawnedByThisCall,
            bridgeDir: conn.bridgeInstall.dir,
          };
        }
      }
    } finally {
      if (acquired) {
        await fs.unlink(lockPath).catch(() => {});
      }
    }

    return {
      running: false,
      port: conn.port,
      token: conn.token,
      startedByGuh: false,
      bridgeDir: conn.bridgeInstall.dir,
      error: `Failed to start gemini-app-bridge daemon on 127.0.0.1:${conn.port} from ${conn.bridgeInstall.dir}.`,
    };
  }

  private async postJsonRpc(
    method: string,
    params: Record<string, unknown>,
    options: {
      timeoutMs: number;
      streamProgress?: boolean;
      onProgressNotification?: (params: Record<string, unknown>) => void;
    },
  ): Promise<unknown> {
    const daemon = await this.ensureDaemonRunning();
    if (!daemon.running) {
      throw new Error(
        daemon.error ?? `Bridge daemon is unreachable on 127.0.0.1:${daemon.port}.`,
      );
    }

    let token = daemon.token;
    if (!token) {
      throw new Error(
        `Missing bridge auth token at "${this.bridgeConfigPath}". Run \`guh bridge-setup\` or \`npm run setup\` inside gemini-app-bridge first.`,
      );
    }

    const requestId = this.rpcSeq++;
    const progressToken = options.streamProgress ? `guh-p-${requestId}` : undefined;
    const rpcParams = progressToken
      ? { ...params, _meta: { progressToken } }
      : params;
    const body = JSON.stringify({
      jsonrpc: "2.0",
      id: requestId,
      method,
      params: rpcParams,
    });

    const executeOnce = (authToken: string): Promise<{ statusCode: number; payload: unknown }> =>
      new Promise((resolve, reject) => {
        const req = http.request(
          {
            hostname: "127.0.0.1",
            port: daemon.port,
            path: "/mcp",
            method: "POST",
            agent: this.httpAgent,
            headers: {
              Authorization: `Bearer ${authToken}`,
              Accept: "application/json, text/event-stream",
              "Content-Type": "application/json",
              "Content-Length": Buffer.byteLength(body),
              "MCP-Protocol-Version": BRIDGE_PROTOCOL_VERSION,
              ...(options.streamProgress ? { "X-Gemini-Stream-Progress": "1" } : {}),
            },
          },
          (res) => {
            const statusCode = res.statusCode ?? 0;
            if (statusCode === 401) {
              res.resume();
              resolve({ statusCode, payload: null });
              return;
            }
            if (statusCode !== 200) {
              let errText = "";
              res.setEncoding("utf8");
              res.on("data", (c: string) => {
                errText += c;
              });
              res.once("end", () => {
                reject(
                  new Error(
                    `Bridge HTTP ${statusCode} for ${method}: ${errText.trim() || "unexpected status"}`,
                  ),
                );
              });
              return;
            }

            const contentType = String(res.headers["content-type"] ?? "").toLowerCase();
            res.setEncoding("utf8");
            res.once("error", reject);

            if (contentType.includes("text/event-stream")) {
              let buffer = "";
              let finalEnvelope: JsonRpcResponseEnvelope | null = null;

              const processBlock = (block: string) => {
                const dataLines: string[] = [];
                for (const line of block.split(/\r?\n/)) {
                  if (line.startsWith("data:")) {
                    dataLines.push(line.slice(5).trimStart());
                  }
                }
                if (dataLines.length === 0) return;
                const joined = dataLines.join("\n").trim();
                if (!joined) return;
                try {
                  const parsed = JSON.parse(joined) as JsonRpcResponseEnvelope;
                  if (
                    parsed.method === "notifications/progress" &&
                    parsed.params &&
                    options.onProgressNotification
                  ) {
                    options.onProgressNotification(parsed.params);
                  } else if (parsed.id === requestId) {
                    finalEnvelope = parsed;
                  }
                } catch {
                  // ignore keepalive comments/non-json blocks
                }
              };

              res.on("data", (chunk: string) => {
                buffer += chunk;
                let sep = buffer.search(/\r?\n\r?\n/);
                while (sep !== -1) {
                  const block = buffer.slice(0, sep);
                  buffer = buffer.slice(sep).replace(/^\r?\n\r?\n/, "");
                  processBlock(block);
                  sep = buffer.search(/\r?\n\r?\n/);
                }
              });

              res.once("end", () => {
                if (buffer.trim()) processBlock(buffer);
                if (!finalEnvelope) {
                  reject(new Error(`Bridge SSE stream ended without response for ${method}.`));
                  return;
                }
                if (finalEnvelope.error) {
                  reject(
                    new Error(
                      finalEnvelope.error.message ||
                        `Bridge JSON-RPC error (${finalEnvelope.error.code ?? "unknown"})`,
                    ),
                  );
                  return;
                }
                resolve({ statusCode: 200, payload: finalEnvelope.result });
              });
              return;
            }

            let rawText = "";
            res.on("data", (chunk: string) => {
              rawText += chunk;
            });
            res.once("end", () => {
              try {
                const parsed = JSON.parse(rawText) as JsonRpcResponseEnvelope;
                if (parsed.error) {
                  reject(
                    new Error(
                      parsed.error.message ||
                        `Bridge JSON-RPC error (${parsed.error.code ?? "unknown"})`,
                    ),
                  );
                  return;
                }
                resolve({ statusCode: 200, payload: parsed.result });
              } catch {
                reject(new Error(`Bridge returned invalid JSON for ${method}.`));
              }
            });
          },
        );

        req.setNoDelay(true);
        req.setTimeout(options.timeoutMs, () => {
          req.destroy(
            new Error(`Bridge request "${method}" timed out after ${options.timeoutMs}ms.`),
          );
        });
        req.once("error", reject);
        req.end(body);
      });

    let response = await executeOnce(token);
    if (response.statusCode === 401 && !this.explicitToken) {
      const refreshed = await this.resolveConnection();
      if (refreshed.token && refreshed.token !== token) {
        token = refreshed.token;
        response = await executeOnce(token);
      }
    }
    if (response.statusCode === 401) {
      throw new Error(
        `Bridge rejected auth token (HTTP 401). Re-run \`guh bridge-setup\` and reload the Chrome extension.`,
      );
    }

    return response.payload;
  }

  async listBridgeTools(): Promise<string[]> {
    const result = (await this.postJsonRpc("tools/list", {}, { timeoutMs: 10_000 })) as {
      tools?: Array<{ name?: string }>;
    };
    return (result?.tools ?? [])
      .map((t) => t.name)
      .filter((n): n is string => typeof n === "string" && n.length > 0);
  }

  async callTool(
    name: string,
    args: Record<string, unknown>,
    opts: {
      timeoutMs?: number;
      streamProgress?: boolean;
      onProgressNotification?: (params: Record<string, unknown>) => void;
    } = {},
  ): Promise<Record<string, unknown>> {
    const raw = await this.postJsonRpc(
      "tools/call",
      { name, arguments: args },
      {
        timeoutMs: opts.timeoutMs ?? 180_000,
        streamProgress: opts.streamProgress,
        onProgressNotification: opts.onProgressNotification,
      },
    );
    return extractJsonFromToolResult(raw);
  }

  async probeCapabilities(opts: { forceRefresh?: boolean } = {}): Promise<BridgeCapabilities> {
    if (
      !opts.forceRefresh &&
      this.cachedCapabilities &&
      Date.now() - this.cachedCapabilities.at < 30_000
    ) {
      return this.cachedCapabilities.data;
    }

    const conn = await this.resolveConnection();
    const base: BridgeCapabilities = {
      reachable: false,
      daemonPort: conn.port,
      bridgeDir: conn.bridgeInstall?.dir,
      bridgeConfigPath: conn.bridgeConfigPath,
      extensionConnected: false,
      zeroTabReady: false,
      sessionStatus: "disconnected",
      models: [],
      currentModel: null,
      availableTools: [],
      supportsNotebookList: false,
      supportsNotebookSourceUpload: false,
      supportsDeepResearch: true,
      supportsFileUpload: true,
      maxUploadFiles: 10,
      inlineTextLimitBytes: BRIDGE_INLINE_SOFT_LIMIT_BYTES,
    };

    try {
      const availableTools = await this.listBridgeTools();
      base.reachable = true;
      base.availableTools = availableTools;
      base.supportsNotebookList = availableTools.includes("gemini_list_notebooks");
      base.supportsNotebookSourceUpload =
        availableTools.includes("gemini_nlm_upload_source") ||
        availableTools.some((t) => /notebook.*(upload|add_source|sync_source)/i.test(t));

      if (availableTools.includes("gemini_status")) {
        const statusRes = await this.callTool(
          "gemini_status",
          { ensureOpen: false, bringToFront: false },
          { timeoutMs: 15_000 },
        );
        const diagnostics = (statusRes.diagnostics ?? {}) as Record<string, unknown>;
        const session = (statusRes.session ?? {}) as Record<string, unknown>;
        base.extensionConnected = Boolean(diagnostics.extensionConnected);
        base.zeroTabReady = Boolean(statusRes.zeroTabReady);
        base.sessionStatus =
          typeof session.status === "string"
            ? session.status
            : base.extensionConnected
              ? "ready"
              : "disconnected";
      }

      if (base.extensionConnected && availableTools.includes("gemini_list_models")) {
        try {
          const modelsRes = await this.callTool("gemini_list_models", {}, { timeoutMs: 20_000 });
          if (Array.isArray(modelsRes.models)) {
            base.models = modelsRes.models as BridgeModelOption[];
          }
          if (typeof modelsRes.currentModel === "string") {
            base.currentModel = modelsRes.currentModel;
          }
        } catch {
          // Non-fatal: fallback aliases in schema-mapper still work
        }
      }
    } catch (err) {
      base.error = err instanceof Error ? err.message : String(err);
    }

    this.cachedCapabilities = { data: base, at: Date.now() };
    return base;
  }

  async listNotebooks(authUser?: string): Promise<BridgeNotebook[]> {
    const res = await this.callTool(
      "gemini_list_notebooks",
      authUser ? { authUser } : {},
      { timeoutMs: 25_000 },
    );
    const notebooks = Array.isArray(res.notebooks) ? res.notebooks : [];
    return notebooks as BridgeNotebook[];
  }

  async createNotebook(
    title: string,
    authUser?: string,
  ): Promise<{ notebookId: string; rawId: string; title: string }> {
    const res = await this.callTool(
      "gemini_nlm_create_notebook",
      { title, ...(authUser ? { authUser } : {}) },
      { timeoutMs: 35_000 },
    );
    if (typeof res.notebookId !== "string" || !res.notebookId) {
      throw new Error("Bridge did not return notebookId from gemini_nlm_create_notebook.");
    }
    return {
      notebookId: res.notebookId,
      rawId: typeof res.rawId === "string" ? res.rawId : res.notebookId.replace(/^notebooks\//, ""),
      title: typeof res.title === "string" ? res.title : title,
    };
  }

  async deleteNotebook(notebookId: string, authUser?: string): Promise<void> {
    await this.callTool(
      "gemini_nlm_delete_notebook",
      { notebookId, ...(authUser ? { authUser } : {}) },
      { timeoutMs: 35_000 },
    );
  }

  async listNotebookSources(
    notebookId: string,
    authUser?: string,
  ): Promise<{ notebookId: string; title: string; sources: NotebookSourceSummary[] }> {
    const res = await this.callTool(
      "gemini_nlm_list_sources",
      { notebookId, ...(authUser ? { authUser } : {}) },
      { timeoutMs: 35_000 },
    );
    return {
      notebookId: typeof res.notebookId === "string" ? res.notebookId : notebookId,
      title: typeof res.title === "string" ? res.title : "",
      sources: Array.isArray(res.sources) ? (res.sources as NotebookSourceSummary[]) : [],
    };
  }

  async uploadNotebookSource(params: {
    notebookId: string;
    filePath: string;
    filename?: string;
    waitReady?: boolean;
    waitTimeoutMs?: number;
    replaceTitlePrefix?: string;
    replaceSourceIds?: string[];
    authUser?: string;
  }): Promise<NotebookUploadResult> {
    const timeoutMs = (params.waitTimeoutMs ?? 60_000) + 50_000;
    const res = await this.callTool(
      "gemini_nlm_upload_source",
      {
        notebookId: params.notebookId,
        filePath: path.resolve(params.filePath),
        ...(params.filename ? { filename: params.filename } : {}),
        waitReady: params.waitReady ?? true,
        waitTimeoutMs: params.waitTimeoutMs ?? 60_000,
        ...(params.replaceTitlePrefix ? { replaceTitlePrefix: params.replaceTitlePrefix } : {}),
        ...(params.replaceSourceIds && params.replaceSourceIds.length > 0
          ? { replaceSourceIds: params.replaceSourceIds }
          : {}),
        ...(params.authUser ? { authUser: params.authUser } : {}),
      },
      { timeoutMs },
    );
    return {
      ok: Boolean(res.ok),
      notebookId: typeof res.notebookId === "string" ? res.notebookId : params.notebookId,
      sourceId: String(res.sourceId ?? ""),
      title: String(res.title ?? params.filename ?? path.basename(params.filePath)),
      bytes: typeof res.bytes === "number" ? res.bytes : 0,
      status: typeof res.status === "number" ? res.status : 2,
      ready: Boolean(res.ready),
      replacedSourceIds: Array.isArray(res.replacedSourceIds)
        ? (res.replacedSourceIds as string[])
        : [],
    };
  }

  async deleteNotebookSources(
    notebookId: string,
    sourceIds: string[],
    authUser?: string,
  ): Promise<string[]> {
    const res = await this.callTool(
      "gemini_nlm_delete_sources",
      { notebookId, sourceIds, ...(authUser ? { authUser } : {}) },
      { timeoutMs: 35_000 },
    );
    return Array.isArray(res.deletedIds) ? (res.deletedIds as string[]) : [];
  }

  private async ensureExtensionConnectedIfNeeded(): Promise<void> {
    if (this.extensionReconnectWaitMs <= 0) return;
    const caps = await this.probeCapabilities().catch(() => null);
    if (caps?.reachable && !caps.extensionConnected) {
      const justStarted = Date.now() - this.lastDaemonStartedByGuhAt < 45_000;
      const waitBudget = justStarted
        ? Math.min(this.extensionReconnectWaitMs, 20_000)
        : Math.min(8_000, this.extensionReconnectWaitMs);
      await this.waitForExtensionConnected(waitBudget);
    }
  }

  async listConversations(options: {
    limit?: number;
    query?: string;
  } = {}): Promise<BridgeConversationSummary[]> {
    await this.ensureExtensionConnectedIfNeeded();
    const args: Record<string, unknown> = {
      limit: Math.min(200, Math.max(1, Math.trunc(options.limit ?? 20))),
    };
    if (options.query?.trim()) {
      args.query = options.query.trim();
    }
    const res = await this.callTool("gemini_list_conversations", args, { timeoutMs: 25_000 });
    if (res.ok === false) {
      const session = (res.session ?? {}) as Record<string, unknown>;
      throw new Error(
        typeof session.actionRequired === "string"
          ? session.actionRequired
          : "Failed to list Gemini Web conversations.",
      );
    }
    const rawList = Array.isArray(res.conversations) ? res.conversations : [];
    return rawList
      .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object"))
      .map((item) => ({
        id: String(item.id ?? ""),
        title: String(item.title ?? item.id ?? ""),
        url: String(item.url ?? ""),
        pinned: Boolean(item.pinned),
        ...(typeof item.active === "boolean" ? { active: item.active } : {}),
      }))
      .filter((item) => item.id.length > 0);
  }

  async getConversation(options: {
    conversationId: string;
    lastNTurns?: number;
    includeThoughts?: boolean;
  }): Promise<BridgeConversationDetail> {
    const parsedTarget = parseConversationTarget(options.conversationId);
    await this.ensureExtensionConnectedIfNeeded();
    const res = await this.callTool(
      "gemini_get_conversation",
      {
        conversationId: parsedTarget.conversationId,
        lastNTurns: Math.min(100, Math.max(1, Math.trunc(options.lastNTurns ?? 10))),
        includeThoughts: Boolean(options.includeThoughts),
      },
      { timeoutMs: 35_000 },
    );

    const session = (res.session ?? {}) as Record<string, unknown>;
    const rawTurns = Array.isArray(res.turns) ? res.turns : [];
    const turns: BridgeConversationTurn[] = rawTurns
      .filter((t): t is Record<string, unknown> => Boolean(t && typeof t === "object"))
      .map((t, i) => {
        const sourcesRaw = Array.isArray(t.sources) ? t.sources : [];
        const sources: BridgeSourceLink[] = sourcesRaw
          .filter((s): s is Record<string, unknown> => Boolean(s && typeof s === "object"))
          .map((s) => ({
            title: String(s.title ?? s.url ?? ""),
            url: String(s.url ?? ""),
            ...(typeof s.domain === "string" ? { domain: s.domain } : {}),
          }))
          .filter((s) => s.url.length > 0);

        const canvasRaw =
          t.canvas && typeof t.canvas === "object"
            ? (t.canvas as Record<string, unknown>)
            : null;
        const canvas =
          canvasRaw && typeof canvasRaw.content === "string"
            ? {
                ...(typeof canvasRaw.title === "string" ? { title: canvasRaw.title } : {}),
                content: canvasRaw.content,
                ...(typeof canvasRaw.language === "string" ? { language: canvasRaw.language } : {}),
              }
            : undefined;

        return {
          index: typeof t.index === "number" ? t.index : i,
          userText: typeof t.userText === "string" ? t.userText : "",
          assistantMarkdown:
            typeof t.assistantMarkdown === "string"
              ? t.assistantMarkdown
              : typeof t.assistantPlainText === "string"
                ? t.assistantPlainText
                : "",
          ...(typeof t.thoughts === "string" && t.thoughts.trim()
            ? { thoughts: t.thoughts }
            : {}),
          ...(sources.length > 0 ? { sources } : {}),
          ...(canvas ? { canvas } : {}),
        };
      });

    const ok = res.ok !== false;
    return {
      ok,
      conversationId:
        typeof session.conversationId === "string"
          ? session.conversationId
          : parsedTarget.conversationId,
      title: typeof session.title === "string" ? session.title : null,
      url:
        typeof session.url === "string"
          ? session.url
          : `https://gemini.google.com/app/${parsedTarget.conversationId}`,
      status: typeof session.status === "string" ? session.status : ok ? "ready" : "error",
      ...(typeof res.transport === "string" ? { transport: res.transport } : {}),
      turns,
      ...(!ok
        ? {
            error:
              typeof session.actionRequired === "string"
                ? session.actionRequired
                : "Failed to read Gemini Web conversation.",
          }
        : {}),
    };
  }

  async deleteSession(sessionKey: string, deleteRemote = true): Promise<void> {
    try {
      await this.callTool(
        "gemini_sessions",
        { action: "delete", sessionKey, deleteRemote },
        { timeoutMs: 15_000 },
      );
    } catch {
      // Best-effort cleanup; ignore if session does not exist remotely
    }
  }

  async waitForExtensionConnected(
    maxWaitMs = this.extensionReconnectWaitMs,
    onProgress?: (msg: string) => void,
  ): Promise<boolean> {
    if (maxWaitMs <= 0) return false;
    const deadline = Date.now() + maxWaitMs;
    let attempt = 0;
    while (Date.now() < deadline) {
      attempt += 1;
      try {
        const statusRes = await this.callTool(
          "gemini_status",
          { ensureOpen: false, bringToFront: false },
          { timeoutMs: 8_000 },
        );
        const diagnostics = (statusRes.diagnostics ?? {}) as Record<string, unknown>;
        if (Boolean(diagnostics.extensionConnected) || Boolean(statusRes.zeroTabReady)) {
          this.cachedCapabilities = null;
          return true;
        }
      } catch {
        // Keep waiting while daemon/extension finishes startup handshake
      }
      if (attempt === 1 || attempt % 5 === 0) {
        onProgress?.("Waiting for Chrome MV3 extension to reconnect to loopback daemon...");
      }
      const remaining = deadline - Date.now();
      if (remaining <= 0) break;
      await new Promise((r) => setTimeout(r, Math.min(1_000, remaining)));
    }
    return false;
  }

  async askAndWait(req: BridgeAskRequest): Promise<BridgeAskResponse> {
    const startedAt = Date.now();
    const overallTimeoutMs = resolveOverallTimeoutMs(req.tier, req.feature, req.timeoutMs);
    const deadline = startedAt + overallTimeoutMs;
    const bridgeAskTimeoutMs = clampBridgeAskTimeoutMs(overallTimeoutMs);

    // Probe capabilities for dynamic model label mapping
    let caps = await this.probeCapabilities().catch(() => null);
    if (caps && !caps.reachable) {
      throw new Error(
        caps.error ??
          `Cannot reach gemini-app-bridge on 127.0.0.1:${caps.daemonPort}. Run \`guh doctor\` for diagnosis.`,
      );
    }

    // If GUH freshly started the daemon (or extension is mid-reconnect), wait for Chrome MV3 handshake
    if (caps && caps.reachable && !caps.extensionConnected && this.extensionReconnectWaitMs > 0) {
      const justStartedDaemon = Date.now() - this.lastDaemonStartedByGuhAt < 45_000;
      const waitBudget = justStartedDaemon
        ? Math.min(this.extensionReconnectWaitMs, Math.max(5_000, deadline - Date.now()))
        : Math.min(8_000, this.extensionReconnectWaitMs);
      const reconnected = await this.waitForExtensionConnected(waitBudget, (msg) => {
        req.onProgress?.({
          stage: "reconnecting",
          message: msg,
          elapsedMs: Date.now() - startedAt,
        });
      });
      if (reconnected) {
        caps = await this.probeCapabilities({ forceRefresh: true }).catch(() => caps);
      }
    }

    const isDomFeature =
      req.feature === "deep_research" ||
      req.feature === "canvas" ||
      Boolean(req.conversationId);
    const mappedModel = req.tier
      ? mapTierToBridgeModel(req.tier, caps?.models ?? [], req.modelOverride, {
          domMode: isDomFeature,
        }).model
      : req.modelOverride?.trim()
        ? normalizeBridgeModelAlias(req.modelOverride, isDomFeature)
        : undefined;

    const effectiveResearchPlanAction = req.researchPlanAction ?? "auto_confirm";
    // Upstream gemini-app-bridge (v2.12+) silently reroutes feature="deep_research" to
    // feature="default" unless researchPlanAction="pause" is sent on Turn 1.
    // Send "pause" on Turn 1 so Gemini Web genuinely activates the Deep Research tool and
    // proposes a research plan, then auto-confirm via gemini_poll(action="confirm_research_plan")
    // when effectiveResearchPlanAction === "auto_confirm".
    const wireResearchPlanAction =
      req.feature === "deep_research" ? "pause" : effectiveResearchPlanAction;

    const askArgs: Record<string, unknown> = {
      prompt: req.prompt,
      feature: req.feature ?? "default",
      wait: true,
      researchPlanAction: wireResearchPlanAction,
      includeThoughts: req.includeThoughts ?? false,
      includeSources: req.includeSources ?? (req.feature === "deep_research"),
      maxResponseChars: req.maxResponseChars ?? 200_000,
      timeoutMs: bridgeAskTimeoutMs,
    };

    if (mappedModel) askArgs.model = mappedModel;
    if (req.conversationId) {
      askArgs.conversationId = req.conversationId;
      askArgs.isolation = "session";
    } else {
      if (req.isolation) askArgs.isolation = req.isolation;
      if (req.sessionKey) askArgs.sessionKey = req.sessionKey;
      if (req.newChat) askArgs.newChat = true;
      if (req.keepInHistory) askArgs.keepInHistory = true;
    }
    if (req.notebookIds && req.notebookIds.length > 0) {
      askArgs.notebookIds = req.notebookIds.slice(0, 5);
    }
    if (req.files && req.files.length > 0) {
      askArgs.files = req.files.slice(0, 10);
    }
    if (req.authUser) askArgs.authUser = req.authUser;
    if (req.saveToFile) {
      askArgs.saveToFile = req.saveToFile;
      askArgs.overwriteSaveFile = req.overwriteSaveFile ?? true;
    }
    if (req.downloadImagesDir) {
      askArgs.downloadImagesDir = path.resolve(req.downloadImagesDir);
    }
    if (req.includeImagesInline !== undefined) {
      askArgs.includeImagesInline = req.includeImagesInline;
    }

    let currentStage = "submitting";
    let currentJobId: string | undefined;
    const emitProgress = (stage: string, message: string, extra?: { textChars?: number; thoughtChars?: number }) => {
      currentStage = stage;
      req.onProgress?.({
        stage,
        message,
        elapsedMs: Date.now() - startedAt,
        jobId: currentJobId,
        ...extra,
      });
    };

    const heartbeat =
      req.onProgress && this.heartbeatIntervalMs > 0
        ? setInterval(() => {
            emitProgress(
              currentStage,
              `Waiting on Gemini Web (${mappedModel ?? "default"} / ${currentStage}, elapsed ${Math.round((Date.now() - startedAt) / 1000)}s)...`,
            );
          }, this.heartbeatIntervalMs)
        : null;
    heartbeat?.unref?.();

    try {
      emitProgress("submitting", `Dispatching request to Gemini Web (${mappedModel ?? "default"})...`);

      let askRes = await this.callTool("gemini_ask", askArgs, {
        timeoutMs: Math.min(240_000, overallTimeoutMs),
        streamProgress: Boolean(req.onProgress),
        onProgressNotification: (params) => {
          const msg =
            typeof params.message === "string" ? params.message : "Gemini generating...";
          emitProgress("streaming", msg);
        },
      });

      if (askRes.offline && this.extensionReconnectWaitMs > 0) {
        const remaining = deadline - Date.now();
        const graceMs = Math.min(this.extensionReconnectWaitMs, Math.max(0, remaining - 5_000));
        const connected = await this.waitForExtensionConnected(graceMs, (msg) =>
          emitProgress("reconnecting", msg),
        );
        if (connected) {
          emitProgress("submitting", `Chrome extension reconnected; retrying Gemini Web (${mappedModel ?? "default"})...`);
          askRes = await this.callTool("gemini_ask", askArgs, {
            timeoutMs: Math.min(240_000, Math.max(15_000, deadline - Date.now())),
            streamProgress: Boolean(req.onProgress),
            onProgressNotification: (params) => {
              const msg =
                typeof params.message === "string" ? params.message : "Gemini generating...";
              emitProgress("streaming", msg);
            },
          });
        }
      }

      let job = (askRes.job ?? null) as Record<string, unknown> | null;
      if (!job) {
        const session = (askRes.session ?? {}) as Record<string, unknown>;
        const offlineNote =
          askRes.offline
            ? "Chrome extension is offline. Open Chrome with Gemini logged in and verify the extension is connected (`guh doctor`)."
            : typeof askRes.note === "string"
              ? askRes.note
              : typeof session.actionRequired === "string"
                ? session.actionRequired
                : "Bridge did not return a job snapshot.";
        return {
          ok: false,
          markdown: "",
          truncated: false,
          totalChars: 0,
          conversationId: null,
          durationMs: Date.now() - startedAt,
          sources: [],
          status: askRes.offline ? "offline" : String(session.status ?? "error"),
          error: offlineNote,
          actionRequired:
            typeof session.actionRequired === "string" ? session.actionRequired : offlineNote,
        };
      }

      currentJobId = typeof job.jobId === "string" ? job.jobId : undefined;
      let status = String(job.status ?? "unknown");
      let researchPlanConfirmed = false;

      // Automatically poll until terminal state if handedOffToAsync / running / awaiting_research_plan
      while (
        (status === "running" || status === "awaiting_research_plan") &&
        currentJobId &&
        Date.now() < deadline
      ) {
        if (status === "awaiting_research_plan" && effectiveResearchPlanAction === "pause") {
          break;
        }
        const remaining = deadline - Date.now();
        if (remaining <= 0) break;

        const isPlanGate =
          status === "awaiting_research_plan" &&
          effectiveResearchPlanAction === "auto_confirm";

        const action = isPlanGate ? "confirm_research_plan" : "poll";
        const waitSlice = Math.min(this.pollWaitMs, Math.max(1_000, remaining));

        emitProgress(
          isPlanGate ? "confirming_plan" : String(job.phase ?? "polling"),
          isPlanGate
            ? `Auto-confirming Deep Research plan for job ${currentJobId}...`
            : `Polling job ${currentJobId} (${String(job.phase ?? status)})...`,
        );

        const pollRes = await this.callTool(
          "gemini_poll",
          {
            jobId: currentJobId,
            action,
            waitMs: waitSlice,
            maxResponseChars: req.maxResponseChars ?? 200_000,
          },
          { timeoutMs: waitSlice + 30_000 },
        );

        if (isPlanGate) {
          researchPlanConfirmed = true;
        }

        if (pollRes.job && typeof pollRes.job === "object") {
          job = pollRes.job as Record<string, unknown>;
          status = String(job.status ?? "unknown");
        } else {
          break;
        }
      }

      const responseObj = (job.response ?? {}) as Record<string, unknown>;
      const sessionObj = (job.session ?? {}) as Record<string, unknown>;
      const markdown =
        typeof responseObj.markdown === "string"
          ? responseObj.markdown
          : typeof responseObj.plainText === "string"
            ? responseObj.plainText
            : "";
      const sourcesRaw = Array.isArray(responseObj.sources) ? responseObj.sources : [];
      const sources: BridgeSourceLink[] = sourcesRaw
        .filter((s): s is Record<string, unknown> => Boolean(s && typeof s === "object"))
        .map((s) => ({
          title: String(s.title ?? s.url ?? ""),
          url: String(s.url ?? ""),
          ...(typeof s.domain === "string" ? { domain: s.domain } : {}),
        }))
        .filter((s) => s.url.length > 0);

      const savedFileObj =
        responseObj.savedFile && typeof responseObj.savedFile === "object"
          ? (responseObj.savedFile as { path: string; bytes: number })
          : undefined;

      const savedImages = Array.isArray(responseObj.savedImages)
        ? (responseObj.savedImages as SavedImageArtifact[])
        : undefined;
      const failedImages = Array.isArray(responseObj.failedImages)
        ? (responseObj.failedImages as FailedImageArtifact[])
        : undefined;

      const ok = status === "completed";
      const timedOutLocally =
        !ok && (status === "running" || status === "awaiting_research_plan");

      return {
        ok,
        markdown,
        ...(typeof responseObj.plainText === "string"
          ? { plainText: responseObj.plainText }
          : {}),
        truncated: Boolean(responseObj.truncated),
        totalChars:
          typeof responseObj.totalChars === "number"
            ? responseObj.totalChars
            : markdown.length,
        requestedModel:
          typeof job.requestedModel === "string" ? job.requestedModel : mappedModel ?? null,
        reportedModel:
          typeof sessionObj.currentModel === "string" ? sessionObj.currentModel : null,
        modelDowngraded: Boolean(job.modelDowngraded),
        conversationId:
          typeof job.conversationId === "string" ? job.conversationId : null,
        ...(typeof job.sessionKey === "string" ? { sessionKey: job.sessionKey } : {}),
        ...(currentJobId ? { jobId: currentJobId } : {}),
        durationMs: Date.now() - startedAt,
        sources,
        ...(savedFileObj ? { savedFile: savedFileObj } : {}),
        ...(savedImages && savedImages.length > 0 ? { savedImages } : {}),
        ...(failedImages && failedImages.length > 0 ? { failedImages } : {}),
        ...(researchPlanConfirmed ? { researchPlanConfirmed: true } : {}),
        status: timedOutLocally ? "timed_out" : status,
        ...(typeof job.error === "string"
          ? { error: job.error }
          : timedOutLocally
            ? {
                error: `Gemini task ${currentJobId ?? ""} did not complete within ${Math.round(overallTimeoutMs / 1000)}s.`,
              }
            : undefined),
        ...(typeof sessionObj.actionRequired === "string"
          ? { actionRequired: sessionObj.actionRequired }
          : undefined),
      };
    } finally {
      if (heartbeat) clearInterval(heartbeat);
    }
  }
}
