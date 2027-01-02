import fs from "node:fs/promises";
import path from "node:path";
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

export interface AntigravityPaths {
  configDir: string;
  mcpConfigPath: string;
  skillDir: string;
  skillPath: string;
}

export function getAntigravityPaths(
  homeDirOverride?: string,
  env: NodeJS.ProcessEnv = process.env,
): AntigravityPaths {
  const home = resolveHomeDir(homeDirOverride);
  const configDir = env.GUH_AGY_CONFIG_DIR?.trim()
    ? path.resolve(env.GUH_AGY_CONFIG_DIR.trim())
    : path.join(home, ".gemini", "config");
  const skillDir = path.join(configDir, "skills", GUH_MCP_SERVER_KEY);
  return {
    configDir,
    mcpConfigPath: path.join(configDir, "mcp_config.json"),
    skillDir,
    skillPath: path.join(skillDir, "SKILL.md"),
  };
}

export interface AdapterInstallReport {
  target: "antigravity" | "claude-code" | "cursor" | "pi";
  mcpConfigPath: string;
  backupPath?: string;
  preservedServerKeys: string[];
  migratedLegacyKeys?: string[];
  skillOrRulePath: string;
}

export async function installAntigravity(
  options: BuildMcpEntryOptions & { homeDir?: string; env?: NodeJS.ProcessEnv } = {},
): Promise<AdapterInstallReport> {
  const paths = getAntigravityPaths(options.homeDir, options.env);
  const entry = buildGuhMcpServerEntry(options);
  const merge = await mergeJsonMcpServer(
    paths.mcpConfigPath,
    GUH_MCP_SERVER_KEY,
    entry,
    LEGACY_GUH_SERVER_KEYS,
  );

  const skillContent = await readTemplateFile("SKILL.antigravity.md");
  await fs.mkdir(paths.skillDir, { recursive: true });
  await fs.writeFile(paths.skillPath, skillContent, "utf8");

  for (const legacyKey of LEGACY_GUH_SERVER_KEYS) {
    const legacySkillDir = path.join(paths.configDir, "skills", legacyKey);
    if (await fileExists(legacySkillDir)) {
      await fs.rm(legacySkillDir, { recursive: true, force: true });
    }
  }

  return {
    target: "antigravity",
    mcpConfigPath: merge.configPath,
    backupPath: merge.backupPath,
    preservedServerKeys: merge.preservedServerKeys,
    ...(merge.removedLegacyKeys.length > 0 ? { migratedLegacyKeys: merge.removedLegacyKeys } : {}),
    skillOrRulePath: paths.skillPath,
  };
}

export async function uninstallAntigravity(
  options: { homeDir?: string; env?: NodeJS.ProcessEnv } = {},
): Promise<{
  target: "antigravity";
  mcpRemoved: boolean;
  skillRemoved: boolean;
  backupPath?: string;
}> {
  const paths = getAntigravityPaths(options.homeDir, options.env);
  const mcpRes = await removeJsonMcpServer(paths.mcpConfigPath, [
    GUH_MCP_SERVER_KEY,
    ...LEGACY_GUH_SERVER_KEYS,
  ]);
  let skillRemoved = false;
  if (await fileExists(paths.skillDir)) {
    await fs.rm(paths.skillDir, { recursive: true, force: true });
    skillRemoved = true;
  }
  for (const legacyKey of LEGACY_GUH_SERVER_KEYS) {
    const legacySkillDir = path.join(paths.configDir, "skills", legacyKey);
    if (await fileExists(legacySkillDir)) {
      await fs.rm(legacySkillDir, { recursive: true, force: true });
      skillRemoved = true;
    }
  }
  return {
    target: "antigravity",
    mcpRemoved: mcpRes.removed,
    skillRemoved,
    backupPath: mcpRes.backupPath,
  };
}

export async function inspectAntigravity(
  options: { homeDir?: string; env?: NodeJS.ProcessEnv } = {},
) {
  const paths = getAntigravityPaths(options.homeDir, options.env);
  const mcp = await inspectJsonMcpServer(paths.mcpConfigPath, GUH_MCP_SERVER_KEY);
  const skillExists = await fileExists(paths.skillPath);
  return {
    paths,
    ...mcp,
    skillExists,
  };
}
