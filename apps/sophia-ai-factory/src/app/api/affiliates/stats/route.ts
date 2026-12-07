/**
 * GET /api/affiliates/stats
 *
 * Returns aggregated platform-wide and partner-specific affiliate stats.
 * Uses Cloudflare KV_KV with 60-second TTL for edge performance.
 *
 * @module app/api/affiliates/stats
 */

import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/seed/auth/better-auth-session';
import { isUserAdminWithRole } from '@/seed/auth/is-user-admin';
import {
  getAffiliateLedgerStats,
  getPartnerLedgerStats,
  getPartnerSummary,
} from '@/tree/affiliates/affiliate-ledger-service';
import { logger } from '@/seed/utils/logger-utility';

function getKv(): KVNamespace | null {
  if (typeof globalThis !== 'undefined') {
    const g = globalThis as Record<string, unknown>;
    if (g.KV_KV && typeof (g.KV_KV as KVNamespace).get === 'function') {
      return g.KV_KV as KVNamespace;
    }
    const env = (g as Record<string, Record<string, unknown>>).__env__;
    if (env?.KV_KV && typeof (env.KV_KV as KVNamespace).get === 'function') {
      return env.KV_KV as KVNamespace;
    }
  }
  return null;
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

    const kv = getKv();
    const { isAdmin } = await isUserAdminWithRole(user);

    // 1. Platform-wide affiliate stats are restricted to verified platform admins
    let platformStats = null;
    if (isAdmin) {
      const cacheKey = 'affiliate:stats:platform';
      if (kv) {
        try {
          const cached = await kv.get(cacheKey, 'json');
          if (cached) {
            platformStats = cached;
          }
        } catch (kvErr) {
          logger.warn('[AffiliatesStatsRoute] KV read error', { error: String(kvErr) });
        }
      }

      if (!platformStats) {
        platformStats = await getAffiliateLedgerStats();
        if (kv) {
          await kv
            .put(cacheKey, JSON.stringify(platformStats), { expirationTtl: 60 })
            .catch(() => {});
        }
      }
    }

    // 2. Resolve caller's own partner-scoped stats
    let partnerStats = null;
    const partnerCacheKey = `affiliate:stats:partner:${user.id}`;
    if (kv) {
      try {
        partnerStats = await kv.get(partnerCacheKey, 'json');
      } catch {
        // ignore cache read failure
      }
    }

    if (!partnerStats) {
      const partner = await getPartnerSummary(user.id);
      partnerStats = partner ? await getPartnerLedgerStats(partner.id) : null;
      if (kv && partnerStats) {
        await kv
          .put(partnerCacheKey, JSON.stringify(partnerStats), { expirationTtl: 60 })
          .catch(() => {});
      }
    }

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
