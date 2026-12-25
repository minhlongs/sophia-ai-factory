/**
 * Pure WebCrypto AWS Signature V4 PUT uploader for customer BYOK S3-compatible storage
 * (Cloudflare R2, AWS S3, Backblaze B2, DigitalOcean Spaces).
 *
 * Zero npm dependencies; edge-runtime safe; strict SSRF validation on endpoint & publicBaseUrl.
 * Layer: seed/storage
 * @module seed/storage/byok-s3-presign
 */

import { assertSafePublicHttpsUrl } from '@/seed/security/public-url-ssrf-guard';
import { fetchRejectRedirects } from '@/seed/security/fetch-reject-redirects';

export interface ByokS3StorageConfig {
  readonly endpoint: string;
  readonly region: string;
  readonly bucket: string;
  readonly accessKeyId: string;
  readonly secretAccessKey: string;
  readonly publicBaseUrl: string;
}

export interface SignedS3PutRequest {
  readonly url: string;
  readonly publicUrl: string;
  readonly headers: Record<string, string>;
}

const S3_UPLOAD_TIMEOUT_MS = 60_000;
const textEncoder = new TextEncoder();

function toHex(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let out = '';
  for (let i = 0; i < bytes.length; i += 1) {
    out += bytes[i]!.toString(16).padStart(2, '0');
  }
  return out;
}

async function sha256HexBytes(data: Uint8Array | string): Promise<string> {
  const bytes = typeof data === 'string' ? textEncoder.encode(data) : data;
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const digest = await crypto.subtle.digest('SHA-256', copy.buffer);
  return toHex(digest);
}

async function hmacSha256(key: Uint8Array, message: string): Promise<Uint8Array> {
  const keyCopy = new Uint8Array(key.byteLength);
  keyCopy.set(key);
  const cryptoKey = await crypto.subtle.importKey(
    'raw',
    keyCopy.buffer,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sig = await crypto.subtle.sign('HMAC', cryptoKey, textEncoder.encode(message));
  return new Uint8Array(sig);
}

function encodeRfc3986Segment(segment: string): string {
  return encodeURIComponent(segment).replace(
    /[!'()*]/g,
    (ch) => `%${ch.charCodeAt(0).toString(16).toUpperCase()}`,
  );
}

function encodeS3Path(bucket: string, objectKey: string): string {
  const segments = [bucket, ...objectKey.replace(/^\/+/, '').split('/').filter(Boolean)];
  return `/${segments.map(encodeRfc3986Segment).join('/')}`;
}

function formatAmzDates(date: Date): { amzDate: string; dateStamp: string } {
  const iso = date.toISOString().replace(/[:-]|\.\d{3}/g, '');
  return { amzDate: iso, dateStamp: iso.slice(0, 8) };
}

function readNonEmptyString(value: unknown): string | null {
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : null;
}

export function parseByokS3StorageConfig(raw: string): ByokS3StorageConfig | null {
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const endpoint = readNonEmptyString(parsed.endpoint);
    const region = readNonEmptyString(parsed.region) ?? 'auto';
    const bucket = readNonEmptyString(parsed.bucket);
    const accessKeyId = readNonEmptyString(parsed.accessKeyId);
    const secretAccessKey = readNonEmptyString(parsed.secretAccessKey);
    const publicBaseUrl = readNonEmptyString(parsed.publicBaseUrl);

    if (!endpoint || !bucket || !accessKeyId || !secretAccessKey || !publicBaseUrl) {
      return null;
    }
    if (bucket.includes('/') || bucket.includes('..')) {
      return null;
    }

    const safeEndpoint = assertSafePublicHttpsUrl(endpoint).toString().replace(/\/+$/, '');
    const safePublicBase = assertSafePublicHttpsUrl(publicBaseUrl).toString().replace(/\/+$/, '');

    return {
      endpoint: safeEndpoint,
      region,
      bucket,
      accessKeyId,
      secretAccessKey,
      publicBaseUrl: safePublicBase,
    };
  } catch {
    return null;
  }
}

const SHA256_HEX_64_REGEX = /^[a-f0-9]{64}$/i;

export async function buildAwsV4PutRequest(params: {
  config: ByokS3StorageConfig;
  objectKey: string;
  bytes?: Uint8Array;
  payloadSha256Hex?: string;
  contentType: string;
  now?: Date;
}): Promise<SignedS3PutRequest> {
  const { config, bytes, payloadSha256Hex, contentType } = params;
  const cleanKey = params.objectKey.replace(/^\/+/, '');
  if (!cleanKey || cleanKey.includes('..') || cleanKey.includes('\\')) {
    throw new Error('BYOK_S3_INVALID_OBJECT_KEY');
  }

  let payloadHash: string;
  if (typeof payloadSha256Hex === 'string' && payloadSha256Hex.trim().length > 0) {
    const normalizedSha = payloadSha256Hex.trim().toLowerCase();
    if (!SHA256_HEX_64_REGEX.test(normalizedSha)) {
      throw new Error('BYOK_S3_INVALID_PAYLOAD_SHA256');
    }
    payloadHash = normalizedSha;
  } else if (bytes !== undefined && ArrayBuffer.isView(bytes)) {
    payloadHash = await sha256HexBytes(bytes);
  } else {
    throw new Error('BYOK_S3_PAYLOAD_OR_SHA256_REQUIRED');
  }

  const endpointUrl = assertSafePublicHttpsUrl(config.endpoint);
  const publicBase = assertSafePublicHttpsUrl(config.publicBaseUrl).toString().replace(/\/+$/, '');
  const canonicalUri = encodeS3Path(config.bucket, cleanKey);
  const uploadUrl = `${endpointUrl.origin}${canonicalUri}`;
  const publicUrl = `${publicBase}/${cleanKey}`;

  const { amzDate, dateStamp } = formatAmzDates(params.now ?? new Date());
  const host = endpointUrl.host;

  const canonicalHeaders =
    `content-type:${contentType.trim()}\n` +
    `host:${host}\n` +
    `x-amz-content-sha256:${payloadHash}\n` +
    `x-amz-date:${amzDate}\n`;
  const signedHeaders = 'content-type;host;x-amz-content-sha256;x-amz-date';

  const canonicalRequest = [
    'PUT',
    canonicalUri,
    '',
    canonicalHeaders,
    signedHeaders,
    payloadHash,
  ].join('\n');

  const credentialScope = `${dateStamp}/${config.region}/s3/aws4_request`;
  const stringToSign = [
    'AWS4-HMAC-SHA256',
    amzDate,
    credentialScope,
    await sha256HexBytes(canonicalRequest),
  ].join('\n');

  const kDate = await hmacSha256(textEncoder.encode(`AWS4${config.secretAccessKey}`), dateStamp);
  const kRegion = await hmacSha256(kDate, config.region);
  const kService = await hmacSha256(kRegion, 's3');
  const kSigning = await hmacSha256(kService, 'aws4_request');
  const signature = toHex((await hmacSha256(kSigning, stringToSign)).buffer as ArrayBuffer);

  const authorization =
    `AWS4-HMAC-SHA256 Credential=${config.accessKeyId}/${credentialScope}, ` +
    `SignedHeaders=${signedHeaders}, Signature=${signature}`;

  return {
    url: uploadUrl,
    publicUrl,
    headers: {
      'Content-Type': contentType.trim(),
      'x-amz-content-sha256': payloadHash,
      'x-amz-date': amzDate,
      Authorization: authorization,
    },
  };
}

export async function uploadBytesToByokS3(params: {
  config: ByokS3StorageConfig;
  objectKey: string;
  bytes: Uint8Array;
  contentType: string;
}): Promise<{ objectKey: string; publicUrl: string }> {
  const signed = await buildAwsV4PutRequest(params);
  const bodyCopy = new Uint8Array(params.bytes.byteLength);
  bodyCopy.set(params.bytes);

  const res = await fetchRejectRedirects(signed.url, {
    method: 'PUT',
    headers: signed.headers,
    body: bodyCopy,
    signal: AbortSignal.timeout(S3_UPLOAD_TIMEOUT_MS),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(
      `BYOK_S3_UPLOAD_FAILED: HTTP ${res.status}${errText ? ` ${errText.slice(0, 160)}` : ''}`,
    );
  }
  await res.body?.cancel().catch(() => undefined);

  return {
    objectKey: params.objectKey.replace(/^\/+/, ''),
    publicUrl: signed.publicUrl,
  };
}
