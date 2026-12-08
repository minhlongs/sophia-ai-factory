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

async function readKvJson(kv: KVNamespace | null, key: string): Promise<unknown> {
  if (!kv) return null;
  try {
    return await kv.get(key, 'json');
  } catch (kvErr) {
    logger.warn('[AffiliatesStatsRoute] KV read error', { error: String(kvErr) });
    return null;
  }
}

async function writeKvJson(kv: KVNamespace | null, key: string, value: unknown): Promise<void> {
  if (!kv || !value) return;
  await kv.put(key, JSON.stringify(value), { expirationTtl: 60 }).catch(() => {});
}

async function resolvePlatformStats(kv: KVNamespace | null): Promise<unknown> {
  const cacheKey = 'affiliate:stats:platform';
  const cached = await readKvJson(kv, cacheKey);
  if (cached) return cached;
  const fresh = await getAffiliateLedgerStats();
  await writeKvJson(kv, cacheKey, fresh);
  return fresh;
}

async function resolvePartnerStats(kv: KVNamespace | null, userId: string): Promise<unknown> {
  const cacheKey = `affiliate:stats:partner:${userId}`;
  const cached = await readKvJson(kv, cacheKey);
  if (cached) return cached;
  const partner = await getPartnerSummary(userId);
  const fresh = partner ? await getPartnerLedgerStats(partner.id) : null;
  await writeKvJson(kv, cacheKey, fresh);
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

    const kv = getKv();
    const { isAdmin } = await isUserAdminWithRole(user);

    const platformStats = isAdmin ? await resolvePlatformStats(kv) : null;
    const partnerStats = await resolvePartnerStats(kv, user.id);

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
