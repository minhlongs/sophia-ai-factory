/**
 * GET /api/admin/finops/cloudflare-ceiling
 *
 * Read-only admin FinOps status endpoint reporting live Cloudflare R2 storage usage
 * against the 6.5 GiB soft / 7.0 GiB hard ceiling, D1 `cron_run_log` activity,
 * Worker CPU/observability posture, and `ZERO_OVERAGE_SHIELD` status.
 *
 * @module app/api/admin/finops/cloudflare-ceiling/route
 */

import type { R2Bucket } from '@cloudflare/workers-types';
import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/seed/auth/admin';
import { getD1 } from '@/seed/db/client';
import {
  inspectPlatformR2Usage,
  resolveR2PlatformCaps,
} from '@/seed/finops/r2-ceiling-guard';
import { logger } from '@/seed/utils/logger-utility';

export const dynamic = 'force-dynamic';

interface CronActivityRow {
  cron_name: string;
  last_run_at: number;
  last_status: string;
  run_count: number;
}

async function resolveRuntimeEnv(): Promise<Record<string, unknown>> {
  try {
    const g = globalThis as unknown as Record<string, Record<string, unknown> | undefined>;
    const direct = g.__env__ ?? g.__env;
    if (direct && (direct.BACKUPS_BUCKET || direct.MEDIA_BUCKET || direct.VIDEO_BUCKET)) {
      return direct;
    }
    const symCtx = (globalThis as Record<symbol, { env?: Record<string, unknown> }>)[
      Symbol.for('__cloudflare-context__')
    ];
    if (symCtx?.env) return symCtx.env;
    const { getCloudflareContext } = await import('@opennextjs/cloudflare');
    const cfCtx = await getCloudflareContext({ async: true }).catch(() => null);
    if (cfCtx?.env) return cfCtx.env as Record<string, unknown>;
    return direct ?? {};
  } catch {
    return {};
  }
}

export async function GET(request: NextRequest): Promise<NextResponse> {
  const auth = await requireAdmin(request);
  if (auth instanceof Response) return auth;

  try {
    const env = await resolveRuntimeEnv();
    const { softCapBytes, hardCapBytes } = resolveR2PlatformCaps(env);
    const r2 = await inspectPlatformR2Usage({
      backupsBucket: (env.BACKUPS_BUCKET as R2Bucket | undefined) ?? null,
      mediaBucket: (env.MEDIA_BUCKET as R2Bucket | undefined) ?? null,
      videoBucket: (env.VIDEO_BUCKET as R2Bucket | undefined) ?? null,
      softCapBytes,
      hardCapBytes,
    });

    let cronActivity: {
      totalTrackedCrons: number;
      recentRuns: ReadonlyArray<CronActivityRow>;
    } = { totalTrackedCrons: 0, recentRuns: [] };

    try {
      const db = await getD1();
      if (db) {
        const res = await db
          .prepare(
            `SELECT cron_name, last_run_at, last_status, run_count
             FROM cron_run_log
             ORDER BY last_run_at DESC
             LIMIT 20`,
          )
          .all<CronActivityRow>();
        const rows = res.results ?? [];
        cronActivity = {
          totalTrackedCrons: rows.length,
          recentRuns: rows,
        };
      }
    } catch (cronErr) {
      logger.warn('[admin/finops/cloudflare-ceiling] cron_run_log query skipped', {
        error: cronErr instanceof Error ? cronErr.message : String(cronErr),
      });
    }

    return NextResponse.json(
      {
        ok: true,
        shield: {
          name: 'ZERO_OVERAGE_SHIELD',
          status: r2.shieldStatus,
          planCeilingUsd: 5,
        },
        r2,
        cronActivity,
        posture: {
          workerCpuMsLimit: 30_000,
          observabilityHeadSamplingRate: 0.05,
          tracesHeadSamplingRate: 0.01,
          activeCronPatterns: 9,
          staticAssetsRunWorkerFirst: false,
        },
        checkedAt: new Date().toISOString(),
      },
      {
        status: 200,
        headers: { 'Cache-Control': 'no-store' },
      },
    );
  } catch (err) {
    logger.error(
      '[admin/finops/cloudflare-ceiling] Failed',
      err instanceof Error ? err : new Error(String(err)),
    );
    return NextResponse.json(
      { ok: false, error: 'Failed to inspect Cloudflare FinOps ceiling status' },
      { status: 500 },
    );
  }
}
