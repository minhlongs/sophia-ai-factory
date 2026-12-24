/**
 * Render quota read helper for Admin User Management.
 *
 * Reads authoritative monthly render quota from the existing
 * `CLOUD_VIDEO_QUOTA_BY_TIER` config and real usage from the existing
 * `video_usage_monthly` table when the D1 binding is available. Otherwise
 * returns explicitly unavailable (nulls).
 *
 * Layer: land/admin/users — does NOT import forest/quota (land→forest is
 * forbidden by clean-architecture layer rules), so the small usage query is
 * executed directly against D1 here.
 *
 * @module land/admin/users/render-quota
 */

import { getD1 } from '@/seed/db/client';
import { CLOUD_VIDEO_QUOTA_BY_TIER } from '@/seed/config/tiers/video-quota-tiers';
import type { Tier } from '@/seed/types';

export type RenderQuotaStatus = {
  available: boolean | null;
  limit: number | null;
  used: number | null;
  remaining: number | null;
};

const EMPTY_QUOTA: RenderQuotaStatus = {
  available: null,
  limit: null,
  used: null,
  remaining: null,
};

export async function readRenderQuota(
  userId: string,
  tier: Tier,
): Promise<RenderQuotaStatus> {
  const limit = CLOUD_VIDEO_QUOTA_BY_TIER[tier] ?? null;
  if (limit === null) return EMPTY_QUOTA;

  const db = await getD1();
  if (!db) {
    return { available: null, limit, used: null, remaining: null };
  }

  try {
    const now = new Date();
    const yearMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const res = await db
      .prepare(
        `SELECT count FROM video_usage_monthly WHERE user_id = ?1 AND year_month = ?2`,
      )
      .bind(userId, yearMonth)
      .first<{ count: number }>();
    const used = Number(res?.count ?? 0);
    const remaining = Math.max(0, limit - used);
    return { available: true, limit, used, remaining };
  } catch {
    // Quota source unavailable — report explicitly unavailable, never fabricate.
    return { available: null, limit, used: null, remaining: null };
  }
}
