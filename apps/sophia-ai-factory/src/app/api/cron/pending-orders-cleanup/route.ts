/**
 * Stale Pending Orders Cleanup Cron — /api/cron/pending-orders-cleanup
 *
 * Marks pending_orders as 'abandoned' if they have been in 'pending' status
 * for more than 24 hours. Prevents unbounded growth of abandoned checkouts.
 *
 * Schedule: daily (e.g. "0 0 * * *" registered in wrangler.jsonc + inject-scheduled-handler.mjs)
 *
 * Auth: Authorization: Bearer <CRON_SECRET>
 */

import type { R2Bucket } from '@cloudflare/workers-types';
import { NextRequest, NextResponse } from 'next/server';
import {
  DEFAULT_STAGING_MEDIA_TTL_DAYS,
  pruneExpiredStagingMedia,
} from '@/seed/finops/r2-ceiling-guard';
import { verifyCronAuth } from '@/seed/security/cron-auth';
import { logger } from '@/seed/utils/logger-utility';

export const dynamic = 'force-dynamic';

type D1Binding = {
  prepare: (sql: string) => {
    bind: (...args: unknown[]) => {
      run: () => Promise<{ meta: { changes: number } }>;
    };
  };
};

function getD1Binding(): D1Binding | null {
  try {
    const env = (globalThis as unknown as { __env?: Record<string, unknown> }).__env;
    if (env?.DB) return env.DB as D1Binding;
    const globalDb = (globalThis as Record<string, unknown>).__D1_DB as D1Binding | undefined;
    return globalDb ?? null;
  } catch {
    return null;
  }
}

/**
 * Mark pending_orders older than 24h as 'abandoned'.
 * Returns the number of rows updated.
 */
export async function cleanupStalePendingOrders(db: D1Binding): Promise<number> {
  const cutoff = Math.floor(Date.now() / 1000) - 24 * 60 * 60;
  const result = await db
    .prepare(
      'UPDATE pending_orders SET status = ?, updated_at = ? WHERE status = ? AND created_at < ?',
    )
    .bind('abandoned', Math.floor(Date.now() / 1000), 'pending', cutoff)
    .run();
  return result.meta?.changes ?? 0;
}

async function resolveStagingBuckets(): Promise<{
  mediaBucket: R2Bucket | null;
  videoBucket: R2Bucket | null;
}> {
  try {
    const g = globalThis as unknown as Record<string, Record<string, unknown> | undefined>;
    const env = g.__env__ ?? g.__env;
    if (env?.MEDIA_BUCKET || env?.VIDEO_BUCKET) {
      return {
        mediaBucket: (env.MEDIA_BUCKET as R2Bucket | undefined) ?? null,
        videoBucket: (env.VIDEO_BUCKET as R2Bucket | undefined) ?? null,
      };
    }
    const symCtx = (globalThis as Record<symbol, { env?: Record<string, unknown> }>)[
      Symbol.for('__cloudflare-context__')
    ];
    if (symCtx?.env?.MEDIA_BUCKET || symCtx?.env?.VIDEO_BUCKET) {
      return {
        mediaBucket: (symCtx.env.MEDIA_BUCKET as R2Bucket | undefined) ?? null,
        videoBucket: (symCtx.env.VIDEO_BUCKET as R2Bucket | undefined) ?? null,
      };
    }
    const { getCloudflareContext } = await import('@opennextjs/cloudflare');
    const cfCtx = await getCloudflareContext({ async: true }).catch(() => null);
    const cfEnv = cfCtx?.env as Record<string, unknown> | undefined;
    return {
      mediaBucket: (cfEnv?.MEDIA_BUCKET as R2Bucket | undefined) ?? null,
      videoBucket: (cfEnv?.VIDEO_BUCKET as R2Bucket | undefined) ?? null,
    };
  } catch {
    return { mediaBucket: null, videoBucket: null };
  }
}

export async function GET(request: NextRequest): Promise<NextResponse> {
  const authError = verifyCronAuth(request);
  if (authError) return authError;

  const db = getD1Binding();
  if (!db) {
    logger.error('[cron/pending-orders-cleanup] D1 binding unavailable');
    return NextResponse.json({ error: 'D1 binding unavailable' }, { status: 503 });
  }

  try {
    const cleaned = await cleanupStalePendingOrders(db);

    // Piggyback daily 14-day R2 staging media TTL pruning (zero new cron triggers)
    let r2StagingPruned = { mediaDeleted: 0, videoDeleted: 0, freedBytes: 0 };
    try {
      const { mediaBucket, videoBucket } = await resolveStagingBuckets();
      const [mediaRes, videoRes] = await Promise.all([
        pruneExpiredStagingMedia(mediaBucket, { maxAgeDays: DEFAULT_STAGING_MEDIA_TTL_DAYS }),
        pruneExpiredStagingMedia(videoBucket, { maxAgeDays: DEFAULT_STAGING_MEDIA_TTL_DAYS }),
      ]);
      r2StagingPruned = {
        mediaDeleted: mediaRes.deletedCount,
        videoDeleted: videoRes.deletedCount,
        freedBytes: mediaRes.freedBytes + videoRes.freedBytes,
      };
    } catch (pruneErr) {
      logger.warn('[cron/pending-orders-cleanup] R2 staging TTL prune warning', {
        error: pruneErr instanceof Error ? pruneErr.message : String(pruneErr),
      });
    }

    logger.info('[cron/pending-orders-cleanup] Success', { cleaned, r2StagingPruned });
    return NextResponse.json({
      ok: true,
      cleaned,
      r2StagingPruned,
      cron: 'pending-orders-cleanup',
    });
  } catch (err) {
    logger.error(
      '[cron/pending-orders-cleanup] Failed',
      err instanceof Error ? err : new Error(String(err)),
    );
    return NextResponse.json({ error: 'Failed to cleanup pending orders' }, { status: 500 });
  }
}
