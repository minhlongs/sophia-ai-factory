import type { Tier } from "@/seed/types";
import { getTierConfig } from "@/seed/config/tiers";
import type { LimitType } from "./tier-guard";

export interface EvaluatedLimitRule {
  limit: number;
  requiredTier: Tier;
  effectiveUsage: number;
}

function nextUpgradeTier(userTier: Tier): Tier {
  return userTier === "PREMIUM" ? "ENTERPRISE" : "PREMIUM";
}

type TierFeature = ReturnType<typeof getTierConfig>["features"][number];

const FEATURE_LIMIT_RULES: Partial<
  Record<LimitType, { feature: TierFeature; requiredTier: Tier }>
> = {
  adminDashboard: { feature: "enable_admin_dashboard", requiredTier: "ENTERPRISE" },
  apiAccess: { feature: "enable_api_integrations", requiredTier: "ENTERPRISE" },
  earlyAccess: { feature: "enable_early_access", requiredTier: "MASTER" },
};

/**
 * Resolves the configured numeric/boolean limit and upgrade target tier
 * for a given user tier and limitType.
 */
export function evaluateTierLimitRule(
  userTier: Tier,
  limitType: LimitType,
  currentUsage: number
): EvaluatedLimitRule {
  const config = getTierConfig(userTier);
  const featureRule = FEATURE_LIMIT_RULES[limitType];
  if (featureRule) {
    return {
      limit: config.features.includes(featureRule.feature) ? Infinity : 0,
      requiredTier: featureRule.requiredTier,
      effectiveUsage: 0,
    };
  }

  switch (limitType) {
    case "youtubeChannels":
      return { limit: config.limits.youtubeChannels, requiredTier: nextUpgradeTier(userTier), effectiveUsage: currentUsage };
    case "videoTemplates":
      return { limit: config.limits.videoTemplates, requiredTier: nextUpgradeTier(userTier), effectiveUsage: currentUsage };
    case "automationScripts":
      return { limit: config.limits.automationScripts ? Infinity : 0, requiredTier: "PREMIUM", effectiveUsage: 0 };
    case "affiliateDashboard":
      return { limit: config.limits.affiliateDashboard ? Infinity : 0, requiredTier: "PREMIUM", effectiveUsage: 0 };
    case "trainingSessions":
      return { limit: config.limits.trainingSessions ?? 0, requiredTier: "ENTERPRISE", effectiveUsage: currentUsage };
    default:
      return { limit: 0, requiredTier: "PREMIUM", effectiveUsage: currentUsage };
  }
}
