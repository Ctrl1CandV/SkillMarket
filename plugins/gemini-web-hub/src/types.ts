export type ConsultTier = "helium" | "neon" | "carbon";

export type ResearchTier = ConsultTier;

export type ConsultRole = "architect" | "debugger" | "auditor" | "general";

export type HarnessTarget = "antigravity" | "claude-code" | "cursor" | "pi" | "generic" | "all";

export type MemoryMode = "ephemeral" | "long-term";

export interface CollabConfig {
  version: 1;
  projectName: string;
  createdAt: string;
  updatedAt: string;
  notebookIds: string[];
  sessionKey: string;
  sessionGeneration: number;
  milestoneCount: number;
  lastMilestoneAt?: string;
  authUser?: string;
}

export interface RedactionSummary {
  totalRedactions: number;
  byRule: Record<string, number>;
}

export interface SanitizeResult {
  content: string;
  redactions: RedactionSummary;
}

export interface PackedFileEntry {
  requestedPath: string;
  relativePath: string;
  absolutePath: string;
  lineCount: number;
  byteSize: number;
  truncated: boolean;
  redactions: number;
}

export interface SkippedFileEntry {
  requestedPath: string;
  reason: string;
}

export interface GitDiffBundle {
  available: boolean;
  statusText: string;
  diffText: string;
  skippedLockfiles: string[];
  truncated: boolean;
  redactions: number;
  error?: string;
}

export interface ContextBundle {
  mode: MemoryMode;
  workspaceRoot: string;
  createdAt: string;
  bundleText: string;
  bundleBytes: number;
  treeText: string;
  activeMemoryIncluded: boolean;
  activeMemoryLines: number;
  includedFiles: PackedFileEntry[];
  skippedFiles: SkippedFileEntry[];
  gitDiff?: GitDiffBundle;
  redactions: RedactionSummary;
}

export interface BridgeModelOption {
  label: string;
  description?: string;
  selected?: boolean;
  disabled?: boolean;
}

export interface BridgeNotebook {
  id: string;
  displayName: string;
  updatedAt?: string;
  sourceCount?: number;
}

export interface NotebookSourceSummary {
  id: string;
  title: string;
  status: number;
}

export interface NotebookUploadResult {
  ok: boolean;
  notebookId: string;
  sourceId: string;
  title: string;
  bytes: number;
  status: number;
  ready: boolean;
  replacedSourceIds: string[];
}

export interface BridgeSourceLink {
  title: string;
  url: string;
  domain?: string;
}

export interface BridgeCapabilities {
  reachable: boolean;
  daemonPort: number;
  bridgeDir?: string;
  bridgeConfigPath: string;
  extensionConnected: boolean;
  zeroTabReady: boolean;
  sessionStatus: string;
  models: BridgeModelOption[];
  currentModel: string | null;
  availableTools: string[];
  supportsNotebookList: boolean;
  supportsNotebookSourceUpload: boolean;
  supportsDeepResearch: boolean;
  supportsFileUpload: boolean;
  maxUploadFiles: number;
  inlineTextLimitBytes: number;
  error?: string;
}

export interface SavedImageArtifact {
  path: string;
  mimeType: string;
  bytes: number;
  width: number;
  height: number;
  alt?: string;
}

export interface FailedImageArtifact {
  url: string;
  reason: string;
}

export interface BridgeConversationSummary {
  id: string;
  title: string;
  url: string;
  pinned: boolean;
  active?: boolean;
}

export interface BridgeConversationTurn {
  index: number;
  userText: string;
  assistantMarkdown: string;
  thoughts?: string;
  sources?: BridgeSourceLink[];
  canvas?: { title?: string; content: string; language?: string };
}

export interface BridgeConversationDetail {
  ok: boolean;
  conversationId: string | null;
  title: string | null;
  url: string;
  status: string;
  transport?: string;
  turns: BridgeConversationTurn[];
  error?: string;
}

export interface BridgeAskRequest {
  prompt: string;
  tier?: ResearchTier;
  modelOverride?: string;
  feature?: "default" | "deep_research" | "create_image" | "canvas";
  isolation?: "temporary" | "session";
  sessionKey?: string;
  conversationId?: string;
  newChat?: boolean;
  keepInHistory?: boolean;
  notebookIds?: string[];
  files?: string[];
  authUser?: string;
  researchPlanAction?: "auto_confirm" | "pause";
  includeThoughts?: boolean;
  includeSources?: boolean;
  saveToFile?: string;
  overwriteSaveFile?: boolean;
  downloadImagesDir?: string;
  includeImagesInline?: boolean;
  maxResponseChars?: number;
  timeoutMs?: number;
  onProgress?: (event: BridgeProgressEvent) => void;
}

export interface BridgeProgressEvent {
  stage: string;
  message: string;
  elapsedMs: number;
  textChars?: number;
  thoughtChars?: number;
  jobId?: string;
}

export interface BridgeAskResponse {
  ok: boolean;
  markdown: string;
  plainText?: string;
  truncated: boolean;
  totalChars: number;
  requestedModel?: string | null;
  reportedModel?: string | null;
  modelDowngraded?: boolean;
  conversationId: string | null;
  sessionKey?: string;
  jobId?: string;
  durationMs: number;
  sources: BridgeSourceLink[];
  savedFile?: { path: string; bytes: number };
  savedImages?: SavedImageArtifact[];
  failedImages?: FailedImageArtifact[];
  researchPlanConfirmed?: boolean;
  status: string;
  error?: string;
  actionRequired?: string;
}

export interface MemoryLogResult {
  workspaceRoot: string;
  activeMemoryPath: string;
  lineCount: number;
  thresholdLines: number;
  milestoneRecommended: boolean;
  flag?: "MILESTONE_RECOMMENDED";
}

export interface MemoryMilestoneResult {
  workspaceRoot: string;
  milestoneTitle: string;
  knowledgeBasePath: string;
  snapshotPath: string;
  snapshotTitlePrefix: string;
  activeMemoryPath: string;
  archivedEntryCount: number;
  previousSessionKey: string;
  newSessionKey: string;
  notebookIds: string[];
  notebookSyncStatus: "synced" | "partial" | "manual_upload_required";
  syncedNotebooks?: NotebookUploadResult[];
  syncErrors?: Array<{ notebookId: string; error: string }>;
  notebookSyncInstructions: string;
}

export interface DoctorCheckItem {
  id: string;
  label: string;
  status: "ok" | "warn" | "fail";
  detail: string;
  hint?: string;
}

export interface DoctorReport {
  ok: boolean;
  checkedAt: string;
  checks: DoctorCheckItem[];
}
