import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const GUH_MCP_SERVER_KEY = "gemini-web-hub";
export const LEGACY_GUH_SERVER_KEYS = ["gemini-ultra-harness"] as const;

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export function resolvePackageRoot(): string {
  return path.resolve(__dirname, "..", "..");
}

export function toPosixPath(p: string): string {
  return p.replace(/\\/g, "/");
}

export interface BuildMcpEntryOptions {
  bridgeDir?: string;
  port?: number;
  timeoutMs?: number;
  nodePath?: string;
  mcpEntryPath?: string;
}

export interface McpServerConfigEntry {
  command: string;
  args: string[];
  env: Record<string, string>;
}

export function buildGuhMcpServerEntry(
  options: BuildMcpEntryOptions = {},
): McpServerConfigEntry {
  const pkgRoot = resolvePackageRoot();
  const mcpEntry = path.resolve(
    options.mcpEntryPath ?? path.join(pkgRoot, "dist", "mcp", "index.js"),
  );
  const env: Record<string, string> = {
    GUH_TIMEOUT_MS: String(options.timeoutMs ?? 1_200_000),
  };
  if (options.bridgeDir?.trim()) {
    env.GUH_BRIDGE_DIR = toPosixPath(path.resolve(options.bridgeDir.trim()));
  }
  if (typeof options.port === "number" && Number.isInteger(options.port)) {
    env.GUH_BRIDGE_PORT = String(options.port);
  }

  return {
    command: toPosixPath(options.nodePath ?? process.execPath),
    args: [toPosixPath(mcpEntry)],
    env,
  };
}

export async function readTemplateFile(filename: string): Promise<string> {
  const templatePath = path.join(resolvePackageRoot(), "templates", filename);
  return fs.readFile(templatePath, "utf8");
}

export async function fileExists(targetPath: string): Promise<boolean> {
  try {
    await fs.access(targetPath);
    return true;
  } catch {
    return false;
  }
}

function formatBackupStamp(date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}-${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`;
}

export interface JsonMergeResult {
  configPath: string;
  backupPath?: string;
  created: boolean;
  preservedServerKeys: string[];
  removedLegacyKeys: string[];
}

export async function mergeJsonMcpServer(
  configPath: string,
  serverKey: string,
  entry: McpServerConfigEntry,
  removeKeys: readonly string[] = [],
): Promise<JsonMergeResult> {
  await fs.mkdir(path.dirname(configPath), { recursive: true });

  let existingObj: Record<string, unknown> = {};
  let created = true;
  let backupPath: string | undefined;

  if (await fileExists(configPath)) {
    created = false;
    const raw = await fs.readFile(configPath, "utf8");
    const trimmed = raw.trim();
    if (trimmed.length > 0) {
      let parsed: unknown;
      try {
        parsed = JSON.parse(trimmed);
      } catch (err) {
        throw new Error(
          `Refusing to overwrite invalid JSON at "${configPath}": ${err instanceof Error ? err.message : String(err)}`,
        );
      }
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        throw new Error(
          `Refusing to overwrite non-object JSON config at "${configPath}".`,
        );
      }
      existingObj = parsed as Record<string, unknown>;
    }

    backupPath = `${configPath}.bak.${formatBackupStamp()}`;
    await fs.copyFile(configPath, backupPath);
  }

  const existingServersRaw = existingObj.mcpServers;
  if (
    existingServersRaw !== undefined &&
    (typeof existingServersRaw !== "object" ||
      existingServersRaw === null ||
      Array.isArray(existingServersRaw))
  ) {
    throw new Error(
      `Existing "mcpServers" field in "${configPath}" is not a JSON object; aborting to avoid data loss.`,
    );
  }

  const existingServers = (existingServersRaw as Record<string, unknown> | undefined) ?? {};
  const removeSet = new Set(removeKeys.filter((k) => k !== serverKey));
  const removedLegacyKeys = Object.keys(existingServers).filter((k) => removeSet.has(k));
  const preservedServerKeys = Object.keys(existingServers).filter(
    (k) => k !== serverKey && !removeSet.has(k),
  );

  const nextServers: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(existingServers)) {
    if (!removeSet.has(k)) {
      nextServers[k] = v;
    }
  }
  nextServers[serverKey] = entry;

  const nextObj: Record<string, unknown> = {
    ...existingObj,
    mcpServers: nextServers,
  };

  await fs.writeFile(configPath, JSON.stringify(nextObj, null, 2) + "\n", "utf8");

  return {
    configPath,
    backupPath,
    created,
    preservedServerKeys,
    removedLegacyKeys,
  };
}

export interface JsonRemoveResult {
  configPath: string;
  backupPath?: string;
  removed: boolean;
  removedKeys: string[];
}

export async function removeJsonMcpServer(
  configPath: string,
  serverKey: string | readonly string[],
): Promise<JsonRemoveResult> {
  if (!(await fileExists(configPath))) {
    return { configPath, removed: false, removedKeys: [] };
  }

  const raw = await fs.readFile(configPath, "utf8");
  const parsed = JSON.parse(raw) as Record<string, unknown>;
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return { configPath, removed: false, removedKeys: [] };
  }

  const servers = parsed.mcpServers as Record<string, unknown> | undefined;
  const targets = Array.isArray(serverKey) ? serverKey : [serverKey];
  const matched =
    servers && typeof servers === "object"
      ? targets.filter((k) => k in servers)
      : [];
  if (!servers || matched.length === 0) {
    return { configPath, removed: false, removedKeys: [] };
  }

  const backupPath = `${configPath}.bak.${formatBackupStamp()}`;
  await fs.copyFile(configPath, backupPath);

  const nextServers = { ...servers };
  for (const k of matched) {
    delete nextServers[k];
  }
  const nextObj = {
    ...parsed,
    mcpServers: nextServers,
  };
  await fs.writeFile(configPath, JSON.stringify(nextObj, null, 2) + "\n", "utf8");
  return { configPath, backupPath, removed: true, removedKeys: matched };
}

export async function inspectJsonMcpServer(
  configPath: string,
  serverKey: string,
): Promise<{
  configExists: boolean;
  registered: boolean;
  entry?: Record<string, unknown>;
  parseError?: string;
}> {
  if (!(await fileExists(configPath))) {
    return { configExists: false, registered: false };
  }
  try {
    const raw = await fs.readFile(configPath, "utf8");
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const servers = parsed?.mcpServers as Record<string, unknown> | undefined;
    const entry =
      servers && typeof servers === "object" && serverKey in servers
        ? (servers[serverKey] as Record<string, unknown>)
        : undefined;
    return {
      configExists: true,
      registered: Boolean(entry),
      ...(entry ? { entry } : {}),
    };
  } catch (err) {
    return {
      configExists: true,
      registered: false,
      parseError: err instanceof Error ? err.message : String(err),
    };
  }
}

export function resolveHomeDir(override?: string): string {
  return path.resolve(override ?? os.homedir());
}
