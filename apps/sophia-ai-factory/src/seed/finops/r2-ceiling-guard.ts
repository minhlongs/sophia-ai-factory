/**
 * Cloudflare R2 Free-Tier Hard-Ceiling Guard (10 GB account free tier -> <= 7.0 GiB Sophia cap).
 *
 * Pure `seed`-layer module (zero imports from tree/forest/land) so `land`, `forest`,
 * and API routes can all inspect R2 usage, enforce pre-upload ceilings, and prune
 * expired staging media without violating 4-layer boundaries.
 *
 * Never touches or lists non-Sophia buckets (e.g. `quantkit-releases`).
 *
 * @module seed/finops/r2-ceiling-guard
 */

import type { R2Bucket } from '@cloudflare/workers-types';

/** 6.5 GiB soft warning threshold across Sophia's 3 platform R2 buckets. */
export const DEFAULT_R2_PLATFORM_SOFT_CAP_BYTES = 6_979_321_856;
/** 7.0 GiB hard ceiling across Sophia's 3 platform R2 buckets (reserves 3.0 GiB for OpenNext + sibling buckets). */
export const DEFAULT_R2_PLATFORM_HARD_CAP_BYTES = 7_516_192_768;
/** Default staging media retention window (days). */
export const DEFAULT_STAGING_MEDIA_TTL_DAYS = 14;
/** Isolate-memory cache TTL for R2 usage checks to keep Class A `list()` ops tiny. */
export const R2_USAGE_CACHE_TTL_MS = 5 * 60 * 1000;
/** Max paginated `bucket.list()` pages per bucket inspection. */
export const MAX_LIST_PAGES_PER_BUCKET = 5;

export type ZeroOverageShieldStatus =
  | 'NORMAL'
  | 'SOFT_CAP_WARNING'
  | 'HARD_CAP_SHIELD_ACTIVE';

export interface BucketUsageMetrics {
  readonly available: boolean;
  readonly bytes: number;
  readonly objects: number;
  readonly truncated: boolean;
}

export interface PlatformR2UsageSnapshot {
  readonly backups: BucketUsageMetrics;
  readonly media: BucketUsageMetrics;
  readonly video: BucketUsageMetrics;
  readonly totalBytes: number;
  readonly totalObjects: number;
  readonly softCapBytes: number;
  readonly hardCapBytes: number;
  readonly utilizationPct: number;
  readonly shieldStatus: ZeroOverageShieldStatus;
  readonly measuredAtIso: string;
}

export interface PlatformR2BucketsInput {
  readonly backupsBucket?: R2Bucket | null;
  readonly mediaBucket?: R2Bucket | null;
  readonly videoBucket?: R2Bucket | null;
  readonly softCapBytes?: number;
  readonly hardCapBytes?: number;
  readonly maxPagesPerBucket?: number;
}

export interface R2UploadGuardResult {
  readonly allowed: boolean;
  readonly currentBytes: number;
  readonly projectedBytes: number;
  readonly softCapBytes: number;
  readonly hardCapBytes: number;
  readonly shieldStatus: ZeroOverageShieldStatus;
  readonly fromCache: boolean;
  readonly truncated: boolean;
}

export interface PruneStagingMediaResult {
  readonly deletedCount: number;
  readonly freedBytes: number;
  readonly scannedCount: number;
  readonly truncated: boolean;
}

export const PLATFORM_R2_CEILING_ERROR_MESSAGE =
  '[VI] Bộ nhớ R2 nền tảng đã chạm trần an toàn miễn phí Cloudflare (7.0 GiB). ' +
  'Vui lòng cấu hình Zero-COGS BYOS R2 bucket riêng trong Cài đặt để tiếp tục lưu trữ video không giới hạn. | ' +
  '[EN] Platform R2 storage has reached the Cloudflare free-tier safety ceiling (7.0 GiB). ' +
  'Please configure your own Zero-COGS BYOS R2 bucket in Settings to continue publishing without overage.';

function parsePositiveInt(raw: unknown): number | null {
  if (typeof raw === 'number' && Number.isFinite(raw) && raw > 0) {
    return Math.floor(raw);
  }
  if (typeof raw === 'string' && raw.trim().length > 0) {
    const parsed = Number.parseInt(raw.trim(), 10);
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
  }
  return null;
}

/**
 * Synchronously resolves Cloudflare runtime env bindings across `__env__`, `__env`,
 * and OpenNext's `Symbol.for('__cloudflare-context__').env`.
 */
export function resolveCloudflareRuntimeEnvSync(): Record<string, unknown> {
  try {
    const g = globalThis as unknown as Record<string, Record<string, unknown> | undefined>;
    const direct = g.__env__ ?? g.__env;
    const cfCtx = (globalThis as Record<symbol, { env?: Record<string, unknown> }>)[
      Symbol.for('__cloudflare-context__')
    ];
    if (direct && cfCtx?.env) {
      return { ...cfCtx.env, ...direct };
    }
    return direct ?? cfCtx?.env ?? {};
  } catch {
    return {};
  }
}

function readEnvVar(name: string, explicitEnv?: Record<string, unknown>): unknown {
  if (explicitEnv && name in explicitEnv) return explicitEnv[name];
  try {
    const runtimeEnv = resolveCloudflareRuntimeEnvSync();
    if (name in runtimeEnv) return runtimeEnv[name];
    if (typeof process !== 'undefined' && process.env && name in process.env) {
      return process.env[name];
    }
  } catch {
    // Fall back to defaults
  }
  return undefined;
}

export function resolveR2PlatformCaps(
  explicitEnv?: Record<string, unknown>,
): { softCapBytes: number; hardCapBytes: number } {
  const hardCapBytes =
    parsePositiveInt(readEnvVar('R2_PLATFORM_HARD_CAP_BYTES', explicitEnv)) ??
    DEFAULT_R2_PLATFORM_HARD_CAP_BYTES;
  const parsedSoft =
    parsePositiveInt(readEnvVar('R2_PLATFORM_SOFT_CAP_BYTES', explicitEnv)) ??
    DEFAULT_R2_PLATFORM_SOFT_CAP_BYTES;
  const softCapBytes = Math.min(parsedSoft, hardCapBytes);
  return { softCapBytes, hardCapBytes };
}

export async function measureBucketUsage(
  bucket: R2Bucket | null | undefined,
  maxPages = MAX_LIST_PAGES_PER_BUCKET,
): Promise<BucketUsageMetrics> {
  if (!bucket || typeof bucket.list !== 'function') {
    return { available: false, bytes: 0, objects: 0, truncated: false };
  }

  let bytes = 0;
  let objects = 0;
  let cursor: string | undefined;
  let truncated = false;
  const pageCap = Math.max(1, maxPages);

  for (let page = 0; page < pageCap; page++) {
    const res = await bucket.list(cursor ? { cursor, limit: 1000 } : { limit: 1000 });
    for (const obj of res.objects ?? []) {
      bytes += typeof obj.size === 'number' && Number.isFinite(obj.size) ? obj.size : 0;
      objects += 1;
    }
    if (!res.truncated) {
      truncated = false;
      break;
    }
    truncated = true;
    cursor = res.cursor;
    if (!cursor) break;
  }

  return { available: true, bytes, objects, truncated };
}

export function classifyShieldStatus(
  totalBytes: number,
  softCapBytes: number,
  hardCapBytes: number,
): ZeroOverageShieldStatus {
  if (totalBytes >= hardCapBytes) return 'HARD_CAP_SHIELD_ACTIVE';
  if (totalBytes >= softCapBytes) return 'SOFT_CAP_WARNING';
  return 'NORMAL';
}

export async function inspectPlatformR2Usage(
  input: PlatformR2BucketsInput,
): Promise<PlatformR2UsageSnapshot> {
  const defaults = resolveR2PlatformCaps();
  const hardCapBytes = input.hardCapBytes ?? defaults.hardCapBytes;
  const softCapBytes = Math.min(input.softCapBytes ?? defaults.softCapBytes, hardCapBytes);
  const maxPages = input.maxPagesPerBucket ?? MAX_LIST_PAGES_PER_BUCKET;

  const [backups, media, video] = await Promise.all([
    measureBucketUsage(input.backupsBucket, maxPages),
    measureBucketUsage(input.mediaBucket, maxPages),
    measureBucketUsage(input.videoBucket, maxPages),
  ]);

  const totalBytes = backups.bytes + media.bytes + video.bytes;
  const totalObjects = backups.objects + media.objects + video.objects;
  const utilizationPct =
    hardCapBytes > 0 ? Math.round((totalBytes / hardCapBytes) * 10_000) / 100 : 0;
  const shieldStatus = classifyShieldStatus(totalBytes, softCapBytes, hardCapBytes);

  return {
    backups,
    media,
    video,
    totalBytes,
    totalObjects,
    softCapBytes,
    hardCapBytes,
    utilizationPct,
    shieldStatus,
    measuredAtIso: new Date().toISOString(),
  };
}

interface CachedUsageState {
  totalBytes: number;
  readonly truncated: boolean;
  readonly measuredAtMs: number;
}

let cachedUsageState: CachedUsageState | null = null;

export function clearR2CeilingCacheForTests(): void {
  cachedUsageState = null;
}

/**
 * Adjusts the isolate-local R2 usage cache after confirmed uploads, rollbacks, or pruning
 * so consecutive uploads inside the 5-minute TTL cannot overshoot the hard ceiling.
 */
export function recordPlatformR2DeltaBytes(deltaBytes: number): void {
  if (!cachedUsageState || !Number.isFinite(deltaBytes) || deltaBytes === 0) return;
  cachedUsageState.totalBytes = Math.max(0, cachedUsageState.totalBytes + deltaBytes);
}

/**
 * Checks whether adding `incomingBytes` to platform R2 stays within the configured ceiling.
 * Uses a 5-minute isolate-memory cache so normal uploads do not incur `r2.list()` Class A ops
 * on every request. Fails closed when any bucket listing is truncated beyond scan cap.
 */
export async function checkPlatformR2UploadAllowed(
  buckets: PlatformR2BucketsInput,
  incomingBytes: number,
  options?: {
    readonly nowMs?: number;
    readonly cacheTtlMs?: number;
    readonly bypassCache?: boolean;
  },
): Promise<R2UploadGuardResult> {
  const nowMs = options?.nowMs ?? Date.now();
  const cacheTtlMs = options?.cacheTtlMs ?? R2_USAGE_CACHE_TTL_MS;
  const defaults = resolveR2PlatformCaps();
  const hardCapBytes = buckets.hardCapBytes ?? defaults.hardCapBytes;
  const softCapBytes = Math.min(buckets.softCapBytes ?? defaults.softCapBytes, hardCapBytes);

  const hasListableBucket =
    typeof buckets.backupsBucket?.list === 'function' ||
    typeof buckets.mediaBucket?.list === 'function' ||
    typeof buckets.videoBucket?.list === 'function';

  if (!hasListableBucket) {
    return {
      allowed: true,
      currentBytes: 0,
      projectedBytes: incomingBytes,
      softCapBytes,
      hardCapBytes,
      shieldStatus: 'NORMAL',
      fromCache: false,
      truncated: false,
    };
  }

  let currentBytes: number;
  let truncated: boolean;
  let fromCache = false;
  if (
    !options?.bypassCache &&
    cachedUsageState !== null &&
    nowMs - cachedUsageState.measuredAtMs < cacheTtlMs
  ) {
    currentBytes = cachedUsageState.totalBytes;
    truncated = cachedUsageState.truncated;
    fromCache = true;
  } else {
    const snapshot = await inspectPlatformR2Usage({
      ...buckets,
      softCapBytes,
      hardCapBytes,
    });
    currentBytes = snapshot.totalBytes;
    truncated = snapshot.backups.truncated || snapshot.media.truncated || snapshot.video.truncated;
    cachedUsageState = { totalBytes: currentBytes, truncated, measuredAtMs: nowMs };
  }

  const projectedBytes = currentBytes + Math.max(0, incomingBytes);
  const shieldStatus: ZeroOverageShieldStatus = truncated
    ? 'HARD_CAP_SHIELD_ACTIVE'
    : classifyShieldStatus(projectedBytes, softCapBytes, hardCapBytes);
  const allowed = !truncated && projectedBytes <= hardCapBytes;

  return {
    allowed,
    currentBytes,
    projectedBytes,
    softCapBytes,
    hardCapBytes,
    shieldStatus,
    fromCache,
    truncated,
  };
}

function resolveObjectAgeMs(obj: {
  uploaded?: Date;
  customMetadata?: Record<string, string>;
}): number | null {
  if (obj.uploaded instanceof Date && Number.isFinite(obj.uploaded.getTime())) {
    return obj.uploaded.getTime();
  }
  const metaTs = obj.customMetadata?.uploadedAt ?? obj.customMetadata?.generatedAt;
  if (typeof metaTs === 'string') {
    const parsed = Date.parse(metaTs);
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
}

function collectExpiredObjects(
  objects: ReadonlyArray<{
    key: string;
    size?: number;
    uploaded?: Date;
    customMetadata?: Record<string, string>;
  }>,
  cutoffMs: number,
): { expiredKeys: string[]; freedBytes: number } {
  const expiredKeys: string[] = [];
  let freedBytes = 0;
  for (const obj of objects) {
    const uploadedMs = resolveObjectAgeMs(obj);
    if (uploadedMs !== null && uploadedMs < cutoffMs) {
      expiredKeys.push(obj.key);
      freedBytes += typeof obj.size === 'number' && Number.isFinite(obj.size) ? obj.size : 0;
    }
  }
  return { expiredKeys, freedBytes };
}

/**
 * Deletes staging media objects older than `maxAgeDays` (default 14 days) from a bucket.
 * Bounded to `maxPages` list pages to keep R2 Class A ops tightly controlled.
 */
export async function pruneExpiredStagingMedia(
  bucket: R2Bucket | null | undefined,
  options?: {
    readonly maxAgeDays?: number;
    readonly nowMs?: number;
    readonly maxPages?: number;
    readonly prefix?: string;
  },
): Promise<PruneStagingMediaResult> {
  if (!bucket || typeof bucket.list !== 'function' || typeof bucket.delete !== 'function') {
    return { deletedCount: 0, freedBytes: 0, scannedCount: 0, truncated: false };
  }

  const maxAgeDays = options?.maxAgeDays ?? DEFAULT_STAGING_MEDIA_TTL_DAYS;
  const nowMs = options?.nowMs ?? Date.now();
  const cutoffMs = nowMs - maxAgeDays * 86_400_000;
  const maxPages = Math.max(1, options?.maxPages ?? MAX_LIST_PAGES_PER_BUCKET);

  let deletedCount = 0;
  let freedBytes = 0;
  let scannedCount = 0;
  let truncated = false;
  let cursor: string | undefined;

  for (let page = 0; page < maxPages; page++) {
    const res = await bucket.list({
      ...(options?.prefix ? { prefix: options.prefix } : {}),
      ...(cursor ? { cursor } : {}),
      limit: 1000,
    });
    const objects = res.objects ?? [];
    scannedCount += objects.length;

    const batch = collectExpiredObjects(objects, cutoffMs);
    if (batch.expiredKeys.length > 0) {
      await bucket.delete(batch.expiredKeys);
      deletedCount += batch.expiredKeys.length;
      freedBytes += batch.freedBytes;
    }

    if (!res.truncated) {
      truncated = false;
      break;
    }
    truncated = true;
    cursor = res.cursor;
    if (!cursor) break;
  }

  if (freedBytes > 0) {
    recordPlatformR2DeltaBytes(-freedBytes);
  }

  return { deletedCount, freedBytes, scannedCount, truncated };
}
