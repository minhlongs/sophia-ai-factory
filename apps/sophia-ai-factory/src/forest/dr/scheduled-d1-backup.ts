import { buildD1Dump } from './d1-dump-builder';

export const CRON_NAME = 'd1-backup';
export const IDEMPOTENCY_WINDOW_MS = 12 * 60 * 60 * 1000;
export const MAX_DUMP_BYTES = 50 * 1024 * 1024;
export const DEFAULT_BACKUP_RETENTION_DAYS = 14;
export const DEFAULT_BACKUP_MIN_KEEP_COUNT = 7;

const BACKUP_KEY_RE = /^d1-(\d{4}-\d{2}-\d{2})\.sql$/;

export interface D1BackupEnv {
  DB?: D1Database;
  BACKUPS_BUCKET?: R2Bucket;
  BACKUP_HEARTBEAT_URL?: string;
}

export type BackupResult = {
  ok: boolean;
  reason?: string;
  skipped?: boolean;
  artifactPresent?: boolean;
  objectKey?: string;
  sizeBytes?: number;
  durationMs?: number;
  reusedExistingArtifact?: boolean;
  prunedCount?: number;
  totalBackupBytes?: number;
};

interface DatedBackupEntry {
  key: string;
  dateStr: string;
  dateMs: number;
  size: number;
}

function parseDatedBackupEntry(obj: { key: string; size?: number }): DatedBackupEntry | null {
  const m = BACKUP_KEY_RE.exec(obj.key);
  if (!m) return null;
  const dateMs = Date.parse(`${m[1]}T00:00:00Z`);
  if (!Number.isFinite(dateMs)) return null;
  return {
    key: obj.key,
    dateStr: m[1],
    dateMs,
    size: typeof obj.size === 'number' && Number.isFinite(obj.size) ? obj.size : 0,
  };
}

async function listDatedBackups(bucket: R2Bucket): Promise<DatedBackupEntry[]> {
  const matched: DatedBackupEntry[] = [];
  let cursor: string | undefined;
  for (let page = 0; page < 5; page++) {
    const listed = await bucket.list({ prefix: 'd1-', ...(cursor ? { cursor } : {}), limit: 1000 });
    for (const obj of listed.objects ?? []) {
      const entry = parseDatedBackupEntry(obj);
      if (entry) matched.push(entry);
    }
    if (!listed.truncated || !listed.cursor) break;
    cursor = listed.cursor;
  }
  return matched;
}

export async function pruneExpiredD1Backups(
  bucket: R2Bucket,
  options?: {
    readonly nowMs?: number;
    readonly retentionDays?: number;
    readonly minKeepCount?: number;
  },
): Promise<{ prunedCount: number; totalBackupBytes: number }> {
  if (typeof bucket.list !== 'function') {
    return { prunedCount: 0, totalBackupBytes: 0 };
  }

  const nowMs = options?.nowMs ?? Date.now();
  const retentionDays = options?.retentionDays ?? DEFAULT_BACKUP_RETENTION_DAYS;
  const minKeepCount = options?.minKeepCount ?? DEFAULT_BACKUP_MIN_KEEP_COUNT;
  const cutoffMs = nowMs - retentionDays * 86_400_000;

  const matched = await listDatedBackups(bucket);
  matched.sort((a, b) => b.dateStr.localeCompare(a.dateStr));

  let totalBackupBytes = 0;
  const toDelete: string[] = [];
  for (let i = 0; i < matched.length; i++) {
    const item = matched[i];
    if (i >= minKeepCount && item.dateMs < cutoffMs) {
      toDelete.push(item.key);
    } else {
      totalBackupBytes += item.size;
    }
  }

  const R2_DELETE_BATCH_LIMIT = 1000;
  if (toDelete.length > 0 && typeof bucket.delete === 'function') {
    for (let i = 0; i < toDelete.length; i += R2_DELETE_BATCH_LIMIT) {
      await bucket.delete(toDelete.slice(i, i + R2_DELETE_BATCH_LIMIT));
    }
    return { prunedCount: toDelete.length, totalBackupBytes };
  }

  return { prunedCount: 0, totalBackupBytes };
}

function validArtifact(object: R2Object | null): object is R2Object {
  return object !== null && object.size > 0 && object.size <= MAX_DUMP_BYTES &&
    object.httpMetadata?.contentType === 'application/sql' &&
    object.customMetadata?.sizeBytes === String(object.size) &&
    Number.isFinite(Date.parse(object.customMetadata?.generatedAt ?? ''));
}

async function record(db: D1Database, status: 'success' | 'failure', threshold: number): Promise<void> {
  // Preserve a concurrent recent success on failure. D1 and R2 are not one transaction:
  // competing runs can both dump, and a delayed success may outlive another lookup.
  const result = await db.prepare(`INSERT INTO cron_run_log
    (cron_name, last_run_at, last_status, last_error, run_count) VALUES (?1, ?2, ?3, ?4, 1)
    ON CONFLICT(cron_name) DO UPDATE SET last_run_at = excluded.last_run_at,
    last_status = excluded.last_status, last_error = excluded.last_error,
    run_count = cron_run_log.run_count + 1
    WHERE excluded.last_status = 'success' OR cron_run_log.last_status != 'success'
      OR cron_run_log.last_run_at < ?5`)
    .bind(CRON_NAME, Math.floor(Date.now() / 1000), status, status === 'failure' ? 'backup_failed' : null, threshold).run();
  if (!result.success) throw new Error('backup_tracking_failed');
}

async function resolveOrUploadArtifact(
  db: D1Database,
  bucket: R2Bucket,
  objectKey: string,
  startedAt: number,
): Promise<{ artifact: R2Object; reusedExistingArtifact: boolean }> {
  const existing = await bucket.head(objectKey);
  if (existing) {
    if (!validArtifact(existing)) throw new Error('invalid_backup_artifact');
    return { artifact: existing, reusedExistingArtifact: true };
  }
  const bytes = new TextEncoder().encode(await buildD1Dump(db));
  if (bytes.byteLength > MAX_DUMP_BYTES) throw new Error('backup_too_large');
  const uploaded = await bucket.put(objectKey, bytes, {
    onlyIf: { etagDoesNotMatch: '*' },
    httpMetadata: { contentType: 'application/sql' },
    customMetadata: { generatedAt: new Date(startedAt).toISOString(), sizeBytes: String(bytes.byteLength) },
  });
  if (uploaded) return { artifact: uploaded, reusedExistingArtifact: false };
  const winner = await bucket.head(objectKey);
  if (!validArtifact(winner)) throw new Error('invalid_backup_artifact');
  return { artifact: winner, reusedExistingArtifact: true };
}

/** Trusted binding-only entry point: no HTTP, framework, logger, or telemetry imports. */
export async function runScheduledD1Backup(env: D1BackupEnv): Promise<BackupResult> {
  const { DB: db, BACKUPS_BUCKET: bucket } = env;
  if (!db || !bucket) return { ok: false, reason: !db ? 'DB binding unavailable' : 'BACKUPS_BUCKET binding unavailable' };
  const startedAt = Date.now();
  const threshold = Math.floor((startedAt - IDEMPOTENCY_WINDOW_MS) / 1000);
  const objectKey = `d1-${new Date(startedAt).toISOString().slice(0, 10)}.sql`;
  try {
    const row = await db.prepare(`SELECT last_run_at FROM cron_run_log
      WHERE cron_name = ?1 AND last_run_at >= ?2 AND last_status = 'success' LIMIT 1`)
      .bind(CRON_NAME, threshold).first<{ last_run_at: number }>();
    if (row) return { ok: true, skipped: true, reason: 'recently_run' };
  } catch {
    return { ok: false, reason: 'backup_tracking_failed' };
  }

  let resolved: { artifact: R2Object; reusedExistingArtifact: boolean };
  try {
    resolved = await resolveOrUploadArtifact(db, bucket, objectKey, startedAt);
  } catch {
    try { await record(db, 'failure', threshold); } catch {
      return { ok: false, reason: 'backup_failed', objectKey, artifactPresent: false };
    }
    return { ok: false, reason: 'backup_failed', objectKey, artifactPresent: false };
  }
  const confirmed = {
    objectKey,
    artifactPresent: true,
    sizeBytes: resolved.artifact.size,
    reusedExistingArtifact: resolved.reusedExistingArtifact,
    durationMs: Date.now() - startedAt,
  };
  try { await record(db, 'success', threshold); } catch {
    return { ok: false, reason: 'backup_tracking_failed', ...confirmed };
  }
  let prunedCount = 0;
  let totalBackupBytes = resolved.artifact.size;
  try {
    const prune = await pruneExpiredD1Backups(bucket, { nowMs: startedAt });
    prunedCount = prune.prunedCount;
    if (prune.totalBackupBytes > 0) {
      totalBackupBytes = prune.totalBackupBytes;
    }
  } catch {
    // Non-fatal: never fail a confirmed backup because retention cleanup had a transient error
  }
  return { ok: true, ...confirmed, prunedCount, totalBackupBytes };
}
