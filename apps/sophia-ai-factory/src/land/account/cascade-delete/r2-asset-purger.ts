import type { R2Bucket, D1Database } from '@cloudflare/workers-types';
import { logger } from '@/seed/utils/logger-utility';
import type { R2DeleteSummary } from './types';

async function collectQueryR2Keys<T>(
  db: D1Database,
  sql: string,
  tenantId: string,
  keys: Set<string>,
  extract: (row: T) => Array<string | null>,
): Promise<void> {
  try {
    const { results } = await db.prepare(sql).bind(tenantId).all<T>();
    for (const row of results ?? []) {
      for (const key of extract(row)) {
        if (key) keys.add(key);
      }
    }
  } catch {
    // non-fatal: continue with other sources
  }
}

/**
 * Collect all R2 keys associated with this tenant before the D1 cascade
 * removes the rows. Uses a Set to deduplicate keys that appear in multiple
 * tables (e.g. a video_job final_r2_key that was also stored as a video r2_key).
 */
export async function collectTenantR2Keys(
  db: D1Database,
  tenantId: string,
): Promise<string[]> {
  const keys = new Set<string>();

  await collectQueryR2Keys<{
    audio_r2_key: string | null;
    visual_r2_key: string | null;
    final_r2_key: string | null;
  }>(
    db,
    `SELECT audio_r2_key, visual_r2_key, final_r2_key
     FROM video_jobs
     WHERE tenant_id = ?`,
    tenantId,
    keys,
    (row) => [row.audio_r2_key, row.visual_r2_key, row.final_r2_key],
  );

  await collectQueryR2Keys<{ input_r2_key: string | null }>(
    db,
    `SELECT b.input_r2_key
     FROM batch_jobs b
     JOIN users u ON b.user_id = u.id
     WHERE u.tenant_id = ?`,
    tenantId,
    keys,
    (row) => [row.input_r2_key],
  );

  await collectQueryR2Keys<{ r2_key: string | null; preview_r2_key: string | null }>(
    db,
    `SELECT t.r2_key, t.preview_r2_key
     FROM thumbnail_variants t
     JOIN users u ON t.user_id = u.id
     WHERE u.tenant_id = ?`,
    tenantId,
    keys,
    (row) => [row.r2_key, row.preview_r2_key],
  );

  return [...keys];
}

async function deleteSingleR2Object(
  bucket: R2Bucket,
  key: string,
  maxRetries: number,
): Promise<boolean> {
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      await bucket.delete(key);
      return true;
    } catch (err) {
      if (attempt === maxRetries) {
        logger.error(
          `[cascade-delete] R2 delete failed permanently for key "${key}" after ${maxRetries + 1} attempts:`,
          err instanceof Error ? err : { message: String(err) },
        );
        return false;
      }
      await new Promise((resolve) => setTimeout(resolve, 50 * (attempt + 1)));
    }
  }
  return false;
}

/**
 * Delete objects from the R2 bucket with retry. Each delete failure is retried
 * up to 2 times with jittered backoff. Permanently failing keys are captured for DLQ enqueuing.
 * R2 errors must never block account deletion (GDPR compliance: D1 data must be
 * removed on schedule; R2 can be retried asynchronously via dead-letter queue).
 */
export async function deleteR2Objects(
  bucket: R2Bucket,
  keys: string[],
  maxRetries = 2,
): Promise<R2DeleteSummary> {
  if (keys.length === 0) return { deleted: 0, failedKeys: [] };

  let deleted = 0;
  const failedKeys: string[] = [];

  for (const key of keys) {
    if (await deleteSingleR2Object(bucket, key, maxRetries)) {
      deleted++;
    } else {
      failedKeys.push(key);
    }
  }

  return { deleted, failedKeys };
}
