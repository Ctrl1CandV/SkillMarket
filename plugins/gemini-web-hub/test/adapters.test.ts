import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  inspectAntigravity,
  installAntigravity,
  uninstallAntigravity,
} from "../src/adapters/antigravity.js";
import {
  inspectClaudeCode,
  installClaudeCode,
  uninstallClaudeCode,
} from "../src/adapters/claude-code.js";
import {
  inspectCursor,
  installCursor,
  uninstallCursor,
} from "../src/adapters/cursor.js";
import { generateGenericMountBundle } from "../src/adapters/generic.js";
import { inspectPi, installPi, uninstallPi } from "../src/adapters/pi.js";
import { GUH_MCP_SERVER_KEY, LEGACY_GUH_SERVER_KEYS } from "../src/adapters/utils.js";

const tempDirs: string[] = [];

async function makeTempHome(): Promise<string> {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "guh-home-"));
  tempDirs.push(dir);
  return dir;
}

afterEach(async () => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!;
    await fs.rm(dir, { recursive: true, force: true }).catch(() => {});
  }
});

describe("adapters: lossless JSON merge, backups, and uninstall across harnesses", () => {
  it("preserves existing Antigravity MCP servers, writes backup & SKILL.md, and cleanly uninstalls", async () => {
    const home = await makeTempHome();
    const agyDir = path.join(home, ".gemini", "config");
    await fs.mkdir(agyDir, { recursive: true });
    const mcpPath = path.join(agyDir, "mcp_config.json");
    await fs.writeFile(
      mcpPath,
      JSON.stringify(
        {
          mcpServers: {
            "existing-server": { command: "python", args: ["server.py"] },
          },
        },
        null,
        2,
      ),
      "utf8",
    );

    const res = await installAntigravity({ homeDir: home });
    expect(res.preservedServerKeys).toEqual(["existing-server"]);
    expect(res.backupPath).toBeTruthy();
    await expect(fs.access(res.backupPath!)).resolves.toBeUndefined();

    const parsed = JSON.parse(await fs.readFile(mcpPath, "utf8"));
    expect(parsed.mcpServers["existing-server"]).toEqual({
      command: "python",
      args: ["server.py"],
    });
    expect(parsed.mcpServers[GUH_MCP_SERVER_KEY]).toBeTruthy();
    expect(parsed.mcpServers[GUH_MCP_SERVER_KEY].env.GUH_TIMEOUT_MS).toBe("1200000");

    const skillText = await fs.readFile(res.skillOrRulePath, "utf8");
    expect(skillText).toContain("name: gemini-web-hub");
    expect(skillText).toContain("guh_consult");
    expect(skillText).toContain("guh_generate_image");

    const statusBefore = await inspectAntigravity({ homeDir: home });
    expect(statusBefore.registered).toBe(true);
    expect(statusBefore.skillExists).toBe(true);

    const un = await uninstallAntigravity({ homeDir: home });
    expect(un.mcpRemoved).toBe(true);
    expect(un.skillRemoved).toBe(true);

    const afterParsed = JSON.parse(await fs.readFile(mcpPath, "utf8"));
    expect(afterParsed.mcpServers["existing-server"]).toBeTruthy();
    expect(afterParsed.mcpServers[GUH_MCP_SERVER_KEY]).toBeUndefined();
  });

  it("preserves existing Claude Code settings & Cursor MCP configs", async () => {
    const home = await makeTempHome();
    await fs.writeFile(
      path.join(home, ".claude.json"),
      JSON.stringify({
        numStartups: 12,
        mcpServers: { other: { command: "echo" } },
      }),
      "utf8",
    );

    const claudeRes = await installClaudeCode({ homeDir: home });
    expect(claudeRes.preservedServerKeys).toEqual(["other"]);
    const claudeCfg = JSON.parse(await fs.readFile(path.join(home, ".claude.json"), "utf8"));
    expect(claudeCfg.numStartups).toBe(12);
    expect(claudeCfg.mcpServers.other).toBeTruthy();
    expect(claudeCfg.mcpServers[GUH_MCP_SERVER_KEY]).toBeTruthy();
    expect((await inspectClaudeCode({ homeDir: home })).skillExists).toBe(true);

    const cursorRes = await installCursor({ homeDir: home });
    expect(cursorRes.skillOrRulePath.endsWith(".mdc")).toBe(true);
    expect((await inspectCursor({ homeDir: home })).registered).toBe(true);
    expect((await inspectCursor({ homeDir: home })).ruleExists).toBe(true);

    await uninstallClaudeCode({ homeDir: home });
    await uninstallCursor({ homeDir: home });
    expect((await inspectClaudeCode({ homeDir: home })).registered).toBe(false);
    expect((await inspectCursor({ homeDir: home })).registered).toBe(false);
  });

  it("installs and uninstalls Pi adapter with exposure=direct preserving existing servers", async () => {
    const home = await makeTempHome();
    const piAgentDir = path.join(home, ".pi", "agent");
    await fs.mkdir(piAgentDir, { recursive: true });
    await fs.writeFile(
      path.join(piAgentDir, "mcp.json"),
      JSON.stringify({ mcpServers: { existing: { command: "echo" } } }),
      "utf8",
    );

    const res = await installPi({ homeDir: home, env: {} });
    expect(res.target).toBe("pi");
    expect(res.preservedServerKeys).toEqual(["existing"]);
    const cfg = JSON.parse(await fs.readFile(path.join(piAgentDir, "mcp.json"), "utf8"));
    expect(cfg.mcpServers[GUH_MCP_SERVER_KEY].exposure).toBe("direct");
    expect(cfg.mcpServers.existing).toBeTruthy();

    const inspected = await inspectPi({ homeDir: home, env: {} });
    expect(inspected.registered).toBe(true);
    expect(inspected.skillExists).toBe(true);

    const un = await uninstallPi({ homeDir: home, env: {} });
    expect(un.mcpRemoved).toBe(true);
    expect(un.skillRemoved).toBe(true);
  });

  it("generates portable generic mount bundle", async () => {
    const generic = await generateGenericMountBundle({ port: 17325 });
    const parsed = JSON.parse(generic.mcpJsonSnippet);
    expect(parsed.mcpServers[GUH_MCP_SERVER_KEY].env.GUH_BRIDGE_PORT).toBe("17325");
    expect(generic.ruleMarkdown).toContain("Compute & Capability Routing Matrix");
    expect(generic.ruleMarkdown).toContain("guh_generate_image");
  });

  it("migrates legacy gemini-ultra-harness MCP entries and skills/rules across harnesses without touching unrelated servers", async () => {
    const home = await makeTempHome();
    const legacyKey = LEGACY_GUH_SERVER_KEYS[0];

    // Seed Antigravity legacy config + skill
    const agyDir = path.join(home, ".gemini", "config");
    const agyLegacySkillDir = path.join(agyDir, "skills", legacyKey);
    await fs.mkdir(agyLegacySkillDir, { recursive: true });
    await fs.writeFile(path.join(agyLegacySkillDir, "SKILL.md"), "legacy", "utf8");
    await fs.writeFile(
      path.join(agyDir, "mcp_config.json"),
      JSON.stringify({
        mcpServers: {
          [legacyKey]: { command: "node", args: ["old.js"] },
          "keep-me": { command: "python", args: ["keep.py"] },
        },
      }),
      "utf8",
    );

    const agyRes = await installAntigravity({ homeDir: home });
    expect(agyRes.migratedLegacyKeys).toEqual([legacyKey]);
    expect(agyRes.preservedServerKeys).toEqual(["keep-me"]);
    const agyCfg = JSON.parse(await fs.readFile(path.join(agyDir, "mcp_config.json"), "utf8"));
    expect(agyCfg.mcpServers[legacyKey]).toBeUndefined();
    expect(agyCfg.mcpServers[GUH_MCP_SERVER_KEY]).toBeTruthy();
    expect(agyCfg.mcpServers["keep-me"]).toBeTruthy();
    await expect(fs.access(agyLegacySkillDir)).rejects.toThrow();

    // Seed Claude Code legacy config + skill
    const claudeLegacySkillDir = path.join(home, ".claude", "skills", legacyKey);
    await fs.mkdir(claudeLegacySkillDir, { recursive: true });
    await fs.writeFile(path.join(claudeLegacySkillDir, "SKILL.md"), "legacy", "utf8");
    await fs.writeFile(
      path.join(home, ".claude.json"),
      JSON.stringify({
        mcpServers: {
          [legacyKey]: { command: "node", args: ["old.js"] },
          other: { command: "echo" },
        },
      }),
      "utf8",
    );
    const claudeRes = await installClaudeCode({ homeDir: home });
    expect(claudeRes.migratedLegacyKeys).toEqual([legacyKey]);
    expect(claudeRes.preservedServerKeys).toEqual(["other"]);
    await expect(fs.access(claudeLegacySkillDir)).rejects.toThrow();

    // Seed Cursor legacy config + rule
    const cursorRulesDir = path.join(home, ".cursor", "rules");
    const cursorLegacyRule = path.join(cursorRulesDir, `${legacyKey}.mdc`);
    await fs.mkdir(cursorRulesDir, { recursive: true });
    await fs.writeFile(cursorLegacyRule, "legacy", "utf8");
    await fs.writeFile(
      path.join(home, ".cursor", "mcp.json"),
      JSON.stringify({ mcpServers: { [legacyKey]: { command: "node" }, keep: { command: "echo" } } }),
      "utf8",
    );
    const cursorRes = await installCursor({ homeDir: home });
    expect(cursorRes.migratedLegacyKeys).toEqual([legacyKey]);
    expect(cursorRes.preservedServerKeys).toEqual(["keep"]);
    await expect(fs.access(cursorLegacyRule)).rejects.toThrow();

    // Seed Pi legacy config + skill
    const piAgentDir = path.join(home, ".pi", "agent");
    const piLegacySkillDir = path.join(piAgentDir, "skills", legacyKey);
    await fs.mkdir(piLegacySkillDir, { recursive: true });
    await fs.writeFile(path.join(piLegacySkillDir, "SKILL.md"), "legacy", "utf8");
    await fs.writeFile(
      path.join(piAgentDir, "mcp.json"),
      JSON.stringify({ mcpServers: { [legacyKey]: { command: "node" }, keep: { command: "echo" } } }),
      "utf8",
    );
    const piRes = await installPi({ homeDir: home, env: {} });
    expect(piRes.migratedLegacyKeys).toEqual([legacyKey]);
    expect(piRes.preservedServerKeys).toEqual(["keep"]);
    await expect(fs.access(piLegacySkillDir)).rejects.toThrow();
  });
});
