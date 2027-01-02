import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  applyNotebookLmBridgeAddon,
  isNotebookLmAddonInstalled,
} from "../src/transport/bridge-patch.js";

const tempDirs: string[] = [];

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
});

describe("bridge-patch: idempotent MV3 NotebookLM addon patcher", () => {
  it("patches manifest, background.js, and server.ts cleanly and is idempotent on repeat runs", async () => {
    const bridgeDir = await makeTempDir("guh-mock-bridge-");
    await fs.mkdir(path.join(bridgeDir, "extension"), { recursive: true });
    await fs.mkdir(path.join(bridgeDir, "src", "tools"), { recursive: true });

    await fs.writeFile(
      path.join(bridgeDir, "extension", "manifest.json"),
      JSON.stringify(
        {
          manifest_version: 3,
          name: "Gemini App MCP Bridge",
          host_permissions: ["https://gemini.google.com/*"],
        },
        null,
        2,
      ),
      "utf8",
    );

    await fs.writeFile(
      path.join(bridgeDir, "extension", "background.js"),
      [
        "// Mock background",
        "async function handleRpc(method, params) {",
        "  switch (method) {",
        '    case "fast_list_notebooks": {',
        "      return fastListNotebooks(params);",
        "    }",
        "  }",
        "}",
      ].join("\n"),
      "utf8",
    );

    await fs.writeFile(
      path.join(bridgeDir, "src", "server.ts"),
      [
        'import { registerNotebookAndTaskTools } from "./tools/notebooks-tasks.js";',
        "export function createServer(server, driver) {",
        "  registerNotebookAndTaskTools(server, driver);",
        "}",
      ].join("\n"),
      "utf8",
    );

    expect(await isNotebookLmAddonInstalled(bridgeDir)).toBe(false);

    const first = await applyNotebookLmBridgeAddon(bridgeDir);
    expect(first.manifestUpdated).toBe(true);
    expect(first.backgroundPatched).toBe(true);
    expect(first.serverPatched).toBe(true);
    expect(await isNotebookLmAddonInstalled(bridgeDir)).toBe(true);

    const manifest = JSON.parse(
      await fs.readFile(path.join(bridgeDir, "extension", "manifest.json"), "utf8"),
    );
    expect(manifest.host_permissions).toContain("https://notebook.google.com/*");
    expect(manifest.host_permissions).toContain("https://notebooklm.google.com/*");

    const bg = await fs.readFile(path.join(bridgeDir, "extension", "background.js"), "utf8");
    expect(bg).toContain('import { handleGuhNlmRpc } from "./guh-notebooklm.js";');
    expect(bg).toContain('case "guh_nlm_upload_source":');

    const srv = await fs.readFile(path.join(bridgeDir, "src", "server.ts"), "utf8");
    expect(srv).toContain('import { registerGuhNlmTools } from "./tools/guh-nlm.js";');
    expect(srv).toContain("registerGuhNlmTools(server, driver);");

    // Second invocation must be idempotent (zero duplicate injections)
    const second = await applyNotebookLmBridgeAddon(bridgeDir);
    expect(second.manifestUpdated).toBe(false);
    expect(second.backgroundPatched).toBe(false);
    expect(second.serverPatched).toBe(false);

    const bgAfter = await fs.readFile(path.join(bridgeDir, "extension", "background.js"), "utf8");
    expect(bgAfter.match(/GUH_NLM_ADDON_IMPORT/g)).toHaveLength(1);
    expect(bgAfter.match(/GUH_NLM_ADDON_CASES/g)).toHaveLength(1);
  });
});
