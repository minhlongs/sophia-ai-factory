import { Tier } from "@/seed/types";

import { getD1 } from "@/seed/db/client";
import { resolveUserTier } from "@/seed/db/resolve-user-tier";
import { logger } from "@/seed/utils/logger-utility";
import {
  checkLimit as seedCheckLimit,
  checkTierFeature,
  type LimitType,
  type LimitCheckResult,
  type BooleanTierFeature,
} from "@/seed/tier-guard";

export interface LimitCheckResultWithTier extends LimitCheckResult {
  currentTier?: Tier;
}

async function countUserYoutubeChannels(userId: string): Promise<number> {
  try {
    const db = await getD1();
    if (!db) {
      logger.warn("tierGuard: D1 unavailable when counting YouTube channels; failing closed", {
        userId,
      });
      return Number.POSITIVE_INFINITY;
    }

    const [pubRow, configRow] = await Promise.all([
      db
        .prepare(
          `SELECT COUNT(*) AS cnt FROM publishing_channels
           WHERE user_id = ?1 AND provider = 'youtube' AND status = 'active'`,
        )
        .bind(userId)
        .first<{ cnt: number }>(),
      db
        .prepare(
          `SELECT COUNT(*) AS cnt FROM youtube_channel_configs
           WHERE user_id = ?1 AND is_active = 1`,
        )
        .bind(userId)
        .first<{ cnt: number }>(),
    ]);

    return Math.max(Number(pubRow?.cnt ?? 0), Number(configRow?.cnt ?? 0));
  } catch (err) {
    logger.warn("tierGuard: failed to count YouTube channels; failing closed", {
      userId,
      error: err instanceof Error ? err.message : String(err),
    });
    return Number.POSITIVE_INFINITY;
  }
}

export async function enforceLimit(userId: string, limitType: LimitType): Promise<void> {
  const result = await tierGuard.checkLimit(userId, limitType);
  if (!result.allowed) {
    throw new Error(
      `Access denied: requires ${limitType} tier, current: ${result.currentTier ?? "unknown"}`,
    );
  }
}

export function enforceLimitFromResult(result: LimitCheckResult): void {
  if (!result.allowed) {
    throw new Error(
      `Access denied: requires ${result.requiredTier} tier, current: ${result.currentTier ?? "unknown"}`,
    );
  }
}

export const tierGuard = {
  async checkLimit(
    userId: string,
    limitType: LimitType,
    overrideUsage?: number,
  ): Promise<LimitCheckResultWithTier> {
    let currentUsage = overrideUsage ?? 0;

    if (overrideUsage === undefined) {
      if (limitType === "videoTemplates") {
        const { templateService } = await import("@/land/services/template-service");
        const templates = await templateService.getTemplates(userId);
        currentUsage = templates.filter((t) => !t.is_predefined).length;
      } else if (limitType === "youtubeChannels") {
        currentUsage = await countUserYoutubeChannels(userId);
      } else if (limitType === "trainingSessions") {
        logger.warn(
          "tierGuard: trainingSessions checked without overrideUsage; failing closed",
          { userId },
        );
        currentUsage = Number.POSITIVE_INFINITY;
      }
    }

    return seedCheckLimit(userId, limitType, currentUsage) as Promise<LimitCheckResultWithTier>;
  },

  async checkMultiChannelAccess(userId: string): Promise<boolean> {
    const userTier = await resolveUserTier(userId);
    return userTier !== "BASIC";
  },

  async checkCustomTemplateAccess(userId: string): Promise<boolean> {
    const userTier = await resolveUserTier(userId);
    return userTier === "ENTERPRISE" || userTier === "MASTER";
  },
};

export { checkTierFeature, type BooleanTierFeature, type LimitType, type LimitCheckResult };
