import { execFile } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import type {
  ContextBundle,
  GitDiffBundle,
  MemoryMode,
  PackedFileEntry,
  RedactionSummary,
  SkippedFileEntry,
} from "../types.js";
import {
  emptyRedactionSummary,
  isSensitivePath,
  mergeRedactions,
  sanitizeText,
} from "./sanitizer.js";

const execFileAsync = promisify(execFile);

export const EXCLUDED_DIRS = new Set([
  ".git",
  "node_modules",
  "dist",
  "build",
  "target",
  ".venv",
  "venv",
  "__pycache__",
  ".next",
  ".nuxt",
  ".turbo",
  ".cache",
  ".pytest_cache",
  ".mypy_cache",
  ".ruff_cache",
  "coverage",
  ".guh-tmp",
  "out",
  ".gradle",
  ".idea",
  "vendor",
]);

const BINARY_EXTENSIONS = new Set([
  ".png",
  ".jpg",
  ".jpeg",
  ".gif",
  ".webp",
  ".bmp",
  ".ico",
  ".svgz",
  ".pdf",
  ".zip",
  ".tar",
  ".gz",
  ".tgz",
  ".bz2",
  ".xz",
  ".7z",
  ".rar",
  ".exe",
  ".dll",
  ".so",
  ".dylib",
  ".bin",
  ".wasm",
  ".class",
  ".jar",
  ".pyc",
  ".pyo",
  ".o",
  ".a",
  ".obj",
  ".lib",
  ".ttf",
  ".otf",
  ".woff",
  ".woff2",
  ".eot",
  ".mp3",
  ".wav",
  ".ogg",
  ".flac",
  ".mp4",
  ".webm",
  ".mov",
  ".avi",
  ".mkv",
  ".sqlite",
  ".sqlite3",
  ".db",
  ".parquet",
  ".arrow",
  ".pt",
  ".pth",
  ".onnx",
  ".safetensors",
  ".glb",
  ".fbx",
]);

export const LOCKFILE_PATTERNS = [
  "package-lock.json",
  "pnpm-lock.yaml",
  "yarn.lock",
  "bun.lockb",
  "bun.lock",
  "Cargo.lock",
  "poetry.lock",
  "uv.lock",
  "Pipfile.lock",
  "composer.lock",
  "Gemfile.lock",
  "go.sum",
  "flake.lock",
  "*.min.js",
  "*.min.css",
  "*.map",
];

export interface PackContextOptions {
  workspaceRoot: string;
  mode: MemoryMode;
  activeMemoryText?: string;
  files?: string[];
  includeGitDiff?: boolean;
  extraContext?: string;
  treeMaxDepth?: number;
  treeMaxEntries?: number;
  maxFileBytes?: number;
  maxTotalBytes?: number;
  maxDiffBytes?: number;
  maxExpandedDirFiles?: number;
}

const DEFAULT_TREE_MAX_DEPTH = 3;
const DEFAULT_TREE_MAX_ENTRIES = 200;
const DEFAULT_MAX_FILE_BYTES = 256 * 1024;
const DEFAULT_MAX_TOTAL_BYTES = 1536 * 1024;
const DEFAULT_MAX_DIFF_BYTES = 300 * 1024;
const DEFAULT_MAX_EXPANDED_DIR_FILES = 25;

function toPosix(p: string): string {
  return p.replace(/\\/g, "/");
}

function isLikelyBinaryBuffer(buf: Buffer): boolean {
  const sampleLen = Math.min(buf.length, 8192);
  if (sampleLen === 0) return false;
  let nonPrintable = 0;
  for (let i = 0; i < sampleLen; i++) {
    const byte = buf[i]!;
    if (byte === 0) return true;
    if (byte < 7 || (byte > 14 && byte < 32 && byte !== 27)) {
      nonPrintable += 1;
    }
  }
  return nonPrintable / sampleLen > 0.15;
}

export function formatNumberedLines(text: string): { formatted: string; lineCount: number } {
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  const width = Math.max(4, String(lines.length).length);
  const formatted = lines
    .map((line, idx) => `${String(idx + 1).padStart(width, " ")} | ${line}`)
    .join("\n");
  return { formatted, lineCount: lines.length };
}

export async function generateWorkspaceTree(
  workspaceRoot: string,
  maxDepth = DEFAULT_TREE_MAX_DEPTH,
  maxEntries = DEFAULT_TREE_MAX_ENTRIES,
): Promise<string> {
  const rootName = path.basename(path.resolve(workspaceRoot)) || workspaceRoot;
  const lines: string[] = [`${rootName}/`];
  let count = 0;
  let truncated = false;

  async function walk(dir: string, prefix: string, depth: number): Promise<void> {
    if (depth > maxDepth || truncated) return;
    let entries;
    try {
      entries = await fs.readdir(dir, { withFileTypes: true });
    } catch {
      return;
    }

    const filtered = entries
      .filter((entry) => {
        if (entry.isDirectory() && EXCLUDED_DIRS.has(entry.name)) return false;
        if (entry.name === ".collab" && depth === 1) return true;
        if (entry.isDirectory() && entry.name === "tmp" && path.basename(dir) === ".collab") {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (a.isDirectory() !== b.isDirectory()) return a.isDirectory() ? -1 : 1;
        return a.name.localeCompare(b.name);
      });

    for (let i = 0; i < filtered.length; i++) {
      if (count >= maxEntries) {
        lines.push(`${prefix}... (truncated at ${maxEntries} entries)`);
        truncated = true;
        return;
      }

      const entry = filtered[i]!;
      const isLast = i === filtered.length - 1;
      const connector = isLast ? "└── " : "├── ";
      const childPrefix = prefix + (isLast ? "    " : "│   ");
      count += 1;

      if (entry.isDirectory()) {
        lines.push(`${prefix}${connector}${entry.name}/`);
        if (depth < maxDepth) {
          await walk(path.join(dir, entry.name), childPrefix, depth + 1);
        }
      } else {
        const sensitive = isSensitivePath(path.join(dir, entry.name));
        const suffix = sensitive.blocked ? " [excluded: sensitive]" : "";
        lines.push(`${prefix}${connector}${entry.name}${suffix}`);
      }
    }
  }

  await walk(workspaceRoot, "", 1);
  return lines.join("\n");
}

async function runGit(workspaceRoot: string, args: string[], maxBuffer = 8 * 1024 * 1024): Promise<string> {
  const { stdout } = await execFileAsync("git", args, {
    cwd: workspaceRoot,
    maxBuffer,
    windowsHide: true,
    env: { ...process.env, GIT_TERMINAL_PROMPT: "0" },
  });
  return stdout;
}

function isLockfileName(filePath: string): boolean {
  const base = path.posix.basename(toPosix(filePath));
  for (const pattern of LOCKFILE_PATTERNS) {
    if (pattern.startsWith("*.")) {
      if (base.endsWith(pattern.slice(1))) return true;
    } else if (base === pattern) {
      return true;
    }
  }
  return false;
}

export async function collectGitDiff(
  workspaceRoot: string,
  maxDiffBytes = DEFAULT_MAX_DIFF_BYTES,
): Promise<GitDiffBundle> {
  try {
    await runGit(workspaceRoot, ["rev-parse", "--is-inside-work-tree"]);
  } catch (err) {
    return {
      available: false,
      statusText: "",
      diffText: "",
      skippedLockfiles: [],
      truncated: false,
      redactions: 0,
      error: err instanceof Error ? err.message : "Not a git repository",
    };
  }

  let statusRaw = "";
  try {
    statusRaw = await runGit(workspaceRoot, ["status", "--short", "--branch"]);
  } catch (err) {
    statusRaw = `(git status failed: ${err instanceof Error ? err.message : String(err)})`;
  }

  // Detect modified lockfiles & sensitive files so we report exclusions transparently
  const skippedLockfiles: string[] = [];
  const sensitiveExcludes: string[] = [];
  let changedNames: string[] = [];
  try {
    const namesRaw = await runGit(workspaceRoot, ["diff", "--name-only", "HEAD"]);
    changedNames = namesRaw.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
  } catch {
    try {
      const unstaged = await runGit(workspaceRoot, ["diff", "--name-only"]);
      const staged = await runGit(workspaceRoot, ["diff", "--cached", "--name-only"]);
      changedNames = Array.from(
        new Set(
          [...unstaged.split(/\r?\n/), ...staged.split(/\r?\n/)]
            .map((s) => s.trim())
            .filter(Boolean),
        ),
      );
    } catch {
      changedNames = [];
    }
  }

  for (const rel of changedNames) {
    if (isLockfileName(rel)) {
      skippedLockfiles.push(rel);
    } else if (isSensitivePath(rel).blocked) {
      sensitiveExcludes.push(rel);
    }
  }

  const pathspecs = [
    ".",
    ...LOCKFILE_PATTERNS.map((p) => `:!**/${p}`),
    ...LOCKFILE_PATTERNS.map((p) => `:!${p}`),
    ...sensitiveExcludes.map((p) => `:!${p}`),
  ];

  let diffRaw = "";
  try {
    diffRaw = await runGit(workspaceRoot, ["diff", "HEAD", "--", ...pathspecs]);
  } catch {
    // Repo may have no HEAD commit yet; combine staged + unstaged
    try {
      const staged = await runGit(workspaceRoot, ["diff", "--cached", "--", ...pathspecs]);
      const unstaged = await runGit(workspaceRoot, ["diff", "--", ...pathspecs]);
      diffRaw = [staged, unstaged].filter((s) => s.trim().length > 0).join("\n");
    } catch (err) {
      diffRaw = `(git diff unavailable: ${err instanceof Error ? err.message : String(err)})`;
    }
  }

  let truncated = false;
  if (Buffer.byteLength(diffRaw, "utf8") > maxDiffBytes) {
    const sliced = Buffer.from(diffRaw, "utf8").subarray(0, maxDiffBytes).toString("utf8");
    diffRaw = `${sliced}\n\n... [git diff truncated at ${maxDiffBytes} bytes]`;
    truncated = true;
  }

  const statusSanitized = sanitizeText(statusRaw.trim());
  const diffSanitized = sanitizeText(diffRaw.trim());
  const redactions =
    statusSanitized.redactions.totalRedactions + diffSanitized.redactions.totalRedactions;

  return {
    available: true,
    statusText: statusSanitized.content,
    diffText: diffSanitized.content,
    skippedLockfiles: Array.from(new Set(skippedLockfiles)),
    truncated,
    redactions,
  };
}

async function expandDirectoryTargets(
  dirPath: string,
  maxFiles: number,
): Promise<string[]> {
  const results: string[] = [];

  async function walk(current: string): Promise<void> {
    if (results.length >= maxFiles) return;
    let entries;
    try {
      entries = await fs.readdir(current, { withFileTypes: true });
    } catch {
      return;
    }
    entries.sort((a, b) => a.name.localeCompare(b.name));
    for (const entry of entries) {
      if (results.length >= maxFiles) return;
      const full = path.join(current, entry.name);
      if (entry.isDirectory()) {
        if (EXCLUDED_DIRS.has(entry.name)) continue;
        await walk(full);
      } else if (entry.isFile()) {
        results.push(full);
      }
    }
  }

  await walk(dirPath);
  return results;
}

export async function packContextBundle(options: PackContextOptions): Promise<ContextBundle> {
  const workspaceRoot = path.resolve(options.workspaceRoot);
  let rootStat;
  try {
    rootStat = await fs.stat(workspaceRoot);
  } catch {
    throw new Error(
      `Workspace root does not exist: "${workspaceRoot}". Pass a valid absolute project directory.`,
    );
  }
  if (!rootStat.isDirectory()) {
    throw new Error(
      `Workspace root is not a directory: "${workspaceRoot}". Pass the project root folder path.`,
    );
  }
  const maxFileBytes = options.maxFileBytes ?? DEFAULT_MAX_FILE_BYTES;
  const maxTotalBytes = options.maxTotalBytes ?? DEFAULT_MAX_TOTAL_BYTES;
  const maxDiffBytes = options.maxDiffBytes ?? DEFAULT_MAX_DIFF_BYTES;
  const maxExpandedDirFiles = options.maxExpandedDirFiles ?? DEFAULT_MAX_EXPANDED_DIR_FILES;

  const createdAt = new Date().toISOString();
  const redactionSummaries: RedactionSummary[] = [];
  const includedFiles: PackedFileEntry[] = [];
  const skippedFiles: SkippedFileEntry[] = [];

  const treeText = await generateWorkspaceTree(
    workspaceRoot,
    options.treeMaxDepth ?? DEFAULT_TREE_MAX_DEPTH,
    options.treeMaxEntries ?? DEFAULT_TREE_MAX_ENTRIES,
  );

  let activeMemorySection = "";
  let activeMemoryIncluded = false;
  let activeMemoryLines = 0;
  if (options.activeMemoryText && options.activeMemoryText.trim().length > 0) {
    const sanitized = sanitizeText(options.activeMemoryText.trim());
    redactionSummaries.push(sanitized.redactions);
    activeMemorySection = sanitized.content;
    activeMemoryIncluded = true;
    activeMemoryLines = sanitized.content.split(/\r?\n/).length;
  }

  // Resolve file list (deduplicated, with safe directory expansion)
  const resolvedTargets: Array<{ requestedPath: string; absolutePath: string }> = [];
  const seenAbs = new Set<string>();

  for (const rawFile of options.files ?? []) {
    const trimmed = rawFile.trim();
    if (!trimmed) continue;
    const abs = path.isAbsolute(trimmed) ? path.resolve(trimmed) : path.resolve(workspaceRoot, trimmed);
    let stat;
    try {
      stat = await fs.stat(abs);
    } catch {
      skippedFiles.push({ requestedPath: rawFile, reason: "file not found" });
      continue;
    }

    if (stat.isDirectory()) {
      const expanded = await expandDirectoryTargets(abs, maxExpandedDirFiles);
      if (expanded.length === 0) {
        skippedFiles.push({ requestedPath: rawFile, reason: "directory contains no packable files" });
      }
      for (const child of expanded) {
        const key = process.platform === "win32" ? child.toLowerCase() : child;
        if (seenAbs.has(key)) continue;
        seenAbs.add(key);
        resolvedTargets.push({ requestedPath: rawFile, absolutePath: child });
      }
    } else if (stat.isFile()) {
      const key = process.platform === "win32" ? abs.toLowerCase() : abs;
      if (seenAbs.has(key)) continue;
      seenAbs.add(key);
      resolvedTargets.push({ requestedPath: rawFile, absolutePath: abs });
    } else {
      skippedFiles.push({ requestedPath: rawFile, reason: "unsupported filesystem entry" });
    }
  }

  const fileBlocks: string[] = [];
  let accumulatedBytes = 0;

  for (const target of resolvedTargets) {
    const relRaw = path.relative(workspaceRoot, target.absolutePath);
    const displayPath =
      relRaw && !relRaw.startsWith("..") && !path.isAbsolute(relRaw)
        ? toPosix(relRaw)
        : toPosix(target.absolutePath);

    const sensitive = isSensitivePath(displayPath);
    if (sensitive.blocked) {
      skippedFiles.push({
        requestedPath: displayPath,
        reason: `blocked by DLP (${sensitive.reason})`,
      });
      continue;
    }

    const ext = path.extname(target.absolutePath).toLowerCase();
    if (BINARY_EXTENSIONS.has(ext)) {
      skippedFiles.push({
        requestedPath: displayPath,
        reason: `binary extension (${ext})`,
      });
      continue;
    }

    let rawBuf: Buffer;
    try {
      rawBuf = await fs.readFile(target.absolutePath);
    } catch (err) {
      skippedFiles.push({
        requestedPath: displayPath,
        reason: `read error: ${err instanceof Error ? err.message : String(err)}`,
      });
      continue;
    }

    if (isLikelyBinaryBuffer(rawBuf)) {
      skippedFiles.push({
        requestedPath: displayPath,
        reason: "binary content detected",
      });
      continue;
    }

    if (accumulatedBytes >= maxTotalBytes) {
      skippedFiles.push({
        requestedPath: displayPath,
        reason: `total context bundle byte budget (${maxTotalBytes}) reached`,
      });
      continue;
    }

    let truncated = false;
    let sliceLimit = Math.min(maxFileBytes, maxTotalBytes - accumulatedBytes);
    let text: string;
    if (rawBuf.length > sliceLimit) {
      text = rawBuf.subarray(0, sliceLimit).toString("utf8");
      truncated = true;
    } else {
      text = rawBuf.toString("utf8");
    }

    const sanitized = sanitizeText(text);
    redactionSummaries.push(sanitized.redactions);

    const { formatted, lineCount } = formatNumberedLines(sanitized.content);
    const headerNote = truncated
      ? ` (truncated from ${rawBuf.length} bytes to ${sliceLimit} bytes)`
      : "";
    const block = [
      `#### FILE: \`${displayPath}\` (${lineCount} lines${headerNote})`,
      "```text",
      formatted,
      ...(truncated ? ["... [file truncated]"] : []),
      "```",
    ].join("\n");

    const blockBytes = Buffer.byteLength(block, "utf8");
    accumulatedBytes += blockBytes;
    fileBlocks.push(block);
    includedFiles.push({
      requestedPath: target.requestedPath,
      relativePath: displayPath,
      absolutePath: target.absolutePath,
      lineCount,
      byteSize: rawBuf.length,
      truncated,
      redactions: sanitized.redactions.totalRedactions,
    });
  }

  let gitDiff: GitDiffBundle | undefined;
  if (options.includeGitDiff) {
    gitDiff = await collectGitDiff(workspaceRoot, maxDiffBytes);
    if (gitDiff.redactions > 0) {
      redactionSummaries.push({
        totalRedactions: gitDiff.redactions,
        byRule: { git_diff_redactions: gitDiff.redactions },
      });
    }
  }

  let extraContextText = "";
  if (options.extraContext && options.extraContext.trim().length > 0) {
    const sanitized = sanitizeText(options.extraContext.trim());
    redactionSummaries.push(sanitized.redactions);
    extraContextText = sanitized.content;
  }

  const totalRedactions = mergeRedactions(...redactionSummaries);

  const sections: string[] = [
    "# GEMINI ULTRA HARNESS CONTEXT BUNDLE",
    `- Workspace: \`${toPosix(workspaceRoot)}\``,
    `- Mode: \`${options.mode}\``,
    `- Generated At: \`${createdAt}\``,
    `- Packed Files: ${includedFiles.length} (Skipped: ${skippedFiles.length})`,
    `- DLP Redactions Applied: ${totalRedactions.totalRedactions}`,
    "",
  ];

  if (activeMemoryIncluded) {
    sections.push(
      "## [PROJECT ACTIVE MEMORY - INCREMENTAL DELTA]",
      activeMemorySection,
      "",
    );
  }

  sections.push(
    "## [WORKSPACE DIRECTORY TREE]",
    "```text",
    treeText,
    "```",
    "",
  );

  if (fileBlocks.length > 0) {
    sections.push("## [TARGET SOURCE FILES (LINE-NUMBERED)]", ...fileBlocks, "");
  }

  if (gitDiff) {
    sections.push("## [GIT STATUS & DIFF]");
    if (!gitDiff.available) {
      sections.push(`Git unavailable: ${gitDiff.error ?? "not a git repository"}`, "");
    } else {
      sections.push(
        "### git status --short --branch",
        "```text",
        gitDiff.statusText || "(clean working tree)",
        "```",
      );
      if (gitDiff.skippedLockfiles.length > 0) {
        sections.push(
          `> Excluded lockfiles from diff: ${gitDiff.skippedLockfiles.map((f) => `\`${f}\``).join(", ")}`,
        );
      }
      sections.push(
        "### git diff HEAD",
        "```diff",
        gitDiff.diffText || "(no diff)",
        "```",
        "",
      );
    }
  }

  if (extraContextText) {
    sections.push(
      "## [EXTRA CONTEXT / TERMINAL LOGS / STACK TRACE]",
      "```text",
      extraContextText,
      "```",
      "",
    );
  }

  if (skippedFiles.length > 0) {
    sections.push(
      "## [SKIPPED FILES]",
      ...skippedFiles.map((s) => `- \`${s.requestedPath}\`: ${s.reason}`),
      "",
    );
  }

  const bundleText = sections.join("\n");
  const bundleBytes = Buffer.byteLength(bundleText, "utf8");

  return {
    mode: options.mode,
    workspaceRoot,
    createdAt,
    bundleText,
    bundleBytes,
    treeText,
    activeMemoryIncluded,
    activeMemoryLines,
    includedFiles,
    skippedFiles,
    gitDiff,
    redactions: totalRedactions,
  };
}
