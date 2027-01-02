import fs from "node:fs/promises";
import path from "node:path";
import type { AdapterInstallReport } from "./antigravity.js";
import {
  buildGuhMcpServerEntry,
  fileExists,
  GUH_MCP_SERVER_KEY,
  inspectJsonMcpServer,
  LEGACY_GUH_SERVER_KEYS,
  mergeJsonMcpServer,
  readTemplateFile,
  removeJsonMcpServer,
  resolveHomeDir,
  type BuildMcpEntryOptions,
} from "./utils.js";

export interface CursorPaths {
  mcpConfigPath: string;
  rulePath: string;
}

export function getCursorPaths(homeDirOverride?: string): CursorPaths {
  const home = resolveHomeDir(homeDirOverride);
  return {
    mcpConfigPath: path.join(home, ".cursor", "mcp.json"),
    rulePath: path.join(home, ".cursor", "rules", `${GUH_MCP_SERVER_KEY}.mdc`),
  };
}

export async function installCursor(
  options: BuildMcpEntryOptions & { homeDir?: string } = {},
): Promise<AdapterInstallReport> {
  const paths = getCursorPaths(options.homeDir);
  const entry = buildGuhMcpServerEntry(options);
  const merge = await mergeJsonMcpServer(
    paths.mcpConfigPath,
    GUH_MCP_SERVER_KEY,
    entry,
    LEGACY_GUH_SERVER_KEYS,
  );

  const mdcRule = await readTemplateFile("RULE.cursor.mdc");
  await fs.mkdir(path.dirname(paths.rulePath), { recursive: true });
  await fs.writeFile(paths.rulePath, mdcRule, "utf8");

  const home = resolveHomeDir(options.homeDir);
  for (const legacyKey of LEGACY_GUH_SERVER_KEYS) {
    const legacyRulePath = path.join(home, ".cursor", "rules", `${legacyKey}.mdc`);
    if (await fileExists(legacyRulePath)) {
      await fs.unlink(legacyRulePath);
    }
  }

  return {
    target: "cursor",
    mcpConfigPath: merge.configPath,
    backupPath: merge.backupPath,
    preservedServerKeys: merge.preservedServerKeys,
    ...(merge.removedLegacyKeys.length > 0 ? { migratedLegacyKeys: merge.removedLegacyKeys } : {}),
    skillOrRulePath: paths.rulePath,
  };
}

export async function uninstallCursor(options: { homeDir?: string } = {}): Promise<{
  target: "cursor";
  mcpRemoved: boolean;
  skillRemoved: boolean;
  backupPath?: string;
}> {
  const paths = getCursorPaths(options.homeDir);
  const mcpRes = await removeJsonMcpServer(paths.mcpConfigPath, [
    GUH_MCP_SERVER_KEY,
    ...LEGACY_GUH_SERVER_KEYS,
  ]);
  let skillRemoved = false;
  if (await fileExists(paths.rulePath)) {
    await fs.unlink(paths.rulePath);
    skillRemoved = true;
  }
  const home = resolveHomeDir(options.homeDir);
  for (const legacyKey of LEGACY_GUH_SERVER_KEYS) {
    const legacyRulePath = path.join(home, ".cursor", "rules", `${legacyKey}.mdc`);
    if (await fileExists(legacyRulePath)) {
      await fs.unlink(legacyRulePath);
      skillRemoved = true;
    }
  }
  return {
    target: "cursor",
    mcpRemoved: mcpRes.removed,
    skillRemoved,
    backupPath: mcpRes.backupPath,
  };
}

export async function inspectCursor(options: { homeDir?: string } = {}) {
  const paths = getCursorPaths(options.homeDir);
  const mcp = await inspectJsonMcpServer(paths.mcpConfigPath, GUH_MCP_SERVER_KEY);
  const ruleExists = await fileExists(paths.rulePath);
  return {
    paths,
    ...mcp,
    ruleExists,
  };
}
