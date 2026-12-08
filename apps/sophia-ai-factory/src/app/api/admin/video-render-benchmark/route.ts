/**
 * GET /api/admin/video-render-benchmark — P27 honest measurement endpoint.
 *
 * Computes p50/p95/p99 render durations from `videos` over a configurable
 * look-back window. Surfaces sample size + low_confidence flag so admins know
 * when not to publish externally.
 *
 * Query params:
 *   - window=<seconds> — optional integer [60, 7776000] (1m..90d), defaults to 7 days
 *   - tier=BASIC|PREMIUM|ENTERPRISE|MASTER — optional filter
 *
 * Guard: fail-closed Platform Super Admin session (`isUserAdminWithRole`) OR
 * timing-safe `CRON_SECRET` Bearer token (no development bypass).
 */

import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getCurrentUser } from '@/seed/auth/better-auth-session';
import { isUserAdminWithRole } from '@/seed/auth/is-user-admin';
import { getD1 } from '@/seed/db/client';
import { computeVideoRenderBenchmark } from '@/land/analytics/video-render-benchmark';
import { timingSafeEqual } from '@/seed/security/crypto-utils';
import { createLogger } from '@/seed/utils/logger-utility';

export const dynamic = 'force-dynamic';

const logger = createLogger('api/admin/video-render-benchmark');

const MIN_WINDOW_SECONDS = 60;
const MAX_WINDOW_SECONDS = 90 * 24 * 3600; // 90 days

const querySchema = z.object({
  window: z
    .string()
    .regex(/^\d+$/, 'window must be a positive integer in seconds')
    .transform((v) => Number(v))
    .refine(
      (n) => Number.isSafeInteger(n) && n >= MIN_WINDOW_SECONDS && n <= MAX_WINDOW_SECONDS,
      `window must be between ${MIN_WINDOW_SECONDS} and ${MAX_WINDOW_SECONDS} seconds`,
    )
    .optional(),
  tier: z.enum(['BASIC', 'PREMIUM', 'ENTERPRISE', 'MASTER']).optional(),
});

function verifyCronSecret(request: NextRequest): boolean {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) return false;
  const provided = request.headers.get('authorization') ?? '';
  if (!provided.startsWith('Bearer ')) return false;
  return timingSafeEqual(provided, `Bearer ${secret}`);
}

export async function GET(request: NextRequest): Promise<NextResponse> {
  const ts = new Date().toISOString();
  try {
    if (!verifyCronSecret(request)) {
      const user = await getCurrentUser();
      if (!user) {
        return NextResponse.json({ ok: false, error: 'Unauthorized' }, { status: 401 });
      }
      const { isAdmin } = await isUserAdminWithRole(user);
      if (!isAdmin) {
        return NextResponse.json(
          { ok: false, error: 'Forbidden — Platform Admin role required' },
          { status: 403 },
        );
      }
    }

    const { searchParams } = new URL(request.url);
    const parsed = querySchema.safeParse({
      window: searchParams.get('window') ?? undefined,
      tier: searchParams.get('tier') ?? undefined,
    });

    if (!parsed.success) {
      return NextResponse.json(
        {
          ok: false,
          error: 'Invalid query parameters',
          details: parsed.error.issues.map((issue) => issue.message),
          ts,
        },
        { status: 400 },
      );
    }

    const d1 = await getD1();
    if (!d1) {
      return NextResponse.json(
        { ok: false, reason: 'D1_UNAVAILABLE', error: 'Service temporarily unavailable', ts },
        { status: 503 },
      );
    }
    const summary = await computeVideoRenderBenchmark(d1, {
      windowSeconds: parsed.data.window,
      tier: parsed.data.tier,
    });
    return NextResponse.json({ ok: true, ts, summary }, { status: 200 });
  } catch (err) {
    logger.error('VIDEO_RENDER_BENCHMARK_ERROR', { error: String(err) });
    return NextResponse.json(
      { ok: false, reason: 'D1_ERROR', error: 'Failed to compute video render benchmark', ts },
      { status: 500 },
    );
  }
}
