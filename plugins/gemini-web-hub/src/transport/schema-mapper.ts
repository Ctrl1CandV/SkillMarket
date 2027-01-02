import type { BridgeCapabilities, BridgeModelOption, ResearchTier } from "../types.js";

export const DEFAULT_LONG_TIMEOUT_MS = 1_200_000; // 20 minutes
export const BRIDGE_ASK_MAX_TIMEOUT_MS = 900_000; // gemini-app-bridge ASK_INPUT Zod cap
export const BRIDGE_INLINE_SOFT_LIMIT_BYTES = 64 * 1024;

const TIER_MATCHERS: Record<ResearchTier, { patterns: RegExp[]; fallback: string }> = {
  carbon: {
    patterns: [/\bcarbon\b/i, /\bargon\b/i, /code\s*&\s*complex/i, /deep\s*think/i],
    fallback: "Carbon",
  },
  neon: {
    patterns: [/\bneon\b/i, /deeper\s*analysis/i, /\bpro\b/i],
    fallback: "Neon",
  },
  helium: {
    // Gemini Web renamed Everyday help from Hydrogen to Helium; upstream gemini-app-bridge
    // maps canonical "Hydrogen" to FAST_MODEL_HEX.hydrogen (mode=1, Everyday help / Helium).
    patterns: [/\bhelium\b/i, /\bhydrogen\b/i, /everyday\s*help/i, /\bflash\b/i],
    fallback: "Hydrogen",
  },
};

export function normalizeBridgeModelAlias(raw: string, domMode = false): string {
  const trimmed = raw.trim();
  if (!domMode && /^(?:gemini[-\s]*)?helium$/i.test(trimmed)) {
    return "Hydrogen";
  }
  return trimmed;
}

export function mapTierToBridgeModel(
  tier: ResearchTier,
  availableModels: BridgeModelOption[] = [],
  override?: string,
  options?: { domMode?: boolean },
): { model: string; matchedFromLiveCatalog: boolean; catalogLabel?: string } {
  const domMode = Boolean(options?.domMode);
  if (override?.trim()) {
    return { model: normalizeBridgeModelAlias(override, domMode), matchedFromLiveCatalog: false };
  }

  const rule = TIER_MATCHERS[tier];
  const enabledModels = availableModels.filter((m) => !m.disabled);

  const resolveHeliumModel = (matched?: BridgeModelOption): string => {
    if (!domMode) return "Hydrogen";
    const hay = matched ? `${matched.label} ${matched.description ?? ""}` : "";
    if (/\bhydrogen\b/i.test(hay) && !/\bhelium\b/i.test(hay)) {
      return "Hydrogen";
    }
    return "Helium";
  };

  const matchesCanonical = (label: string): boolean => {
    if (tier === "carbon") return /\b(carbon|argon)\b/i.test(label);
    if (tier === "neon") return /\bneon\b/i.test(label);
    return domMode ? /\bhelium\b/i.test(label) : /\bhydrogen\b/i.test(label);
  };

  for (const pattern of rule.patterns) {
    const exactOrLabel = enabledModels.find((m) => pattern.test(m.label));
    if (exactOrLabel) {
      const fallbackModel = tier === "helium" ? resolveHeliumModel(exactOrLabel) : rule.fallback;
      return {
        model: matchesCanonical(exactOrLabel.label) ? exactOrLabel.label : fallbackModel,
        matchedFromLiveCatalog: true,
        catalogLabel: exactOrLabel.label,
      };
    }
    const byDesc = enabledModels.find((m) => m.description && pattern.test(m.description));
    if (byDesc) {
      const fallbackModel = tier === "helium" ? resolveHeliumModel(byDesc) : rule.fallback;
      return {
        model: matchesCanonical(byDesc.label) ? byDesc.label : fallbackModel,
        matchedFromLiveCatalog: true,
        catalogLabel: byDesc.label,
      };
    }
  }

  return {
    model: tier === "helium" ? resolveHeliumModel() : rule.fallback,
    matchedFromLiveCatalog: false,
  };
}

export function resolveOverallTimeoutMs(
  tier: ResearchTier | undefined,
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
