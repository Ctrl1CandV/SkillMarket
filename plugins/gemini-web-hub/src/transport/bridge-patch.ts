import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ADDON_DIR = path.resolve(__dirname, "..", "..", "bridge-addon");

const REQUIRED_HOST_PERMISSIONS = [
  "https://notebook.google.com/*",
  "https://notebooklm.google.com/*",
];

const BG_IMPORT_MARKER = "// GUH_NLM_ADDON_IMPORT";
const BG_IMPORT_LINE = `${BG_IMPORT_MARKER}\nimport { handleGuhNlmRpc } from "./guh-notebooklm.js";\n`;

const BG_CASE_MARKER = "// GUH_NLM_ADDON_CASES";
const BG_CASE_BLOCK = `    ${BG_CASE_MARKER}
    case "guh_nlm_create_notebook":
    case "guh_nlm_delete_notebook":
    case "guh_nlm_list_sources":
    case "guh_nlm_upload_source":
    case "guh_nlm_delete_sources": {
      return handleGuhNlmRpc(method, params);
    }
`;

const SERVER_IMPORT_MARKER = "// GUH_NLM_ADDON_SERVER_IMPORT";
const SERVER_IMPORT_LINE = `${SERVER_IMPORT_MARKER}\nimport { registerGuhNlmTools } from "./tools/guh-nlm.js";\n`;

const SERVER_REGISTER_MARKER = "// GUH_NLM_ADDON_SERVER_REGISTER";
const SERVER_REGISTER_LINE = `  ${SERVER_REGISTER_MARKER}\n  registerGuhNlmTools(server, driver);\n`;

export interface BridgePatchReport {
  bridgeDir: string;
  manifestUpdated: boolean;
  extensionModuleCopied: boolean;
  backgroundPatched: boolean;
  serverToolCopied: boolean;
  serverPatched: boolean;
}

export async function applyNotebookLmBridgeAddon(
  bridgeDir: string,
  onLog?: (line: string) => void,
): Promise<BridgePatchReport> {
  const root = path.resolve(bridgeDir);
  const log = onLog ?? (() => {});

  // 1. Merge NotebookLM host_permissions into extension/manifest.json
  const manifestPath = path.join(root, "extension", "manifest.json");
  const manifestRaw = await fs.readFile(manifestPath, "utf8");
  const manifest = JSON.parse(manifestRaw) as {
    host_permissions?: string[];
    [key: string]: unknown;
  };
  const perms = Array.isArray(manifest.host_permissions) ? [...manifest.host_permissions] : [];
  let manifestUpdated = false;
  for (const perm of REQUIRED_HOST_PERMISSIONS) {
    if (!perms.includes(perm)) {
      perms.push(perm);
      manifestUpdated = true;
    }
  }
  if (manifestUpdated) {
    manifest.host_permissions = perms;
    await fs.writeFile(manifestPath, JSON.stringify(manifest, null, 2) + "\n", "utf8");
    log(`Updated manifest.json host_permissions (+NotebookLM origins).`);
  }

  // 2. Copy standalone MV3 extension module extension/guh-notebooklm.js
  const extSrc = path.join(ADDON_DIR, "guh-notebooklm.js");
  const extDest = path.join(root, "extension", "guh-notebooklm.js");
  await fs.copyFile(extSrc, extDest);
  log(`Installed extension/guh-notebooklm.js.`);

  // 3. Idempotently wire import + RPC dispatch cases into extension/background.js
  const bgPath = path.join(root, "extension", "background.js");
  let bgText = await fs.readFile(bgPath, "utf8");
  let backgroundPatched = false;

  if (!bgText.includes(BG_IMPORT_MARKER)) {
    bgText = `${BG_IMPORT_LINE}${bgText}`;
    backgroundPatched = true;
  }

  if (!bgText.includes(BG_CASE_MARKER)) {
    const anchor = 'case "fast_list_notebooks": {';
    const idx = bgText.indexOf(anchor);
    if (idx === -1) {
      throw new Error(
        `Could not locate RPC dispatch anchor (${anchor}) in ${bgPath}. Upstream gemini-app-bridge may have changed structure.`,
      );
    }
    const lineStart = bgText.lastIndexOf("\n", idx);
    const insertAt = lineStart === -1 ? idx : lineStart + 1;
    bgText = `${bgText.slice(0, insertAt)}${BG_CASE_BLOCK}\n${bgText.slice(insertAt)}`;
    backgroundPatched = true;
  }

  if (backgroundPatched) {
    await fs.writeFile(bgPath, bgText, "utf8");
    log(`Wired GUH NotebookLM RPC handlers into extension/background.js.`);
  }

  // 4. Copy MCP tool module src/tools/guh-nlm.ts
  const toolSrc = path.join(ADDON_DIR, "guh-nlm.ts");
  const toolDest = path.join(root, "src", "tools", "guh-nlm.ts");
  await fs.copyFile(toolSrc, toolDest);
  log(`Installed src/tools/guh-nlm.ts.`);

  // 5. Idempotently wire registerGuhNlmTools into src/server.ts
  const serverPath = path.join(root, "src", "server.ts");
  let serverText = await fs.readFile(serverPath, "utf8");
  let serverPatched = false;

  if (!serverText.includes(SERVER_IMPORT_MARKER)) {
    const importAnchor = 'import { registerNotebookAndTaskTools } from "./tools/notebooks-tasks.js";';
    const idx = serverText.indexOf(importAnchor);
    if (idx === -1) {
      throw new Error(
        `Could not locate server import anchor in ${serverPath}.`,
      );
    }
    const lineEnd = serverText.indexOf("\n", idx);
    const insertAt = lineEnd === -1 ? serverText.length : lineEnd + 1;
    serverText = `${serverText.slice(0, insertAt)}${SERVER_IMPORT_LINE}${serverText.slice(insertAt)}`;
    serverPatched = true;
  }

  if (!serverText.includes(SERVER_REGISTER_MARKER)) {
    const regAnchor = "registerNotebookAndTaskTools(server, driver);";
    const idx = serverText.indexOf(regAnchor);
    if (idx === -1) {
      throw new Error(
        `Could not locate tool registration anchor in ${serverPath}.`,
      );
    }
    const lineEnd = serverText.indexOf("\n", idx);
    const insertAt = lineEnd === -1 ? serverText.length : lineEnd + 1;
    serverText = `${serverText.slice(0, insertAt)}${SERVER_REGISTER_LINE}${serverText.slice(insertAt)}`;
    serverPatched = true;
  }

  if (serverPatched) {
    await fs.writeFile(serverPath, serverText, "utf8");
    log(`Wired registerGuhNlmTools into src/server.ts.`);
  }

  return {
    bridgeDir: root,
    manifestUpdated,
    extensionModuleCopied: true,
    backgroundPatched,
    serverToolCopied: true,
    serverPatched,
  };
}

export async function isNotebookLmAddonInstalled(bridgeDir: string): Promise<boolean> {
  try {
    const root = path.resolve(bridgeDir);
    const manifest = JSON.parse(
      await fs.readFile(path.join(root, "extension", "manifest.json"), "utf8"),
    ) as { host_permissions?: string[] };
    const hasPerms =
      Array.isArray(manifest.host_permissions) &&
      REQUIRED_HOST_PERMISSIONS.every((p) => manifest.host_permissions!.includes(p));
    if (!hasPerms) return false;
    await fs.access(path.join(root, "extension", "guh-notebooklm.js"));
    await fs.access(path.join(root, "src", "tools", "guh-nlm.ts"));
    return true;
  } catch {
    return false;
  }
}
