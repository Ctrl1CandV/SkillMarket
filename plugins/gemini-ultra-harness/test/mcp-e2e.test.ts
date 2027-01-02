import fs from "node:fs/promises";
import http from "node:http";
import type { AddressInfo } from "node:net";
import os from "node:os";
import path from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import { REDACTED_MARKER } from "../src/core/sanitizer.js";
import { createGuhMcpServer } from "../src/mcp/server.js";
import { BridgeClient } from "../src/transport/bridge-client.js";

const tempDirs: string[] = [];
const httpServers: http.Server[] = [];

async function makeTempDir(prefix: string): Promise<string> {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

afterEach(async () => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!;
    await fs.rm(dir, { recursive: true, force: true }).catch(() => {});
  }
  while (httpServers.length > 0) {
    const s = httpServers.pop()!;
    await new Promise<void>((resolve) => s.close(() => resolve()));
  }
});

describe("mcp-e2e: unified 5-tool MCP server end-to-end", () => {
  it("runs ephemeral consult (zero residue), long-term init -> log -> consult -> deep_research -> milestone", async () => {
    const token = "e2e-token-0123456789abcdef0123456789abcdef";
    const capturedBridgeAsks: Array<{
      args: Record<string, unknown>;
      attachedFileContent?: string;
    }> = [];

    const mockBridge = http.createServer((req, res) => {
      if (req.headers.authorization !== `Bearer ${token}`) {
        res.writeHead(401);
        res.end();
        return;
      }
      let body = "";
      req.setEncoding("utf8");
      req.on("data", (c) => (body += c));
      req.once("end", async () => {
        const rpc = JSON.parse(body);
        const sendResult = (result: unknown) => {
          res.writeHead(200, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ jsonrpc: "2.0", id: rpc.id, result }));
        };
        const mcpText = (obj: Record<string, unknown>) => ({
          content: [{ type: "text", text: JSON.stringify(obj) }],
        });

        if (rpc.method === "tools/list") {
          sendResult({
            tools: [
              { name: "gemini_status" },
              { name: "gemini_list_models" },
              { name: "gemini_list_notebooks" },
              { name: "gemini_nlm_create_notebook" },
              { name: "gemini_nlm_upload_source" },
              { name: "gemini_nlm_list_sources" },
              { name: "gemini_nlm_delete_sources" },
              { name: "gemini_nlm_delete_notebook" },
              { name: "gemini_ask" },
              { name: "gemini_poll" },
              { name: "gemini_sessions" },
            ],
          });
          return;
        }

        if (rpc.method === "tools/call") {
          const { name, arguments: args } = rpc.params as {
            name: string;
            arguments: Record<string, unknown>;
          };

          if (name === "gemini_status") {
            sendResult(
              mcpText({
                ok: true,
                ready: true,
                zeroTabReady: true,
                diagnostics: { extensionConnected: true },
                session: { status: "ready", currentModel: "Carbon" },
              }),
            );
            return;
          }

          if (name === "gemini_list_models") {
            sendResult(
              mcpText({
                ok: true,
                currentModel: "Carbon",
                models: [
                  { label: "Neon", description: "Deeper analysis" },
                  { label: "Carbon", description: "Code & complex work" },
                ],
              }),
            );
            return;
          }

          if (name === "gemini_sessions") {
            sendResult(mcpText({ ok: true, deleted: true }));
            return;
          }

          if (name === "gemini_nlm_create_notebook") {
            sendResult(
              mcpText({
                ok: true,
                notebookId: "notebooks/00000000-1111-2222-3333-444444444444",
                rawId: "00000000-1111-2222-3333-444444444444",
                title: args.title,
              }),
            );
            return;
          }

          if (name === "gemini_nlm_upload_source") {
            const uploadedPath = String(args.filePath);
            const uploadedBytes = (await fs.readFile(uploadedPath)).byteLength;
            sendResult(
              mcpText({
                ok: true,
                notebookId: args.notebookId,
                sourceId: "src-new-001",
                title: args.filename ?? path.basename(uploadedPath),
                bytes: uploadedBytes,
                status: 2,
                ready: true,
                replacedSourceIds: args.replaceTitlePrefix ? ["src-old-000"] : [],
              }),
            );
            return;
          }

          if (name === "gemini_ask") {
            let attachedFileContent: string | undefined;
            if (Array.isArray(args.files) && typeof args.files[0] === "string") {
              attachedFileContent = await fs.readFile(args.files[0], "utf8");
            }
            capturedBridgeAsks.push({ args, attachedFileContent });

            const isDeepResearch = args.feature === "deep_research";
            const markdown = isDeepResearch
              ? "# Executive Summary\n\nRecommended approach: use SQLite WAL mode.\n\n" +
                "Deep analysis paragraph with details and benchmarks. ".repeat(80)
              : "## Root Cause\nLine 1 uses hardcoded secret; replace with env var.";

            sendResult(
              mcpText({
                ok: true,
                job: {
                  jobId: isDeepResearch ? "job-dr-99" : "job-consult-1",
                  status: "completed",
                  phase: "completed",
                  requestedModel: args.model,
                  sessionKey: args.sessionKey,
                  conversationId: isDeepResearch ? "conv-dr" : "conv-c1",
                  session: { status: "ready", currentModel: args.model },
                  response: {
                    markdown,
                    truncated: false,
                    totalChars: markdown.length,
                    sources: isDeepResearch
                      ? [{ title: "SQLite WAL", url: "https://sqlite.org/wal.html" }]
                      : [],
                  },
                },
              }),
            );
            return;
          }
        }

        res.writeHead(404);
        res.end();
      });
    });

    await new Promise<void>((resolve) => mockBridge.listen(0, "127.0.0.1", resolve));
    httpServers.push(mockBridge);
    const bridgePort = (mockBridge.address() as AddressInfo).port;

    const bridgeClient = new BridgeClient({
      port: bridgePort,
      token,
      autoStartDaemon: false,
      heartbeatIntervalMs: 0,
    });

    const { server, dispose } = createGuhMcpServer({ bridgeClient });
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
    const mcpClient = new Client({ name: "guh-test-client", version: "0.1.0" });

    await Promise.all([server.connect(serverTransport), mcpClient.connect(clientTransport)]);

    try {
      // Verify exactly 5 tools registered
      const toolList = await mcpClient.listTools();
      expect(toolList.tools.map((t) => t.name).sort()).toEqual([
        "guh_consult",
        "guh_deep_research",
        "guh_memory_init",
        "guh_memory_log",
        "guh_memory_milestone",
      ]);

      const callToolJson = async (name: string, args: Record<string, unknown>) => {
        const res = await mcpClient.callTool({ name, arguments: args });
        expect(res.isError).not.toBe(true);
        const text = (res.content as Array<{ type: string; text: string }>)[0]!.text;
        return JSON.parse(text) as Record<string, unknown>;
      };

      // 1. Ephemeral mode workspace (zero residue!)
      const ephWs = await makeTempDir("guh-e2e-eph-");
      await fs.writeFile(
        path.join(ephWs, "service.ts"),
        'const token = "AIzaSyC1234567890123456789012345678901234";\nexport const ok = true;\n',
        "utf8",
      );

      const consultRes = await callToolJson("guh_consult", {
        tier: "carbon",
        role: "debugger",
        task: "Inspect auth leak",
        workspaceRoot: ephWs,
        files: ["service.ts"],
      });

      expect(consultRes.ok).toBe(true);
      expect(consultRes.mode).toBe("ephemeral");
      expect(consultRes.requestedModel).toBe("Carbon");
      expect(consultRes.answer).toContain("Root Cause");
      // Confirm zero files written inside ephemeral workspace
      expect(await fs.readdir(ephWs)).toEqual(["service.ts"]);
      // Confirm bridge saw redacted bundle file and temp file is already deleted after call
      expect(capturedBridgeAsks[0]?.attachedFileContent).toContain(REDACTED_MARKER);
      expect(capturedBridgeAsks[0]?.attachedFileContent).not.toContain("AIzaSyC1234567890");
      const sentTmpPath = (capturedBridgeAsks[0]?.args.files as string[])[0]!;
      await expect(fs.access(sentTmpPath)).rejects.toThrow();

      // 2. Long-term mode workspace: init -> log -> consult -> deep_research -> milestone
      const ltWs = await makeTempDir("guh-e2e-lt-");
      await fs.writeFile(path.join(ltWs, "package.json"), '{"name":"demo","version":"1.0.0"}\n', "utf8");

      const initRes = await callToolJson("guh_memory_init", {
        workspaceRoot: ltWs,
        projectName: "AtlasCore",
        notebookId: "nb-atlas-01",
      });
      expect(initRes.ok).toBe(true);

      const logRes = await callToolJson("guh_memory_log", {
        workspaceRoot: ltWs,
        decisionSummary: "Adopted WAL mode for local SQLite cache.",
        changedFiles: ["src/db.ts"],
      });
      expect(logRes.ok).toBe(true);
      expect(logRes.milestoneRecommended).toBe(false);

      const ltConsult = await callToolJson("guh_consult", {
        tier: "neon",
        role: "architect",
        task: "Review caching boundary",
        workspaceRoot: ltWs,
        files: ["package.json"],
      });
      expect(ltConsult.mode).toBe("long-term");
      expect(ltConsult.requestedModel).toBe("Neon");
      const secondAsk = capturedBridgeAsks[1]!;
      expect(secondAsk.args.notebookIds).toEqual(["nb-atlas-01"]);
      expect(secondAsk.args.sessionKey).toBe("guh-atlascore-g1");
      expect(secondAsk.attachedFileContent).toContain("Adopted WAL mode for local SQLite cache.");

      const drRes = await callToolJson("guh_deep_research", {
        topic: "SQLite WAL concurrency benchmarks",
        workspaceRoot: ltWs,
        contextFiles: ["package.json"],
      });
      expect(drRes.ok).toBe(true);
      expect(drRes.mode).toBe("long-term");
      expect(String(drRes.reportPath)).toContain(path.join(".collab", "research"));
      expect(String(drRes.summary).length).toBeLessThanOrEqual(1650);
      const savedReport = await fs.readFile(String(drRes.reportPath), "utf8");
      expect(savedReport).toContain("https://sqlite.org/wal.html");
      expect(savedReport.length).toBeGreaterThan(3000);

      const msRes = await callToolJson("guh_memory_milestone", {
        workspaceRoot: ltWs,
        milestoneTitle: "M1 Storage Engine",
      });
      expect(msRes.ok).toBe(true);
      expect(msRes.previousSessionKey).toBe("guh-atlascore-g1");
      expect(msRes.newSessionKey).toBe("guh-atlascore-g2");
      expect(msRes.notebookSyncStatus).toBe("synced");
      expect((msRes.syncedNotebooks as Array<{ replacedSourceIds: string[] }>)[0]?.replacedSourceIds).toEqual([
        "src-old-000",
      ]);
      await expect(fs.access(String(msRes.snapshotPath))).resolves.toBeUndefined();

      // 3. Auto-create NotebookLM notebook via createNotebook=true
      const autoWs = await makeTempDir("guh-e2e-autonb-");
      const autoInit = await callToolJson("guh_memory_init", {
        workspaceRoot: autoWs,
        projectName: "AutoNBProj",
        createNotebook: true,
      });
      expect(autoInit.ok).toBe(true);
      expect((autoInit.autoCreatedNotebook as { notebookId: string }).notebookId).toBe(
        "notebooks/00000000-1111-2222-3333-444444444444",
      );
      expect((autoInit.initialSourceUpload as { ok: boolean }).ok).toBe(true);
    } finally {
      await mcpClient.close();
      await server.close();
      dispose();
      bridgeClient.dispose();
    }
  });

  it("spawns compiled dist/mcp/index.js over real StdioClientTransport and lists all 5 tools", async () => {
    const pkgRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
    const entry = path.join(pkgRoot, "dist", "mcp", "index.js");
    const transport = new StdioClientTransport({
      command: process.execPath,
      args: [entry],
      env: { ...process.env, GUH_NO_AUTO_SERVE: "1" },
    });
    const client = new Client({ name: "guh-stdio-smoke", version: "0.1.0" });
    await client.connect(transport);
    try {
      const list = await client.listTools();
      expect(list.tools.map((t) => t.name).sort()).toEqual([
        "guh_consult",
        "guh_deep_research",
        "guh_memory_init",
        "guh_memory_log",
        "guh_memory_milestone",
      ]);
    } finally {
      await client.close();
    }
  });
});
