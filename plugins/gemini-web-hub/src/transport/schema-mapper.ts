import type { BridgeCapabilities, BridgeModelOption, ConsultTier } from "../types.js";

export const DEFAULT_LONG_TIMEOUT_MS = 1_200_000; // 20 minutes
export const BRIDGE_ASK_MAX_TIMEOUT_MS = 900_000; // gemini-app-bridge ASK_INPUT Zod cap
export const BRIDGE_INLINE_SOFT_LIMIT_BYTES = 64 * 1024;

const TIER_MATCHERS: Record<ConsultTier, { patterns: RegExp[]; fallback: string }> = {
  carbon: {
    patterns: [/\bcarbon\b/i, /\bargon\b/i, /code\s*&\s*complex/i, /deep\s*think/i],
    fallback: "Carbon",
  },
  neon: {
    patterns: [/\bneon\b/i, /deeper\s*analysis/i, /\bpro\b/i],
    fallback: "Neon",
  },
};

export function mapTierToBridgeModel(
  tier: ConsultTier,
  availableModels: BridgeModelOption[] = [],
  override?: string,
): { model: string; matchedFromLiveCatalog: boolean; catalogLabel?: string } {
  if (override?.trim()) {
    return { model: override.trim(), matchedFromLiveCatalog: false };
  }

  const rule = TIER_MATCHERS[tier];
  const enabledModels = availableModels.filter((m) => !m.disabled);

  for (const pattern of rule.patterns) {
    const exactOrLabel = enabledModels.find((m) => pattern.test(m.label));
    if (exactOrLabel) {
      // Preserve canonical Carbon/Neon alias when Gemini Web uses descriptive UI labels
      // (e.g. "Code & complex work") so gemini-app-bridge's Carbon/Neon timeout & hex routers always match.
      const hasCanonicalName =
        tier === "carbon"
          ? /\b(carbon|argon)\b/i.test(exactOrLabel.label)
          : /\bneon\b/i.test(exactOrLabel.label);
      return {
        model: hasCanonicalName ? exactOrLabel.label : rule.fallback,
        matchedFromLiveCatalog: true,
        catalogLabel: exactOrLabel.label,
      };
    }
    const byDesc = enabledModels.find((m) => m.description && pattern.test(m.description));
    if (byDesc) {
      const hasCanonicalName =
        tier === "carbon"
          ? /\b(carbon|argon)\b/i.test(byDesc.label)
          : /\bneon\b/i.test(byDesc.label);
      return {
        model: hasCanonicalName ? byDesc.label : rule.fallback,
        matchedFromLiveCatalog: true,
        catalogLabel: byDesc.label,
      };
    }
  }

  return { model: rule.fallback, matchedFromLiveCatalog: false };
}

export function resolveOverallTimeoutMs(
  tier: ConsultTier | undefined,
  feature: "default" | "deep_research" | "create_image" | "canvas" | undefined,
  explicitTimeoutMs?: number,
): number {
  if (typeof explicitTimeoutMs === "number" && Number.isFinite(explicitTimeoutMs)) {
    return Math.max(10_000, Math.min(DEFAULT_LONG_TIMEOUT_MS, Math.trunc(explicitTimeoutMs)));
  }
  if (feature === "deep_research") {
    return DEFAULT_LONG_TIMEOUT_MS; // 20 minutes
  }
  if (feature === "create_image") {
    return 240_000; // 4 minutes for image generation & download
  }
  if (tier === "carbon") {
    return 720_000; // 12 minutes
  }
  return 360_000; // 6 minutes for Neon agile consultations
}

export function clampBridgeAskTimeoutMs(overallTimeoutMs: number): number {
  return Math.max(5_000, Math.min(BRIDGE_ASK_MAX_TIMEOUT_MS, Math.trunc(overallTimeoutMs)));
}

export function chooseDeliveryMode(
  bundleBytes: number,
  capabilities?: Pick<BridgeCapabilities, "supportsFileUpload" | "inlineTextLimitBytes">,
): "file_attachment" | "inline_prompt" {
  if (capabilities?.supportsFileUpload === false) {
    return "inline_prompt";
  }
  // gemini-app-bridge accepts local file paths cleanly: <=64KB auto-inlines on fast_rpc,
  // larger files upload through the Chrome extension without wasting host prompt tokens.
  if (bundleBytes > 0) {
    return "file_attachment";
  }
  return "inline_prompt";
}
