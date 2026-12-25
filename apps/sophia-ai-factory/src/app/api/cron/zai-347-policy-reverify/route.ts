/**
 * Continuous Edge Cron Route — ZAi MASTER 347 Rolling Policy Re-Verification
 *
 * Advances the D1 rolling cursor across the 347 audited SaaS affiliate programs
 * (prioritizing PRIORITY & TEST deals), passively re-probes each batch, and
 * appends immutable policy-change history events to D1 whenever terms/networks shift.
 */

import { NextRequest, NextResponse } from 'next/server';
import { getD1 } from '@/seed/db/client';
import { verifyCronAuth } from '@/seed/security/cron-auth';
import {
  startCronCheckIn,
  finishCronCheckIn,
  failCronCheckIn,
} from '@/seed/observability/cron-check-in';
import { logger } from '@/seed/utils/logger-utility';
import { toError } from '@/seed/utils/to-error';
import { recordCronRun } from '@/tree/cron/run-tracker';
import { runRolling347PolicyReverifySweep } from '@/tree/affiliate/zai-radar';

export const dynamic = 'force-dynamic';

const CRON_NAME = 'zai-347-policy-reverify';
const DEFAULT_BATCH_SIZE = 8;

function resolveBatchSize(request: NextRequest): number {
  const raw = request.nextUrl?.searchParams?.get('batchSize');
  if (!raw) return DEFAULT_BATCH_SIZE;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed)) return DEFAULT_BATCH_SIZE;
  return Math.min(20, Math.max(1, Math.floor(parsed)));
}

export async function GET(request: NextRequest): Promise<NextResponse> {
  const authError = verifyCronAuth(request);
  if (authError) return authError;

  const cronCtx = startCronCheckIn(CRON_NAME);
  const d1 = await getD1();
  if (!d1) {
    logger.warn(`[${CRON_NAME}] No D1 binding available`);
    failCronCheckIn(cronCtx, CRON_NAME, new Error('no_d1'));
    return NextResponse.json({ ok: false, error: 'no_d1' }, { status: 503 });
  }

  const batchSize = resolveBatchSize(request);

  try {
    const result = await runRolling347PolicyReverifySweep(d1, { batchSize });
    await recordCronRun(d1 as unknown as globalThis.D1Database, CRON_NAME, 'success');
    finishCronCheckIn(cronCtx, CRON_NAME);

    logger.info(`[${CRON_NAME}] Rolling sweep complete`, {
      sweptCount: result.sweptCount,
      changedCount: result.changedCount,
      cursorNextIndex: result.cursorNextIndex,
      lastSweepAtIso: result.lastSweepAtIso,
    });

    return NextResponse.json({
      ok: true,
      sweptCount: result.sweptCount,
      changedCount: result.changedCount,
      cursorNextIndex: result.cursorNextIndex,
      lastSweepAtIso: result.lastSweepAtIso,
      newEvents: result.newEvents,
    });
  } catch (err: unknown) {
    const error = toError(err);
    logger.error(`[${CRON_NAME}] Cron failed`, error);
    await recordCronRun(
      d1 as unknown as globalThis.D1Database,
      CRON_NAME,
      'failure',
      error.message,
    ).catch(() => undefined);
    failCronCheckIn(cronCtx, CRON_NAME, err);
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }
}
