#!/usr/bin/env node
import fs from "node:fs/promises";
import path from "node:path";
import { parseArgs } from "node:util";
import {
  installAntigravity,
  uninstallAntigravity,
} from "../adapters/antigravity.js";
import {
  installClaudeCode,
  uninstallClaudeCode,
} from "../adapters/claude-code.js";
import { installCursor, uninstallCursor } from "../adapters/cursor.js";
import { generateGenericMountBundle } from "../adapters/generic.js";
import { installPi, uninstallPi } from "../adapters/pi.js";
import {
  buildMilestoneSnapshotPrefix,
  getCollabPaths,
  initCollabWorkspace,
  readCollabConfig,
  runMemoryMilestone,
} from "../core/memory.js";
import { syncMilestoneToNotebooks } from "../core/notebook-sync.js";
import { isSensitivePath } from "../core/sanitizer.js";
import { runGuhMcpStdioServer } from "../mcp/server.js";
import {
  inspectBridgeAutostart,
  installBridgeAutostart,
  uninstallBridgeAutostart,
} from "../transport/autostart.js";
import { BridgeClient } from "../transport/bridge-client.js";
import { setupGeminiAppBridge } from "../transport/bridge-setup.js";
import type { HarnessTarget } from "../types.js";
import { formatDoctorReport, readPackageVersion, runDoctor } from "./doctor.js";

function printHelp(): void {
  console.log(`Gemini Web Hub (guh) — Cross-Harness Gemini Web Quota Hub (Think / Research / Memory / Image)

Usage:
  guh install --target <antigravity|claude-code|cursor|pi|generic|all> [--bridge-dir <dir>] [--port <port>]
  guh uninstall --target <antigravity|claude-code|cursor|pi|all>
  guh bridge-setup [--dir <dir>] [--port <port>] [--auth-user <N>] [--tier <ultra|auto|pro>] [--patch-only] [--update] [--no-autostart]
  guh autostart [install|uninstall|status] [--bridge-dir <dir>] [--port <port>] [--no-start] [--json]
  guh doctor [--json] [--bridge-dir <dir>] [--port <port>] [--wait-ext <seconds>] [--no-auto-start]
  guh chats [list|read] [args...] [--query <q>] [--limit <N>] [--turns <N>] [--thoughts] [--save <path>] [--json]
  guh image "<prompt>" [--out <dir>] [--ref <imgPath> ...] [--model <name>] [--auth-user <N>] [--json]
  guh notebooks [list|create|sources|upload|delete-notebook] [args...] [--auth-user <N>] [--json]
  guh init [workspaceRoot] [--name <projectName>] [--notebook <notebookId>] [--create-notebook] [--auth-user <N>]
  guh milestone [workspaceRoot] --title "<milestoneTitle>" [--no-sync]
  guh mcp
  guh --version | --help

Examples:
  guh bridge-setup
  guh install --target antigravity
  guh doctor --wait-ext 10
  guh image "Minimalist isometric architecture diagram on dark slate" --out ./assets
  guh notebooks
  guh init . --name MyApp --create-notebook
  guh milestone . --title "Phase 1 Auth & Storage"
`);
}

function parsePortFlag(raw: string | undefined): number | undefined {
  if (!raw?.trim()) return undefined;
  const n = Number.parseInt(raw.trim(), 10);
  if (!Number.isInteger(n) || n < 1024 || n > 65535) {
    throw new Error(`Invalid --port "${raw}". Expected integer between 1024 and 65535.`);
  }
  return n;
}

function assertTarget(raw: string | undefined): HarnessTarget {
  const val = (raw ?? "antigravity").trim().toLowerCase();
  if (
    val === "antigravity" ||
    val === "claude-code" ||
    val === "cursor" ||
    val === "pi" ||
    val === "generic" ||
    val === "all"
  ) {
    return val;
  }
  throw new Error(
    `Unsupported --target "${raw}". Expected one of: antigravity, claude-code, cursor, pi, generic, all.`,
  );
}

async function cmdInstall(rest: string[]): Promise<void> {
  const { values } = parseArgs({
    args: rest,
    options: {
      target: { type: "string", short: "t" },
      "bridge-dir": { type: "string" },
      port: { type: "string" },
    },
  });
  const target = assertTarget(values.target);
  const bridgeDir = values["bridge-dir"];
  const port = parsePortFlag(values.port);
  const opts = { bridgeDir, port };

  const printReport = (r: {
    target: string;
    mcpConfigPath: string;
    backupPath?: string;
    preservedServerKeys: string[];
    migratedLegacyKeys?: string[];
    skillOrRulePath: string;
  }) => {
    console.log(`[INSTALLED] ${r.target}`);
    console.log(`  MCP config : ${r.mcpConfigPath}`);
    if (r.backupPath) console.log(`  Backup     : ${r.backupPath}`);
    console.log(
      `  Preserved  : ${r.preservedServerKeys.length > 0 ? r.preservedServerKeys.join(", ") : "(none)"}`,
    );
    if (r.migratedLegacyKeys && r.migratedLegacyKeys.length > 0) {
      console.log(`  Migrated   : removed legacy ${r.migratedLegacyKeys.join(", ")}`);
    }
    console.log(`  Skill/Rule : ${r.skillOrRulePath}`);
  };

  if (target === "antigravity" || target === "all") {
    printReport(await installAntigravity(opts));
  }
  if (target === "claude-code" || target === "all") {
    printReport(await installClaudeCode(opts));
  }
  if (target === "cursor" || target === "all") {
    printReport(await installCursor(opts));
  }
  if (target === "pi" || target === "all") {
    printReport(await installPi(opts));
  }
  if (target === "generic" || target === "all") {
    const bundle = await generateGenericMountBundle(opts);
    console.log("");
    console.log("[GENERIC HARNESS MCP JSON]");
    console.log(bundle.mcpJsonSnippet);
    console.log("");
    console.log(`Generic routing rule template: ${bundle.ruleTemplatePath}`);
  }

  console.log("");
  console.log("Next step: restart/reload your Agent Harness and run `guh doctor` to verify end-to-end health.");
}

async function cmdUninstall(rest: string[]): Promise<void> {
  const { values } = parseArgs({
    args: rest,
    options: {
      target: { type: "string", short: "t" },
    },
  });
  const target = assertTarget(values.target);
  if (target === "generic") {
    console.log("Generic target writes no host config files; remove `gemini-web-hub` manually from your client JSON.");
    return;
  }

  const printRes = (r: {
    target: string;
    mcpRemoved: boolean;
    skillRemoved: boolean;
    backupPath?: string;
  }) => {
    console.log(
      `[UNINSTALL] ${r.target}: mcpRemoved=${r.mcpRemoved}, skillRemoved=${r.skillRemoved}${r.backupPath ? ` (backup: ${r.backupPath})` : ""}`,
    );
  };

  if (target === "antigravity" || target === "all") {
    printRes(await uninstallAntigravity());
  }
  if (target === "claude-code" || target === "all") {
    printRes(await uninstallClaudeCode());
  }
  if (target === "cursor" || target === "all") {
    printRes(await uninstallCursor());
  }
  if (target === "pi" || target === "all") {
    printRes(await uninstallPi());
  }
}

async function cmdBridgeSetup(rest: string[]): Promise<void> {
  const { values } = parseArgs({
    args: rest,
    options: {
      dir: { type: "string" },
      port: { type: "string" },
      "auth-user": { type: "string" },
      tier: { type: "string" },
      "patch-only": { type: "boolean", default: false },
      update: { type: "boolean", default: false },
      "no-autostart": { type: "boolean", default: false },
    },
  });
  const port = parsePortFlag(values.port);
  const rawTier = values.tier?.trim().toLowerCase();
  const accountTier =
    rawTier === "ultra" || rawTier === "auto" || rawTier === "pro" ? rawTier : "ultra";
  const res = await setupGeminiAppBridge({
    targetDir: values.dir,
    port,
    authUser: values["auth-user"],
    accountTier,
    patchOnly: values["patch-only"],
    updateIfExists: values.update,
    installAutostart: !values["no-autostart"],
    onLog: (line) => console.log(`  ${line}`),
  });

  console.log("");
  console.log("=== gemini-app-bridge Setup Complete ===");
  console.log(`Bridge Repo    : ${res.bridgeDir}`);
  console.log(`Extension Dir  : ${res.extensionDir}`);
  console.log(`Bridge Config  : ${res.bridgeConfigPath}`);
  console.log(`Extension Pair : ${res.localConfigPath}`);
  console.log(`Loopback Port  : 127.0.0.1:${res.port}`);
  console.log(
    `Login Autostart: ${res.autostartInstalled ? res.autostartEntryPath : "skipped (--no-autostart or unavailable)"}`,
  );
  console.log("");
  console.log("Final Chrome Extension Pairing Step (one-time):");
  console.log("1. Open Chrome (signed in to your Gemini Web account) and go to: chrome://extensions");
  console.log("2. Enable 'Developer mode' (top-right).");
  console.log(`3. Click 'Load unpacked' and select: ${res.extensionDir}`);
  console.log("4. Run `guh doctor` to verify the extension connects cleanly.");
}

async function cmdAutostart(rest: string[]): Promise<void> {
  const { values, positionals } = parseArgs({
    args: rest,
    allowPositionals: true,
    options: {
      "bridge-dir": { type: "string" },
      port: { type: "string" },
      "no-start": { type: "boolean", default: false },
      json: { type: "boolean", default: false },
    },
  });
  const sub = (positionals[0] ?? "status").trim().toLowerCase();
  const port = parsePortFlag(values.port);

  if (sub === "status") {
    const status = await inspectBridgeAutostart();
    if (values.json) {
      console.log(JSON.stringify({ ok: true, ...status }, null, 2));
    } else {
      console.log(`Bridge Login Autostart (${status.platform}): ${status.installed ? "INSTALLED" : "NOT INSTALLED"}`);
      console.log(`  Entry : ${status.entryPath}`);
    }
    return;
  }

  if (sub === "install") {
    const res = await installBridgeAutostart({
      bridgeDir: values["bridge-dir"],
      port,
    });
    let daemonRunning: boolean | undefined;
    if (!values["no-start"]) {
      const client = new BridgeClient({
        bridgeDir: values["bridge-dir"],
        port: res.port,
      });
      try {
        const daemon = await client.ensureDaemonRunning();
        daemonRunning = daemon.running;
      } finally {
        client.dispose();
      }
    }
    if (values.json) {
      console.log(JSON.stringify({ ok: true, ...res, daemonRunning }, null, 2));
    } else {
      console.log(`[AUTOSTART INSTALLED] ${res.detail}`);
      if (daemonRunning !== undefined) {
        console.log(`  Bridge Daemon : ${daemonRunning ? `online on 127.0.0.1:${res.port}` : "will start on next OS login / Harness start"}`);
      }
    }
    return;
  }

  if (sub === "uninstall") {
    const res = await uninstallBridgeAutostart();
    if (values.json) {
      console.log(JSON.stringify({ ok: true, ...res }, null, 2));
    } else {
      console.log(`[AUTOSTART UNINSTALL] ${res.detail}`);
    }
    return;
  }

  throw new Error(
    `Unknown autostart subcommand "${sub}". Expected: install, uninstall, status.`,
  );
}

async function cmdDoctor(rest: string[]): Promise<void> {
  const { values } = parseArgs({
    args: rest,
    options: {
      json: { type: "boolean", default: false },
      "bridge-dir": { type: "string" },
      port: { type: "string" },
      "wait-ext": { type: "string" },
      "no-auto-start": { type: "boolean", default: false },
    },
  });
  const waitExtSec = values["wait-ext"] ? Number.parseInt(values["wait-ext"], 10) : 0;
  const report = await runDoctor({
    bridgeDir: values["bridge-dir"],
    port: parsePortFlag(values.port),
    autoStartDaemon: !values["no-auto-start"],
    waitExtMs: Number.isFinite(waitExtSec) && waitExtSec > 0 ? Math.min(waitExtSec, 45) * 1000 : 0,
  });
  if (values.json) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    console.log(formatDoctorReport(report));
  }
  if (!report.ok) {
    process.exitCode = 1;
  }
}

async function cmdChats(rest: string[]): Promise<void> {
  const { values, positionals } = parseArgs({
    args: rest,
    allowPositionals: true,
    options: {
      query: { type: "string", short: "q" },
      limit: { type: "string", short: "l" },
      turns: { type: "string", short: "t" },
      thoughts: { type: "boolean", default: false },
      save: { type: "string", short: "s" },
      port: { type: "string" },
      "bridge-dir": { type: "string" },
      json: { type: "boolean", default: false },
    },
  });
  const sub = (positionals[0] ?? "list").trim().toLowerCase();
  const client = new BridgeClient({
    bridgeDir: values["bridge-dir"],
    port: parsePortFlag(values.port),
  });
  try {
    const caps = await client.probeCapabilities({ forceRefresh: true });
    if (caps.reachable && !caps.extensionConnected) {
      await client.waitForExtensionConnected(12_000);
    }

    if (sub === "list") {
      const limit = values.limit ? Number.parseInt(values.limit, 10) : 20;
      const conversations = await client.listConversations({
        limit: Number.isFinite(limit) && limit > 0 ? limit : 20,
        query: values.query,
      });
      if (values.json) {
        console.log(JSON.stringify({ ok: true, count: conversations.length, conversations }, null, 2));
        return;
      }
      if (conversations.length === 0) {
        console.log("No matching Gemini Web conversations found.");
        return;
      }
      console.log(`Found ${conversations.length} Gemini Web conversation(s):`);
      for (const c of conversations) {
        const pin = c.pinned ? "[PIN] " : "";
        console.log(`  - ${c.id}  |  ${pin}${c.title}`);
      }
      return;
    }

    if (sub === "read") {
      const target = positionals[1];
      if (!target) {
        throw new Error("Usage: guh chats read <conversationIdOrUrl> [--turns <N>] [--thoughts] [--save <path>] [--json]");
      }
      const lastNTurns = values.turns ? Number.parseInt(values.turns, 10) : 5;
      const detail = await client.getConversation({
        conversationId: target,
        lastNTurns: Number.isFinite(lastNTurns) && lastNTurns > 0 ? lastNTurns : 5,
        includeThoughts: values.thoughts,
      });
      if (!detail.ok) {
        throw new Error(detail.error ?? "Failed to read Gemini Web conversation.");
      }

      if (values.save?.trim()) {
        const savePath = path.resolve(values.save.trim());
        const sensitive = isSensitivePath(savePath);
        if (sensitive.blocked) {
          throw new Error(`Refusing sensitive output path "${values.save}": ${sensitive.reason}`);
        }
        const mdLines = [
          `# ${detail.title || detail.conversationId || "Gemini Conversation"}`,
          "",
          `- Conversation ID: ${detail.conversationId ?? ""}`,
          `- URL: ${detail.url}`,
          "",
        ];
        for (const t of detail.turns) {
          mdLines.push(`## Turn ${t.index + 1}`, "", "### User", "", t.userText, "", "### Gemini", "", t.assistantMarkdown, "");
        }
        await fs.mkdir(path.dirname(savePath), { recursive: true });
        await fs.writeFile(savePath, mdLines.join("\n"), "utf8");
        if (!values.json) {
          console.log(`Saved transcript to ${savePath}`);
        }
      }

      if (values.json) {
        console.log(JSON.stringify(detail, null, 2));
        return;
      }

      console.log(`Conversation: ${detail.title || detail.conversationId} (${detail.url})`);
      console.log(`Turns returned: ${detail.turns.length}`);
      for (const t of detail.turns) {
        console.log("");
        console.log(`--- Turn ${t.index + 1} ---`);
        if (t.userText) console.log(`[User] ${t.userText.slice(0, 400)}`);
        console.log(`[Gemini] ${t.assistantMarkdown.slice(0, 1200)}${t.assistantMarkdown.length > 1200 ? "\n... (truncated; pass --save <file> or --json for full output)" : ""}`);
      }
      return;
    }

    throw new Error(`Unknown chats subcommand "${sub}". Expected: list, read.`);
  } finally {
    client.dispose();
  }
}

async function cmdImage(rest: string[]): Promise<void> {
  const { values, positionals } = parseArgs({
    args: rest,
    allowPositionals: true,
    options: {
      out: { type: "string", short: "o" },
      ref: { type: "string", multiple: true },
      model: { type: "string", short: "m" },
      "auth-user": { type: "string" },
      port: { type: "string" },
      "bridge-dir": { type: "string" },
      json: { type: "boolean", default: false },
    },
  });

  const prompt = positionals.join(" ").trim();
  if (!prompt) {
    throw new Error('Usage: guh image "<prompt>" [--out <dir>] [--ref <imgPath> ...] [--model <name>] [--auth-user <N>] [--json]');
  }

  const outDir = path.resolve(values.out?.trim() || process.cwd());
  await fs.mkdir(outDir, { recursive: true });

  const resolvedRefs: string[] = [];
  for (const rawRef of values.ref ?? []) {
    const refPath = path.resolve(rawRef);
    const sensitive = isSensitivePath(refPath);
    if (sensitive.blocked) {
      throw new Error(`Refusing sensitive reference file "${rawRef}": ${sensitive.reason}`);
    }
    const st = await fs.stat(refPath).catch(() => null);
    if (!st || !st.isFile()) {
      throw new Error(`Reference image not found: "${refPath}"`);
    }
    resolvedRefs.push(refPath);
  }

  const client = new BridgeClient({
    bridgeDir: values["bridge-dir"],
    port: parsePortFlag(values.port),
  });
  try {
    const caps = await client.probeCapabilities({ forceRefresh: true });
    if (caps.reachable && !caps.extensionConnected) {
      await client.waitForExtensionConnected(12_000);
    }

    const res = await client.askAndWait({
      prompt,
      feature: "create_image",
      modelOverride: values.model,
      isolation: "temporary",
      files: resolvedRefs.length > 0 ? resolvedRefs : undefined,
      downloadImagesDir: outDir,
      includeImagesInline: false,
      authUser: values["auth-user"],
      timeoutMs: 240_000,
    });

    if (!res.ok) {
      throw new Error(res.error ?? `Gemini Web image generation failed (status=${res.status}).`);
    }
    const savedImages = res.savedImages ?? [];
    const failedImages = res.failedImages ?? [];
    if (savedImages.length === 0) {
      throw new Error(
        `Gemini Web finished without saving any image file to "${outDir}".` +
          (failedImages.length > 0 ? ` Failures: ${JSON.stringify(failedImages)}` : ""),
      );
    }

    if (values.json) {
      console.log(
        JSON.stringify(
          {
            ok: true,
            outputDir: outDir,
            savedImages,
            ...(failedImages.length > 0 ? { failedImages } : {}),
            ...(res.markdown ? { caption: res.markdown } : {}),
            reportedModel: res.reportedModel,
            durationMs: res.durationMs,
          },
          null,
          2,
        ),
      );
      return;
    }

    console.log(`Generated ${savedImages.length} image(s) via Gemini Web (${Math.round(res.durationMs / 1000)}s):`);
    for (const img of savedImages) {
      const dims = img.width && img.height ? ` ${img.width}x${img.height}` : "";
      console.log(`  - ${img.path} (${img.mimeType}${dims}, ${img.bytes} bytes)`);
    }
    if (failedImages.length > 0) {
      console.log(`  Failed downloads: ${failedImages.length}`);
    }
  } finally {
    client.dispose();
  }
}

async function cmdNotebooks(rest: string[]): Promise<void> {
  const { values, positionals } = parseArgs({
    args: rest,
    allowPositionals: true,
    options: {
      "auth-user": { type: "string" },
      port: { type: "string" },
      "bridge-dir": { type: "string" },
      "replace-prefix": { type: "string" },
      "no-wait": { type: "boolean", default: false },
      json: { type: "boolean", default: false },
    },
  });
  const sub = positionals[0] ?? "list";
  const client = new BridgeClient({
    bridgeDir: values["bridge-dir"],
    port: parsePortFlag(values.port),
  });
  try {
    const caps = await client.probeCapabilities({ forceRefresh: true });
    if (caps.reachable && !caps.extensionConnected) {
      await client.waitForExtensionConnected(12_000);
    }

    if (sub === "list") {
      const notebooks = await client.listNotebooks(values["auth-user"]);
      if (values.json) {
        console.log(JSON.stringify({ ok: true, count: notebooks.length, notebooks }, null, 2));
        return;
      }
      if (notebooks.length === 0) {
        console.log("No NotebookLM notebooks found for this Google account.");
        return;
      }
      console.log(`Found ${notebooks.length} NotebookLM notebook(s):`);
      for (const nb of notebooks) {
        const sourcesInfo = typeof nb.sourceCount === "number" ? ` (${nb.sourceCount} sources)` : "";
        console.log(`  - ${nb.id}  |  ${nb.displayName}${sourcesInfo}`);
      }
      console.log("");
      console.log('Bind to a workspace with: guh init . --name "<ProjectName>" --notebook <id>');
      return;
    }

    if (sub === "create") {
      const title = positionals.slice(1).join(" ").trim();
      if (!title) throw new Error('Usage: guh notebooks create "<title>"');
      const created = await client.createNotebook(title, values["auth-user"]);
      if (values.json) {
        console.log(JSON.stringify({ ok: true, ...created }, null, 2));
      } else {
        console.log(`Created NotebookLM notebook: ${created.title}`);
        console.log(`  ID : ${created.notebookId}`);
      }
      return;
    }

    if (sub === "sources") {
      const notebookId = positionals[1];
      if (!notebookId) throw new Error("Usage: guh notebooks sources <notebookId>");
      const res = await client.listNotebookSources(notebookId, values["auth-user"]);
      if (values.json) {
        console.log(JSON.stringify({ ok: true, ...res }, null, 2));
      } else {
        console.log(`Notebook "${res.title || res.notebookId}" (${res.sources.length} source(s)):`);
        for (const s of res.sources) {
          console.log(`  - ${s.id}  |  ${s.title}  [status=${s.status}]`);
        }
      }
      return;
    }

    if (sub === "upload") {
      const notebookId = positionals[1];
      const filePath = positionals[2];
      if (!notebookId || !filePath) {
        throw new Error("Usage: guh notebooks upload <notebookId> <filePath> [--replace-prefix <prefix>]");
      }
      const res = await client.uploadNotebookSource({
        notebookId,
        filePath,
        waitReady: !values["no-wait"],
        replaceTitlePrefix: values["replace-prefix"],
        authUser: values["auth-user"],
      });
      if (values.json) {
        console.log(JSON.stringify(res, null, 2));
      } else {
        console.log(`Uploaded "${res.title}" -> ${res.notebookId}`);
        console.log(`  Source ID : ${res.sourceId}`);
        console.log(`  Ready     : ${res.ready} (status=${res.status}, bytes=${res.bytes})`);
        if (res.replacedSourceIds.length > 0) {
          console.log(`  Replaced  : ${res.replacedSourceIds.join(", ")}`);
        }
      }
      return;
    }

    if (sub === "delete-notebook") {
      const notebookId = positionals[1];
      if (!notebookId) throw new Error("Usage: guh notebooks delete-notebook <notebookId>");
      await client.deleteNotebook(notebookId, values["auth-user"]);
      if (values.json) {
        console.log(JSON.stringify({ ok: true, deleted: true, notebookId }, null, 2));
      } else {
        console.log(`Deleted NotebookLM notebook: ${notebookId}`);
      }
      return;
    }

    throw new Error(
      `Unknown notebooks subcommand "${sub}". Expected: list, create, sources, upload, delete-notebook.`,
    );
  } finally {
    client.dispose();
  }
}

async function cmdInit(rest: string[]): Promise<void> {
  const { values, positionals } = parseArgs({
    args: rest,
    allowPositionals: true,
    options: {
      name: { type: "string", short: "n" },
      notebook: { type: "string" },
      "create-notebook": { type: "boolean", default: false },
      "auth-user": { type: "string" },
    },
  });
  const workspaceRoot = path.resolve(positionals[0] ?? process.cwd());
  let notebookId = values.notebook;
  let createdNotebookTitle: string | undefined;

  if (!notebookId && values["create-notebook"]) {
    const projectName = values.name?.trim() || path.basename(workspaceRoot) || "project";
    const client = new BridgeClient();
    try {
      const caps = await client.probeCapabilities({ forceRefresh: true });
      if (caps.reachable && !caps.extensionConnected) {
        await client.waitForExtensionConnected(12_000);
      }
      const created = await client.createNotebook(projectName, values["auth-user"]);
      notebookId = created.notebookId;
      createdNotebookTitle = created.title;
    } finally {
      client.dispose();
    }
  }

  const res = await initCollabWorkspace({
    workspaceRoot,
    projectName: values.name,
    notebookId,
    authUser: values["auth-user"],
  });

  if (createdNotebookTitle && notebookId) {
    const client = new BridgeClient();
    try {
      const { knowledgeBasePath } = getCollabPaths(workspaceRoot);
      const prefix = buildMilestoneSnapshotPrefix(res.config.projectName);
      const uploaded = await client.uploadNotebookSource({
        notebookId,
        filePath: knowledgeBasePath,
        filename: `${prefix}m000-initial.md`,
        waitReady: true,
        authUser: values["auth-user"],
      });
      console.log(`Auto-created NotebookLM "${createdNotebookTitle}" & uploaded initial baseline (sourceId=${uploaded.sourceId}).`);
    } finally {
      client.dispose();
    }
  }

  console.log(
    res.alreadyInitialized
      ? `Updated long-term .collab workspace at ${res.workspaceRoot}`
      : `Initialized long-term .collab workspace at ${res.workspaceRoot}`,
  );
  console.log(`  Project     : ${res.config.projectName}`);
  console.log(`  Session Key : ${res.config.sessionKey}`);
  console.log(
    `  Notebooks   : ${res.config.notebookIds.length > 0 ? res.config.notebookIds.join(", ") : "(none bound)"}`,
  );
  if (res.createdFiles.length > 0) {
    console.log("  Created     :");
    for (const f of res.createdFiles) console.log(`    - ${f}`);
  }
  if (res.gitignoreUpdated) {
    console.log("  .gitignore  : added .collab/tmp/");
  }
}

async function cmdMilestone(rest: string[]): Promise<void> {
  const { values, positionals } = parseArgs({
    args: rest,
    allowPositionals: true,
    options: {
      title: { type: "string", short: "t" },
      "no-sync": { type: "boolean", default: false },
    },
  });
  const title = values.title?.trim();
  if (!title) {
    throw new Error('Missing required --title "<milestone title>".');
  }
  const workspaceRoot = path.resolve(positionals[0] ?? process.cwd());
  const existingCfg = await readCollabConfig(workspaceRoot);
  let res = await runMemoryMilestone({
    workspaceRoot,
    milestoneTitle: title,
  });

  if (!values["no-sync"] && res.notebookIds.length > 0) {
    const client = new BridgeClient();
    try {
      res = await syncMilestoneToNotebooks(client, res, existingCfg?.authUser);
    } finally {
      client.dispose();
    }
  }

  console.log(`Archived Milestone: ${res.milestoneTitle}`);
  console.log(`  Entries Archived : ${res.archivedEntryCount}`);
  console.log(`  Knowledge Base   : ${res.knowledgeBasePath}`);
  console.log(`  Notebook Snapshot: ${res.snapshotPath}`);
  console.log(`  Session Rotated  : ${res.previousSessionKey} -> ${res.newSessionKey}`);
  console.log(`  Notebook Sync    : ${res.notebookSyncStatus}`);
  console.log("");
  console.log(res.notebookSyncInstructions);
}

async function main(): Promise<void> {
  const argv = process.argv.slice(2);
  const cmd = argv[0];

  if (!cmd || cmd === "-h" || cmd === "--help" || cmd === "help") {
    printHelp();
    return;
  }
  if (cmd === "-v" || cmd === "--version") {
    console.log(await readPackageVersion());
    return;
  }

  const rest = argv.slice(1);
  switch (cmd) {
    case "install":
      await cmdInstall(rest);
      break;
    case "uninstall":
      await cmdUninstall(rest);
      break;
    case "bridge-setup":
      await cmdBridgeSetup(rest);
      break;
    case "autostart":
      await cmdAutostart(rest);
      break;
    case "doctor":
      await cmdDoctor(rest);
      break;
    case "chats":
      await cmdChats(rest);
      break;
    case "image":
      await cmdImage(rest);
      break;
    case "notebooks":
      await cmdNotebooks(rest);
      break;
    case "init":
      await cmdInit(rest);
      break;
    case "milestone":
      await cmdMilestone(rest);
      break;
    case "mcp":
      await runGuhMcpStdioServer();
      break;
    default:
      throw new Error(`Unknown command "${cmd}". Run \`guh --help\` for usage.`);
  }
}

main().catch((err) => {
  console.error(`[guh] Error: ${err instanceof Error ? err.message : String(err)}`);
  process.exit(1);
});
