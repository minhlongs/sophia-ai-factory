/**
 * Onboarding Check Cron
 *
 * Daily check for at-risk tenants in the 14-day onboarding pipeline.
 * Flags tenants that missed milestones and logs alerts for AM review.
 *
 * Schedule: Daily at 09:00 UTC
 * Auth: CRON_SECRET via verifyCronAuth
 * Idempotency: Skips if ran within last 12 hours
 */

import { NextRequest, NextResponse } from 'next/server';
import { logger } from '@/seed/utils/logger-utility';
import { verifyCronAuth } from '@/seed/security/cron-auth';
import { recordCronRun, wasRecentlyRun } from '@/land/cron/run-tracker';
import { startCronCheckIn, finishCronCheckIn, failCronCheckIn } from '@/seed/observability/cron-check-in';
import { getD1 } from '@/seed/db/client';

const CRON_NAME = 'onboarding-check';
const IDEMPOTENCY_WINDOW_MS = 12 * 60 * 60 * 1000;

const MILESTONE_RULES: ReadonlyArray<{ minDays: number; milestone: string; flag: string }> = [
  { minDays: 3, milestone: 'kickoff_completed', flag: 'kickoff_missed' },
  { minDays: 4, milestone: 'discovery_completed', flag: 'discovery_overdue' },
  { minDays: 7, milestone: 'channels_connected', flag: 'channels_not_connected' },
  { minDays: 10, milestone: 'first_post_published', flag: 'first_post_missed' },
];

interface OnboardingTenantRow {
  id: string;
  name: string;
  onboarding_status: string;
  onboarding_progress_pct: number;
  created_at: string;
}

async function checkTenantOnboarding(
  db: D1Database,
  tenant: OnboardingTenantRow,
  results: { atRisk: number; alertsLogged: number },
): Promise<void> {
  const daysSinceCreation = Math.floor(
    (Date.now() - new Date(tenant.created_at).getTime()) / (1000 * 60 * 60 * 24),
  );
  const milestoneResult = await db
    .prepare(`SELECT milestone FROM onboarding_progress WHERE tenant_id = ?`)
    .bind(tenant.id)
    .all<{ milestone: string }>();
  const achieved = new Set((milestoneResult.results ?? []).map((r) => r.milestone));

  const flags = MILESTONE_RULES
    .filter((rule) => daysSinceCreation > rule.minDays && !achieved.has(rule.milestone))
    .map((rule) => rule.flag);

  if (flags.length === 0) return;

  results.atRisk++;
  await db.prepare(`UPDATE tenants SET onboarding_status = 'at_risk' WHERE id = ?`).bind(tenant.id).run();
  await db
    .prepare(`INSERT INTO onboarding_alerts (tenant_id, flags, detected_at) VALUES (?, ?, datetime('now'))`)
    .bind(tenant.id, flags.join(','))
    .run();
  results.alertsLogged++;
}

async function sweepOnboardingTenants(
  db: D1Database,
): Promise<{ checked: number; atRisk: number; alertsLogged: number; errors: string[] }> {
  const results = { checked: 0, atRisk: 0, alertsLogged: 0, errors: [] as string[] };
  const tenantsResult = await db
    .prepare(
      `SELECT id, name, onboarding_status, onboarding_progress_pct, created_at
       FROM tenants
       WHERE onboarding_status IN ('in_progress', 'at_risk')
       AND created_at >= datetime('now', '-14 days')`,
    )
    .all<OnboardingTenantRow>();

  for (const tenant of tenantsResult.results ?? []) {
    results.checked++;
    try {
      await checkTenantOnboarding(db, tenant, results);
    } catch (err) {
      results.errors.push(`${tenant.id}: ${err instanceof Error ? err.message : String(err)}`);
    }
  }
  return results;
}

export async function GET(request: NextRequest): Promise<NextResponse> {
  const authError = verifyCronAuth(request);
  if (authError) return authError;

  const cronCtx = startCronCheckIn(CRON_NAME);
  const db = await getD1();
  if (!db) {
    failCronCheckIn(cronCtx, CRON_NAME, 'D1 binding unavailable');
    return NextResponse.json({ ok: false, error: 'd1_unavailable' }, { status: 503 });
  }

  if (await wasRecentlyRun(db, CRON_NAME, IDEMPOTENCY_WINDOW_MS)) {
    finishCronCheckIn(cronCtx, CRON_NAME);
    return NextResponse.json({ ok: true, skipped: 'recent_run' });
  }

  try {
    const results = await sweepOnboardingTenants(db);
    const ok = results.errors.length === 0;
    await recordCronRun(db, CRON_NAME, ok ? 'success' : 'failure');
    if (ok) {
      finishCronCheckIn(cronCtx, CRON_NAME);
    } else {
      failCronCheckIn(cronCtx, CRON_NAME, results.errors.join('; '));
    }

    logger.info('[OnboardingCheck] Complete', results);
    return NextResponse.json({ ok, ...results }, { status: ok ? 200 : 500 });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    logger.error('[OnboardingCheck] Unhandled error', { error: message });
    await recordCronRun(db, CRON_NAME, 'failure').catch(() => {});
    failCronCheckIn(cronCtx, CRON_NAME, message);
    return NextResponse.json(
      { error: 'internal_error' },
      { status: 500 },
    );
  }
}
