import path from "node:path";
import type { RedactionSummary, SanitizeResult } from "../types.js";

export const REDACTED_MARKER = "[REDACTED_SECRET]";

const SENSITIVE_DIR_SEGMENTS = new Set([
  ".ssh",
  ".gnupg",
  ".aws",
  ".kube",
]);

const ALLOWED_ENV_TEMPLATES = new Set([
  ".env.example",
  ".env.sample",
  ".env.template",
  ".env.dist",
]);

const SENSITIVE_EXACT_BASENAMES = new Set([
  ".env",
  ".npmrc",
  ".pypirc",
  ".netrc",
  ".htpasswd",
  "id_rsa",
  "id_ed25519",
  "id_ecdsa",
  "id_dsa",
  "bridge.json",
  "local-config.json",
  "oauth_creds.json",
  "google_accounts.json",
  "antigravity-oauth-token",
  "credentials.json",
  "secrets.json",
  "secrets.yaml",
  "secrets.yml",
  "kubeconfig",
]);

const SENSITIVE_EXTENSIONS = new Set([
  ".pem",
  ".key",
  ".p12",
  ".pfx",
  ".jks",
  ".keystore",
  ".ppk",
  ".kdbx",
  ".crt",
  ".der",
]);

const SENSITIVE_NAME_PATTERNS: Array<{ pattern: RegExp; reason: string }> = [
  { pattern: /^\.env(\..+)?$/i, reason: "environment secret file" },
  { pattern: /^id_(rsa|ed25519|ecdsa|dsa)(\..+)?$/i, reason: "SSH private key file" },
  { pattern: /service[_-]?account.*\.json$/i, reason: "cloud service account key file" },
  { pattern: /(^|[._-])secret(s)?\.(json|ya?ml|toml|ini|txt)$/i, reason: "secrets configuration file" },
  { pattern: /(^|[._-])credentials?\.(json|ya?ml|toml|ini|txt)$/i, reason: "credentials file" },
];

export function isSensitivePath(filePath: string): { blocked: boolean; reason?: string } {
  const normalized = filePath.replace(/\\/g, "/");
  const segments = normalized.split("/").filter(Boolean);
  for (const seg of segments.slice(0, -1)) {
    if (SENSITIVE_DIR_SEGMENTS.has(seg.toLowerCase())) {
      return { blocked: true, reason: `sensitive directory segment (${seg})` };
    }
  }

  const base = path.posix.basename(normalized);
  const lower = base.toLowerCase();

  if (ALLOWED_ENV_TEMPLATES.has(lower)) {
    return { blocked: false };
  }

  if (SENSITIVE_EXACT_BASENAMES.has(lower)) {
    return { blocked: true, reason: `sensitive filename (${base})` };
  }

  const ext = path.posix.extname(lower);
  if (ext && SENSITIVE_EXTENSIONS.has(ext)) {
    return { blocked: true, reason: `sensitive key/certificate extension (${ext})` };
  }

  for (const rule of SENSITIVE_NAME_PATTERNS) {
    if (rule.pattern.test(base)) {
      return { blocked: true, reason: `${rule.reason} (${base})` };
    }
  }

  return { blocked: false };
}

interface RedactionRule {
  name: string;
  regex: RegExp;
  replace: (match: string, ...groups: string[]) => string | null;
}

const SAFE_PLACEHOLDER_RE =
  /^(?:\[REDACTED_SECRET\]|\[REDACTED\]|<[^>]+>|\$\{[^}]+\}|\$[A-Z0-9_]+|process\.env\.[A-Z0-9_]+|env\.[A-Z0-9_]+|os\.environ(?:\[[^\]]+\]|\.get\([^)]+\))?|your[_-].*|example[_-]?.*|changeme|placeholder|dummy|test[_-]?key|fake[_-]?.*|none|null|undefined|true|false|\*+|x{4,})$/i;

function isPlaceholderValue(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return true;
  if (trimmed.includes(REDACTED_MARKER) || trimmed.startsWith("[REDACTED")) return true;
  return SAFE_PLACEHOLDER_RE.test(trimmed);
}

const REDACTION_RULES: RedactionRule[] = [
  {
    name: "private_key_block",
    regex: /-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z0-9 ]*PRIVATE KEY-----/g,
    replace: () => REDACTED_MARKER,
  },
  {
    name: "google_api_key",
    regex: /\bAIza[0-9A-Za-z\-_]{35,45}\b/g,
    replace: () => REDACTED_MARKER,
  },
  {
    name: "anthropic_api_key",
    regex: /\bsk-ant-[A-Za-z0-9\-_]{20,}\b/g,
    replace: () => REDACTED_MARKER,
  },
  {
    name: "openai_or_stripe_key",
    regex: /\b(?:sk-proj-[A-Za-z0-9\-_]{20,}|sk-(?:live|test)_[A-Za-z0-9]{16,}|pk-(?:live|test)_[A-Za-z0-9]{16,}|rk-(?:live|test)_[A-Za-z0-9]{16,}|sk-[A-Za-z0-9]{20,})\b/g,
    replace: () => REDACTED_MARKER,
  },
  {
    name: "github_token",
    regex: /\b(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{22,})\b/g,
    replace: () => REDACTED_MARKER,
  },
  {
    name: "aws_access_key",
    regex: /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/g,
    replace: () => REDACTED_MARKER,
  },
  {
    name: "slack_token",
    regex: /\bxox[baprs]-[0-9A-Za-z-]{10,}\b/g,
    replace: () => REDACTED_MARKER,
  },
  {
    name: "huggingface_token",
    regex: /\bhf_[A-Za-z0-9]{20,}\b/g,
    replace: () => REDACTED_MARKER,
  },
  {
    name: "jwt_token",
    regex: /\beyJ[A-Za-z0-9\-_]{10,}\.eyJ[A-Za-z0-9\-_]{10,}\.[A-Za-z0-9\-_]{10,}\b/g,
    replace: () => REDACTED_MARKER,
  },
  {
    name: "auth_header_token",
    regex: /(\bAuthorization\s*[:=]\s*["']?(?:Bearer|Basic|Token)\s+)([^\s"'`<>,;]{12,})/gi,
    replace: (_m, prefix, secret) =>
      isPlaceholderValue(secret ?? "") ? null : `${prefix}${REDACTED_MARKER}`,
  },
  {
    name: "bearer_token",
    regex: /(\bBearer\s+)([A-Za-z0-9\-._~+/]{20,}=*)/g,
    replace: (_m, prefix, secret) =>
      isPlaceholderValue(secret ?? "") ? null : `${prefix}${REDACTED_MARKER}`,
  },
  {
    name: "uri_credentials",
    regex: /((?:postgres(?:ql)?|mysql|mariadb|mongodb(?:\+srv)?|redis|rediss|amqp|amqps|mssql|ftp|sftp|https?):\/\/[^/\s:@"'`]+:)([^@\s"'`]+)(@)/gi,
    replace: (_m, prefix, password, suffix) =>
      isPlaceholderValue(password ?? "") ? null : `${prefix}${REDACTED_MARKER}${suffix}`,
  },
  {
    name: "generic_secret_assignment",
    regex: /((?:api[_-]?key|api[_-]?secret|access[_-]?token|refresh[_-]?token|auth[_-]?token|client[_-]?secret|private[_-]?key|secret[_-]?key|signing[_-]?secret|webhook[_-]?secret|db[_-]?password|database[_-]?password|aws_secret_access_key|gemini[_-]?extension[_-]?token|passwd|password)["']?\s*[:=]\s*["']?)(\[REDACTED_SECRET\]|\$\{[^}\s]+\}|[^\s"'`,;}\])]{8,})/gi,
    replace: (_m, prefix, value) =>
      isPlaceholderValue(value ?? "") ? null : `${prefix}${REDACTED_MARKER}`,
  },
];

export function emptyRedactionSummary(): RedactionSummary {
  return { totalRedactions: 0, byRule: {} };
}

export function mergeRedactions(...summaries: RedactionSummary[]): RedactionSummary {
  const merged = emptyRedactionSummary();
  for (const s of summaries) {
    merged.totalRedactions += s.totalRedactions;
    for (const [rule, count] of Object.entries(s.byRule)) {
      merged.byRule[rule] = (merged.byRule[rule] ?? 0) + count;
    }
  }
  return merged;
}

export function sanitizeText(input: string): SanitizeResult {
  if (!input) {
    return { content: input, redactions: emptyRedactionSummary() };
  }

  let content = input;
  const byRule: Record<string, number> = {};
  let totalRedactions = 0;

  for (const rule of REDACTION_RULES) {
    content = content.replace(rule.regex, (match, ...args) => {
      const groups = args.slice(0, -2) as string[];
      const replacement = rule.replace(match, ...groups);
      if (replacement === null || replacement === match) {
        return match;
      }
      totalRedactions += 1;
      byRule[rule.name] = (byRule[rule.name] ?? 0) + 1;
      return replacement;
    });
  }

  return {
    content,
    redactions: { totalRedactions, byRule },
  };
}
