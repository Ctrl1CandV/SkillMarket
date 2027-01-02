import { spawn } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";
import {
  DEFAULT_BRIDGE_PORT,
  getDefaultBridgeConfigPath,
  getDefaultBridgeDir,
} from "./bridge-client.js";
import { installBridgeAutostart } from "./autostart.js";
import { applyNotebookLmBridgeAddon } from "./bridge-patch.js";

export const BRIDGE_REPO_URL = "https://github.com/nariahlamb/gemini-app-bridge.git";

export interface BridgeSetupOptions {
  targetDir?: string;
  port?: number;
  authUser?: string;
  accountTier?: "ultra" | "auto" | "pro";
  updateIfExists?: boolean;
  patchOnly?: boolean;
  installAutostart?: boolean;
  onLog?: (line: string) => void;
}

export interface BridgeSetupResult {
  bridgeDir: string;
  extensionDir: string;
  bridgeConfigPath: string;
  localConfigPath: string;
  port: number;
  cloned: boolean;
  notebookLmAddonApplied: boolean;
  autostartInstalled: boolean;
  autostartEntryPath?: string;
}

function runCommand(
  command: string,
  args: string[],
  options: { cwd?: string; env?: NodeJS.ProcessEnv; onLog?: (line: string) => void },
): Promise<void> {
  return new Promise((resolve, reject) => {
    const isWindowsCmd = process.platform === "win32" && (command === "npm" || command === "npx");
    const execCmd = isWindowsCmd ? "cmd.exe" : command;
    const execArgs = isWindowsCmd ? ["/d", "/s", "/c", command, ...args] : args;

    const child = spawn(execCmd, execArgs, {
      cwd: options.cwd,
      env: options.env ?? process.env,
      windowsHide: true,
      stdio: ["ignore", "pipe", "pipe"],
    });

    let stderrTail = "";
    child.stdout?.on("data", (chunk: Buffer) => {
      const text = chunk.toString("utf8");
      if (options.onLog) {
        for (const line of text.split(/\r?\n/)) {
          if (line.trim()) options.onLog(line);
        }
      }
    });
    child.stderr?.on("data", (chunk: Buffer) => {
      const text = chunk.toString("utf8");
      stderrTail = (stderrTail + text).slice(-4000);
      if (options.onLog) {
        for (const line of text.split(/\r?\n/)) {
          if (line.trim()) options.onLog(line);
        }
      }
    });
    child.once("error", reject);
    child.once("close", (code) => {
      if (code === 0) {
        resolve();
      } else {
        reject(
          new Error(
            `Command failed (${command} ${args.join(" ")}) with exit code ${code ?? "null"}.\n${stderrTail}`,
          ),
        );
      }
    });
  });
}

async function pathExists(p: string): Promise<boolean> {
  try {
    await fs.access(p);
    return true;
  } catch {
    return false;
  }
}

export async function setupGeminiAppBridge(
  options: BridgeSetupOptions = {},
): Promise<BridgeSetupResult> {
  const log = options.onLog ?? (() => {});
  const bridgeDir = path.resolve(options.targetDir ?? getDefaultBridgeDir());
  const port = options.port ?? DEFAULT_BRIDGE_PORT;
  const bridgeConfigPath = getDefaultBridgeConfigPath();
  const extensionDir = path.join(bridgeDir, "extension");
  const localConfigPath = path.join(extensionDir, "local-config.json");

  let cloned = false;
  const pkgPath = path.join(bridgeDir, "package.json");

  if (!(await pathExists(pkgPath))) {
    await fs.mkdir(path.dirname(bridgeDir), { recursive: true });
    log(`Cloning ${BRIDGE_REPO_URL} into ${bridgeDir}...`);
    await runCommand("git", ["clone", "--depth", "1", BRIDGE_REPO_URL, bridgeDir], {
      onLog: log,
    });
    cloned = true;
  } else if (options.updateIfExists) {
    log(`Updating existing gemini-app-bridge at ${bridgeDir}...`);
    await runCommand("git", ["pull", "--ff-only"], { cwd: bridgeDir, onLog: log });
  } else {
    log(`Found existing gemini-app-bridge at ${bridgeDir}.`);
  }

  const hasNodeModules = await pathExists(path.join(bridgeDir, "node_modules"));
  if (!options.patchOnly || !hasNodeModules) {
    const lockExists = await pathExists(path.join(bridgeDir, "package-lock.json"));
    log(`Installing dependencies (${lockExists ? "npm ci" : "npm install"})...`);
    await runCommand("npm", [lockExists ? "ci" : "install"], {
      cwd: bridgeDir,
      onLog: log,
    });
  } else {
    log("Skipping npm install (--patch-only with existing node_modules).");
  }

  log("Applying GUH MV3 NotebookLM auto-sync addon...");
  await applyNotebookLmBridgeAddon(bridgeDir, log);

  log("Building gemini-app-bridge (with GUH NotebookLM addon)...");
  await runCommand("npm", ["run", "build"], {
    cwd: bridgeDir,
    onLog: log,
  });

  log(`Running bridge setup (port=${port})...`);
  const setupEnv: NodeJS.ProcessEnv = {
    ...process.env,
    GEMINI_EXTENSION_PORT: String(port),
    ...(options.authUser ? { GEMINI_AUTH_USER: options.authUser } : {}),
  };
  await runCommand(process.execPath, [path.join(bridgeDir, "scripts", "setup.mjs")], {
    cwd: bridgeDir,
    env: setupEnv,
    onLog: log,
  });

  // Ensure Ultra accountTier is persisted in extension/local-config.json so Carbon is not downgraded to Neon
  const accountTier = options.accountTier ?? "ultra";
  try {
    const rawLocal = await fs.readFile(localConfigPath, "utf8");
    const parsed = JSON.parse(rawLocal) as Record<string, unknown>;
    parsed.accountTier = accountTier;
    await fs.writeFile(localConfigPath, JSON.stringify(parsed, null, 2) + "\n", {
      encoding: "utf8",
      mode: 0o600,
    });
    log(`Configured extension accountTier="${accountTier}" in ${localConfigPath}`);
  } catch {
    // Non-fatal if local-config.json was not written
  }

  let autostartInstalled = false;
  let autostartEntryPath: string | undefined;
  if (options.installAutostart !== false) {
    try {
      const autoRes = await installBridgeAutostart({ bridgeDir, port });
      autostartInstalled = autoRes.installed;
      autostartEntryPath = autoRes.entryPath;
      log(`Configured OS login autostart: ${autoRes.detail}`);
    } catch (err) {
      log(
        `Warning: could not install login autostart automatically (${err instanceof Error ? err.message : String(err)}). You can retry later with \`guh autostart install\`.`,
      );
    }
  }

  return {
    bridgeDir,
    extensionDir,
    bridgeConfigPath,
    localConfigPath,
    port,
    cloned,
    notebookLmAddonApplied: true,
    autostartInstalled,
    autostartEntryPath,
  };
}
