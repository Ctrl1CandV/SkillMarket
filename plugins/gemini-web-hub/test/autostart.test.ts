import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  buildLinuxSystemdUnit,
  buildMacLaunchAgentPlist,
  getAutostartEntryPath,
  inspectBridgeAutostart,
  installBridgeAutostart,
  uninstallBridgeAutostart,
} from "../src/transport/autostart.js";

const tempDirs: string[] = [];

async function makeTempDir(prefix: string): Promise<string> {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

async function makeFakeBridgeDir(): Promise<string> {
  const dir = await makeTempDir("guh-fake-bridge-");
  await fs.mkdir(path.join(dir, "dist"), { recursive: true });
  await fs.mkdir(path.join(dir, "extension"), { recursive: true });
  await fs.writeFile(path.join(dir, "dist", "index.js"), "// stub\n", "utf8");
  return dir;
}

afterEach(async () => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!;
    await fs.rm(dir, { recursive: true, force: true }).catch(() => {});
  }
});

describe("autostart: cross-platform bridge login autostart", () => {
  it("generates valid macOS LaunchAgent plist and Linux systemd unit", () => {
    const plist = buildMacLaunchAgentPlist({
      nodePath: "/usr/local/bin/node",
      distIndexPath: "/Users/dev/.gemini/bridges/gemini-app-bridge/dist/index.js",
      bridgeDir: "/Users/dev/.gemini/bridges/gemini-app-bridge",
      port: 17321,
    });
    expect(plist).toContain("<string>com.gemini-web-hub.bridge</string>");
    expect(plist).toContain("<string>--serve</string>");
    expect(plist).toContain("<string>17321</string>");
    expect(plist).toContain("<key>RunAtLoad</key>");

    const unit = buildLinuxSystemdUnit({
      nodePath: "/opt/my node/bin/node",
      distIndexPath: "/home/dev/.gemini/bridges/gemini-app-bridge/dist/index.js",
      bridgeDir: "/home/dev/.gemini/bridges/gemini-app-bridge",
      port: 17325,
    });
    expect(unit).toContain('ExecStart="/opt/my node/bin/node"');
    expect(unit).toContain("--serve --extension-port 17325");
    expect(unit).toContain("Restart=on-failure");
  });

  it("installs, inspects, and uninstalls macOS & Linux autostart files in isolated temp dirs", async () => {
    const bridgeDir = await makeFakeBridgeDir();
    const home = await makeTempDir("guh-auto-home-");

    // macOS
    const macBefore = await inspectBridgeAutostart({ platform: "darwin", homeDir: home });
    expect(macBefore.installed).toBe(false);
    const macInstall = await installBridgeAutostart({
      platform: "darwin",
      homeDir: home,
      bridgeDir,
      port: 17321,
    });
    expect(macInstall.installed).toBe(true);
    expect(await fs.readFile(macInstall.entryPath, "utf8")).toContain("com.gemini-web-hub.bridge");
    expect((await inspectBridgeAutostart({ platform: "darwin", homeDir: home })).installed).toBe(true);
    const macUninstall = await uninstallBridgeAutostart({ platform: "darwin", homeDir: home });
    expect(macUninstall.removed).toBe(true);
    expect((await inspectBridgeAutostart({ platform: "darwin", homeDir: home })).installed).toBe(false);

    // Linux
    const linuxEnv = { XDG_CONFIG_HOME: path.join(home, ".xdg") };
    const linuxInstall = await installBridgeAutostart({
      platform: "linux",
      homeDir: home,
      env: linuxEnv,
      bridgeDir,
      port: 17322,
    });
    expect(linuxInstall.entryPath).toBe(
      getAutostartEntryPath({ platform: "linux", homeDir: home, env: linuxEnv }),
    );
    expect(await fs.readFile(linuxInstall.entryPath, "utf8")).toContain("--extension-port 17322");
    const linuxUninstall = await uninstallBridgeAutostart({
      platform: "linux",
      homeDir: home,
      env: linuxEnv,
    });
    expect(linuxUninstall.removed).toBe(true);
  });

  it.skipIf(process.platform !== "win32")(
    "creates and removes a real Windows Startup .lnk shortcut in an isolated temp APPDATA",
    async () => {
      const bridgeDir = await makeFakeBridgeDir();
      const fakeAppData = await makeTempDir("guh-win-appdata-");
      const env = { ...process.env, APPDATA: fakeAppData };

      const res = await installBridgeAutostart({
        bridgeDir,
        port: 17329,
        env,
      });
      expect(res.installed).toBe(true);
      expect(res.entryPath.endsWith("GeminiWebHubBridge.lnk")).toBe(true);
      const stat = await fs.stat(res.entryPath);
      expect(stat.size).toBeGreaterThan(100);

      const inspected = await inspectBridgeAutostart({ env });
      expect(inspected.installed).toBe(true);

      const removed = await uninstallBridgeAutostart({ env });
      expect(removed.removed).toBe(true);
      expect((await inspectBridgeAutostart({ env })).installed).toBe(false);
    },
  );
});
