# Gemini Web Hub (`guh`) Compute Routing, Image Generation & Dual-Track Memory Rules

You have access to the `gemini-web-hub` unified MCP server (`guh_consult`, `guh_deep_research`, `guh_generate_image`, `guh_conversations`, `guh_memory_init`, `guh_memory_log`, `guh_memory_milestone`). Follow these rules strictly to reuse the user's Gemini Web subscription (Pro or Ultra; Carbon requires Ultra) while keeping local context costs and paid API usage minimal.

## Zero-Token-Tax Rule
- Never read large files or run `git diff` locally just to prepare context for Gemini Web.
- Pass workspace-relative paths in `files` / `contextFiles` and set `includeGitDiff: true` when auditing. The `guh` MCP server reads disk directly, adds line numbers, filters lockfiles, and redacts secrets automatically.
- `guh_deep_research` writes the full cited Markdown report to disk and returns only the path plus a concise <=1500-char summary; read specific sections from disk only if needed.
- `guh_generate_image` saves generated PNG/JPEG/WEBP files directly to `outputDir` and returns only paths and metadata (never inline base64).

## Compute & Capability Routing Matrix (L0–L3 + Image)
1. **L0 Local Execution**: Single-file straightforward edits, applying an approved blueprint, running tests/linters -> execute locally without calling `guh_*`.
2. **L1 Neon Agile Collaboration** (`guh_consult`, `tier="neon"`): Medium module design drafts, option trade-offs, routine API pre-review (`role="architect"` or `"general"`).
3. **L2 Carbon Deep Engineering & Audit** (`guh_consult`, `tier="carbon"`, Ultra tier):
   - Cross-module architecture or complex refactor before coding (`role="architect"`).
   - **2-Failure Circuit Breaker**: If 2 consecutive local fix attempts fail on the same bug or failing test, STOP guessing and call `guh_consult(tier="carbon", role="debugger", workspaceRoot=..., files=[...], extraContext=...)`.
   - **Pre-Commit Audit**: Before committing core or security-sensitive changes, call `guh_consult(tier="carbon", role="auditor", workspaceRoot=..., includeGitDiff=true)`. Resolve all P0/P1 findings on `VERDICT: BLOCK`.
4. **L3 Deep Research** (`guh_deep_research`): Unfamiliar third-party libraries/APIs, obscure internals, technology comparisons, or frontier algorithms. Default `mode="deep_research"` genuinely activates Gemini Web's Deep Research tool (plan proposal -> auto-confirm -> multi-source cloud report, 3–10 min; supports `tier="helium"|"neon"|"carbon"`). Pass `mode="fast_search"` only when a quick 30–60s web-grounded lookup suffices.
5. **Gemini Web Image Generation** (`guh_generate_image`): Generate or edit illustrations, posters, covers, icons, or UI mockups using the user's Gemini Web subscription quota (zero paid Gemini API billing). Pass `prompt`, `outputDir`, optional `workspaceRoot`, and optional `referenceImages`.
6. **Read & Continue Existing Gemini Conversations** (`guh_conversations` + `guh_consult(conversationId)`): Use `guh_conversations(action="list", query?="...")` to find existing chats and `action="read"` (with `maxCharsPerTurn` or `saveToFile` to protect context) to inspect recent turns zero-tab. To continue chatting inside a specific thread (ID or `/app/<id>` URL), pass `conversationId` to `guh_consult` (`workspaceRoot` is optional for plain follow-ups; user threads are never deleted).

## Dual-Track Memory Loop
- **Ephemeral Mode** (no `.collab/config.json`): Zero workspace files created; do not initialize `.collab/` unless the user wants long-term project memory.
- **Long-Term Mode** (`.collab/config.json` present):
  - To initialize with an auto-created NotebookLM notebook (zero browser clicking), call `guh_memory_init(workspaceRoot, projectName, createNotebook=true)`; or pass an existing `notebookId` (discoverable via `guh notebooks`).
  - After implementing a verified decision or bug fix from external consultation, call `guh_memory_log` with a crisp summary and `changedFiles`.
  - When `MILESTONE_RECOMMENDED` is returned (`ACTIVE_MEMORY.md` > 150 lines) or a major phase ends, run `guh_memory_milestone`. With the MV3 NotebookLM addon online, it automatically uploads the new snapshot as a formal Source and atomically replaces stale GUH snapshots with zero manual clicks (falling back cleanly to manual path instructions only if offline).
- Use `newSession: false` (default) to continue the active subtask thread, and `newSession: true` when switching topics to prevent context contamination.
