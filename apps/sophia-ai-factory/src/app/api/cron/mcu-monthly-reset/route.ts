/**
 * MCU Monthly Reset Cron
 *
 * Schedule: "0 0 1 * *" — 1st of month at 00:00 UTC
 * Tops up each subscribed user's MCU balance to their tier's monthly allocation.
 *
 * Auth: CRON_SECRET bearer token
 */

import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@/seed/db/client';
import { addCredits } from '@/tree/mcu/credits-repo';
import { UNIFIED_TIERS } from '@/seed/config/tiers';
import { logger } from '@/seed/utils/logger-utility';
import { verifyCronAuth } from '@/seed/security/cron-auth';
import { recordCronRun, wasRecentlyRun } from '@/land/cron/run-tracker';
import {
  startCronCheckIn,
  finishCronCheckIn,
  failCronCheckIn,
} from '@/seed/observability/cron-check-in';

export const dynamic = 'force-dynamic';

const CRON_NAME = 'mcu-monthly-reset';
const IDEMPOTENCY_WINDOW_MS = 23 * 60 * 60 * 1000;

// Map DB tier string to UNIFIED_TIERS key
const TIER_MAP: Record<string, keyof typeof UNIFIED_TIERS> = {
  basic: 'BASIC',
  premium: 'PREMIUM',
  enterprise: 'ENTERPRISE',
  master: 'MASTER',
  BASIC: 'BASIC',
  PREMIUM: 'PREMIUM',
  ENTERPRISE: 'ENTERPRISE',
  MASTER: 'MASTER',
};

function getD1Binding(): D1Database | null {
  try {
    const env = (globalThis as unknown as { __env?: Record<string, unknown> }).__env;
    if (env?.DB) return env.DB as D1Database;
    const globalDb = (globalThis as Record<string, unknown>).__D1_DB as D1Database | undefined;
    return globalDb ?? null;
  } catch {
    return null;
  }
}

interface UserTierRow {
  user_id: string | null;
  tier: string | null;
  plan?: string | null;
  current_period_start?: string | null;
  current_period_end?: string | null;
}

const PILOT_MAX_WINDOW_MS = 15 * 24 * 60 * 60 * 1000;

function isEligibleForMonthlyReset(row: UserTierRow, nowMs: number): boolean {
  if (!row.user_id) return false;
  if (!row.current_period_end) return true;
  const endMs = Date.parse(row.current_period_end);
  if (Number.isFinite(endMs) && endMs <= nowMs) return false;
  if (row.current_period_start && Number.isFinite(endMs)) {
    const startMs = Date.parse(row.current_period_start);
    if (Number.isFinite(startMs) && endMs > startMs && endMs - startMs <= PILOT_MAX_WINDOW_MS) {
      return false;
    }
  }
  return true;
}

async function creditMonthlyUser(user: UserTierRow, month: string): Promise<'processed' | 'skipped' | 'error'> {
  try {
    const rawTier = user.tier ?? user.plan ?? '';
    const tierKey = Object.hasOwn(TIER_MAP, rawTier) ? TIER_MAP[rawTier] : undefined;
    if (!tierKey || !user.user_id) return 'skipped';

    const monthlyMcu = UNIFIED_TIERS[tierKey].mcuMonthly;
    if (monthlyMcu <= 0) return 'skipped';

    await addCredits(user.user_id, monthlyMcu, 'monthly_subscription_reset', { tier: tierKey, month });
    return 'processed';
  } catch (err) {
    logger.error('[mcu-monthly-reset] Error processing user', { userId: user.user_id, err });
    return 'error';
  }
}

export async function GET(request: NextRequest): Promise<NextResponse> {
  const authError = verifyCronAuth(request);
  if (authError) return authError;

  const cronCtx = startCronCheckIn(CRON_NAME);
  const d1 = getD1Binding();

  if (d1 && await wasRecentlyRun(d1, CRON_NAME, IDEMPOTENCY_WINDOW_MS)) {
    finishCronCheckIn(cronCtx, CRON_NAME);
    return NextResponse.json({ skipped: true, reason: 'recently_run' });
  }

  const db = createServerClient();
  let processedCount = 0;
  let errorCount = 0;

  try {
    const nowMs = Date.now();
    const { data: users } = await db
      .from('subscriptions')
      .select('user_id, tier, plan, current_period_start, current_period_end')
      .eq('status', 'active') as { data: UserTierRow[] | null; error: unknown };

    const activeUsers = (users ?? []).filter((row) => isEligibleForMonthlyReset(row, nowMs));
    const month = new Date().toISOString().slice(0, 7);

    for (const user of activeUsers) {
      const outcome = await creditMonthlyUser(user, month);
      if (outcome === 'processed') processedCount++;
      else if (outcome === 'error') errorCount++;
    }

    if (d1) await recordCronRun(d1, CRON_NAME, 'success');
    finishCronCheckIn(cronCtx, CRON_NAME);
    return NextResponse.json({
      ok: true,
      processed: processedCount,
      errors: errorCount,
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    logger.error('[mcu-monthly-reset] Fatal error', err instanceof Error ? err : new Error(String(err)));
    if (d1) await recordCronRun(d1, CRON_NAME, 'failure', String(err));
    failCronCheckIn(cronCtx, CRON_NAME, err);
    return NextResponse.json({ error: 'Cron failed' }, { status: 500 });
  }
}
