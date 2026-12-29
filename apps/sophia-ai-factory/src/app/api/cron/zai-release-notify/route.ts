/**
 * ZAi Workstation Release Notification Cron
 *
 * Scheduled every 15 minutes (reuses existing every-15-min Cloudflare trigger).
 * Detects content-hash changes to the MASTER ZAi CLI + Skills bundle and
 * notifies active provisioned MASTER seats after a 15m quiet settle window
 * and 6h auto-cooldown. Zero new D1 migrations.
 *
 * @module app/api/cron/zai-release-notify/route
 */

import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getD1 } from '@/seed/db/client';
import {
  failCronCheckIn,
  finishCronCheckIn,
  startCronCheckIn,
} from '@/seed/observability/cron-check-in';
import { verifyCronAuth } from '@/seed/security/cron-auth';
import { logger } from '@/seed/utils/logger-utility';
import { evaluateAndDispatchZaiReleaseNotification } from '@/tree/mcp-video-agent/zai-release-announcement';

const CRON_NAME = 'zai-release-notify';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest): Promise<NextResponse> {
  const authError = verifyCronAuth(req);
  if (authError) return authError;

  const cronCtx = startCronCheckIn(CRON_NAME);
  const db = await getD1();
  if (!db) {
    logger.warn('[zai-release-notify] D1 not available');
    failCronCheckIn(cronCtx, CRON_NAME, new Error('D1 not available'));
    return NextResponse.json({ ok: false, error: 'D1 not available' }, { status: 503 });
  }

  try {
    const result = await evaluateAndDispatchZaiReleaseNotification(db, {
      mode: 'auto_cron',
    });
    finishCronCheckIn(cronCtx, CRON_NAME);
    return NextResponse.json(result);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    logger.error('[zai-release-notify] Cron failed', err instanceof Error ? err : new Error(msg));
    failCronCheckIn(cronCtx, CRON_NAME, err);
    return NextResponse.json({ ok: false, error: msg }, { status: 500 });
  }
}

const CronZaiReleaseNotifyPostBodySchema = z
  .object({
    dryRun: z.boolean().optional(),
    forceImmediate: z.boolean().optional(),
    includeUnprovisionedSeats: z.boolean().optional(),
    includeEnterprise: z.boolean().optional(),
    highlightsVi: z.array(z.string().max(300)).max(10).optional(),
    highlightsEn: z.array(z.string().max(300)).max(10).optional(),
  })
  .strict();

export async function POST(req: NextRequest): Promise<NextResponse> {
  const authError = verifyCronAuth(req);
  if (authError) return authError;

  let rawBody: unknown = {};
  try {
    const text = await req.text();
    if (text.trim().length > 0) {
      rawBody = JSON.parse(text);
    }
  } catch {
    return NextResponse.json({ ok: false, error: 'INVALID_JSON' }, { status: 400 });
  }

  const parsed = CronZaiReleaseNotifyPostBodySchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        error: 'INVALID_BODY',
        details: parsed.error.issues[0]?.message ?? 'Invalid request payload',
      },
      { status: 400 },
    );
  }

  const db = await getD1();
  if (!db) {
    logger.warn('[zai-release-notify] D1 not available');
    return NextResponse.json({ ok: false, error: 'D1 not available' }, { status: 503 });
  }

  try {
    const body = parsed.data;
    const mode = body.forceImmediate === false ? 'auto_cron' : 'admin_immediate';
    const result = await evaluateAndDispatchZaiReleaseNotification(db, {
      mode,
      dryRun: Boolean(body.dryRun),
      includeUnprovisionedSeats: Boolean(body.includeUnprovisionedSeats),
      includeEnterprise: Boolean(body.includeEnterprise),
      highlightsVi: body.highlightsVi,
      highlightsEn: body.highlightsEn,
    });
    return NextResponse.json(result, {
      status: 200,
      headers: { 'Cache-Control': 'no-store' },
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    logger.error('[zai-release-notify] POST failed', err instanceof Error ? err : new Error(msg));
    return NextResponse.json({ ok: false, error: msg }, { status: 500 });
  }
}
