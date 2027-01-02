import path from "node:path";
import type { BridgeClient } from "../transport/bridge-client.js";
import type { MemoryMilestoneResult, NotebookUploadResult } from "../types.js";

export async function syncMilestoneToNotebooks(
  bridge: BridgeClient,
  milestone: MemoryMilestoneResult,
  authUser?: string,
): Promise<MemoryMilestoneResult> {
  if (milestone.notebookIds.length === 0) {
    return milestone;
  }

  let caps = await bridge.probeCapabilities().catch(() => null);
  if (!caps?.reachable) {
    return milestone;
  }
  if (!caps.supportsNotebookSourceUpload) {
    return milestone;
  }
  if (!caps.extensionConnected) {
    const connected = await bridge.waitForExtensionConnected(12_000);
    if (connected) {
      caps = await bridge.probeCapabilities({ forceRefresh: true }).catch(() => caps);
    }
  }
  if (!caps?.extensionConnected) {
    return milestone;
  }

  const syncedNotebooks: NotebookUploadResult[] = [];
  const syncErrors: Array<{ notebookId: string; error: string }> = [];

  for (const notebookId of milestone.notebookIds) {
    try {
      const upload = await bridge.uploadNotebookSource({
        notebookId,
        filePath: milestone.snapshotPath,
        filename: path.basename(milestone.snapshotPath),
        waitReady: true,
        waitTimeoutMs: 90_000,
        replaceTitlePrefix: milestone.snapshotTitlePrefix,
        authUser,
      });
      syncedNotebooks.push(upload);
    } catch (err) {
      syncErrors.push({
        notebookId,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }

  if (syncErrors.length === 0 && syncedNotebooks.length === milestone.notebookIds.length) {
    const summaryLines = syncedNotebooks.map(
      (s) =>
        `- ${s.notebookId}: uploaded "${s.title}" (sourceId=${s.sourceId}, ready=${s.ready}, replaced=${s.replacedSourceIds.length} stale snapshot(s))`,
    );
    return {
      ...milestone,
      notebookSyncStatus: "synced",
      syncedNotebooks,
      notebookSyncInstructions: [
        "NotebookLM steady-state snapshot synced automatically via Chrome MV3 same-origin upload (zero manual clicks required).",
        ...summaryLines,
      ].join("\n"),
    };
  }

  if (syncedNotebooks.length > 0) {
    return {
      ...milestone,
      notebookSyncStatus: "partial",
      syncedNotebooks,
      syncErrors,
      notebookSyncInstructions: [
        `Partially synced (${syncedNotebooks.length}/${milestone.notebookIds.length} notebooks).`,
        ...syncErrors.map((e) => `- Failed ${e.notebookId}: ${e.error}`),
        `Fallback manual upload file: ${milestone.snapshotPath}`,
      ].join("\n"),
    };
  }

  return {
    ...milestone,
    notebookSyncStatus: "manual_upload_required",
    syncErrors,
    notebookSyncInstructions: [
      `Automatic NotebookLM sync failed: ${syncErrors.map((e) => `${e.notebookId}: ${e.error}`).join("; ")}`,
      `Action: In NotebookLM, click "+ Add source" -> "Upload file" and upload: ${milestone.snapshotPath}`,
    ].join("\n"),
  };
}
