/**
 * Daily War-Room Scaler Cron Route — /api/cron/daily-war-room-scaler
 *
 * Queries verified campaign ROI records from D1, computes the 80/20 Chính Binh /
 * Kỳ Binh budget split, and dispatches `autonomous.campaign.scaling.requested`
 * events via Inngest per workspace.
 *
 * Auth: Authorization: Bearer <CRON_SECRET> or x-cron-secret header
 * Schedule: daily 01:00 UTC (wrangler cron: "0 1 * * *")
 */

import { NextRequest, NextResponse } from 'next/server';
import { verifyCronAuth } from '@/seed/security/cron-auth';
import {
  startCronCheckIn,
  finishCronCheckIn,
  failCronCheckIn,
} from '@/seed/observability/cron-check-in';
import { getD1Safe } from '@/seed/db/client';
import { logger } from '@/seed/utils/logger-utility';
import { runDailyWarRoomScaler } from '@/forest/cron/daily-war-room-scaler-cron';

export const dynamic = 'force-dynamic';

const CRON_NAME = 'daily-war-room-scaler';

async function handleDailyWarRoomScaler(request: NextRequest): Promise<NextResponse> {
  const authError = verifyCronAuth(request);
  if (authError) return authError;

  const checkInCtx = startCronCheckIn(CRON_NAME);
  const db = await getD1Safe();
  if (!db) {
    logger.error(`[cron/${CRON_NAME}] D1 binding unavailable`);
    failCronCheckIn(checkInCtx, CRON_NAME, new Error('D1 unavailable'));
    return NextResponse.json({ error: 'D1 binding unavailable' }, { status: 503 });
  }

  const result = await runDailyWarRoomScaler({ db });
  if (!result.success) {
    failCronCheckIn(checkInCtx, CRON_NAME, new Error(result.error ?? 'Daily war-room scaler failed'));
    return NextResponse.json({ status: 'error', ...result }, { status: 500 });
  }

  finishCronCheckIn(checkInCtx, CRON_NAME);
  return NextResponse.json({ status: 'ok', ...result }, { status: 200 });
}

export async function GET(request: NextRequest): Promise<NextResponse> {
  return handleDailyWarRoomScaler(request);
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  return handleDailyWarRoomScaler(request);
}
