/**
 * Zero-COGS BYOK Media Staging & External Artifact Verification.
 *
 * Priority order for customer media staging:
 * 1. Customer BYOK S3/R2 bucket (`s3_storage` key in `user_api_keys`)
 * 2. Customer BYOK fal.ai key via `fal.storage` ephemeral CDN (`https://v3.fal.media/...`)
 * 3. Operator `VIDEO_BUCKET` fallback ONLY when `SOPHIA_ALLOW_OPERATOR_R2_FALLBACK === 'true'`
 *
 * Layer: land/video/storage (imports seed + tree only)
 * @module land/video/storage/byok-media-staging
 */

import { assertSafePublicHttpsUrl } from '@/seed/security/public-url-ssrf-guard';
import { fetchRejectRedirects } from '@/seed/security/fetch-reject-redirects';
import { getD1 } from '@/seed/db/client';
import { getOrDefault } from '@/seed/tenant-settings/registry';
import { DEFAULT_STORAGE } from '@/seed/tenant-settings/defaults';
import {
  parseByokS3StorageConfig,
  uploadBytesToByokS3,
  type ByokS3StorageConfig,
} from '@/seed/storage/byok-s3-presign';
import { logger } from '@/seed/utils/logger-utility';
import { lookupUserApiKey } from '@/tree/byok/user-api-key-store';
import { sha256Hex } from '@/land/video/render/render-adapter';
import { tenantScopedKey } from './r2-binding';
import { uploadRenderAssetToVideoBucket } from './r2-render-asset-url';

const FAL_STORAGE_INITIATE_URL =
  'https://rest.fal.ai/storage/upload/initiate?storage_type=fal-cdn-v3';
const PROBE_TIMEOUT_MS = 20_000;
const FAL_UPLOAD_TIMEOUT_MS = 45_000;
const MAX_CUSTOMER_S3_ARCHIVE_BYTES = 100 * 1024 * 1024; // 100 MiB Workers RAM cap

export type MediaStagingBackend = 'customer_s3' | 'customer_fal_cdn' | 'operator_r2_fallback';

export interface StageCustomerMediaParams {
  readonly userId: string | null | undefined;
  readonly tenantId: string;
  readonly runId: string;
  readonly filename: string;
  readonly bytes: Uint8Array | ArrayBuffer;
  readonly contentType: string;
  readonly falApiKey?: string | null;
}

export interface StagedCustomerMedia {
  readonly url: string;
  readonly storageKey: string;
  readonly backend: MediaStagingBackend;
}

export interface ZeroCogsVerifiedMedia {
  readonly storageKey: string;
  readonly byteSize: number;
  readonly checksumSha256: string;
  readonly backend: 'customer_s3' | 'external_url_metadata';
}

export function isOperatorR2FallbackEnabled(): boolean {
  return process.env.SOPHIA_ALLOW_OPERATOR_R2_FALLBACK === 'true';
}

async function resolveTenantStorageR2Config(
  cleanUser: string,
): Promise<ByokS3StorageConfig | null> {
  try {
    const db = await getD1();
    if (!db) return null;
    const storage = await getOrDefault(db, cleanUser, 'storage', DEFAULT_STORAGE);
    if (!storage.useTenantStorage) return null;
    const {
      r2Endpoint,
      r2BucketName,
      r2AccessKeyId,
      r2SecretAccessKey,
      r2PublicBaseUrl,
    } = storage;
    if (
      !r2Endpoint ||
      !r2BucketName ||
      !r2AccessKeyId ||
      !r2SecretAccessKey ||
      !r2PublicBaseUrl
    ) {
      return null;
    }
    return parseByokS3StorageConfig(
      JSON.stringify({
        endpoint: r2Endpoint,
        region: 'auto',
        bucket: r2BucketName,
        accessKeyId: r2AccessKeyId,
        secretAccessKey: r2SecretAccessKey,
        publicBaseUrl: r2PublicBaseUrl,
      }),
    );
  } catch {
    return null;
  }
}

async function resolveCustomerS3Config(
  userId: string | null | undefined,
  tenantId: string,
): Promise<ByokS3StorageConfig | null> {
  const cleanUser = userId?.trim();
  if (!cleanUser) return null;
  try {
    const lookup = await lookupUserApiKey(cleanUser, 's3_storage', tenantId);
    if (lookup.status === 'FOUND') {
      const parsed = parseByokS3StorageConfig(lookup.key);
      if (parsed) return parsed;
    }
  } catch {
    // Fall through to tenant storage settings lookup
  }
  return resolveTenantStorageR2Config(cleanUser);
}

async function resolveCustomerFalKey(
  userId: string | null | undefined,
  tenantId: string,
  explicitKey?: string | null,
): Promise<string | null> {
  if (explicitKey?.trim()) return explicitKey.trim();
  const cleanUser = userId?.trim();
  if (!cleanUser) return null;
  try {
    const lookup = await lookupUserApiKey(cleanUser, 'fal-ai', tenantId);
    return lookup.status === 'FOUND' && lookup.key.trim() ? lookup.key.trim() : null;
  } catch {
    return null;
  }
}

async function uploadToFalStorage(params: {
  falApiKey: string;
  filename: string;
  bytes: Uint8Array;
  contentType: string;
}): Promise<string> {
  const initRes = await fetchRejectRedirects(FAL_STORAGE_INITIATE_URL, {
    method: 'POST',
    headers: {
      Authorization: `Key ${params.falApiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      file_name: params.filename,
      content_type: params.contentType,
    }),
    signal: AbortSignal.timeout(FAL_UPLOAD_TIMEOUT_MS),
  });

  if (!initRes.ok) {
    const errText = await initRes.text().catch(() => '');
    throw new Error(`FAL_STORAGE_INITIATE_FAILED: HTTP ${initRes.status} ${errText.slice(0, 120)}`);
  }

  const initJson = (await initRes.json()) as { upload_url?: string; file_url?: string };
  if (!initJson.upload_url || !initJson.file_url) {
    throw new Error('FAL_STORAGE_INITIATE_MISSING_URLS');
  }

  const safeUploadUrl = assertSafePublicHttpsUrl(initJson.upload_url).toString();
  const safeFileUrl = assertSafePublicHttpsUrl(initJson.file_url).toString();

  const bodyCopy = new Uint8Array(params.bytes.byteLength);
  bodyCopy.set(params.bytes);
  const putRes = await fetchRejectRedirects(safeUploadUrl, {
    method: 'PUT',
    headers: { 'Content-Type': params.contentType },
    body: bodyCopy,
    signal: AbortSignal.timeout(FAL_UPLOAD_TIMEOUT_MS),
  });
  if (!putRes.ok) {
    const errText = await putRes.text().catch(() => '');
    throw new Error(`FAL_STORAGE_PUT_FAILED: HTTP ${putRes.status} ${errText.slice(0, 120)}`);
  }
  await putRes.body?.cancel().catch(() => undefined);

  return safeFileUrl;
}

export async function stageCustomerMediaBytes(
  params: StageCustomerMediaParams,
): Promise<StagedCustomerMedia> {
  const bodyBytes =
    params.bytes instanceof Uint8Array ? params.bytes : new Uint8Array(params.bytes);
  if (bodyBytes.byteLength === 0) {
    throw new Error('BYOK_MEDIA_STAGE_EMPTY_BYTES');
  }

  const s3Config = await resolveCustomerS3Config(params.userId, params.tenantId);
  if (s3Config) {
    const objectKey = tenantScopedKey(params.tenantId, params.runId, params.filename);
    const uploaded = await uploadBytesToByokS3({
      config: s3Config,
      objectKey,
      bytes: bodyBytes,
      contentType: params.contentType,
    });
    logger.info('[byok-media-staging] Staged asset to customer BYOK S3/R2', {
      tenantId: params.tenantId,
      runId: params.runId,
      filename: params.filename,
      byteSize: bodyBytes.byteLength,
    });
    return { url: uploaded.publicUrl, storageKey: uploaded.publicUrl, backend: 'customer_s3' };
  }

  const falKey = await resolveCustomerFalKey(params.userId, params.tenantId, params.falApiKey);
  if (falKey) {
    const fileUrl = await uploadToFalStorage({
      falApiKey: falKey,
      filename: params.filename,
      bytes: bodyBytes,
      contentType: params.contentType,
    });
    logger.info('[byok-media-staging] Staged asset to customer fal.storage CDN', {
      tenantId: params.tenantId,
      runId: params.runId,
      filename: params.filename,
      byteSize: bodyBytes.byteLength,
    });
    return { url: fileUrl, storageKey: fileUrl, backend: 'customer_fal_cdn' };
  }

  if (isOperatorR2FallbackEnabled()) {
    const uploaded = await uploadRenderAssetToVideoBucket({
      tenantId: params.tenantId,
      runId: params.runId,
      filename: params.filename,
      bytes: bodyBytes,
      contentType: params.contentType,
    });
    return {
      url: uploaded.httpsUrl,
      storageKey: uploaded.r2Key,
      backend: 'operator_r2_fallback',
    };
  }

  throw new Error(
    'BYOK_MEDIA_STAGING_REQUIRED: Configure fal-ai or s3_storage BYOK key (operator R2 fallback disabled)',
  );
}

function parseTotalSizeFromHeaders(headers: Headers, status?: number): number | null {
  const contentRange = headers.get('content-range');
  if (contentRange) {
    const match = /\/(\d+)$/.exec(contentRange.trim());
    if (match?.[1]) {
      const total = Number(match[1]);
      if (Number.isFinite(total) && total > 0) return total;
    }
  }
  if (status === 206) {
    return null;
  }
  const contentLength = headers.get('content-length');
  if (contentLength) {
    const parsed = Number(contentLength.trim());
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
  }
  return null;
}

function isAcceptableVideoContentType(contentType: string | null): boolean {
  if (!contentType) return true;
  const lower = contentType.toLowerCase();
  if (lower.includes('text/html') || lower.includes('application/json')) return false;
  return (
    lower.includes('video/') ||
    lower.includes('application/octet-stream') ||
    lower.includes('binary/octet-stream')
  );
}

async function probeExternalVideoMetadata(mediaUrl: string): Promise<{
  byteSize: number;
  etag: string | null;
}> {
  let res = await fetchRejectRedirects(mediaUrl, {
    method: 'HEAD',
    headers: { 'Accept-Encoding': 'identity' },
    signal: AbortSignal.timeout(PROBE_TIMEOUT_MS),
  });
  await res.body?.cancel().catch(() => undefined);

  let byteSize = res.ok ? parseTotalSizeFromHeaders(res.headers, res.status) : null;
  let etag = res.ok ? res.headers.get('etag') : null;
  let contentType = res.ok ? res.headers.get('content-type') : null;

  if (!res.ok || byteSize === null) {
    res = await fetchRejectRedirects(mediaUrl, {
      method: 'GET',
      headers: { Range: 'bytes=0-1023', 'Accept-Encoding': 'identity' },
      signal: AbortSignal.timeout(PROBE_TIMEOUT_MS),
    });
    if (res.status !== 200 && res.status !== 206) {
      await res.body?.cancel().catch(() => undefined);
      throw new Error(`ZERO_COGS_MEDIA_PROBE_FAILED: HTTP ${res.status}`);
    }
    contentType = res.headers.get('content-type');
    byteSize = parseTotalSizeFromHeaders(res.headers, res.status);
    etag = res.headers.get('etag') ?? etag;
    await res.body?.cancel().catch(() => undefined);
  }

  if (!isAcceptableVideoContentType(contentType)) {
    throw new Error(`ZERO_COGS_MEDIA_INVALID_CONTENT_TYPE: ${contentType ?? 'unknown'}`);
  }

  return { byteSize: byteSize && byteSize > 0 ? byteSize : 1, etag };
}

async function downloadBoundedBytesForCustomerS3(url: string): Promise<Uint8Array> {
  const res = await fetchRejectRedirects(url, {
    signal: AbortSignal.timeout(FAL_UPLOAD_TIMEOUT_MS),
  });
  if (!res.ok) {
    await res.body?.cancel().catch(() => undefined);
    throw new Error(`CUSTOMER_S3_SOURCE_FETCH_FAILED: HTTP ${res.status}`);
  }
  const declared = parseTotalSizeFromHeaders(res.headers, res.status);
  if (declared !== null && declared > MAX_CUSTOMER_S3_ARCHIVE_BYTES) {
    await res.body?.cancel().catch(() => undefined);
    throw new Error(`CUSTOMER_S3_ARCHIVE_TOO_LARGE: ${declared} bytes exceeds 100 MiB cap`);
  }
  if (!res.body) {
    return new Uint8Array(await res.arrayBuffer());
  }
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > MAX_CUSTOMER_S3_ARCHIVE_BYTES) {
      await reader.cancel().catch(() => undefined);
      throw new Error(`CUSTOMER_S3_ARCHIVE_TOO_LARGE: stream exceeded 100 MiB cap`);
    }
    chunks.push(value);
  }
  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return out;
}

/**
 * Verifies a completed external MP4 URL in Zero-COGS Strict Mode:
 * - If customer configured BYOK `s3_storage`, archives final.mp4 to customer's bucket.
 * - Otherwise verifies the external URL via lightweight HEAD / 1KB Range probe and
 *   computes a deterministic SHA-256 provenance fingerprint (0 bytes in Sophia R2).
 */
export async function verifyExternalMediaUrlZeroCogs(params: {
  readonly tenantId: string;
  readonly runId: string;
  readonly mediaUrl: string;
  readonly userId?: string | null;
  readonly downloadForCustomerS3?: (url: string) => Promise<Uint8Array>;
}): Promise<ZeroCogsVerifiedMedia> {
  const safeUrl = assertSafePublicHttpsUrl(params.mediaUrl).toString();
  const s3Config = await resolveCustomerS3Config(params.userId, params.tenantId);

  if (s3Config) {
    const bytes = params.downloadForCustomerS3
      ? await params.downloadForCustomerS3(safeUrl)
      : await downloadBoundedBytesForCustomerS3(safeUrl);
    const checksumSha256 = await sha256Hex(bytes);
    const objectKey = tenantScopedKey(params.tenantId, params.runId, 'final.mp4');
    const uploaded = await uploadBytesToByokS3({
      config: s3Config,
      objectKey,
      bytes,
      contentType: 'video/mp4',
    });
    logger.info('[byok-media-staging] Archived final.mp4 to customer BYOK S3/R2', {
      tenantId: params.tenantId,
      runId: params.runId,
      byteSize: bytes.byteLength,
    });
    return {
      storageKey: uploaded.publicUrl,
      byteSize: bytes.byteLength,
      checksumSha256,
      backend: 'customer_s3',
    };
  }

  const probe = await probeExternalVideoMetadata(safeUrl);
  const canonicalProvenance = JSON.stringify({
    tenantId: params.tenantId,
    runId: params.runId,
    mediaUrl: safeUrl,
    byteSize: probe.byteSize,
    etag: probe.etag ?? '',
  });
  const checksumSha256 = await sha256Hex(new TextEncoder().encode(canonicalProvenance));
  logger.info('[byok-media-staging] Verified external media metadata (0 bytes stored in Sophia R2)', {
    tenantId: params.tenantId,
    runId: params.runId,
    byteSize: probe.byteSize,
  });

  return {
    storageKey: safeUrl,
    byteSize: probe.byteSize,
    checksumSha256,
    backend: 'external_url_metadata',
  };
}
