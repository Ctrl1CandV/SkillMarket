import { spawn } from "node:child_process";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import {
  DEFAULT_BRIDGE_PORT,
  locateBridgeInstallation,
} from "./bridge-client.js";

export interface AutostartStatus {
  supported: boolean;
  platform: NodeJS.Platform;
  installed: boolean;
  entryPath: string;
  detail: string;
}

export interface AutostartOptions {
  bridgeDir?: string;
  port?: number;
  nodePath?: string;
  platform?: NodeJS.Platform;
  homeDir?: string;
  env?: NodeJS.ProcessEnv;
}

const WIN_SHORTCUT_NAME = "GeminiWebHubBridge.lnk";
const MAC_PLIST_LABEL = "com.gemini-web-hub.bridge";
const LINUX_SERVICE_NAME = "gemini-web-hub-bridge.service";

async function pathExists(p: string): Promise<boolean> {
  try {
    await fs.access(p);
    return true;
  } catch {
    return false;
  }
}

function runExec(
  command: string,
  args: string[],
  timeoutMs = 15_000,
): Promise<{ code: number | null; stdout: string; stderr: string }> {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      windowsHide: true,
      stdio: ["ignore", "pipe", "pipe"],
    });
    let stdout = "";
    let stderr = "";
    const timer = setTimeout(() => {
      child.kill();
      reject(new Error(`Command timed out after ${timeoutMs}ms: ${command}`));
    }, timeoutMs);
    child.stdout?.on("data", (d: Buffer) => (stdout += d.toString("utf8")));
    child.stderr?.on("data", (d: Buffer) => (stderr += d.toString("utf8")));
    child.once("error", (err) => {
      clearTimeout(timer);
      reject(err);
    });
    child.once("close", (code) => {
      clearTimeout(timer);
      resolve({ code, stdout, stderr });
    });
  });
}

export function getAutostartEntryPath(
  options: { platform?: NodeJS.Platform; homeDir?: string; env?: NodeJS.ProcessEnv } = {},
): string {
  const platform = options.platform ?? process.platform;
  const env = options.env ?? process.env;
  const home = path.resolve(options.homeDir ?? os.homedir());

  if (platform === "win32") {
    const appData = env.APPDATA?.trim() || path.join(home, "AppData", "Roaming");
    return path.join(
      appData,
      "Microsoft",
      "Windows",
      "Start Menu",
      "Programs",
      "Startup",
      WIN_SHORTCUT_NAME,
    );
  }
  if (platform === "darwin") {
    return path.join(home, "Library", "LaunchAgents", `${MAC_PLIST_LABEL}.plist`);
  }
  const xdgConfig = env.XDG_CONFIG_HOME?.trim() || path.join(home, ".config");
  return path.join(xdgConfig, "systemd", "user", LINUX_SERVICE_NAME);
}

function escapeXml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function escapePsSingle(raw: string): string {
  return raw.replace(/'/g, "''");
}

function quoteSystemdArg(arg: string): string {
  return /[\s"\\]/.test(arg) ? `"${arg.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"` : arg;
}

export function buildMacLaunchAgentPlist(params: {
  nodePath: string;
  distIndexPath: string;
  bridgeDir: string;
  port: number;
}): string {
  const args = [
    params.nodePath,
    params.distIndexPath,
    "--serve",
    "--extension-port",
    String(params.port),
  ];
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">',
    '<plist version="1.0">',
    "<dict>",
    "  <key>Label</key>",
    `  <string>${MAC_PLIST_LABEL}</string>`,
    "  <key>ProgramArguments</key>",
    "  <array>",
    ...args.map((a) => `    <string>${escapeXml(a)}</string>`),
    "  </array>",
    "  <key>WorkingDirectory</key>",
    `  <string>${escapeXml(params.bridgeDir)}</string>`,
    "  <key>RunAtLoad</key>",
    "  <true/>",
    "  <key>KeepAlive</key>",
    "  <true/>",
    "</dict>",
    "</plist>",
    "",
  ].join("\n");
}

export function buildLinuxSystemdUnit(params: {
  nodePath: string;
  distIndexPath: string;
  bridgeDir: string;
  port: number;
}): string {
  const execStart = [
    quoteSystemdArg(params.nodePath),
    quoteSystemdArg(params.distIndexPath),
    "--serve",
    "--extension-port",
    String(params.port),
  ].join(" ");
  return [
    "[Unit]",
    "Description=Gemini Web Hub (gemini-app-bridge loopback daemon)",
    "After=network.target",
    "",
    "[Service]",
    "Type=simple",
    `WorkingDirectory=${quoteSystemdArg(params.bridgeDir)}`,
    `ExecStart=${execStart}`,
    "Restart=on-failure",
    "RestartSec=3",
    "",
    "[Install]",
    "WantedBy=default.target",
    "",
  ].join("\n");
}

export async function inspectBridgeAutostart(
  options: { platform?: NodeJS.Platform; homeDir?: string; env?: NodeJS.ProcessEnv } = {},
): Promise<AutostartStatus> {
  const platform = options.platform ?? process.platform;
  const entryPath = getAutostartEntryPath(options);
  const supported = platform === "win32" || platform === "darwin" || platform === "linux";
  if (!supported) {
    return {
      supported: false,
      platform,
      installed: false,
      entryPath,
      detail: `Unsupported platform "${platform}" for login autostart.`,
    };
  }
  const installed = await pathExists(entryPath);
  return {
    supported: true,
    platform,
    installed,
    entryPath,
    detail: installed
      ? `Installed (${entryPath})`
      : `Not installed (${entryPath})`,
  };
}

export async function installBridgeAutostart(
  options: AutostartOptions = {},
): Promise<AutostartStatus & { port: number; bridgeDir: string }> {
  const platform = options.platform ?? process.platform;
  const env = options.env ?? process.env;
  const port = options.port ?? DEFAULT_BRIDGE_PORT;
  const nodePath = path.resolve(options.nodePath ?? process.execPath);
  const bridgeInstall = await locateBridgeInstallation(options.bridgeDir, env);
  if (!bridgeInstall) {
    throw new Error(
      "gemini-app-bridge is not installed locally. Run `guh bridge-setup` first.",
    );
  }

  const entryPath = getAutostartEntryPath(options);
  await fs.mkdir(path.dirname(entryPath), { recursive: true });

  if (platform === "win32") {
    const conhostPath = path.join(
      env.SystemRoot || "C:\\Windows",
      "System32",
      "conhost.exe",
    );
    const shortcutArgs = `--headless -- "${nodePath}" "${bridgeInstall.distIndexPath}" --serve --extension-port ${port}`;
    const psScript = [
      "$ErrorActionPreference = 'Stop'",
      "$ws = New-Object -ComObject WScript.Shell",
      `$s = $ws.CreateShortcut('${escapePsSingle(entryPath)}')`,
      `$s.TargetPath = '${escapePsSingle(conhostPath)}'`,
      `$s.Arguments = '${escapePsSingle(shortcutArgs)}'`,
      `$s.WorkingDirectory = '${escapePsSingle(bridgeInstall.dir)}'`,
      "$s.WindowStyle = 7",
      "$s.Description = 'Gemini Web Hub background loopback bridge daemon'",
      "$s.Save()",
    ].join("; ");

    const res = await runExec("powershell.exe", [
      "-NoProfile",
      "-NonInteractive",
      "-Command",
      psScript,
    ]);
    if (res.code !== 0) {
      throw new Error(
        `Failed to create Windows Startup shortcut at "${entryPath}": ${res.stderr.trim() || res.stdout.trim()}`,
      );
    }
    return {
      supported: true,
      platform,
      installed: true,
      entryPath,
      port,
      bridgeDir: bridgeInstall.dir,
      detail: `Created Windows Startup shortcut (${entryPath}) targeting headless conhost -> port ${port}.`,
    };
  }

  if (platform === "darwin") {
    const plist = buildMacLaunchAgentPlist({
      nodePath,
      distIndexPath: bridgeInstall.distIndexPath,
      bridgeDir: bridgeInstall.dir,
      port,
    });
    await fs.writeFile(entryPath, plist, "utf8");
    let launchctlNote = "";
    if (!options.platform) {
      const unload = await runExec("launchctl", ["unload", entryPath]).catch(() => null);
      void unload;
      const load = await runExec("launchctl", ["load", "-w", entryPath]).catch(() => null);
      launchctlNote = load?.code === 0 ? " (launchctl loaded)" : " (plist written; load on next login)";
    }
    return {
      supported: true,
      platform,
      installed: true,
      entryPath,
      port,
      bridgeDir: bridgeInstall.dir,
      detail: `Created macOS LaunchAgent (${entryPath})${launchctlNote}.`,
    };
  }

  if (platform === "linux") {
    const unit = buildLinuxSystemdUnit({
      nodePath,
      distIndexPath: bridgeInstall.distIndexPath,
      bridgeDir: bridgeInstall.dir,
      port,
    });
    await fs.writeFile(entryPath, unit, "utf8");
    let systemdNote = "";
    if (!options.platform) {
      await runExec("systemctl", ["--user", "daemon-reload"]).catch(() => null);
      const enable = await runExec("systemctl", [
        "--user",
        "enable",
        "--now",
        LINUX_SERVICE_NAME,
      ]).catch(() => null);
      systemdNote =
        enable?.code === 0
          ? " (systemd --user enabled & started)"
          : " (unit written; run `systemctl --user enable --now gemini-web-hub-bridge.service`)";
    }
    return {
      supported: true,
      platform,
      installed: true,
      entryPath,
      port,
      bridgeDir: bridgeInstall.dir,
      detail: `Created Linux systemd user service (${entryPath})${systemdNote}.`,
    };
  }

  throw new Error(`Login autostart is not supported on platform "${platform}".`);
}

export async function uninstallBridgeAutostart(
  options: { platform?: NodeJS.Platform; homeDir?: string; env?: NodeJS.ProcessEnv } = {},
): Promise<AutostartStatus & { removed: boolean }> {
  const platform = options.platform ?? process.platform;
  const entryPath = getAutostartEntryPath(options);
  const exists = await pathExists(entryPath);

  if (exists && !options.platform) {
    if (platform === "darwin") {
      await runExec("launchctl", ["unload", "-w", entryPath]).catch(() => null);
    } else if (platform === "linux") {
      await runExec("systemctl", ["--user", "disable", "--now", LINUX_SERVICE_NAME]).catch(
        () => null,
      );
    }
  }

  if (exists) {
    await fs.unlink(entryPath);
  }
  return {
    supported: platform === "win32" || platform === "darwin" || platform === "linux",
    platform,
    installed: false,
    removed: exists,
    entryPath,
    detail: exists
      ? `Removed login autostart entry (${entryPath}).`
      : `Login autostart entry was not present (${entryPath}).`,
  };
}
