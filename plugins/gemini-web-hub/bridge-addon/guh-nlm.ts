import fs from "node:fs/promises";
import path from "node:path";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import type { ExtensionDriver } from "../drivers/extension-driver.js";
import type { GeminiDriver } from "../drivers/types.js";
import { errorToolResult, okToolResult } from "./helpers.js";

const MAX_LOCAL_UPLOAD_BYTES = 10 * 1024 * 1024;
const ALLOWED_UPLOAD_EXTS = new Set([".md", ".txt", ".pdf", ".docx", ".csv", ".pptx", ".epub"]);

function getExtensionBridge(driver: GeminiDriver) {
  const maybe = driver as Partial<ExtensionDriver>;
  if (driver.connectionMode !== "extension" || typeof maybe.getBridge !== "function") {
    throw new Error("NotebookLM source management requires the Chrome MV3 extension driver.");
  }
  return maybe.getBridge();
}

export function registerGuhNlmTools(server: McpServer, driver: GeminiDriver): void {
  server.registerTool(
    "gemini_nlm_create_notebook",
    {
      title: "Create NotebookLM Notebook",
      description:
        "Create a new NotebookLM notebook zero-tab via Chrome MV3 same-origin RPC (CCqFvf).",
      inputSchema: {
        title: z.string().min(1).max(160).describe("Notebook title."),
        authUser: z.string().regex(/^\d+$/).optional().describe("Optional Google account slot."),
      },
    },
    async ({ title, authUser }) => {
      try {
        const bridge = getExtensionBridge(driver);
        const res = await bridge.callRpc<Record<string, unknown>>(
          "guh_nlm_create_notebook",
          { title, authUser: authUser ?? driver.config.authUser },
          30_000,
        );
        return okToolResult(res);
      } catch (err) {
        return errorToolResult(err instanceof Error ? err.message : String(err));
      }
    },
  );

  server.registerTool(
    "gemini_nlm_delete_notebook",
    {
      title: "Delete NotebookLM Notebook",
      description:
        "Permanently delete a NotebookLM notebook via Chrome MV3 same-origin RPC (WWINqb).",
      inputSchema: {
        notebookId: z.string().min(1).describe("Notebook ID (with or without notebooks/ prefix)."),
        authUser: z.string().regex(/^\d+$/).optional().describe("Optional Google account slot."),
      },
    },
    async ({ notebookId, authUser }) => {
      try {
        const bridge = getExtensionBridge(driver);
        const res = await bridge.callRpc<Record<string, unknown>>(
          "guh_nlm_delete_notebook",
          { notebookId, authUser: authUser ?? driver.config.authUser },
          30_000,
        );
        return okToolResult(res);
      } catch (err) {
        return errorToolResult(err instanceof Error ? err.message : String(err));
      }
    },
  );

  server.registerTool(
    "gemini_nlm_list_sources",
    {
      title: "List NotebookLM Sources",
      description:
        "List formal Sources inside a NotebookLM notebook via Chrome MV3 same-origin RPC (rLM1Ne).",
      inputSchema: {
        notebookId: z.string().min(1).describe("Notebook ID (with or without notebooks/ prefix)."),
        authUser: z.string().regex(/^\d+$/).optional().describe("Optional Google account slot."),
      },
    },
    async ({ notebookId, authUser }) => {
      try {
        const bridge = getExtensionBridge(driver);
        const res = await bridge.callRpc<Record<string, unknown>>(
          "guh_nlm_list_sources",
          { notebookId, authUser: authUser ?? driver.config.authUser },
          30_000,
        );
        return okToolResult(res);
      } catch (err) {
        return errorToolResult(err instanceof Error ? err.message : String(err));
      }
    },
  );

  server.registerTool(
    "gemini_nlm_upload_source",
    {
      title: "Upload File Source To NotebookLM",
      description:
        "Upload a local Markdown/text/PDF file into a NotebookLM notebook as a formal Source via Chrome MV3 same-origin resumable upload (o4cbdc + /upload/_/), optionally replacing previous snapshot sources atomically after upload succeeds.",
      inputSchema: {
        notebookId: z.string().min(1).describe("Target NotebookLM notebook ID."),
        filePath: z.string().min(1).describe("Absolute path to the local file to upload."),
        filename: z.string().min(1).optional().describe("Optional override display filename in NotebookLM."),
        waitReady: z.boolean().default(true).describe("Wait until NotebookLM finishes indexing the uploaded source."),
        waitTimeoutMs: z.number().int().min(5_000).max(180_000).default(60_000).optional(),
        replaceTitlePrefix: z
          .string()
          .min(1)
          .optional()
          .describe("Optional title prefix of stale previous snapshot sources to delete AFTER the new upload succeeds."),
        replaceSourceIds: z
          .array(z.string().min(1))
          .optional()
          .describe("Optional explicit source IDs to delete AFTER the new upload succeeds."),
        authUser: z.string().regex(/^\d+$/).optional().describe("Optional Google account slot."),
      },
    },
    async (args) => {
      try {
        const resolved = path.resolve(args.filePath);
        const stat = await fs.stat(resolved);
        if (!stat.isFile()) {
          return errorToolResult(`Not a regular file: ${resolved}`);
        }
        if (stat.size === 0) {
          return errorToolResult(`Refusing to upload empty file: ${resolved}`);
        }
        if (stat.size > MAX_LOCAL_UPLOAD_BYTES) {
          return errorToolResult(`File exceeds 10 MiB limit: ${resolved}`);
        }
        const effectiveName = (args.filename?.trim() || path.basename(resolved)).replace(/[\\/]/g, "_");
        const ext = path.extname(effectiveName).toLowerCase();
        if (!ALLOWED_UPLOAD_EXTS.has(ext)) {
          return errorToolResult(
            `Unsupported NotebookLM upload extension "${ext || "(none)"}". Supported: ${Array.from(ALLOWED_UPLOAD_EXTS).join(", ")}`,
          );
        }

        const buf = await fs.readFile(resolved);
        const bridge = getExtensionBridge(driver);
        const rpcTimeoutMs = (args.waitTimeoutMs ?? 60_000) + 45_000;
        const res = await bridge.callRpc<Record<string, unknown>>(
          "guh_nlm_upload_source",
          {
            notebookId: args.notebookId,
            filename: effectiveName,
            contentBase64: buf.toString("base64"),
            waitReady: args.waitReady,
            waitTimeoutMs: args.waitTimeoutMs ?? 60_000,
            replaceTitlePrefix: args.replaceTitlePrefix,
            replaceSourceIds: args.replaceSourceIds,
            authUser: args.authUser ?? driver.config.authUser,
          },
          rpcTimeoutMs,
        );
        return okToolResult(res);
      } catch (err) {
        return errorToolResult(err instanceof Error ? err.message : String(err));
      }
    },
  );

  server.registerTool(
    "gemini_nlm_delete_sources",
    {
      title: "Delete NotebookLM Sources",
      description:
        "Delete one or more sources from a NotebookLM notebook via Chrome MV3 same-origin RPC (tGMBJ).",
      inputSchema: {
        notebookId: z.string().min(1).describe("Target NotebookLM notebook ID."),
        sourceIds: z.array(z.string().min(1)).min(1).describe("Source UUIDs to delete."),
        authUser: z.string().regex(/^\d+$/).optional().describe("Optional Google account slot."),
      },
    },
    async ({ notebookId, sourceIds, authUser }) => {
      try {
        const bridge = getExtensionBridge(driver);
        const res = await bridge.callRpc<Record<string, unknown>>(
          "guh_nlm_delete_sources",
          { notebookId, sourceIds, authUser: authUser ?? driver.config.authUser },
          30_000,
        );
        return okToolResult(res);
      } catch (err) {
        return errorToolResult(err instanceof Error ? err.message : String(err));
      }
    },
  );
}
