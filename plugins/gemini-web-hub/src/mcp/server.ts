import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { buildConsultPrompt, buildDeepResearchPrompt } from "../core/contracts.js";
import {
  ACTIVE_MEMORY_THRESHOLD_LINES,
  buildMilestoneSnapshotPrefix,
  detectMemoryMode,
  extractConciseResearchSummary,
  getCollabPaths,
  initCollabWorkspace,
  logActiveMemory,
  readActiveMemory,
  readCollabConfig,
  resolveResearchReportPath,
  runMemoryMilestone,
  withCollabTempBundleFile,
  withEphemeralBundleFile,
  writeResearchReport,
} from "../core/memory.js";
import { syncMilestoneToNotebooks } from "../core/notebook-sync.js";
import { packContextBundle } from "../core/packer.js";
import { isSensitivePath } from "../core/sanitizer.js";
import { BridgeClient, type BridgeClientOptions } from "../transport/bridge-client.js";
import { chooseDeliveryMode, DEFAULT_LONG_TIMEOUT_MS } from "../transport/schema-mapper.js";
import type { BridgeProgressEvent, ConsultRole, ConsultTier } from "../types.js";

export const GUH_SERVER_NAME = "gemini-web-hub";
export const GUH_SERVER_VERSION = "0.1.2";

function okJson(payload: Record<string, unknown>) {
  return {
    content: [
      {
        type: "text" as const,
        text: JSON.stringify(payload, null, 2),
      },
    ],
  };
}

function errJson(message: string, details?: Record<string, unknown>) {
  return {
    isError: true,
    content: [
      {
        type: "text" as const,
        text: JSON.stringify({ ok: false, error: message, ...(details ?? {}) }, null, 2),
      },
    ],
  };
}

function createProgressForwarder(extra: unknown): ((ev: BridgeProgressEvent) => void) | undefined {
  const ctx = extra as
    | {
        _meta?: { progressToken?: string | number };
        sendNotification?: (notification: {
          method: string;
          params: Record<string, unknown>;
        }) => Promise<void>;
      }
    | undefined;
  const progressToken = ctx?._meta?.progressToken;
  const sendNotification = ctx?.sendNotification;
  if (progressToken === undefined || typeof sendNotification !== "function") {
    return undefined;
  }

  let step = 0;
  return (ev: BridgeProgressEvent) => {
    step += 1;
    void sendNotification({
      method: "notifications/progress",
      params: {
        progressToken,
        progress: step,
        message: `[guh:${ev.stage}] ${ev.message}`,
      },
    }).catch(() => {});
  };
}

function normalizeWorkspaceKey(workspaceRoot: string): string {
  const resolved = path.resolve(workspaceRoot);
  return process.platform === "win32" ? resolved.toLowerCase() : resolved;
}

export interface CreateGuhServerOptions {
  bridgeClient?: BridgeClient;
  bridgeOptions?: BridgeClientOptions;
}

export function createGuhMcpServer(options: CreateGuhServerOptions = {}) {
  const bridge = options.bridgeClient ?? new BridgeClient(options.bridgeOptions);
  const ownsBridge = !options.bridgeClient;
  const ephemeralSessions = new Map<string, string>();

  const getOrRotateEphemeralSessionKey = (
    workspaceRoot: string,
    forceNew: boolean,
  ): { sessionKey: string; replacedSessionKey?: string } => {
    const key = normalizeWorkspaceKey(workspaceRoot);
    const existing = ephemeralSessions.get(key);
    if (existing && !forceNew) return { sessionKey: existing };
    const hash = crypto.createHash("sha1").update(key).digest("hex").slice(0, 8);
    const nonce = crypto.randomBytes(3).toString("hex");
    const nextKey = `guh-tmp-${hash}-${nonce}`;
    ephemeralSessions.set(key, nextKey);
    return { sessionKey: nextKey, ...(existing ? { replacedSessionKey: existing } : {}) };
  };

  const server = new McpServer({
    name: GUH_SERVER_NAME,
    version: GUH_SERVER_VERSION,
  });

  // 1. guh_consult
  server.registerTool(
    "guh_consult",
    {
      title: "Consult Gemini Web (Neon / Carbon)",
      description:
        "Offload architectural design, root-cause debugging, or strict pre-commit auditing to Gemini Web (Neon or Carbon). Reads files, workspace tree, ACTIVE_MEMORY.md, and git diff directly from disk with automatic DLP secret redaction so the host harness spends zero tokens reading large codebases.",
      inputSchema: {
        tier: z
          .enum(["neon", "carbon"])
          .describe(
            "Model tier: 'neon' for agile design collision & quick pre-review; 'carbon' for deep architecture, hard debugging (after 2 failed local attempts), and strict pre-commit auditing.",
          ),
        role: z
          .enum(["architect", "debugger", "auditor", "general"])
          .default("general")
          .describe("Output contract role enforced on Gemini Web."),
        task: z
          .string()
          .min(1)
          .describe("Concise problem statement, goals, and constraints distilled by the host harness."),
        workspaceRoot: z
          .string()
          .min(1)
          .describe("Absolute path to the active project workspace root."),
        files: z
          .array(z.string().min(1))
          .optional()
          .describe(
            "Relative or absolute file/directory paths to pack locally from disk (host does not need to read file contents first).",
          ),
        includeGitDiff: z
          .boolean()
          .default(false)
          .describe("When true, locally collects `git status` and `git diff HEAD` (excluding lockfiles & secrets)."),
        extraContext: z
          .string()
          .optional()
          .describe("Optional stack trace, failing test output, or concise terminal log snippet."),
        newSession: z
          .boolean()
          .default(false)
          .describe("Default false reuses current subtask session; set true to start a clean thread."),
      },
    },
    async (args, extra) => {
      try {
        const workspaceRoot = path.resolve(args.workspaceRoot);
        const mode = await detectMemoryMode(workspaceRoot);
        const config = mode === "long-term" ? await readCollabConfig(workspaceRoot) : null;
        const activeMemory =
          mode === "long-term" ? await readActiveMemory(workspaceRoot) : null;

        const bundle = await packContextBundle({
          workspaceRoot,
          mode,
          activeMemoryText: activeMemory?.exists ? activeMemory.content : undefined,
          files: args.files,
          includeGitDiff: args.includeGitDiff,
          extraContext: args.extraContext,
        });

        const caps = await bridge.probeCapabilities().catch(() => null);
        const delivery = chooseDeliveryMode(bundle.bundleBytes, caps ?? undefined);

        let sessionKey: string;
        if (mode === "long-term" && config) {
          sessionKey = config.sessionKey;
          if (args.newSession) {
            // Clear local session mapping (preserving remote history) to guarantee fresh chat
            await bridge.deleteSession(sessionKey, false);
          }
        } else {
          const rotated = getOrRotateEphemeralSessionKey(workspaceRoot, args.newSession);
          sessionKey = rotated.sessionKey;
          if (rotated.replacedSessionKey) {
            await bridge.deleteSession(rotated.replacedSessionKey, true);
          }
        }

        const bundleSummary = [
          `files=${bundle.includedFiles.length}`,
          `skipped=${bundle.skippedFiles.length}`,
          `gitDiff=${bundle.gitDiff?.available ? "included" : args.includeGitDiff ? "unavailable" : "omitted"}`,
          `redactions=${bundle.redactions.totalRedactions}`,
          `bundleBytes=${bundle.bundleBytes}`,
        ].join(", ");

        const bundleFilename = "guh-context-bundle.md";
        const onProgress = createProgressForwarder(extra);
        const envTimeout = process.env.GUH_TIMEOUT_MS
          ? Number.parseInt(process.env.GUH_TIMEOUT_MS, 10)
          : undefined;
        const explicitTimeout =
          envTimeout && Number.isFinite(envTimeout) && envTimeout > 0
            ? Math.min(envTimeout, DEFAULT_LONG_TIMEOUT_MS)
            : undefined;

        const runDispatch = async (attachedPath?: string) => {
          const prompt = buildConsultPrompt({
            tier: args.tier as ConsultTier,
            role: args.role as ConsultRole,
            task: args.task,
            mode,
            activeMemoryIncluded: bundle.activeMemoryIncluded,
            bundleSummary,
            attachedBundleFilename: attachedPath ? path.basename(attachedPath) : undefined,
            inlineBundleText: attachedPath ? undefined : bundle.bundleText,
          });

          return bridge.askAndWait({
            prompt,
            tier: args.tier as ConsultTier,
            feature: "default",
            isolation: "session",
            sessionKey,
            notebookIds: config?.notebookIds,
            files: attachedPath ? [attachedPath] : undefined,
            authUser: config?.authUser,
            includeSources: false,
            timeoutMs: explicitTimeout,
            onProgress,
          });
        };

        const bridgeRes =
          delivery === "file_attachment"
            ? mode === "long-term"
              ? await withCollabTempBundleFile(
                  workspaceRoot,
                  bundle.bundleText,
                  bundleFilename,
                  (fp) => runDispatch(fp),
                )
              : await withEphemeralBundleFile(bundle.bundleText, bundleFilename, (fp) =>
                  runDispatch(fp),
                )
            : await runDispatch(undefined);

        if (!bridgeRes.ok) {
          return errJson(
            bridgeRes.error ?? `Gemini Web consultation ended with status "${bridgeRes.status}".`,
            {
              status: bridgeRes.status,
              actionRequired: bridgeRes.actionRequired,
              mode,
              tier: args.tier,
              role: args.role,
              packedFiles: bundle.includedFiles.map((f) => f.relativePath),
              skippedFiles: bundle.skippedFiles,
              redactionsApplied: bundle.redactions.totalRedactions,
            },
          );
        }

        const activeLines = activeMemory?.lineCount ?? 0;
        const milestoneRecommended =
          mode === "long-term" && activeLines > ACTIVE_MEMORY_THRESHOLD_LINES;

        return okJson({
          ok: true,
          mode,
          tier: args.tier,
          role: args.role,
          requestedModel: bridgeRes.requestedModel,
          reportedModel: bridgeRes.reportedModel,
          ...(bridgeRes.modelDowngraded ? { modelDowngraded: true } : {}),
          sessionKey: bridgeRes.sessionKey ?? sessionKey,
          conversationId: bridgeRes.conversationId,
          durationMs: bridgeRes.durationMs,
          contextStats: {
            delivery,
            bundleBytes: bundle.bundleBytes,
            packedFiles: bundle.includedFiles.map((f) => ({
              path: f.relativePath,
              lines: f.lineCount,
              truncated: f.truncated,
              redactions: f.redactions,
            })),
            skippedFiles: bundle.skippedFiles,
            gitDiffIncluded: Boolean(bundle.gitDiff?.available),
            skippedLockfiles: bundle.gitDiff?.skippedLockfiles ?? [],
            redactionsApplied: bundle.redactions.totalRedactions,
            activeMemoryIncluded: bundle.activeMemoryIncluded,
            activeMemoryLines: activeLines,
          },
          ...(milestoneRecommended
            ? {
                flag: "MILESTONE_RECOMMENDED",
                memoryHint: `ACTIVE_MEMORY.md has ${activeLines} lines (> ${ACTIVE_MEMORY_THRESHOLD_LINES}). Run guh_memory_milestone soon.`,
              }
            : {}),
          answer: bridgeRes.markdown,
        });
      } catch (err) {
        return errJson(err instanceof Error ? err.message : String(err));
      }
    },
  );

  // 2. guh_deep_research
  server.registerTool(
    "guh_deep_research",
    {
      title: "Run Gemini Deep Research & Archive Report",
      description:
        "Trigger Gemini Web Deep Research with automatic plan confirmation and long-running polling (up to 20 min). Writes the full cited Markdown report to disk and returns only the saved file path plus a concise <=1500-char summary to save host context.",
      inputSchema: {
        topic: z
          .string()
          .min(1)
          .describe("Research question and concrete engineering constraints."),
        workspaceRoot: z
          .string()
          .min(1)
          .describe("Absolute path to the active project workspace root."),
        contextFiles: z
          .array(z.string().min(1))
          .optional()
          .describe("Optional stack manifest files (e.g. package.json, Cargo.toml, pyproject.toml) to align versions."),
        saveToPath: z
          .string()
          .min(1)
          .optional()
          .describe("Optional custom output path (relative to workspaceRoot or absolute) for the full Markdown report."),
        tier: z
          .enum(["neon", "carbon"])
          .default("carbon")
          .describe("Model tier for Deep Research: 'carbon' (default, exhaustive) or 'neon' (faster grounded research)."),
      },
    },
    async (args, extra) => {
      try {
        const workspaceRoot = path.resolve(args.workspaceRoot);
        const mode = await detectMemoryMode(workspaceRoot);
        const config = mode === "long-term" ? await readCollabConfig(workspaceRoot) : null;
        const activeMemory =
          mode === "long-term" ? await readActiveMemory(workspaceRoot) : null;

        const hasContextInputs =
          (args.contextFiles && args.contextFiles.length > 0) ||
          Boolean(activeMemory?.exists && activeMemory.content.trim().length > 0);

        const bundle = hasContextInputs
          ? await packContextBundle({
              workspaceRoot,
              mode,
              activeMemoryText: activeMemory?.exists ? activeMemory.content : undefined,
              files: args.contextFiles,
              includeGitDiff: false,
              treeMaxDepth: 2,
              treeMaxEntries: 80,
            })
          : null;

        const reportPath = resolveResearchReportPath({
          workspaceRoot,
          mode,
          topic: args.topic,
          saveToPath: args.saveToPath,
        });

        const caps = await bridge.probeCapabilities().catch(() => null);
        const delivery = bundle
          ? chooseDeliveryMode(bundle.bundleBytes, caps ?? undefined)
          : "inline_prompt";
        const onProgress = createProgressForwarder(extra);

        const runResearch = async (attachedPath?: string) => {
          const prompt = buildDeepResearchPrompt({
            topic: args.topic,
            contextSummary: bundle
              ? `Attached sanitized project stack context (${bundle.includedFiles.length} files, ${bundle.redactions.totalRedactions} secrets redacted).`
              : undefined,
            attachedFilename: attachedPath ? path.basename(attachedPath) : undefined,
            inlineContext: !attachedPath && bundle ? bundle.bundleText : undefined,
          });

          return bridge.askAndWait({
            prompt,
            tier: (args.tier ?? "carbon") as ConsultTier,
            feature: "deep_research",
            isolation: "session",
            notebookIds: config?.notebookIds,
            files: attachedPath ? [attachedPath] : undefined,
            authUser: config?.authUser,
            researchPlanAction: "auto_confirm",
            includeSources: true,
            maxResponseChars: 400_000,
            timeoutMs: DEFAULT_LONG_TIMEOUT_MS,
            onProgress,
          });
        };

        const bridgeRes =
          bundle && delivery === "file_attachment"
            ? mode === "long-term"
              ? await withCollabTempBundleFile(
                  workspaceRoot,
                  bundle.bundleText,
                  "guh-research-context.md",
                  (fp) => runResearch(fp),
                )
              : await withEphemeralBundleFile(
                  bundle.bundleText,
                  "guh-research-context.md",
                  (fp) => runResearch(fp),
                )
            : await runResearch(undefined);

        if (!bridgeRes.ok) {
          return errJson(
            bridgeRes.error ?? `Deep Research ended with status "${bridgeRes.status}".`,
            {
              status: bridgeRes.status,
              actionRequired: bridgeRes.actionRequired,
              jobId: bridgeRes.jobId,
              mode,
            },
          );
        }

        const saved = await writeResearchReport({
          reportPath,
          topic: args.topic,
          markdown: bridgeRes.markdown,
          sources: bridgeRes.sources,
          model: bridgeRes.reportedModel ?? bridgeRes.requestedModel,
          conversationId: bridgeRes.conversationId,
        });

        const summary = extractConciseResearchSummary(bridgeRes.markdown, 1500);

        return okJson({
          ok: true,
          mode,
          reportPath: saved.path,
          reportBytes: saved.bytes,
          sourcesCount: bridgeRes.sources.length,
          conversationId: bridgeRes.conversationId,
          durationMs: bridgeRes.durationMs,
          summary,
        });
      } catch (err) {
        return errJson(err instanceof Error ? err.message : String(err));
      }
    },
  );

  // 3. guh_memory_init
  server.registerTool(
    "guh_memory_init",
    {
      title: "Initialize Long-Term Collab Memory",
      description:
        "Upgrade a workspace from zero-footprint ephemeral mode to long-term dual-track memory mode (.collab/config.json, ACTIVE_MEMORY.md, KNOWLEDGE_BASE.md, research/).",
      inputSchema: {
        workspaceRoot: z
          .string()
          .min(1)
          .describe("Absolute path to the project workspace root."),
        projectName: z
          .string()
          .min(1)
          .describe("Human-readable project name used for sessionKey and memory headers."),
        notebookId: z
          .string()
          .min(1)
          .optional()
          .describe("Optional NotebookLM notebook ID (or full notebook URL) to auto-mount on every consultation."),
        createNotebook: z
          .boolean()
          .default(false)
          .describe("When true and notebookId is omitted, automatically creates a NotebookLM notebook via the Chrome MV3 addon, binds it, and uploads the initial KNOWLEDGE_BASE baseline."),
        authUser: z
          .string()
          .regex(/^\d+$/)
          .optional()
          .describe("Optional Google multi-account slot index (e.g. '0' or '1')."),
      },
    },
    async (args) => {
      try {
        let resolvedNotebookId = args.notebookId;
        let autoCreatedNotebook: { notebookId: string; title: string } | undefined;

        if (!resolvedNotebookId && args.createNotebook) {
          const caps = await bridge.probeCapabilities().catch(() => null);
          if (!caps?.reachable || !caps.supportsNotebookSourceUpload) {
            throw new Error(
              "createNotebook=true requires the GUH Chrome MV3 NotebookLM addon. Run `guh bridge-setup --patch-only` and reload the Chrome extension, or pass an existing notebookId.",
            );
          }
          if (!caps.extensionConnected) {
            await bridge.waitForExtensionConnected(12_000);
          }
          const created = await bridge.createNotebook(args.projectName, args.authUser);
          resolvedNotebookId = created.notebookId;
          autoCreatedNotebook = { notebookId: created.notebookId, title: created.title };
        }

        const res = await initCollabWorkspace({
          workspaceRoot: args.workspaceRoot,
          projectName: args.projectName,
          notebookId: resolvedNotebookId,
          authUser: args.authUser,
        });

        let initialSourceUpload: Record<string, unknown> | undefined;
        if (autoCreatedNotebook) {
          const { knowledgeBasePath } = getCollabPaths(args.workspaceRoot);
          const prefix = buildMilestoneSnapshotPrefix(res.config.projectName);
          try {
            const uploaded = await bridge.uploadNotebookSource({
              notebookId: autoCreatedNotebook.notebookId,
              filePath: knowledgeBasePath,
              filename: `${prefix}m000-initial.md`,
              waitReady: true,
              authUser: args.authUser,
            });
            initialSourceUpload = { ...uploaded };
          } catch (err) {
            initialSourceUpload = {
              ok: false,
              error: err instanceof Error ? err.message : String(err),
            };
          }
        }

        return okJson({
          ok: true,
          ...res,
          ...(autoCreatedNotebook ? { autoCreatedNotebook } : {}),
          ...(initialSourceUpload ? { initialSourceUpload } : {}),
        });
      } catch (err) {
        return errJson(err instanceof Error ? err.message : String(err));
      }
    },
  );

  // 4. guh_memory_log
  server.registerTool(
    "guh_memory_log",
    {
      title: "Append Decision To Active Memory",
      description:
        "Append a concise verified architectural decision, contract change, or debugging takeaway to .collab/ACTIVE_MEMORY.md. Returns MILESTONE_RECOMMENDED when the file exceeds 150 lines.",
      inputSchema: {
        workspaceRoot: z
          .string()
          .min(1)
          .describe("Absolute path to the project workspace root."),
        decisionSummary: z
          .string()
          .min(1)
          .describe("Concise summary of the verified decision, interface change, or root-cause lesson."),
        changedFiles: z
          .array(z.string().min(1))
          .optional()
          .describe("Optional list of workspace-relative modified file paths."),
      },
    },
    async (args) => {
      try {
        const res = await logActiveMemory({
          workspaceRoot: args.workspaceRoot,
          decisionSummary: args.decisionSummary,
          changedFiles: args.changedFiles,
        });
        return okJson({ ok: true, ...res });
      } catch (err) {
        return errJson(err instanceof Error ? err.message : String(err));
      }
    },
  );

  // 5. guh_memory_milestone
  server.registerTool(
    "guh_memory_milestone",
    {
      title: "Archive Milestone & Refresh Steady-State Knowledge Base",
      description:
        "Consolidate .collab/ACTIVE_MEMORY.md into .collab/KNOWLEDGE_BASE.md, generate a clean NotebookLM steady-state snapshot, reset ACTIVE_MEMORY.md, and rotate the project sessionKey.",
      inputSchema: {
        workspaceRoot: z
          .string()
          .min(1)
          .describe("Absolute path to the project workspace root."),
        milestoneTitle: z
          .string()
          .min(1)
          .describe("Short title for this completed engineering milestone."),
      },
    },
    async (args) => {
      try {
        const existingCfg = await readCollabConfig(args.workspaceRoot);
        const caps = await bridge.probeCapabilities().catch(() => null);
        const rawMilestone = await runMemoryMilestone({
          workspaceRoot: args.workspaceRoot,
          milestoneTitle: args.milestoneTitle,
          supportsNotebookSourceUpload: false,
        });

        const syncedMilestone = await syncMilestoneToNotebooks(
          bridge,
          rawMilestone,
          existingCfg?.authUser,
        );

        // Best-effort clear old local session mapping so next turn begins fresh cleanly
        if (caps?.reachable) {
          await bridge.deleteSession(syncedMilestone.previousSessionKey, false);
        }

        return okJson({ ok: true, ...syncedMilestone });
      } catch (err) {
        return errJson(err instanceof Error ? err.message : String(err));
      }
    },
  );

  // 6. guh_generate_image
  server.registerTool(
    "guh_generate_image",
    {
      title: "Generate Image via Gemini Web Quota",
      description:
        "Generate or edit images using your existing Gemini Web subscription quota (zero paid Gemini API calls) and persist output PNG/JPEG/WEBP files directly to a local directory. Returns saved file paths and metadata without bloating host context with base64.",
      inputSchema: {
        prompt: z
          .string()
          .min(1)
          .describe("Detailed visual prompt describing the image to generate or edit (subject, style, composition, lighting, aspect ratio)."),
        outputDir: z
          .string()
          .min(1)
          .describe("Target directory path (absolute, or relative to workspaceRoot) where generated image files will be saved."),
        workspaceRoot: z
          .string()
          .min(1)
          .optional()
          .describe("Optional workspace root used to resolve relative outputDir and referenceImages paths."),
        referenceImages: z
          .array(z.string().min(1))
          .max(10)
          .optional()
          .describe("Optional local reference image paths for image-to-image editing or style guidance."),
        model: z
          .string()
          .min(1)
          .optional()
          .describe("Optional Gemini Web model alias override (e.g. 'Neon' or 'Hydrogen')."),
        authUser: z
          .string()
          .regex(/^\d+$/)
          .optional()
          .describe("Optional Google multi-account slot index (e.g. '0' or '1')."),
      },
    },
    async (args, extra) => {
      try {
        const baseDir = args.workspaceRoot ? path.resolve(args.workspaceRoot) : process.cwd();
        const resolvedOutputDir = path.isAbsolute(args.outputDir)
          ? path.resolve(args.outputDir)
          : path.resolve(baseDir, args.outputDir);
        await fs.mkdir(resolvedOutputDir, { recursive: true });

        const resolvedRefs: string[] = [];
        for (const rawRef of args.referenceImages ?? []) {
          const refPath = path.isAbsolute(rawRef)
            ? path.resolve(rawRef)
            : path.resolve(baseDir, rawRef);
          const sensitive = isSensitivePath(refPath);
          if (sensitive.blocked) {
            return errJson(`Refusing sensitive reference file path "${rawRef}": ${sensitive.reason}`);
          }
          let st;
          try {
            st = await fs.stat(refPath);
          } catch {
            return errJson(`Reference image not found: "${refPath}"`);
          }
          if (!st.isFile()) {
            return errJson(`Reference image path is not a file: "${refPath}"`);
          }
          resolvedRefs.push(refPath);
        }

        const onProgress = createProgressForwarder(extra);
        const bridgeRes = await bridge.askAndWait({
          prompt: args.prompt.trim(),
          feature: "create_image",
          modelOverride: args.model,
          isolation: "temporary",
          files: resolvedRefs.length > 0 ? resolvedRefs : undefined,
          downloadImagesDir: resolvedOutputDir,
          includeImagesInline: false,
          authUser: args.authUser,
          timeoutMs: 240_000,
          onProgress,
        });

        if (!bridgeRes.ok) {
          return errJson(
            bridgeRes.error ?? `Gemini Web image generation ended with status "${bridgeRes.status}".`,
            {
              status: bridgeRes.status,
              actionRequired: bridgeRes.actionRequired,
              outputDir: resolvedOutputDir,
            },
          );
        }

        const savedImages = bridgeRes.savedImages ?? [];
        const failedImages = bridgeRes.failedImages ?? [];
        if (savedImages.length === 0) {
          return errJson(
            "Gemini Web completed the request but no generated image file was saved to disk.",
            {
              outputDir: resolvedOutputDir,
              failedImages,
              caption: bridgeRes.markdown || undefined,
            },
          );
        }

        return okJson({
          ok: true,
          outputDir: resolvedOutputDir,
          savedImages,
          ...(failedImages.length > 0 ? { failedImages } : {}),
          ...(bridgeRes.markdown ? { caption: bridgeRes.markdown.slice(0, 600) } : {}),
          reportedModel: bridgeRes.reportedModel,
          durationMs: bridgeRes.durationMs,
        });
      } catch (err) {
        return errJson(err instanceof Error ? err.message : String(err));
      }
    },
  );

  const dispose = () => {
    if (ownsBridge) {
      bridge.dispose();
    }
  };

  return { server, bridge, dispose };
}

export async function runGuhMcpStdioServer(
  options: CreateGuhServerOptions & { eagerBridgeStart?: boolean } = {},
): Promise<void> {
  const { server, bridge, dispose } = createGuhMcpServer(options);
  const transport = new StdioServerTransport();

  let closing = false;
  const shutdown = async (exitCode = 0) => {
    if (closing) return;
    closing = true;
    try {
      await server.close().catch(() => {});
      dispose();
    } finally {
      process.exit(exitCode);
    }
  };

  process.once("SIGINT", () => void shutdown(0));
  process.once("SIGTERM", () => void shutdown(0));
  process.stdin.once("close", () => void shutdown(0));

  await server.connect(transport);

  // Non-blocking warm-start: bring up 127.0.0.1:17321 immediately when any Harness
  // starts this MCP server so Chrome's MV3 extension reconnects right after reboot
  // without waiting for the first guh_* tool call or delaying MCP initialize.
  const shouldWarmStart =
    options.eagerBridgeStart ??
    (process.env.GUH_NO_AUTO_SERVE !== "1" && process.env.GUH_LAZY_BRIDGE !== "1");
  if (shouldWarmStart) {
    void bridge.ensureDaemonRunning().catch(() => {});
  }
}
