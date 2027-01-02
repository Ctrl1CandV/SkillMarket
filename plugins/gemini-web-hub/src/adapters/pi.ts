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
  type McpServerConfigEntry,
} from "./utils.js";

export interface PiPaths {
  agentDir: string;
  mcpConfigPath: string;
  skillDir: string;
  skillPath: string;
}

export function getPiPaths(
  homeDirOverride?: string,
  env: NodeJS.ProcessEnv = process.env,
): PiPaths {
  const home = resolveHomeDir(homeDirOverride);
  const agentDir = env.PI_CODING_AGENT_DIR?.trim()
    ? path.resolve(env.PI_CODING_AGENT_DIR.trim())
    : path.join(home, ".pi", "agent");
  const skillDir = path.join(agentDir, "skills", GUH_MCP_SERVER_KEY);
  return {
    agentDir,
    mcpConfigPath: path.join(agentDir, "mcp.json"),
    skillDir,
    skillPath: path.join(skillDir, "SKILL.md"),
  };
}

export async function installPi(
  options: BuildMcpEntryOptions & { homeDir?: string; env?: NodeJS.ProcessEnv } = {},
): Promise<AdapterInstallReport> {
  const paths = getPiPaths(options.homeDir, options.env);
  const baseEntry = buildGuhMcpServerEntry(options);
  // Pi supports `exposure: "direct"` so all 6 guh_* tools appear directly in model toolset
  const piEntry = {
    ...baseEntry,
    exposure: "direct",
  } as McpServerConfigEntry & { exposure: string };

  const merge = await mergeJsonMcpServer(
    paths.mcpConfigPath,
    GUH_MCP_SERVER_KEY,
    piEntry,
    LEGACY_GUH_SERVER_KEYS,
  );

  const skillContent = await readTemplateFile("SKILL.antigravity.md");
  await fs.mkdir(paths.skillDir, { recursive: true });
  await fs.writeFile(paths.skillPath, skillContent, "utf8");

  for (const legacyKey of LEGACY_GUH_SERVER_KEYS) {
    const legacySkillDir = path.join(paths.agentDir, "skills", legacyKey);
    if (await fileExists(legacySkillDir)) {
      await fs.rm(legacySkillDir, { recursive: true, force: true });
    }
  }

  return {
    target: "pi",
    mcpConfigPath: merge.configPath,
    backupPath: merge.backupPath,
    preservedServerKeys: merge.preservedServerKeys,
    ...(merge.removedLegacyKeys.length > 0 ? { migratedLegacyKeys: merge.removedLegacyKeys } : {}),
    skillOrRulePath: paths.skillPath,
  };
}

export async function uninstallPi(
  options: { homeDir?: string; env?: NodeJS.ProcessEnv } = {},
): Promise<{
  target: "pi";
  mcpRemoved: boolean;
  skillRemoved: boolean;
  backupPath?: string;
}> {
  const paths = getPiPaths(options.homeDir, options.env);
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
    const legacySkillDir = path.join(paths.agentDir, "skills", legacyKey);
    if (await fileExists(legacySkillDir)) {
      await fs.rm(legacySkillDir, { recursive: true, force: true });
      skillRemoved = true;
    }
  }
  return {
    target: "pi",
    mcpRemoved: mcpRes.removed,
    skillRemoved,
    backupPath: mcpRes.backupPath,
  };
}

export async function inspectPi(
  options: { homeDir?: string; env?: NodeJS.ProcessEnv } = {},
) {
  const paths = getPiPaths(options.homeDir, options.env);
  const mcp = await inspectJsonMcpServer(paths.mcpConfigPath, GUH_MCP_SERVER_KEY);
  const skillExists = await fileExists(paths.skillPath);
  return {
    paths,
    ...mcp,
    skillExists,
  };
}
