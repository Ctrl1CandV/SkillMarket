import fs from "node:fs/promises";
import path from "node:path";
import { inspectAntigravity } from "../adapters/antigravity.js";
import { inspectClaudeCode } from "../adapters/claude-code.js";
import { inspectCursor } from "../adapters/cursor.js";
import { inspectPi } from "../adapters/pi.js";
import { fileExists, resolvePackageRoot } from "../adapters/utils.js";
import { inspectBridgeAutostart } from "../transport/autostart.js";
import {
  BridgeClient,
  getDefaultBridgeConfigPath,
  locateBridgeInstallation,
} from "../transport/bridge-client.js";
import { isNotebookLmAddonInstalled } from "../transport/bridge-patch.js";
import { mapTierToBridgeModel } from "../transport/schema-mapper.js";
import type { DoctorCheckItem, DoctorReport } from "../types.js";

export interface RunDoctorOptions {
  bridgeDir?: string;
  port?: number;
  homeDir?: string;
  autoStartDaemon?: boolean;
  waitExtMs?: number;
}

export async function runDoctor(options: RunDoctorOptions = {}): Promise<DoctorReport> {
  const checks: DoctorCheckItem[] = [];

  // 1. Node.js runtime version
  const nodeMajor = Number.parseInt(process.versions.node.split(".")[0] ?? "0", 10);
  checks.push({
    id: "node",
    label: "Node.js Runtime",
    status: nodeMajor >= 20 ? "ok" : "fail",
    detail: `Node ${process.version} (${process.execPath})`,
    ...(nodeMajor < 20 ? { hint: "Upgrade to Node.js 20+ (Node 24 recommended for gemini-app-bridge)." } : {}),
  });

  // 2. Built GUH MCP entry
  const pkgRoot = resolvePackageRoot();
  const mcpEntry = path.join(pkgRoot, "dist", "mcp", "index.js");
  const mcpBuilt = await fileExists(mcpEntry);
  checks.push({
    id: "guh_build",
    label: "GUH MCP Entrypoint",
    status: mcpBuilt ? "ok" : "fail",
    detail: mcpBuilt ? mcpEntry : `Missing built file: ${mcpEntry}`,
    ...(!mcpBuilt ? { hint: "Run `npm run build` inside the gemini-web-hub directory." } : {}),
  });

  // 3. Underlying gemini-app-bridge installation
  const bridgeInstall = await locateBridgeInstallation(options.bridgeDir);
  const bridgeConfigPath = getDefaultBridgeConfigPath();
  const hasBridgeToken = await fileExists(bridgeConfigPath);
  const hasLocalExtConfig = bridgeInstall
    ? await fileExists(path.join(bridgeInstall.extensionDir, "local-config.json"))
    : false;

  if (bridgeInstall) {
    const nlmAddonReady = await isNotebookLmAddonInstalled(bridgeInstall.dir);
    checks.push({
      id: "bridge_install",
      label: "gemini-app-bridge Installation",
      status: hasBridgeToken && hasLocalExtConfig && nlmAddonReady ? "ok" : "warn",
      detail: `Found at ${bridgeInstall.dir} (bridge.json=${hasBridgeToken ? "present" : "missing"}, local-config.json=${hasLocalExtConfig ? "present" : "missing"}, nlm-mv3-addon=${nlmAddonReady ? "installed" : "not patched"})`,
      ...(!hasBridgeToken || !hasLocalExtConfig || !nlmAddonReady
        ? { hint: "Run `guh bridge-setup --patch-only` and reload the Chrome extension to enable zero-click NotebookLM auto-sync." }
        : {}),
    });
  } else {
    checks.push({
      id: "bridge_install",
      label: "gemini-app-bridge Installation",
      status: "fail",
      detail: "Not installed under ~/.gemini/bridges/gemini-app-bridge or GUH_BRIDGE_DIR.",
      hint: "Run `guh bridge-setup` to clone, build, and configure the Chrome MV3 extension bridge.",
    });
  }

  // 3b. OS login autostart status (keeps 127.0.0.1:17321 online across reboots)
  const autostart = await inspectBridgeAutostart({ homeDir: options.homeDir });
  if (autostart.supported) {
    checks.push({
      id: "bridge_autostart",
      label: "Bridge Login Autostart",
      status: autostart.installed ? "ok" : "warn",
      detail: autostart.detail,
      ...(!autostart.installed
        ? {
            hint: "Run `guh autostart install` so the local bridge daemon starts automatically at OS login (prevents Chrome extension disconnect after reboot).",
          }
        : {}),
    });
  }

  // 4. Bridge daemon & Chrome MV3 extension connectivity + Gemini Web models
  const client = new BridgeClient({
    bridgeDir: options.bridgeDir,
    port: options.port,
    autoStartDaemon: options.autoStartDaemon ?? true,
  });

  try {
    let caps = await client.probeCapabilities({ forceRefresh: true });
    if (caps.reachable && !caps.extensionConnected && (options.waitExtMs ?? 0) > 0) {
      const connected = await client.waitForExtensionConnected(options.waitExtMs);
      if (connected) {
        caps = await client.probeCapabilities({ forceRefresh: true });
      }
    }
    if (!caps.reachable) {
      checks.push({
        id: "bridge_daemon",
        label: "Bridge Loopback Daemon",
        status: "fail",
        detail: caps.error ?? `Unreachable on 127.0.0.1:${caps.daemonPort}`,
        hint: bridgeInstall
          ? "Check `guh bridge-setup` or verify port conflicts on 127.0.0.1:17321."
          : "Install bridge first with `guh bridge-setup`.",
      });
    } else {
      checks.push({
        id: "bridge_daemon",
        label: "Bridge Loopback Daemon",
        status: "ok",
        detail: `Online at http://127.0.0.1:${caps.daemonPort}/mcp (${caps.availableTools.length} tools; NotebookLM list=${caps.supportsNotebookList}, auto-upload=${caps.supportsNotebookSourceUpload})`,
        ...(!caps.supportsNotebookSourceUpload
          ? { hint: "Run `guh bridge-setup --patch-only` and restart the bridge daemon + reload Chrome extension to activate NotebookLM auto-upload." }
          : {}),
      });

      if (caps.extensionConnected && caps.zeroTabReady) {
        checks.push({
          id: "chrome_extension",
          label: "Chrome MV3 Extension & Gemini Session",
          status: caps.sessionStatus === "ready" || caps.sessionStatus === "generating" ? "ok" : "warn",
          detail: `Connected (zeroTabReady=true, sessionStatus=${caps.sessionStatus})`,
          ...(caps.sessionStatus === "needs_login" || caps.sessionStatus === "needs_human_verification"
            ? { hint: "Open https://gemini.google.com/app in Chrome and finish Google login / verification." }
            : {}),
        });

        const heliumMap = mapTierToBridgeModel("helium", caps.models);
        const neonMap = mapTierToBridgeModel("neon", caps.models);
        const carbonMap = mapTierToBridgeModel("carbon", caps.models);
        checks.push({
          id: "model_tiers",
          label: "Gemini Web Model Tiers (Helium / Neon / Carbon)",
          status: "ok",
          detail: `helium -> "${heliumMap.model}" (${heliumMap.matchedFromLiveCatalog ? `live: ${heliumMap.catalogLabel}` : "alias fallback"}), neon -> "${neonMap.model}" (${neonMap.matchedFromLiveCatalog ? `live: ${neonMap.catalogLabel}` : "alias fallback"}), carbon -> "${carbonMap.model}" (${carbonMap.matchedFromLiveCatalog ? `live: ${carbonMap.catalogLabel}` : "alias fallback"}), current="${caps.currentModel ?? "unknown"}"`,
        });
      } else {
        const extDirHint = bridgeInstall
          ? `Open Chrome -> chrome://extensions -> enable Developer Mode -> Load unpacked -> select: ${bridgeInstall.extensionDir} (then open https://gemini.google.com/app once and keep Chrome running).`
          : "Run `guh bridge-setup` first, then load its extension/ folder in chrome://extensions.";
        checks.push({
          id: "chrome_extension",
          label: "Chrome MV3 Extension & Gemini Session",
          status: "warn",
          detail: `Daemon reachable, but Chrome extension is not connected yet (sessionStatus=${caps.sessionStatus}).`,
          hint: extDirHint,
        });
      }
    }
  } finally {
    client.dispose();
  }

  // 5. Installed Harness health checks
  const agy = await inspectAntigravity({ homeDir: options.homeDir });
  checks.push({
    id: "harness_antigravity",
    label: "Harness: Antigravity",
    status: agy.registered && agy.skillExists ? "ok" : agy.registered || agy.skillExists ? "warn" : "warn",
    detail: `mcp=${agy.registered ? "registered" : "not registered"} (${agy.paths.mcpConfigPath}), skill=${agy.skillExists ? "installed" : "missing"} (${agy.paths.skillPath})`,
    ...(!agy.registered || !agy.skillExists
      ? { hint: "Run `guh install --target antigravity`." }
      : {}),
  });

  const claude = await inspectClaudeCode({ homeDir: options.homeDir });
  if (claude.configExists || claude.skillExists) {
    checks.push({
      id: "harness_claude_code",
      label: "Harness: Claude Code",
      status: claude.registered && claude.skillExists ? "ok" : "warn",
      detail: `mcp=${claude.registered ? "registered" : "not registered"} (${claude.paths.mcpConfigPath}), skill=${claude.skillExists ? "installed" : "missing"}`,
      ...(!claude.registered || !claude.skillExists
        ? { hint: "Run `guh install --target claude-code` to mount." }
        : {}),
    });
  }

  const cursor = await inspectCursor({ homeDir: options.homeDir });
  if (cursor.configExists || cursor.ruleExists || (await fileExists(path.dirname(cursor.paths.mcpConfigPath)))) {
    checks.push({
      id: "harness_cursor",
      label: "Harness: Cursor",
      status: cursor.registered && cursor.ruleExists ? "ok" : "warn",
      detail: `mcp=${cursor.registered ? "registered" : "not registered"} (${cursor.paths.mcpConfigPath}), rule=${cursor.ruleExists ? "installed" : "missing"}`,
      ...(!cursor.registered || !cursor.ruleExists
        ? { hint: "Run `guh install --target cursor` to mount." }
        : {}),
    });
  }

  const pi = await inspectPi({ homeDir: options.homeDir });
  if (pi.configExists || pi.skillExists || (await fileExists(pi.paths.agentDir))) {
    checks.push({
      id: "harness_pi",
      label: "Harness: Pi",
      status: pi.registered && pi.skillExists ? "ok" : "warn",
      detail: `mcp=${pi.registered ? "registered" : "not registered"} (${pi.paths.mcpConfigPath}), skill=${pi.skillExists ? "installed" : "missing"}`,
      ...(!pi.registered || !pi.skillExists
        ? { hint: "Run `guh install --target pi` to mount." }
        : {}),
    });
  }

  // Check if any critical check failed (not counting optional unmounted harnesses)
  const criticalFail = checks.some((c) => c.status === "fail");

  return {
    ok: !criticalFail,
    checkedAt: new Date().toISOString(),
    checks,
  };
}

export function formatDoctorReport(report: DoctorReport): string {
  const icon = (s: DoctorCheckItem["status"]) =>
    s === "ok" ? "[OK]  " : s === "warn" ? "[WARN]" : "[FAIL]";
  const lines: string[] = [
    "=== Gemini Web Hub (guh) Doctor ===",
    `Checked at: ${report.checkedAt}`,
    "",
  ];
  for (const check of report.checks) {
    lines.push(`${icon(check.status)} ${check.label}`);
    lines.push(`       ${check.detail}`);
    if (check.hint) {
      lines.push(`       -> ${check.hint}`);
    }
  }
  lines.push("");
  lines.push(
    report.ok
      ? "Overall: HEALTHY (review any [WARN] items above if Chrome extension is not paired yet)."
      : "Overall: ACTION REQUIRED (fix [FAIL] items above).",
  );
  return lines.join("\n");
}

export async function readPackageVersion(): Promise<string> {
  try {
    const pkgPath = path.join(resolvePackageRoot(), "package.json");
    const parsed = JSON.parse(await fs.readFile(pkgPath, "utf8")) as { version?: string };
    return parsed.version ?? "0.1.3";
  } catch {
    return "0.1.3";
  }
}
