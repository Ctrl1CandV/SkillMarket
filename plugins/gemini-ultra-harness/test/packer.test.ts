import { execFileSync } from "node:child_process";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { packContextBundle } from "../src/core/packer.js";
import { REDACTED_MARKER } from "../src/core/sanitizer.js";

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

describe("packer: zero-token-tax local bundler", () => {
  it("packs line-numbered files, filters sensitive/binary/lockfiles, and redacts secrets in source and git diff", async () => {
    const repo = await makeTempDir("guh-packer-");
    execFileSync("git", ["init"], { cwd: repo, stdio: "ignore" });
    execFileSync("git", ["config", "user.email", "test@example.com"], { cwd: repo, stdio: "ignore" });
    execFileSync("git", ["config", "user.name", "Test User"], { cwd: repo, stdio: "ignore" });

    await fs.mkdir(path.join(repo, "src"), { recursive: true });
    await fs.mkdir(path.join(repo, "node_modules", "dep"), { recursive: true });

    await fs.writeFile(
      path.join(repo, "src", "app.ts"),
      "export function greet(name: string) {\n  return `hello ${name}`;\n}\n",
      "utf8",
    );
    await fs.writeFile(path.join(repo, "package-lock.json"), '{"lockfileVersion": 3}\n', "utf8");
    await fs.writeFile(path.join(repo, "node_modules", "dep", "index.js"), "module.exports = 1;\n", "utf8");

    execFileSync("git", ["add", "src/app.ts", "package-lock.json"], { cwd: repo, stdio: "ignore" });
    execFileSync("git", ["commit", "-m", "init"], { cwd: repo, stdio: "ignore" });

    // Introduce uncommitted changes with an embedded secret + giant lockfile modification + .env + binary file
    await fs.writeFile(
      path.join(repo, "src", "app.ts"),
      [
        'const key = "AIzaSyB999888777666555444333222111000abcd";',
        "export function greet(name: string) {",
        "  return `hi ${name} (${key})`;",
        "}",
      ].join("\n") + "\n",
      "utf8",
    );
    await fs.writeFile(
      path.join(repo, "package-lock.json"),
      '{"lockfileVersion": 3, "huge": true}\n',
      "utf8",
    );
    await fs.writeFile(path.join(repo, ".env"), "TOP_SECRET=do_not_leak_me_123456\n", "utf8");
    await fs.writeFile(path.join(repo, "blob.dat"), Buffer.from([0x00, 0x01, 0x02, 0xff, 0x00]));

    const bundle = await packContextBundle({
      workspaceRoot: repo,
      mode: "long-term",
      activeMemoryText: "### 2027-01-02\nDecision: keep transport decoupled.",
      files: ["src/app.ts", ".env", "blob.dat", "does-not-exist.ts"],
      includeGitDiff: true,
      extraContext: "Error: Auth failed with token ghp_1234567890abcdefghijklmnopqrstuvwxyz1234",
    });

    expect(bundle.activeMemoryIncluded).toBe(true);
    expect(bundle.bundleText).toContain("[PROJECT ACTIVE MEMORY - INCREMENTAL DELTA]");
    expect(bundle.bundleText).toContain("Decision: keep transport decoupled.");

    // Tree excludes node_modules and flags .env
    expect(bundle.treeText).not.toContain("node_modules");
    expect(bundle.treeText).toContain(".env [excluded: sensitive]");

    // Included files are line-numbered and redacted
    expect(bundle.includedFiles.map((f) => f.relativePath)).toEqual(["src/app.ts"]);
    expect(bundle.bundleText).toContain("   1 | const key = ");
    expect(bundle.bundleText).toContain(REDACTED_MARKER);
    expect(bundle.bundleText).not.toContain("AIzaSyB999888777");
    expect(bundle.bundleText).not.toContain("do_not_leak_me_123456");
    expect(bundle.bundleText).not.toContain("ghp_1234567890");

    // Skipped files tracked transparently
    expect(bundle.skippedFiles.length).toBe(3);
    expect(bundle.skippedFiles.some((s) => s.requestedPath === ".env" && s.reason.includes("DLP"))).toBe(true);
    expect(bundle.skippedFiles.some((s) => s.requestedPath === "blob.dat" && s.reason.includes("binary"))).toBe(true);
    expect(bundle.skippedFiles.some((s) => s.requestedPath === "does-not-exist.ts")).toBe(true);

    // Git diff present, lockfile excluded & reported
    expect(bundle.gitDiff?.available).toBe(true);
    expect(bundle.gitDiff?.skippedLockfiles).toContain("package-lock.json");
    expect(bundle.gitDiff?.diffText).toContain("src/app.ts");
    expect(bundle.gitDiff?.diffText).not.toContain("huge");
  });

  it("rejects non-existent workspaceRoot upfront before wasting external calls", async () => {
    const missing = path.join(os.tmpdir(), `guh-definitely-missing-${Date.now()}`);
    await expect(
      packContextBundle({ workspaceRoot: missing, mode: "ephemeral" }),
    ).rejects.toThrow(/does not exist/i);
  });
});
