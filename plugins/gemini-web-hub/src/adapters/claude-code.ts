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

export interface ClaudeCodePaths {
  mcpConfigPath: string;
  skillDir: string;
  skillPath: string;
}

export function getClaudeCodePaths(homeDirOverride?: string): ClaudeCodePaths {
  const home = resolveHomeDir(homeDirOverride);
  const skillDir = path.join(home, ".claude", "skills", GUH_MCP_SERVER_KEY);
  return {
    mcpConfigPath: path.join(home, ".claude.json"),
    skillDir,
    skillPath: path.join(skillDir, "SKILL.md"),
  };
}

function wrapClaudeSkillFrontmatter(genericBody: string): string {
  return [
    "---",
    "name: gemini-web-hub",
    "description: Compute tiering (L0-L3), Gemini Web image generation, and dual-track memory for offloading architecture, 2-fail debugging, pre-commit auditing, deep research, and image generation to Gemini Web via guh_* MCP tools.",
    "---",
    "",
    genericBody.trim(),
    "",
  ].join("\n");
}

export async function installClaudeCode(
  options: BuildMcpEntryOptions & { homeDir?: string } = {},
): Promise<AdapterInstallReport> {
  const paths = getClaudeCodePaths(options.homeDir);
  const entry = buildGuhMcpServerEntry(options);
  const merge = await mergeJsonMcpServer(
    paths.mcpConfigPath,
    GUH_MCP_SERVER_KEY,
    entry,
    LEGACY_GUH_SERVER_KEYS,
  );

  const genericRule = await readTemplateFile("RULE.generic.md");
  await fs.mkdir(paths.skillDir, { recursive: true });
  await fs.writeFile(paths.skillPath, wrapClaudeSkillFrontmatter(genericRule), "utf8");

  const home = resolveHomeDir(options.homeDir);
  for (const legacyKey of LEGACY_GUH_SERVER_KEYS) {
    const legacySkillDir = path.join(home, ".claude", "skills", legacyKey);
    if (await fileExists(legacySkillDir)) {
      await fs.rm(legacySkillDir, { recursive: true, force: true });
    }
  }

  return {
    target: "claude-code",
    mcpConfigPath: merge.configPath,
    backupPath: merge.backupPath,
    preservedServerKeys: merge.preservedServerKeys,
    ...(merge.removedLegacyKeys.length > 0 ? { migratedLegacyKeys: merge.removedLegacyKeys } : {}),
    skillOrRulePath: paths.skillPath,
  };
}

export async function uninstallClaudeCode(options: { homeDir?: string } = {}): Promise<{
  target: "claude-code";
  mcpRemoved: boolean;
  skillRemoved: boolean;
  backupPath?: string;
}> {
  const paths = getClaudeCodePaths(options.homeDir);
  const mcpRes = await removeJsonMcpServer(paths.mcpConfigPath, [
    GUH_MCP_SERVER_KEY,
    ...LEGACY_GUH_SERVER_KEYS,
  ]);
  let skillRemoved = false;
  if (await fileExists(paths.skillDir)) {
    await fs.rm(paths.skillDir, { recursive: true, force: true });
    skillRemoved = true;
  }
  const home = resolveHomeDir(options.homeDir);
  for (const legacyKey of LEGACY_GUH_SERVER_KEYS) {
    const legacySkillDir = path.join(home, ".claude", "skills", legacyKey);
    if (await fileExists(legacySkillDir)) {
      await fs.rm(legacySkillDir, { recursive: true, force: true });
      skillRemoved = true;
    }
  }
  return {
    target: "claude-code",
    mcpRemoved: mcpRes.removed,
    skillRemoved,
    backupPath: mcpRes.backupPath,
  };
}

export async function inspectClaudeCode(options: { homeDir?: string } = {}) {
  const paths = getClaudeCodePaths(options.homeDir);
  const mcp = await inspectJsonMcpServer(paths.mcpConfigPath, GUH_MCP_SERVER_KEY);
  const skillExists = await fileExists(paths.skillPath);
  return {
    paths,
    ...mcp,
    skillExists,
  };
}
