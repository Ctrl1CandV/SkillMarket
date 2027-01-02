import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  ACTIVE_MEMORY_THRESHOLD_LINES,
  detectMemoryMode,
  extractConciseResearchSummary,
  initCollabWorkspace,
  logActiveMemory,
  normalizeNotebookId,
  readActiveMemory,
  readCollabConfig,
  resolveResearchReportPath,
  runMemoryMilestone,
  withEphemeralBundleFile,
  writeResearchReport,
} from "../src/core/memory.js";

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

describe("memory: ephemeral zero-footprint vs long-term dual-track", () => {
  it("leaves zero workspace residue in ephemeral mode and cleans temp files even on error", async () => {
    const ws = await makeTempDir("guh-ephemeral-ws-");
    await fs.writeFile(path.join(ws, "index.ts"), "export const x = 1;\n", "utf8");

    expect(await detectMemoryMode(ws)).toBe("ephemeral");

    let capturedPath = "";
    await expect(
      withEphemeralBundleFile("# bundle", "bundle.md", async (fp) => {
        capturedPath = fp;
        expect(fp.startsWith(os.tmpdir())).toBe(true);
        const content = await fs.readFile(fp, "utf8");
        expect(content).toBe("# bundle");
        throw new Error("simulated bridge error");
      }),
    ).rejects.toThrow("simulated bridge error");

    // Temp file and folder cleaned up
    await expect(fs.access(capturedPath)).rejects.toThrow();
    await expect(fs.access(path.dirname(capturedPath))).rejects.toThrow();

    // Workspace untouched
    const entries = await fs.readdir(ws);
    expect(entries).toEqual(["index.ts"]);
  });

  it("executes full long-term init -> log (>150 line threshold) -> milestone -> session rotation", async () => {
    const ws = await makeTempDir("guh-longterm-ws-");
    await fs.writeFile(path.join(ws, ".gitignore"), "node_modules/\n", "utf8");

    const init = await initCollabWorkspace({
      workspaceRoot: ws,
      projectName: "Demo Engine",
      notebookId: "nb-12345",
    });

    expect(init.alreadyInitialized).toBe(false);
    expect(init.gitignoreUpdated).toBe(true);
    expect(init.config.notebookIds).toEqual(["nb-12345"]);
    expect(init.config.sessionKey).toMatch(/^guh-demo-engine-g1$/);
    expect(await detectMemoryMode(ws)).toBe("long-term");

    const gitignore = await fs.readFile(path.join(ws, ".gitignore"), "utf8");
    expect(gitignore).toContain(".collab/tmp/");

    // Log enough entries to cross 150 lines
    let lastLog;
    for (let i = 1; i <= 35; i++) {
      lastLog = await logActiveMemory({
        workspaceRoot: ws,
        decisionSummary: `Decision #${i}:\n- Adopted invariant ${i}\n- Verified unit tests\n- Edge case ${i} covered`,
        changedFiles: [`src/mod-${i}.ts`],
      });
    }

    expect(lastLog!.lineCount).toBeGreaterThan(ACTIVE_MEMORY_THRESHOLD_LINES);
    expect(lastLog!.milestoneRecommended).toBe(true);
    expect(lastLog!.flag).toBe("MILESTONE_RECOMMENDED");

    // Run milestone archival
    const ms = await runMemoryMilestone({
      workspaceRoot: ws,
      milestoneTitle: "Phase 1 Core Complete",
    });

    expect(ms.archivedEntryCount).toBe(35);
    expect(ms.previousSessionKey).toBe("guh-demo-engine-g1");
    expect(ms.newSessionKey).toBe("guh-demo-engine-g2");
    expect(ms.notebookSyncStatus).toBe("manual_upload_required");
    expect(ms.notebookSyncInstructions).toContain("nb-12345");

    // Knowledge base and snapshot contain archived entries
    const kb = await fs.readFile(ms.knowledgeBasePath, "utf8");
    expect(kb).toContain("Milestone #1: Phase 1 Core Complete");
    expect(kb).toContain("Decision #35:");
    const snap = await fs.readFile(ms.snapshotPath, "utf8");
    expect(snap).toContain("NotebookLM Steady-State Snapshot");

    // ACTIVE_MEMORY reset compactly
    const resetActive = await readActiveMemory(ws);
    expect(resetActive.lineCount).toBeLessThan(30);
    expect(resetActive.content).toContain("guh-demo-engine-g2");

    // Config updated
    const updatedCfg = await readCollabConfig(ws);
    expect(updatedCfg?.sessionGeneration).toBe(2);
    expect(updatedCfg?.milestoneCount).toBe(1);
    expect(updatedCfg?.sessionKey).toBe("guh-demo-engine-g2");
  });

  it("saves full research report and caps returned summary to protect host context", async () => {
    const ws = await makeTempDir("guh-research-ws-");
    await initCollabWorkspace({ workspaceRoot: ws, projectName: "ResearchProj" });

    const reportPath = resolveResearchReportPath({
      workspaceRoot: ws,
      mode: "long-term",
      topic: "Node 24 Streamable HTTP MCP",
    });
    expect(reportPath).toContain(path.join(".collab", "research"));

    const longMarkdown = "# Executive Summary\n\n" + "Detailed technical finding. ".repeat(200);
    const saved = await writeResearchReport({
      reportPath,
      topic: "Node 24 Streamable HTTP MCP",
      markdown: longMarkdown,
      sources: [{ title: "MCP Spec", url: "https://modelcontextprotocol.io" }],
      model: "Carbon",
    });

    expect(saved.bytes).toBeGreaterThan(3000);
    const diskContent = await fs.readFile(saved.path, "utf8");
    expect(diskContent).toContain("https://modelcontextprotocol.io");

    const summary = extractConciseResearchSummary(longMarkdown, 1500);
    expect(summary.length).toBeLessThanOrEqual(1620);
    expect(summary).toContain("summary truncated");
  });

  it("normalizes NotebookLM URLs, bare UUIDs, and prefixed notebook IDs cleanly", () => {
    expect(
      normalizeNotebookId("https://notebook.google.com/notebook/065f556c-7218-436d-9fa5-e23720174ae6"),
    ).toBe("notebooks/065f556c-7218-436d-9fa5-e23720174ae6");
    expect(normalizeNotebookId("065f556c-7218-436d-9fa5-e23720174ae6")).toBe(
      "notebooks/065f556c-7218-436d-9fa5-e23720174ae6",
    );
    expect(normalizeNotebookId("notebooks/065f556c-7218-436d-9fa5-e23720174ae6")).toBe(
      "notebooks/065f556c-7218-436d-9fa5-e23720174ae6",
    );
  });
});
