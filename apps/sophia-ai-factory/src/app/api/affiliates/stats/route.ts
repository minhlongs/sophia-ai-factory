/**
 * GET /api/affiliates/stats
 *
 * Returns aggregated platform-wide and partner-specific affiliate stats.
 * Uses bounded isolate RAM cache (60s TTL, max 256 entries) — zero Cloudflare KV writes.
 *
 * @module app/api/affiliates/stats
 */

import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/seed/auth/better-auth-session';
import { isUserAdminWithRole } from '@/seed/auth/is-user-admin';
import { IsolateTtlCache } from '@/seed/finops/isolate-ttl-cache';
import {
  getAffiliateLedgerStats,
  getPartnerLedgerStats,
  getPartnerSummary,
} from '@/tree/affiliates/affiliate-ledger-service';
import { logger } from '@/seed/utils/logger-utility';

const STATS_CACHE_TTL_MS = 60_000;
const statsMemoryCache = new IsolateTtlCache<unknown>(256, STATS_CACHE_TTL_MS);

async function resolvePlatformStats(): Promise<unknown> {
  const cacheKey = 'affiliate:stats:platform';
  const cached = statsMemoryCache.get(cacheKey);
  if (cached !== undefined) return cached;
  const fresh = await getAffiliateLedgerStats();
  if (fresh) {
    statsMemoryCache.set(cacheKey, fresh);
  }
  return fresh;
}

async function resolvePartnerStats(userId: string): Promise<unknown> {
  const cacheKey = `affiliate:stats:partner:${userId}`;
  const cached = statsMemoryCache.get(cacheKey);
  if (cached !== undefined) return cached;
  const partner = await getPartnerSummary(userId);
  const fresh = partner ? await getPartnerLedgerStats(partner.id) : null;
  if (fresh) {
    statsMemoryCache.set(cacheKey, fresh);
  }
  return fresh;
}

export async function GET(_request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { success: false, error: 'UNAUTHORIZED' },
        { status: 401 },
      );
    }

    const { isAdmin } = await isUserAdminWithRole(user);

    const platformStats = isAdmin ? await resolvePlatformStats() : null;
    const partnerStats = await resolvePartnerStats(user.id);

    return NextResponse.json({
      success: true,
      stats: platformStats,
      partnerStats,
    });
  } catch (err) {
    logger.error('[AffiliatesStatsRoute] Failed to fetch stats', { error: String(err) });
    return NextResponse.json(
      { success: false, error: 'INTERNAL_ERROR' },
      { status: 500 }
    );
  }
}
