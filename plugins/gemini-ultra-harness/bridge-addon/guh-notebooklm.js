// Gemini Ultra Harness (GUH) — NotebookLM Same-Origin MV3 Extension Addon
// Runs strictly inside Chrome MV3 Service Worker using real browser session cookies.
// Zero cookie extraction, zero UI clicking, zero external dependencies.

const NLM_CANDIDATE_ORIGINS = [
  "https://notebook.google.com",
  "https://notebooklm.google.com",
];
const NLM_TOKEN_TTL_MS = 15 * 60_000;
const NLM_DEFAULT_BL = "boq_labs-tailwind-frontend_20260108.06_p0";
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MiB safety cap
const SILENT_TAB_TIMEOUT_MS = 20_000;

const RPC_GET_NOTEBOOK = "rLM1Ne";
const RPC_CREATE_NOTEBOOK = "CCqFvf";
const RPC_DELETE_NOTEBOOK = "WWINqb";
const RPC_ADD_SOURCE_FILE = "o4cbdc";
const RPC_DELETE_SOURCE = "tGMBJ";

const INTERACTIVE_LOGIN_RE =
  /accounts\.google\.com\/(?:v3\/signin|ServiceLogin|AccountChooser|InteractiveLogin|signin\/)/i;
const NLM_HOST_RE = /^https:\/\/notebook(?:lm)?\.google\.com(?:\/|$)/i;

const nlmTokenCache = new Map(); // authSlot -> { at, origin, atToken, sid, bl }

function normalizeAuthSlot(authUser) {
  const raw = typeof authUser === "string" ? authUser.trim() : "";
  if (/^\d+$/.test(raw)) return Number.parseInt(raw, 10);
  return 0;
}

export function stripNotebookPrefix(notebookId) {
  const raw = String(notebookId || "").trim();
  if (!raw) throw new Error("notebookId is required.");
  if (raw.startsWith("notebooks/")) return raw.slice("notebooks/".length);
  const urlMatch = raw.match(/\/notebook\/([0-9a-f-]{16,})/i);
  if (urlMatch && urlMatch[1]) return urlMatch[1];
  return raw;
}

function base64ToUint8Array(base64) {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function extractTokensFromHtml(html, origin) {
  if (/landing-header-signin/i.test(html)) {
    return { signedOut: true };
  }
  const atMatch = html.match(/"SNlM0e":"([^"]{10,300})"/);
  if (!atMatch || !atMatch[1]) {
    return null;
  }
  const sidMatch = html.match(/"FdrFJe":"([^"]+)"/);
  const blMatch = html.match(/"cfb2h":"([^"]+)"/);
  return {
    at: Date.now(),
    origin,
    atToken: atMatch[1],
    sid: sidMatch?.[1] || "",
    bl: blMatch?.[1] || NLM_DEFAULT_BL,
  };
}

async function directFetchNlmTokens(authSlot) {
  let lastErr = null;
  for (const candidateOrigin of NLM_CANDIDATE_ORIGINS) {
    const pageUrl =
      authSlot > 0 ? `${candidateOrigin}/?authuser=${authSlot}` : `${candidateOrigin}/`;
    try {
      const resp = await fetch(pageUrl, {
        method: "GET",
        credentials: "include",
        redirect: "follow",
      });
      if (resp.url && /accounts\.google\.com|\/trynow\b/i.test(resp.url)) {
        lastErr = new Error(`Redirected to sign-in (${resp.url})`);
        continue;
      }
      if (!resp.ok) {
        lastErr = new Error(`HTTP ${resp.status} from ${pageUrl}`);
        continue;
      }
      const html = await resp.text();
      const resolvedOrigin = resp.url ? new URL(resp.url).origin : candidateOrigin;
      const parsed = extractTokensFromHtml(html, resolvedOrigin);
      if (parsed && parsed.signedOut) {
        lastErr = new Error(`Signed-out landing page from ${resolvedOrigin}`);
        continue;
      }
      if (parsed && parsed.atToken) {
        return parsed;
      }
      lastErr = new Error(`No SNlM0e token in HTML from ${resolvedOrigin}`);
    } catch (err) {
      lastErr = new Error(
        `Direct fetch ${pageUrl} failed: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }
  throw lastErr || new Error("Direct NotebookLM token fetch failed.");
}

async function readWizTokensFromTab(tabId) {
  if (typeof chrome?.scripting?.executeScript !== "function") return null;
  const results = await chrome.scripting.executeScript({
    target: { tabId },
    world: "MAIN",
    func: () => {
      const wiz = window.WIZ_global_data || {};
      let atToken = typeof wiz.SNlM0e === "string" ? wiz.SNlM0e : "";
      let sid = typeof wiz.FdrFJe === "string" ? wiz.FdrFJe : "";
      let bl = typeof wiz.cfb2h === "string" ? wiz.cfb2h : "";
      if (!atToken) {
        const html = document.documentElement?.innerHTML || "";
        const mAt = html.match(/"SNlM0e":"([^"]{10,300})"/);
        if (mAt && mAt[1]) atToken = mAt[1];
        if (!sid) {
          const mSid = html.match(/"FdrFJe":"([^"]+)"/);
          if (mSid && mSid[1]) sid = mSid[1];
        }
        if (!bl) {
          const mBl = html.match(/"cfb2h":"([^"]+)"/);
          if (mBl && mBl[1]) bl = mBl[1];
        }
      }
      return {
        origin: location.origin,
        href: location.href,
        title: document.title,
        hasWiz: Boolean(window.WIZ_global_data),
        atToken,
        sid,
        bl,
      };
    },
  });
  const data = results?.[0]?.result;
  if (data && data.atToken && NLM_HOST_RE.test(data.href || "")) {
    return {
      at: Date.now(),
      origin: data.origin,
      atToken: data.atToken,
      sid: data.sid || "",
      bl: data.bl || NLM_DEFAULT_BL,
    };
  }
  return { _diag: data || null };
}

async function silentTabBootstrapNlmTokens(authSlot) {
  if (typeof chrome?.tabs?.query !== "function" || typeof chrome?.tabs?.create !== "function") {
    throw new Error("Chrome tabs API unavailable for NotebookLM session bootstrap.");
  }

  // Tier 2a: Reuse an already-open NotebookLM tab if present (zero tab creation!)
  try {
    const existingTabs = await chrome.tabs.query({
      url: ["https://notebook.google.com/*", "https://notebooklm.google.com/*"],
    });
    for (const tab of existingTabs) {
      if (!Number.isInteger(tab.id)) continue;
      if (/\/trynow\b/i.test(tab.url || "")) continue;
      const tok = await readWizTokensFromTab(tab.id).catch(() => null);
      if (tok && tok.atToken) return tok;
    }
  } catch {
    // proceed to silent background tab
  }

  // Tier 2b: Open a single inactive background tab so Chrome completes Google's silent CheckCookie/PassiveLogin
  const targetUrl =
    authSlot > 0
      ? `https://notebook.google.com/?authuser=${authSlot}`
      : "https://notebook.google.com/";
  const tab = await chrome.tabs.create({ url: targetUrl, active: false });
  if (!Number.isInteger(tab?.id)) {
    throw new Error("Failed to open silent background tab for NotebookLM bootstrap.");
  }
  const tabId = tab.id;

  let lastUrl = targetUrl;
  let lastStatus = "loading";
  let lastDiag = "";
  try {
    const deadline = Date.now() + SILENT_TAB_TIMEOUT_MS;
    while (Date.now() < deadline) {
      const current = await chrome.tabs.get(tabId).catch(() => null);
      if (!current) break;
      const url = current.url || current.pendingUrl || "";
      lastUrl = url;
      lastStatus = current.status || "unknown";
      if (
        current.status === "complete" &&
        ((INTERACTIVE_LOGIN_RE.test(url) && !/[?&]passive=/i.test(url)) || /\/trynow\b/i.test(url))
      ) {
        throw new Error(
          `NotebookLM requires sign-in in Chrome (landed on ${url}). Open https://notebook.google.com/ once in Chrome and sign in.`,
        );
      }
      if (NLM_HOST_RE.test(url) && current.status === "complete") {
        try {
          const tok = await readWizTokensFromTab(tabId);
          if (tok && tok.atToken) return tok;
          lastDiag = JSON.stringify(tok?._diag || null);
        } catch (err) {
          lastDiag = `executeScript err: ${err instanceof Error ? err.message : String(err)}`;
        }
      }
      await new Promise((r) => setTimeout(r, 400));
    }
    throw new Error(
      `Timed out bootstrapping NotebookLM session in Chrome (lastUrl=${lastUrl}, status=${lastStatus}, diag=${lastDiag}). Open https://notebook.google.com/ once in Chrome to verify sign-in.`,
    );
  } finally {
    await chrome.tabs.remove(tabId).catch(() => {});
  }
}

async function fetchNlmTokens(authSlot, forceRefresh = false) {
  const cached = nlmTokenCache.get(authSlot);
  if (!forceRefresh && cached && Date.now() - cached.at < NLM_TOKEN_TTL_MS) {
    return cached;
  }

  let entry = null;
  try {
    entry = await directFetchNlmTokens(authSlot);
  } catch {
    // Fallback to existing tab or silent background tab cookie bootstrap
    entry = await silentTabBootstrapNlmTokens(authSlot);
  }

  nlmTokenCache.set(authSlot, entry);
  return entry;
}

function parseBatchExecuteChunks(rawText) {
  let text = String(rawText || "");
  if (text.startsWith(")]}'")) {
    text = text.slice(4);
  }
  const lines = text.trim().split(/\r?\n/);
  const chunks = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i].trim();
    if (!line) {
      i += 1;
      continue;
    }
    if (/^\d+$/.test(line)) {
      i += 1;
      if (i < lines.length) {
        try {
          chunks.push(JSON.parse(lines[i]));
        } catch {
          // ignore non-json chunk
        }
      }
      i += 1;
    } else {
      try {
        chunks.push(JSON.parse(line));
      } catch {
        // ignore
      }
      i += 1;
    }
  }
  return chunks;
}

function extractRpcResult(chunks, rpcId) {
  for (const chunk of chunks) {
    if (!Array.isArray(chunk)) continue;
    for (const item of chunk) {
      if (!Array.isArray(item) || item.length < 3) continue;
      if (item[0] !== "wrb.fr" || item[1] !== rpcId) continue;

      if (item.length > 5 && Array.isArray(item[5]) && item[5].length > 0) {
        const errCode = typeof item[5][0] === "number" ? item[5][0] : null;
        if (errCode !== null) {
          const err = new Error(`NotebookLM RPC ${rpcId} error (code ${errCode})`);
          err.rpcErrorCode = errCode;
          throw err;
        }
      }

      if (typeof item[2] === "string") {
        try {
          return JSON.parse(item[2]);
        } catch {
          return item[2];
        }
      }
      return item[2] ?? null;
    }
  }
  return null;
}

async function callNlmRpc(authSlot, rpcId, params, sourcePath = "/", attempt = 0) {
  const tokens = await fetchNlmTokens(authSlot, attempt > 0);
  const query = new URLSearchParams({
    rpcids: rpcId,
    "source-path": sourcePath,
    bl: tokens.bl,
    hl: "en",
    rt: "c",
  });
  if (tokens.sid) query.set("f.sid", tokens.sid);
  if (authSlot > 0) query.set("authuser", String(authSlot));

  const url = `${tokens.origin}/_/LabsTailwindUi/data/batchexecute?${query.toString()}`;
  const fReq = JSON.stringify([[[rpcId, JSON.stringify(params), null, "generic"]]]);
  const body = `f.req=${encodeURIComponent(fReq)}&at=${encodeURIComponent(tokens.atToken)}&`;

  let resp;
  try {
    resp = await fetch(url, {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8",
        "X-Same-Domain": "1",
      },
      body,
    });
  } catch (err) {
    if (attempt === 0) {
      nlmTokenCache.delete(authSlot);
      return callNlmRpc(authSlot, rpcId, params, sourcePath, 1);
    }
    throw new Error(
      `[NLM RPC ${rpcId}] fetch ${tokens.origin} failed: ${err instanceof Error ? err.message : String(err)}`,
    );
  }

  if ((resp.status === 401 || resp.status === 403) && attempt === 0) {
    nlmTokenCache.delete(authSlot);
    return callNlmRpc(authSlot, rpcId, params, sourcePath, 1);
  }
  if (!resp.ok) {
    throw new Error(`NotebookLM RPC ${rpcId} HTTP ${resp.status} (${tokens.origin})`);
  }

  const text = await resp.text();
  const chunks = parseBatchExecuteChunks(text);
  try {
    return extractRpcResult(chunks, rpcId);
  } catch (err) {
    if (err && err.rpcErrorCode === 16 && attempt === 0) {
      nlmTokenCache.delete(authSlot);
      return callNlmRpc(authSlot, rpcId, params, sourcePath, 1);
    }
    throw err;
  }
}

function extractFirstStringId(data) {
  if (typeof data === "string" && data.trim().length > 0) return data.trim();
  if (Array.isArray(data) && data.length > 0) return extractFirstStringId(data[0]);
  return null;
}

function parseSourcesFromNotebookPayload(result) {
  if (!Array.isArray(result) || result.length === 0) {
    return { title: "", sources: [] };
  }
  const data = Array.isArray(result[0]) ? result[0] : result;
  const title = typeof data[0] === "string" ? data[0] : "";
  const rawSources = Array.isArray(data[1]) ? data[1] : [];
  const sources = [];
  for (const src of rawSources) {
    if (!Array.isArray(src) || src.length < 2) continue;
    const id = Array.isArray(src[0]) && typeof src[0][0] === "string" ? src[0][0] : null;
    if (!id) continue;
    const srcTitle = typeof src[1] === "string" ? src[1] : "Untitled";
    const status =
      Array.isArray(src[3]) && typeof src[3][1] === "number" ? src[3][1] : 2;
    sources.push({ id, title: srcTitle, status });
  }
  return { title, sources };
}

async function nlmListSources(params) {
  const authSlot = normalizeAuthSlot(params?.authUser);
  const uuid = stripNotebookPrefix(params?.notebookId);
  const res = await callNlmRpc(
    authSlot,
    RPC_GET_NOTEBOOK,
    [uuid, null, [2], null, 0],
    `/notebook/${uuid}`,
  );
  const parsed = parseSourcesFromNotebookPayload(res);
  return {
    ok: true,
    notebookId: `notebooks/${uuid}`,
    rawId: uuid,
    title: parsed.title,
    sources: parsed.sources,
  };
}

async function nlmCreateNotebook(params) {
  const authSlot = normalizeAuthSlot(params?.authUser);
  const title =
    typeof params?.title === "string" && params.title.trim()
      ? params.title.trim()
      : "Untitled notebook";
  const res = await callNlmRpc(
    authSlot,
    RPC_CREATE_NOTEBOOK,
    [title, null, null, [2], [1, null, null, null, null, null, null, null, null, null, [1]]],
    "/",
  );
  const uuid = Array.isArray(res) && typeof res[2] === "string" ? res[2] : null;
  if (!uuid) {
    throw new Error("NotebookLM create_notebook did not return a notebook UUID.");
  }
  return {
    ok: true,
    notebookId: `notebooks/${uuid}`,
    rawId: uuid,
    title,
  };
}

async function nlmDeleteNotebook(params) {
  const authSlot = normalizeAuthSlot(params?.authUser);
  const uuid = stripNotebookPrefix(params?.notebookId);
  await callNlmRpc(authSlot, RPC_DELETE_NOTEBOOK, [[uuid], [2]], "/");
  return {
    ok: true,
    deleted: true,
    notebookId: `notebooks/${uuid}`,
  };
}

async function nlmDeleteSources(params) {
  const authSlot = normalizeAuthSlot(params?.authUser);
  const uuid = stripNotebookPrefix(params?.notebookId);
  const sourceIds = Array.isArray(params?.sourceIds)
    ? params.sourceIds
        .filter((s) => typeof s === "string" && s.trim().length > 0)
        .map((s) => s.trim())
    : [];
  if (sourceIds.length === 0) {
    return { ok: true, notebookId: `notebooks/${uuid}`, deletedIds: [] };
  }
  await callNlmRpc(
    authSlot,
    RPC_DELETE_SOURCE,
    [sourceIds.map((id) => [id]), [2]],
    `/notebook/${uuid}`,
  );
  return {
    ok: true,
    notebookId: `notebooks/${uuid}`,
    deletedIds: sourceIds,
  };
}

async function nlmUploadSource(params) {
  const authSlot = normalizeAuthSlot(params?.authUser);
  const uuid = stripNotebookPrefix(params?.notebookId);
  const filename =
    typeof params?.filename === "string" && params.filename.trim()
      ? params.filename.trim()
      : "snapshot.md";
  const contentBase64 = typeof params?.contentBase64 === "string" ? params.contentBase64 : "";
  if (!contentBase64) {
    throw new Error("contentBase64 is required and must be non-empty.");
  }

  const fileBytes = base64ToUint8Array(contentBase64);
  if (fileBytes.byteLength === 0) {
    throw new Error("Refusing to upload empty file.");
  }
  if (fileBytes.byteLength > MAX_UPLOAD_BYTES) {
    throw new Error(`File exceeds ${MAX_UPLOAD_BYTES} byte upload limit.`);
  }

  const replaceTitlePrefix =
    typeof params?.replaceTitlePrefix === "string" && params.replaceTitlePrefix.trim()
      ? params.replaceTitlePrefix.trim()
      : null;
  const explicitReplaceIds = Array.isArray(params?.replaceSourceIds)
    ? params.replaceSourceIds.filter((id) => typeof id === "string" && id.trim().length > 0)
    : [];

  // Snapshot existing matching sources BEFORE upload, but ONLY delete AFTER upload succeeds
  let staleIdsToDelete = [...explicitReplaceIds];
  if (replaceTitlePrefix) {
    try {
      const existing = await nlmListSources({ notebookId: uuid, authUser: params?.authUser });
      for (const src of existing.sources) {
        if (src.title.startsWith(replaceTitlePrefix) && !staleIdsToDelete.includes(src.id)) {
          staleIdsToDelete.push(src.id);
        }
      }
    } catch {
      // Non-fatal: continue uploading the new source even if listing fails
    }
  }

  // Step 1: Register file source intent (RPC o4cbdc)
  const regResult = await callNlmRpc(
    authSlot,
    RPC_ADD_SOURCE_FILE,
    [[[filename]], uuid, [2], [1, null, null, null, null, null, null, null, null, null, [1]]],
    `/notebook/${uuid}`,
  );
  const sourceId = extractFirstStringId(regResult);
  if (!sourceId) {
    throw new Error(`[Step 1 o4cbdc] Failed to obtain SOURCE_ID for "${filename}".`);
  }

  // Step 2: Start resumable upload session
  const tokens = await fetchNlmTokens(authSlot, false);
  const startUrl = `${tokens.origin}/upload/_/?authuser=${authSlot}`;
  let startResp;
  try {
    startResp = await fetch(startUrl, {
      method: "POST",
      credentials: "include",
      headers: {
        Accept: "*/*",
        "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8",
        "x-goog-authuser": String(authSlot),
        "x-goog-upload-command": "start",
        "x-goog-upload-header-content-length": String(fileBytes.byteLength),
        "x-goog-upload-protocol": "resumable",
      },
      body: JSON.stringify({
        PROJECT_ID: uuid,
        SOURCE_NAME: filename,
        SOURCE_ID: sourceId,
      }),
    });
  } catch (err) {
    throw new Error(
      `[Step 2 upload-start] fetch ${startUrl} failed: ${err instanceof Error ? err.message : String(err)}`,
    );
  }

  if (!startResp.ok) {
    throw new Error(`[Step 2 upload-start] HTTP ${startResp.status} from ${startUrl}`);
  }
  const uploadUrl = startResp.headers.get("x-goog-upload-url");
  if (!uploadUrl) {
    throw new Error("[Step 2 upload-start] Response missing x-goog-upload-url header.");
  }

  // Step 3: Upload and finalize file bytes
  let uploadResp;
  try {
    uploadResp = await fetch(uploadUrl, {
      method: "POST",
      credentials: "include",
      headers: {
        Accept: "*/*",
        "Content-Type": "application/x-www-form-urlencoded;charset=utf-8",
        "x-goog-authuser": String(authSlot),
        "x-goog-upload-command": "upload, finalize",
        "x-goog-upload-offset": "0",
      },
      body: fileBytes,
    });
  } catch (err) {
    let uploadOrigin = "<unknown>";
    try {
      uploadOrigin = new URL(uploadUrl).origin;
    } catch {
      // ignore
    }
    throw new Error(
      `[Step 3 upload-finalize] fetch ${uploadOrigin} failed: ${err instanceof Error ? err.message : String(err)}`,
    );
  }

  if (!uploadResp.ok) {
    throw new Error(`[Step 3 upload-finalize] HTTP ${uploadResp.status}`);
  }

  // Step 4: Optionally poll until source is indexed & ready (status === 2)
  let finalStatus = 1;
  const waitReady = params?.waitReady !== false;
  const waitTimeoutMs =
    typeof params?.waitTimeoutMs === "number" && params.waitTimeoutMs > 0
      ? Math.min(180_000, params.waitTimeoutMs)
      : 60_000;

  if (waitReady) {
    const deadline = Date.now() + waitTimeoutMs;
    while (Date.now() < deadline) {
      await new Promise((r) => setTimeout(r, 1500));
      try {
        const listed = await nlmListSources({ notebookId: uuid, authUser: params?.authUser });
        const found = listed.sources.find((s) => s.id === sourceId);
        if (found) {
          finalStatus = found.status;
          if (found.status === 2) break;
          if (found.status === 3) {
            throw new Error(`NotebookLM reported ingestion error (status=3) for "${filename}".`);
          }
        }
      } catch (err) {
        if (err instanceof Error && err.message.includes("ingestion error")) {
          throw err;
        }
      }
    }
  }

  // Step 5: Atomically remove stale previous GUH snapshots ONLY after new upload succeeded
  staleIdsToDelete = staleIdsToDelete.filter((id) => id !== sourceId);
  let replacedSourceIds = [];
  if (staleIdsToDelete.length > 0) {
    try {
      const del = await nlmDeleteSources({
        notebookId: uuid,
        sourceIds: staleIdsToDelete,
        authUser: params?.authUser,
      });
      replacedSourceIds = del.deletedIds;
    } catch {
      // Non-fatal: new source is already uploaded & ready
    }
  }

  return {
    ok: true,
    notebookId: `notebooks/${uuid}`,
    sourceId,
    title: filename,
    bytes: fileBytes.byteLength,
    status: finalStatus,
    ready: finalStatus === 2,
    replacedSourceIds,
  };
}

export async function handleGuhNlmRpc(method, params) {
  switch (method) {
    case "guh_nlm_create_notebook":
      return nlmCreateNotebook(params);
    case "guh_nlm_delete_notebook":
      return nlmDeleteNotebook(params);
    case "guh_nlm_list_sources":
      return nlmListSources(params);
    case "guh_nlm_upload_source":
      return nlmUploadSource(params);
    case "guh_nlm_delete_sources":
      return nlmDeleteSources(params);
    default:
      throw new Error(`Unknown GUH NotebookLM RPC method: ${method}`);
  }
}
