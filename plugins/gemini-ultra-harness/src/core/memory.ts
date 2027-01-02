import crypto from "node:crypto";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type {
  CollabConfig,
  MemoryLogResult,
  MemoryMilestoneResult,
  MemoryMode,
} from "../types.js";
import { sanitizeText } from "./sanitizer.js";

export const COLLAB_DIR_NAME = ".collab";
export const CONFIG_FILENAME = "config.json";
export const ACTIVE_MEMORY_FILENAME = "ACTIVE_MEMORY.md";
export const KNOWLEDGE_BASE_FILENAME = "KNOWLEDGE_BASE.md";
export const RESEARCH_DIR_NAME = "research";
export const SNAPSHOTS_DIR_NAME = "snapshots";
export const TMP_DIR_NAME = "tmp";
export const ACTIVE_MEMORY_THRESHOLD_LINES = 150;
export const RESEARCH_SUMMARY_MAX_CHARS = 1500;

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const TEMPLATE_ACTIVE_MEMORY_PATH = path.resolve(
  __dirname,
  "..",
  "..",
  "templates",
  "ACTIVE_MEMORY.init.md",
);

export function slugify(input: string, fallback = "item"): string {
  const cleaned = input
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\u4e00-\u9fa5]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return cleaned || fallback;
}

export function formatDateStamp(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function formatDateTimeStamp(date = new Date()): string {
  const hh = String(date.getHours()).padStart(2, "0");
  const mm = String(date.getMinutes()).padStart(2, "0");
  return `${formatDateStamp(date)} ${hh}:${mm}`;
}

export function getCollabPaths(workspaceRoot: string) {
  const root = path.resolve(workspaceRoot);
  const collabDir = path.join(root, COLLAB_DIR_NAME);
  return {
    workspaceRoot: root,
    collabDir,
    configPath: path.join(collabDir, CONFIG_FILENAME),
    activeMemoryPath: path.join(collabDir, ACTIVE_MEMORY_FILENAME),
    knowledgeBasePath: path.join(collabDir, KNOWLEDGE_BASE_FILENAME),
    researchDir: path.join(collabDir, RESEARCH_DIR_NAME),
    snapshotsDir: path.join(collabDir, SNAPSHOTS_DIR_NAME),
    tmpDir: path.join(collabDir, TMP_DIR_NAME),
  };
}

async function fileExists(targetPath: string): Promise<boolean> {
  try {
    await fs.access(targetPath);
    return true;
  } catch {
    return false;
  }
}

export async function detectMemoryMode(workspaceRoot: string): Promise<MemoryMode> {
  const { configPath } = getCollabPaths(workspaceRoot);
  return (await fileExists(configPath)) ? "long-term" : "ephemeral";
}

export function normalizeNotebookId(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  if (trimmed.startsWith("notebooks/")) return trimmed;
  // Accept full NotebookLM URLs like https://notebooklm.google.com/notebook/<uuid> or https://notebook.google.com/notebook/<uuid>
  const urlMatch = trimmed.match(/\/notebook\/([0-9a-f-]{16,})/i);
  if (urlMatch?.[1]) {
    return `notebooks/${urlMatch[1]}`;
  }
  // Accept bare UUIDs copied from browser address bars
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(trimmed)) {
    return `notebooks/${trimmed}`;
  }
  return trimmed;
}

export async function readCollabConfig(workspaceRoot: string): Promise<CollabConfig | null> {
  const { configPath } = getCollabPaths(workspaceRoot);
  try {
    const raw = await fs.readFile(configPath, "utf8");
    const parsed = JSON.parse(raw) as Partial<CollabConfig>;
    if (!parsed || typeof parsed.projectName !== "string") return null;
    return {
      version: 1,
      projectName: parsed.projectName,
      createdAt: parsed.createdAt ?? new Date().toISOString(),
      updatedAt: parsed.updatedAt ?? new Date().toISOString(),
      notebookIds: Array.isArray(parsed.notebookIds)
        ? Array.from(
            new Set(
              parsed.notebookIds
                .filter((id): id is string => typeof id === "string" && id.trim().length > 0)
                .map((id) => normalizeNotebookId(id)),
            ),
          )
        : [],
      sessionKey:
        typeof parsed.sessionKey === "string" && parsed.sessionKey.trim()
          ? parsed.sessionKey.trim()
          : buildSessionKey(parsed.projectName, 1),
      sessionGeneration:
        typeof parsed.sessionGeneration === "number" && parsed.sessionGeneration >= 1
          ? parsed.sessionGeneration
          : 1,
      milestoneCount:
        typeof parsed.milestoneCount === "number" && parsed.milestoneCount >= 0
          ? parsed.milestoneCount
          : 0,
      ...(parsed.lastMilestoneAt ? { lastMilestoneAt: parsed.lastMilestoneAt } : {}),
      ...(parsed.authUser ? { authUser: parsed.authUser } : {}),
    };
  } catch {
    return null;
  }
}

export async function writeCollabConfig(
  workspaceRoot: string,
  config: CollabConfig,
): Promise<string> {
  const { collabDir, configPath } = getCollabPaths(workspaceRoot);
  await fs.mkdir(collabDir, { recursive: true });
  await fs.writeFile(configPath, JSON.stringify(config, null, 2) + "\n", "utf8");
  return configPath;
}

export function buildSessionKey(projectName: string, generation: number): string {
  const asciiSlug = projectName
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 36);
  const hash = crypto.createHash("sha1").update(projectName).digest("hex").slice(0, 6);
  const prefix = asciiSlug || `proj-${hash}`;
  return `guh-${prefix}-g${generation}`.slice(0, 80);
}

export async function readActiveMemory(workspaceRoot: string): Promise<{
  exists: boolean;
  content: string;
  lineCount: number;
  path: string;
}> {
  const { activeMemoryPath } = getCollabPaths(workspaceRoot);
  try {
    const content = await fs.readFile(activeMemoryPath, "utf8");
    const lineCount = content.length === 0 ? 0 : content.replace(/\r\n/g, "\n").split("\n").length;
    return { exists: true, content, lineCount, path: activeMemoryPath };
  } catch {
    return { exists: false, content: "", lineCount: 0, path: activeMemoryPath };
  }
}

async function renderInitialActiveMemory(config: CollabConfig, previousMilestoneNote?: string): Promise<string> {
  let template: string;
  try {
    template = await fs.readFile(TEMPLATE_ACTIVE_MEMORY_PATH, "utf8");
  } catch {
    template = [
      "# Active Project Memory (Incremental Delta)",
      "",
      "- **Project**: `{{PROJECT_NAME}}`",
      "- **Initialized**: `{{TIMESTAMP}}`",
      "- **Session Key**: `{{SESSION_KEY}}`",
      "- **Notebook IDs**: `{{NOTEBOOK_IDS}}`",
      "",
      "## Incremental Log",
      "",
      "<!-- Entries below are appended automatically by guh_memory_log -->",
      "",
    ].join("\n");
  }

  const notebookDisplay =
    config.notebookIds.length > 0 ? config.notebookIds.join(", ") : "(none bound yet)";
  let rendered = template
    .replace(/\{\{PROJECT_NAME\}\}/g, config.projectName)
    .replace(/\{\{TIMESTAMP\}\}/g, config.updatedAt)
    .replace(/\{\{SESSION_KEY\}\}/g, config.sessionKey)
    .replace(/\{\{NOTEBOOK_IDS\}\}/g, notebookDisplay);

  if (previousMilestoneNote) {
    rendered = `${rendered.trimEnd()}\n\n> Previous milestone archived: ${previousMilestoneNote}\n`;
  }
  return rendered;
}

async function ensureGitignoreIgnoresCollabTmp(workspaceRoot: string): Promise<{
  updated: boolean;
  gitignorePath: string;
}> {
  const gitignorePath = path.join(path.resolve(workspaceRoot), ".gitignore");
  const entry = ".collab/tmp/";
  try {
    const existing = await fs.readFile(gitignorePath, "utf8");
    const lines = existing.split(/\r?\n/).map((l) => l.trim());
    if (lines.includes(entry) || lines.includes(".collab/tmp")) {
      return { updated: false, gitignorePath };
    }
    const separator = existing.endsWith("\n") || existing.length === 0 ? "" : "\n";
    await fs.writeFile(
      gitignorePath,
      `${existing}${separator}\n# Gemini Ultra Harness temporary scratch\n${entry}\n`,
      "utf8",
    );
    return { updated: true, gitignorePath };
  } catch {
    // Only create .gitignore if workspace is a git repo; otherwise skip silently
    const gitDir = path.join(path.resolve(workspaceRoot), ".git");
    if (await fileExists(gitDir)) {
      await fs.writeFile(
        gitignorePath,
        `# Gemini Ultra Harness temporary scratch\n${entry}\n`,
        "utf8",
      );
      return { updated: true, gitignorePath };
    }
    return { updated: false, gitignorePath };
  }
}

export interface InitCollabOptions {
  workspaceRoot: string;
  projectName?: string;
  notebookId?: string;
  authUser?: string;
}

export interface InitCollabResult {
  workspaceRoot: string;
  alreadyInitialized: boolean;
  config: CollabConfig;
  createdFiles: string[];
  gitignoreUpdated: boolean;
}

export async function initCollabWorkspace(options: InitCollabOptions): Promise<InitCollabResult> {
  const paths = getCollabPaths(options.workspaceRoot);
  let rootStat;
  try {
    rootStat = await fs.stat(paths.workspaceRoot);
  } catch {
    throw new Error(
      `Workspace root does not exist: "${paths.workspaceRoot}". Pass an existing directory.`,
    );
  }
  if (!rootStat.isDirectory()) {
    throw new Error(`Workspace root is not a directory: "${paths.workspaceRoot}".`);
  }
  const existing = await readCollabConfig(paths.workspaceRoot);
  const now = new Date().toISOString();
  const projectName =
    options.projectName?.trim() ||
    existing?.projectName ||
    path.basename(paths.workspaceRoot) ||
    "project";

  await fs.mkdir(paths.collabDir, { recursive: true });
  await fs.mkdir(paths.researchDir, { recursive: true });
  await fs.mkdir(paths.snapshotsDir, { recursive: true });
  await fs.mkdir(paths.tmpDir, { recursive: true });

  const notebookIds = new Set<string>(existing?.notebookIds ?? []);
  if (options.notebookId?.trim()) {
    notebookIds.add(normalizeNotebookId(options.notebookId));
  }

  const config: CollabConfig = {
    version: 1,
    projectName,
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
    notebookIds: Array.from(notebookIds),
    sessionKey: existing?.sessionKey ?? buildSessionKey(projectName, 1),
    sessionGeneration: existing?.sessionGeneration ?? 1,
    milestoneCount: existing?.milestoneCount ?? 0,
    ...(existing?.lastMilestoneAt ? { lastMilestoneAt: existing.lastMilestoneAt } : {}),
    ...(options.authUser?.trim()
      ? { authUser: options.authUser.trim() }
      : existing?.authUser
        ? { authUser: existing.authUser }
        : {}),
  };

  const createdFiles: string[] = [];
  await writeCollabConfig(paths.workspaceRoot, config);
  if (!existing) createdFiles.push(paths.configPath);

  if (!(await fileExists(paths.activeMemoryPath))) {
    const initialActive = await renderInitialActiveMemory(config);
    await fs.writeFile(paths.activeMemoryPath, initialActive, "utf8");
    createdFiles.push(paths.activeMemoryPath);
  }

  if (!(await fileExists(paths.knowledgeBasePath))) {
    const kbContent = [
      `# ${config.projectName} — Steady-State Knowledge Base`,
      "",
      `> Maintained by Gemini Ultra Harness (\`guh_memory_milestone\`).`,
      `> Upload this file (or the latest milestone snapshot in \`.collab/snapshots/\`) into NotebookLM to refresh steady-state architectural grounding.`,
      "",
      `- **Created**: \`${now}\``,
      `- **Bound Notebook IDs**: ${config.notebookIds.length > 0 ? config.notebookIds.map((id) => `\`${id}\``).join(", ") : "(none yet)"}`,
      "",
      "## Milestones",
      "",
    ].join("\n");
    await fs.writeFile(paths.knowledgeBasePath, kbContent, "utf8");
    createdFiles.push(paths.knowledgeBasePath);
  }

  const gitignoreRes = await ensureGitignoreIgnoresCollabTmp(paths.workspaceRoot);

  return {
    workspaceRoot: paths.workspaceRoot,
    alreadyInitialized: existing !== null,
    config,
    createdFiles,
    gitignoreUpdated: gitignoreRes.updated,
  };
}

export interface LogActiveMemoryOptions {
  workspaceRoot: string;
  decisionSummary: string;
  changedFiles?: string[];
}

export async function logActiveMemory(options: LogActiveMemoryOptions): Promise<MemoryLogResult> {
  const paths = getCollabPaths(options.workspaceRoot);
  const config = await readCollabConfig(paths.workspaceRoot);
  if (!config) {
    throw new Error(
      `Workspace "${paths.workspaceRoot}" is not initialized for long-term memory (missing .collab/config.json). Call guh_memory_init first.`,
    );
  }

  if (!(await fileExists(paths.activeMemoryPath))) {
    await fs.writeFile(paths.activeMemoryPath, await renderInitialActiveMemory(config), "utf8");
  }

  const sanitizedSummary = sanitizeText(options.decisionSummary.trim()).content;
  const stamp = formatDateTimeStamp();
  const filesList = (options.changedFiles ?? [])
    .map((f) => f.trim())
    .filter(Boolean)
    .map((f) => `\`${f.replace(/\\/g, "/")}\``);

  const entryLines: string[] = [
    "",
    `### ${stamp}`,
    sanitizedSummary,
  ];
  if (filesList.length > 0) {
    entryLines.push(`- **Changed files**: ${filesList.join(", ")}`);
  }

  const current = await fs.readFile(paths.activeMemoryPath, "utf8");
  const updated = `${current.trimEnd()}\n${entryLines.join("\n")}\n`;
  await fs.writeFile(paths.activeMemoryPath, updated, "utf8");

  config.updatedAt = new Date().toISOString();
  await writeCollabConfig(paths.workspaceRoot, config);

  const lineCount = updated.replace(/\r\n/g, "\n").split("\n").length;
  const milestoneRecommended = lineCount > ACTIVE_MEMORY_THRESHOLD_LINES;

  return {
    workspaceRoot: paths.workspaceRoot,
    activeMemoryPath: paths.activeMemoryPath,
    lineCount,
    thresholdLines: ACTIVE_MEMORY_THRESHOLD_LINES,
    milestoneRecommended,
    ...(milestoneRecommended ? { flag: "MILESTONE_RECOMMENDED" } : {}),
  };
}

function extractIncrementalLogBody(activeMemoryContent: string): {
  body: string;
  entryCount: number;
} {
  const marker = "## Incremental Log";
  const idx = activeMemoryContent.indexOf(marker);
  const rawBody =
    idx >= 0 ? activeMemoryContent.slice(idx + marker.length) : activeMemoryContent;
  const cleaned = rawBody
    .replace(/<!--[\s\S]*?-->/g, "")
    .trim();
  const entryCount = (cleaned.match(/^###\s+/gm) ?? []).length;
  return { body: cleaned, entryCount };
}

export interface RunMilestoneOptions {
  workspaceRoot: string;
  milestoneTitle: string;
  supportsNotebookSourceUpload?: boolean;
}

export function buildMilestoneSnapshotPrefix(projectName: string): string {
  return `GUH-KB-${slugify(projectName, "project")}-`;
}

export async function runMemoryMilestone(
  options: RunMilestoneOptions,
): Promise<MemoryMilestoneResult> {
  const paths = getCollabPaths(options.workspaceRoot);
  const config = await readCollabConfig(paths.workspaceRoot);
  if (!config) {
    throw new Error(
      `Workspace "${paths.workspaceRoot}" is not initialized for long-term memory (missing .collab/config.json). Call guh_memory_init first.`,
    );
  }

  const activeMem = await readActiveMemory(paths.workspaceRoot);
  const { body, entryCount } = extractIncrementalLogBody(activeMem.content);
  const now = new Date();
  const isoNow = now.toISOString();
  const dateStamp = formatDateStamp(now);
  const nextMilestoneNumber = config.milestoneCount + 1;
  const paddedNum = String(nextMilestoneNumber).padStart(3, "0");
  const milestoneSlug = slugify(options.milestoneTitle, `milestone-${paddedNum}`);

  const milestoneSection = [
    "",
    `### Milestone #${nextMilestoneNumber}: ${options.milestoneTitle.trim()} (${dateStamp})`,
    `- **Archived At**: \`${isoNow}\``,
    `- **Previous Session Key**: \`${config.sessionKey}\``,
    `- **Consolidated Entries**: ${entryCount}`,
    "",
    body || "_No incremental log entries recorded before this milestone._",
    "",
  ].join("\n");

  const existingKb = (await fileExists(paths.knowledgeBasePath))
    ? await fs.readFile(paths.knowledgeBasePath, "utf8")
    : `# ${config.projectName} — Steady-State Knowledge Base\n\n## Milestones\n`;

  const updatedKb = `${existingKb.trimEnd()}\n${milestoneSection}`;
  await fs.writeFile(paths.knowledgeBasePath, updatedKb, "utf8");

  await fs.mkdir(paths.snapshotsDir, { recursive: true });
  const snapshotTitlePrefix = buildMilestoneSnapshotPrefix(config.projectName);
  const snapshotFilename = `${snapshotTitlePrefix}m${paddedNum}-${dateStamp}-${milestoneSlug}.md`;
  const snapshotPath = path.join(paths.snapshotsDir, snapshotFilename);
  const snapshotContent = [
    `# ${config.projectName} — NotebookLM Steady-State Snapshot (Milestone #${nextMilestoneNumber})`,
    "",
    `- **Milestone**: ${options.milestoneTitle.trim()}`,
    `- **Generated At**: \`${isoNow}\``,
    `- **Session Generation**: ${config.sessionGeneration} -> ${config.sessionGeneration + 1}`,
    "",
    "---",
    "",
    updatedKb,
  ].join("\n");
  await fs.writeFile(snapshotPath, snapshotContent, "utf8");

  const previousSessionKey = config.sessionKey;
  const nextGeneration = config.sessionGeneration + 1;
  const newSessionKey = buildSessionKey(config.projectName, nextGeneration);

  const nextConfig: CollabConfig = {
    ...config,
    updatedAt: isoNow,
    lastMilestoneAt: isoNow,
    milestoneCount: nextMilestoneNumber,
    sessionGeneration: nextGeneration,
    sessionKey: newSessionKey,
  };
  await writeCollabConfig(paths.workspaceRoot, nextConfig);

  const resetActive = await renderInitialActiveMemory(
    nextConfig,
    `Milestone #${nextMilestoneNumber} ("${options.milestoneTitle.trim()}") archived into KNOWLEDGE_BASE.md on ${dateStamp}.`,
  );
  await fs.writeFile(paths.activeMemoryPath, resetActive, "utf8");

  const notebookSyncStatus = options.supportsNotebookSourceUpload
    ? "synced"
    : "manual_upload_required";
  const notebookNote =
    nextConfig.notebookIds.length > 0
      ? `Target NotebookLM ID(s): ${nextConfig.notebookIds.join(", ")}.`
      : "No NotebookLM notebookId is bound yet; bind one via `guh_memory_init` or `.collab/config.json`.";
  const notebookSyncInstructions = [
    "Underlying gemini-app-bridge exposes NotebookLM read/grounding (`gemini_list_notebooks` + `notebookIds`) but does not provide a source-upload RPC.",
    notebookNote,
    `Action: In NotebookLM, click "+ Add source" -> "Upload file" (do NOT use "Copied text" / Notes, which show as 0 sources to Gemini Web) and upload: ${snapshotPath}`,
    `Full cumulative baseline is also saved at: ${paths.knowledgeBasePath}`,
  ].join("\n");

  return {
    workspaceRoot: paths.workspaceRoot,
    milestoneTitle: options.milestoneTitle.trim(),
    knowledgeBasePath: paths.knowledgeBasePath,
    snapshotPath,
    snapshotTitlePrefix,
    activeMemoryPath: paths.activeMemoryPath,
    archivedEntryCount: entryCount,
    previousSessionKey,
    newSessionKey,
    notebookIds: nextConfig.notebookIds,
    notebookSyncStatus,
    notebookSyncInstructions,
  };
}

export async function withEphemeralBundleFile<T>(
  bundleText: string,
  filename: string,
  fn: (filePath: string) => Promise<T>,
): Promise<T> {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "guh-ephemeral-"));
  const filePath = path.join(dir, filename);
  try {
    await fs.writeFile(filePath, bundleText, "utf8");
    return await fn(filePath);
  } finally {
    await fs.rm(dir, { recursive: true, force: true }).catch(() => {});
  }
}

export async function withCollabTempBundleFile<T>(
  workspaceRoot: string,
  bundleText: string,
  filename: string,
  fn: (filePath: string) => Promise<T>,
): Promise<T> {
  const { tmpDir } = getCollabPaths(workspaceRoot);
  await fs.mkdir(tmpDir, { recursive: true });
  const uniqueName = `${Date.now()}-${crypto.randomBytes(4).toString("hex")}-${filename}`;
  const filePath = path.join(tmpDir, uniqueName);
  try {
    await fs.writeFile(filePath, bundleText, "utf8");
    return await fn(filePath);
  } finally {
    await fs.unlink(filePath).catch(() => {});
  }
}

export function resolveResearchReportPath(params: {
  workspaceRoot: string;
  mode: MemoryMode;
  topic: string;
  saveToPath?: string;
}): string {
  const root = path.resolve(params.workspaceRoot);
  if (params.saveToPath?.trim()) {
    return path.isAbsolute(params.saveToPath.trim())
      ? path.resolve(params.saveToPath.trim())
      : path.resolve(root, params.saveToPath.trim());
  }
  const filename = `${formatDateStamp()}-${slugify(params.topic, "research")}.md`;
  if (params.mode === "long-term") {
    return path.join(root, COLLAB_DIR_NAME, RESEARCH_DIR_NAME, filename);
  }
  return path.join(root, ".guh-tmp", RESEARCH_DIR_NAME, filename);
}

export async function writeResearchReport(params: {
  reportPath: string;
  topic: string;
  markdown: string;
  sources: Array<{ title: string; url: string; domain?: string }>;
  model?: string | null;
  conversationId?: string | null;
}): Promise<{ path: string; bytes: number }> {
  await fs.mkdir(path.dirname(params.reportPath), { recursive: true });
  const lines: string[] = [
    `# Deep Research: ${params.topic.trim()}`,
    "",
    `- **Generated At**: \`${new Date().toISOString()}\``,
    ...(params.model ? [`- **Model**: \`${params.model}\``] : []),
    ...(params.conversationId ? [`- **Conversation ID**: \`${params.conversationId}\``] : []),
    "",
    "---",
    "",
    params.markdown.trim(),
  ];

  if (params.sources.length > 0 && !/##\s*(?:Sources|References|引用)/i.test(params.markdown)) {
    lines.push(
      "",
      "## Sources",
      ...params.sources.map((s, idx) => `${idx + 1}. [${s.title || s.url}](${s.url})`),
    );
  }

  const content = `${lines.join("\n")}\n`;
  await fs.writeFile(params.reportPath, content, "utf8");
  return { path: params.reportPath, bytes: Buffer.byteLength(content, "utf8") };
}

export function extractConciseResearchSummary(
  markdown: string,
  maxChars = RESEARCH_SUMMARY_MAX_CHARS,
): string {
  const clean = markdown.trim();
  if (clean.length <= maxChars) return clean;
  const cut = clean.slice(0, maxChars);
  const lastParagraphBreak = cut.lastIndexOf("\n\n");
  const lastNewline = cut.lastIndexOf("\n");
  const boundary =
    lastParagraphBreak > maxChars * 0.55
      ? lastParagraphBreak
      : lastNewline > maxChars * 0.7
        ? lastNewline
        : maxChars;
  return `${cut.slice(0, boundary).trimEnd()}\n\n... [summary truncated to protect host context; read full saved report on disk for details]`;
}
