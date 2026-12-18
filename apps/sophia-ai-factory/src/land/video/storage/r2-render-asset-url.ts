/**
 * Dual R2 Render Asset Storage & HTTPS URL Resolver
 *
 * Uploads render assets (voiceover audio, A-Roll clips, B-Roll clips) to
 * `VIDEO_BUCKET` under tenant-scoped keys (`tenants/{tenantId}/videos/{runId}/{filename}`)
 * and resolves public or HMAC-signed HTTPS URLs for external providers (HeyGen, fal.ai).
 *
 * Security invariants (fail-closed):
 * - NEVER returns `data:` URIs.
 * - Uses `R2_PUBLIC_BASE_URL` when configured with a valid `https://` origin.
 * - Otherwise mints a short-lived HMAC-SHA256 signed URL pointing to
 *   `${appOrigin}/api/media/render-asset?token=...` bound to `tenantId` + `r2Key`.
 * - Throws if neither public R2 base URL nor signing secret + HTTPS app origin is available.
 *
 * Layer: land/video/storage
 * @module land/video/storage/r2-render-asset-url
 */

import { assertSafePublicHttpsUrl } from '@/seed/security/public-url-ssrf-guard';
import { createSignedDownloadToken } from '@/seed/security/signed-url';
import { logger } from '@/seed/utils/logger-utility';
import { getVideoBucket, tenantScopedKey } from './r2-binding';

const DEFAULT_RENDER_ASSET_TTL_SECONDS = 3600;
const MAX_RENDER_ASSET_TTL_SECONDS = 86400;

export interface UploadRenderAssetParams {
  tenantId: string;
  runId: string;
  filename: string;
  bytes: Uint8Array | ArrayBuffer;
  contentType: string;
  ttlSeconds?: number;
}

export interface UploadedRenderAsset {
  r2Key: string;
  httpsUrl: string;
}

export interface ResolveRenderAssetHttpsUrlParams {
  r2Key: string;
  tenantId: string;
  ttlSeconds?: number;
  /** Optional pre-resolved R2 public base URL (e.g. from `getVideoBucket()`). */
  publicBaseUrl?: string | null;
}

function assertSafePathSegment(value: string, label: string): string {
  const trimmed = value.trim();
  if (
    !trimmed ||
    trimmed === '.' ||
    trimmed === '..' ||
    trimmed.includes('/') ||
    trimmed.includes('\\') ||
    trimmed.includes('..')
  ) {
    throw new Error(`RENDER_ASSET_INVALID_${label.toUpperCase()}`);
  }
  return trimmed;
}

function normalizeR2Key(rawKey: string): string {
  const trimmed = rawKey.trim();
  if (!trimmed) {
    throw new Error('RENDER_ASSET_KEY_REQUIRED');
  }
  if (trimmed.toLowerCase().startsWith('data:')) {
    throw new Error('RENDER_ASSET_DATA_URI_FORBIDDEN');
  }
  if (trimmed.includes('..') || trimmed.includes('\\') || trimmed.startsWith('/')) {
    throw new Error('RENDER_ASSET_KEY_INVALID');
  }
  return trimmed;
}

function resolveConfiguredPublicBaseUrl(explicit?: string | null): string | null {
  const raw =
    explicit?.trim() ||
    process.env.R2_PUBLIC_BASE_URL?.trim() ||
    (process.env.R2_PUBLIC_HOSTNAME?.trim()
      ? `https://${process.env.R2_PUBLIC_HOSTNAME.trim()}`
      : '');
  if (!raw) return null;
  const normalized = raw.replace(/\/+$/, '');
  const parsed = assertSafePublicHttpsUrl(normalized);
  return parsed.toString().replace(/\/+$/, '');
}

function resolveSigningSecret(): string | null {
  const secret =
    process.env.VIDEO_DOWNLOAD_SIGNING_SECRET?.trim() ||
    process.env.AUTH_SECRET?.trim() ||
    '';
  return secret.length > 0 ? secret : null;
}

function resolveAppHttpsOrigin(): string | null {
  const raw =
    process.env.NEXT_PUBLIC_APP_URL?.trim() ||
    process.env.APP_URL?.trim() ||
    process.env.BETTER_AUTH_URL?.trim() ||
    process.env.WORKER_TECHNICAL_URL?.trim() ||
    '';
  if (!raw) return null;
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    return null;
  }
  if (parsed.protocol !== 'https:') {
    return null;
  }
  return parsed.origin;
}

/**
 * Resolves a tenant-scoped R2 object key to an HTTPS URL consumable by
 * external render providers (HeyGen audio lip-sync, fal.ai FFmpeg compose).
 *
 * Fail-closed: never returns a `data:` URI.
 */
export async function resolveRenderAssetHttpsUrl(
  params: ResolveRenderAssetHttpsUrlParams,
): Promise<string> {
  const rawKey = params.r2Key.trim();
  if (rawKey.startsWith('https://')) {
    return assertSafePublicHttpsUrl(rawKey).toString();
  }
  const normalizedKey = normalizeR2Key(rawKey);
  const tenantId = params.tenantId.trim();

  if (!tenantId || tenantId === 'default' || tenantId === 'default-tenant') {
    throw new Error('RENDER_ASSET_TENANT_REQUIRED');
  }

  const expectedPrefix = `tenants/${tenantId}/videos/`;
  if (!normalizedKey.startsWith(expectedPrefix)) {
    throw new Error('RENDER_ASSET_KEY_OUTSIDE_TENANT_SCOPE');
  }

  let bucketPublicBaseUrl = params.publicBaseUrl ?? null;
  if (!bucketPublicBaseUrl && !process.env.R2_PUBLIC_BASE_URL && !process.env.R2_PUBLIC_HOSTNAME) {
    const ref = await getVideoBucket().catch(() => null);
    bucketPublicBaseUrl = ref?.publicBaseUrl ?? null;
  }

  const publicBase = resolveConfiguredPublicBaseUrl(bucketPublicBaseUrl);
  if (publicBase) {
    return `${publicBase}/${normalizedKey}`;
  }

  const signingSecret = resolveSigningSecret();
  const appOrigin = resolveAppHttpsOrigin();
  if (!signingSecret || !appOrigin) {
    throw new Error(
      'RENDER_ASSET_URL_UNAVAILABLE: configure R2_PUBLIC_BASE_URL or VIDEO_DOWNLOAD_SIGNING_SECRET/AUTH_SECRET + HTTPS app origin',
    );
  }

  const requestedTtl = params.ttlSeconds ?? DEFAULT_RENDER_ASSET_TTL_SECONDS;
  const ttlSeconds = Math.min(
    Math.max(60, Math.floor(Number.isFinite(requestedTtl) ? requestedTtl : DEFAULT_RENDER_ASSET_TTL_SECONDS)),
    MAX_RENDER_ASSET_TTL_SECONDS,
  );

  const token = await createSignedDownloadToken({
    videoId: normalizedKey,
    userId: 'render-asset',
    tenantId,
    ttlSeconds,
    secret: signingSecret,
  });

  return `${appOrigin}/api/media/render-asset?token=${encodeURIComponent(token)}`;
}

/**
 * Uploads render asset bytes to `VIDEO_BUCKET` under
 * `tenants/{tenantId}/videos/{runId}/{filename}` and returns `{ r2Key, httpsUrl }`.
 */
export async function uploadRenderAssetToVideoBucket(
  params: UploadRenderAssetParams,
): Promise<UploadedRenderAsset> {
  const tenantId = assertSafePathSegment(params.tenantId, 'tenant_id');
  if (tenantId === 'default' || tenantId === 'default-tenant') {
    throw new Error('RENDER_ASSET_TENANT_REQUIRED');
  }
  const runId = assertSafePathSegment(params.runId, 'run_id');
  const filename = assertSafePathSegment(params.filename, 'filename');
  const contentType = params.contentType.trim();
  if (!contentType) {
    throw new Error('RENDER_ASSET_CONTENT_TYPE_REQUIRED');
  }

  const bodyBytes =
    params.bytes instanceof Uint8Array ? params.bytes : new Uint8Array(params.bytes);
  if (bodyBytes.byteLength === 0) {
    throw new Error('RENDER_ASSET_EMPTY_BYTES');
  }

  const ref = await getVideoBucket();
  if (!ref) {
    throw new Error('RENDER_ASSET_BUCKET_UNAVAILABLE: VIDEO_BUCKET binding not present');
  }

  const r2Key = tenantScopedKey(tenantId, runId, filename);
  await ref.bucket.put(r2Key, bodyBytes, {
    httpMetadata: { contentType },
  });

  const httpsUrl = await resolveRenderAssetHttpsUrl({
    r2Key,
    tenantId,
    ttlSeconds: params.ttlSeconds,
    publicBaseUrl: ref.publicBaseUrl,
  });

  logger.info('[r2-render-asset-url] Uploaded render asset to VIDEO_BUCKET', {
    tenantId,
    runId,
    filename,
    byteSize: bodyBytes.byteLength,
  });

  return { r2Key, httpsUrl };
}
