/**
 * Authorized Private Media Resolver for Omnichannel Publishing.
 *
 * Resolves server-generated canonical `r2://private/distribution/...` URIs
 * exclusively from `MEDIA_BUCKET` (never `BACKUPS_BUCKET`, never public URLs),
 * enforcing workspace/user ownership and verifying SHA-256 metadata/integrity
 * via streaming and bounded range reads (never full-file `arrayBuffer()`).
 *
 * @module tree/publishing/private-media-resolver
 */

import type { R2Bucket, R2Object, R2ObjectBody } from '@cloudflare/workers-types';
import { getCloudflareContext } from '@opennextjs/cloudflare';

/** Bounded cap for legacy full-buffer helper (`resolvePrivateMediaFromR2`). */
export const MAX_RESOLVED_PRIVATE_MEDIA_BYTES = 25 * 1024 * 1024;

/** Maximum single range read size for chunked streaming uploads (8 MiB). */
export const MAX_PRIVATE_MEDIA_RANGE_BYTES = 8 * 1024 * 1024;

const CANONICAL_PRIVATE_R2_RE =
  /^r2:\/\/(private\/distribution\/([a-zA-Z0-9_-]{1,64})\/([a-zA-Z0-9_-]{1,64})\/([a-zA-Z0-9_-]{1,64})\/v(\d+)-([a-f0-9]{64})\.mp4)$/;

export interface ParsedCanonicalPrivateR2Uri {
  readonly objectKey: string;
  readonly orgId: string;
  readonly userId: string;
  readonly artifactId: string;
  readonly reviewVersion: number;
  readonly sha256Hex: string;
}

export interface ResolvePrivateMediaArgs {
  readonly uri: string;
  readonly expectedUserId: string;
  readonly expectedOrgId?: string;
  readonly r2?: R2Bucket | null;
}

export interface ResolvedPrivateMediaMeta {
  readonly byteSize: number;
  readonly contentType: string;
  readonly sha256Hex: string;
  readonly objectKey: string;
  readonly orgId: string;
  readonly userId: string;
  readonly artifactId: string;
  readonly reviewVersion: number;
}

export interface ResolvedPrivateMediaStream extends ResolvedPrivateMediaMeta {
  readonly body: ReadableStream<Uint8Array>;
}

export interface ResolvedPrivateMedia extends ResolvedPrivateMediaMeta {
  readonly bytes: Uint8Array;
}

export interface MediaApprovalBindingInput {
  readonly orgId: string;
  readonly videoId: string;
  readonly sha256Hex: string;
  readonly reviewVersion: number;
  readonly channelId: string;
  readonly caption: string;
  readonly scheduledAt: number;
}

interface MediaEnv {
  MEDIA_BUCKET?: R2Bucket;
}

export function isCanonicalPrivateR2Uri(uri: string): boolean {
  return CANONICAL_PRIVATE_R2_RE.test(uri);
}

export function parseCanonicalPrivateR2Uri(uri: string): ParsedCanonicalPrivateR2Uri | null {
  if (typeof uri !== 'string' || uri.includes('..')) return null;
  const match = CANONICAL_PRIVATE_R2_RE.exec(uri);
  if (!match) return null;
  const [, objectKey, orgId, userId, artifactId, versionStr, sha256Hex] = match;
  const reviewVersion = Number.parseInt(versionStr, 10);
  if (!Number.isFinite(reviewVersion) || reviewVersion < 1) return null;
  return { objectKey, orgId, userId, artifactId, reviewVersion, sha256Hex };
}

export async function resolveMediaBucketFromRuntime(): Promise<R2Bucket | null> {
  try {
    const g = globalThis as unknown as Record<string, MediaEnv | undefined>;
    const env = g.__env__ ?? g.__env;
    if (env?.MEDIA_BUCKET) return env.MEDIA_BUCKET;
    const symCtx = (globalThis as Record<symbol, { env?: MediaEnv }>)[Symbol.for('__cloudflare-context__')];
    if (symCtx?.env?.MEDIA_BUCKET) return symCtx.env.MEDIA_BUCKET;
    const cfCtx = await getCloudflareContext({ async: true }).catch(() => null);
    return (cfCtx?.env as MediaEnv | undefined)?.MEDIA_BUCKET ?? null;
  } catch {
    return null;
  }
}

async function sha256HexOfBytes(bytes: Uint8Array): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', bytes as BufferSource);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

async function validateAndResolveBucket(args: ResolvePrivateMediaArgs): Promise<{
  parsed: ParsedCanonicalPrivateR2Uri;
  bucket: R2Bucket;
}> {
  const parsed = parseCanonicalPrivateR2Uri(args.uri);
  if (!parsed) {
    throw new Error('[privateMediaResolver] Invalid or non-canonical private R2 URI');
  }
  if (!args.expectedUserId || parsed.userId !== args.expectedUserId) {
    throw new Error('[privateMediaResolver] Cross-user private media access denied');
  }
  if (args.expectedOrgId && parsed.orgId !== args.expectedOrgId) {
    throw new Error('[privateMediaResolver] Cross-workspace private media access denied');
  }
  const bucket = args.r2 !== undefined ? args.r2 : await resolveMediaBucketFromRuntime();
  if (!bucket) {
    throw new Error('[privateMediaResolver] MEDIA_BUCKET binding unavailable (fail-closed)');
  }
  return { parsed, bucket };
}

function assertObjectMetadata(obj: R2Object, parsed: ParsedCanonicalPrivateR2Uri): void {
  const metaSha = obj.customMetadata?.sha256Hex;
  if (metaSha && metaSha !== parsed.sha256Hex) {
    throw new Error('[privateMediaResolver] Media integrity mismatch: SHA-256 does not match R2 metadata');
  }
}

function assertPositiveSize(size: unknown): number {
  if (typeof size !== 'number' || !Number.isFinite(size) || size <= 0) {
    throw new Error(`[privateMediaResolver] Media object size out of bounds (${String(size)} bytes)`);
  }
  return size;
}

async function readStreamBounded(stream: ReadableStream<Uint8Array>, maxBytes: number): Promise<Uint8Array> {
  const reader = stream.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value || value.byteLength === 0) continue;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel();
        throw new Error(`[privateMediaResolver] Media object size out of bounds (${total} bytes)`);
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  if (total === 0) {
    throw new Error('[privateMediaResolver] Media object size out of bounds (0 bytes)');
  }
  if (chunks.length === 1) return chunks[0];
  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return merged;
}

/**
 * Resolves metadata for a canonical `r2://private/distribution/...` URI without
 * buffering the video body into memory. Supports videos of any size (>25 MB).
 */
export async function resolvePrivateMediaMeta(args: ResolvePrivateMediaArgs): Promise<ResolvedPrivateMediaMeta> {
  const { parsed, bucket } = await validateAndResolveBucket(args);
  let obj: R2Object | R2ObjectBody | null;
  if (typeof bucket.head === 'function') {
    obj = await bucket.head(parsed.objectKey);
  } else {
    const bodyObj = await bucket.get(parsed.objectKey);
    if (bodyObj?.body) {
      await bodyObj.body.cancel().catch(() => undefined);
    }
    obj = bodyObj;
  }
  if (!obj) {
    throw new Error('[privateMediaResolver] Private media object not found in MEDIA_BUCKET');
  }
  const byteSize = assertPositiveSize(obj.size);
  assertObjectMetadata(obj, parsed);
  return {
    byteSize,
    contentType: obj.httpMetadata?.contentType ?? 'video/mp4',
    sha256Hex: parsed.sha256Hex,
    objectKey: parsed.objectKey,
    orgId: parsed.orgId,
    userId: parsed.userId,
    artifactId: parsed.artifactId,
    reviewVersion: parsed.reviewVersion,
  };
}

/**
 * Resolves a streaming `ReadableStream` for a canonical `r2://private/distribution/...`
 * URI from `MEDIA_BUCKET` with zero full-file heap buffering and no 25 MB cap.
 */
export async function resolvePrivateMediaStream(args: ResolvePrivateMediaArgs): Promise<ResolvedPrivateMediaStream> {
  const { parsed, bucket } = await validateAndResolveBucket(args);
  const obj = await bucket.get(parsed.objectKey);
  if (!obj || !obj.body) {
    throw new Error('[privateMediaResolver] Private media object not found in MEDIA_BUCKET');
  }
  const byteSize = assertPositiveSize(obj.size);
  assertObjectMetadata(obj, parsed);
  return {
    body: obj.body as unknown as ReadableStream<Uint8Array>,
    byteSize,
    contentType: obj.httpMetadata?.contentType ?? 'video/mp4',
    sha256Hex: parsed.sha256Hex,
    objectKey: parsed.objectKey,
    orgId: parsed.orgId,
    userId: parsed.userId,
    artifactId: parsed.artifactId,
    reviewVersion: parsed.reviewVersion,
  };
}

/**
 * Reads a bounded byte range (<= 8 MiB) of a canonical private R2 object for
 * chunked/resumable uploads without buffering the full MP4 into isolate memory.
 */
export async function readPrivateMediaRange(
  args: ResolvePrivateMediaArgs,
  offset: number,
  length: number,
): Promise<Uint8Array> {
  if (!Number.isInteger(offset) || offset < 0) {
    throw new Error(`[privateMediaResolver] Invalid range offset: ${offset}`);
  }
  if (!Number.isInteger(length) || length <= 0 || length > MAX_PRIVATE_MEDIA_RANGE_BYTES) {
    throw new Error(
      `[privateMediaResolver] Invalid range length: ${length} (max ${MAX_PRIVATE_MEDIA_RANGE_BYTES})`,
    );
  }
  const { parsed, bucket } = await validateAndResolveBucket(args);
  const obj = await bucket.get(parsed.objectKey, { range: { offset, length } });
  if (!obj || !obj.body) {
    throw new Error('[privateMediaResolver] Private media object not found in MEDIA_BUCKET');
  }
  assertObjectMetadata(obj, parsed);
  return readStreamBounded(obj.body as unknown as ReadableStream<Uint8Array>, length);
}

/**
 * Legacy bounded-buffer resolver kept for callers requiring raw bytes (<= 25 MB).
 * Reads via `obj.body` stream reader without calling `.arrayBuffer()`.
 */
export async function resolvePrivateMediaFromR2(args: ResolvePrivateMediaArgs): Promise<ResolvedPrivateMedia> {
  const { parsed, bucket } = await validateAndResolveBucket(args);
  const obj = await bucket.get(parsed.objectKey);
  if (!obj || !obj.body) {
    throw new Error('[privateMediaResolver] Private media object not found in MEDIA_BUCKET');
  }
  if (typeof obj.size === 'number' && (obj.size === 0 || obj.size > MAX_RESOLVED_PRIVATE_MEDIA_BYTES)) {
    await obj.body.cancel().catch(() => undefined);
    throw new Error(`[privateMediaResolver] Media object size out of bounds (${obj.size} bytes)`);
  }
  const bytes = await readStreamBounded(
    obj.body as unknown as ReadableStream<Uint8Array>,
    MAX_RESOLVED_PRIVATE_MEDIA_BYTES,
  );
  const actualSha256 = await sha256HexOfBytes(bytes);
  if (actualSha256 !== parsed.sha256Hex) {
    throw new Error('[privateMediaResolver] Media integrity mismatch: SHA-256 does not match canonical URI');
  }
  assertObjectMetadata(obj, parsed);
  return {
    bytes,
    byteSize: bytes.byteLength,
    contentType: obj.httpMetadata?.contentType ?? 'video/mp4',
    sha256Hex: actualSha256,
    objectKey: parsed.objectKey,
    orgId: parsed.orgId,
    userId: parsed.userId,
    artifactId: parsed.artifactId,
    reviewVersion: parsed.reviewVersion,
  };
}

/**
 * Computes a deterministic SHA-256 binding digest tying a publishing approval
 * to the exact workspace, canonical video ID, persisted MP4 SHA-256, approved
 * script revision, target channel, caption, and scheduled timestamp.
 */
export async function computeMediaApprovalDigest(input: MediaApprovalBindingInput): Promise<string> {
  const canonicalPayload = JSON.stringify({
    orgId: input.orgId,
    videoId: input.videoId,
    sha256Hex: input.sha256Hex,
    reviewVersion: input.reviewVersion,
    channelId: input.channelId,
    caption: input.caption,
    scheduledAt: input.scheduledAt,
  });
  return sha256HexOfBytes(new TextEncoder().encode(canonicalPayload));
}
