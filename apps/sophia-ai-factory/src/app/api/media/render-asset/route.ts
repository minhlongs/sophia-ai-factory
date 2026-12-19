/**
 * Signed Render Asset Streaming Endpoint for External Render Providers (HeyGen, fal.ai).
 *
 * GET /api/media/render-asset?token=<hmac-signed-token>
 * Validates the short-lived HMAC token via `verifySignedDownloadToken`, enforces
 * tenant key prefix `tenants/${tenantId}/videos/`, and streams directly from
 * `VIDEO_BUCKET` with `Cache-Control: private, no-store`.
 *
 * @module app/api/media/render-asset/route
 */

import { NextRequest, NextResponse } from 'next/server';
import {
  base64UrlToString,
  verifySignedDownloadToken,
} from '@/seed/security/signed-url';
import { getVideoBucket } from '@/land/video/storage/r2-binding';

function extractCandidateKey(token: string): string | null {
  const dotIdx = token.lastIndexOf('.');
  if (dotIdx <= 0 || dotIdx >= token.length - 1) return null;
  try {
    const raw = base64UrlToString(token.slice(0, dotIdx));
    const parsed = JSON.parse(raw) as { videoId?: unknown };
    return typeof parsed.videoId === 'string' && parsed.videoId.length > 0
      ? parsed.videoId
      : null;
  } catch {
    return null;
  }
}

function isValidTenantVideoKey(r2Key: string, tenantId: string): boolean {
  if (!tenantId || tenantId === 'default' || tenantId === 'default-tenant') {
    return false;
  }
  if (r2Key.includes('..') || r2Key.includes('\\') || r2Key.startsWith('/')) {
    return false;
  }
  const prefix = `tenants/${tenantId}/videos/`;
  return r2Key.startsWith(prefix) && r2Key.length > prefix.length;
}

function inferContentType(r2Key: string): string {
  const lower = r2Key.toLowerCase();
  if (lower.endsWith('.mp3')) return 'audio/mpeg';
  if (lower.endsWith('.wav')) return 'audio/wav';
  if (lower.endsWith('.m4a')) return 'audio/mp4';
  if (lower.endsWith('.mp4')) return 'video/mp4';
  if (lower.endsWith('.webm')) return 'video/webm';
  if (lower.endsWith('.srt')) return 'text/plain; charset=utf-8';
  return 'application/octet-stream';
}

export async function GET(request: NextRequest): Promise<Response> {
  const secret = process.env.VIDEO_DOWNLOAD_SIGNING_SECRET || process.env.AUTH_SECRET;
  if (!secret) {
    return NextResponse.json({ error: 'MEDIA_SIGNING_NOT_CONFIGURED' }, { status: 503 });
  }

  const token = request.nextUrl.searchParams.get('token')?.trim();
  const candidateKey = token ? extractCandidateKey(token) : null;
  if (!token || !candidateKey) {
    return NextResponse.json(
      { error: token ? 'INVALID_TOKEN' : 'MISSING_TOKEN' },
      { status: 401 },
    );
  }

  const verification = await verifySignedDownloadToken({
    token,
    videoId: candidateKey,
    secret,
  });
  if (!verification.valid || !verification.payload) {
    return NextResponse.json(
      { error: verification.expired ? 'TOKEN_EXPIRED' : 'INVALID_TOKEN' },
      { status: 401 },
    );
  }

  const { videoId: r2Key, tenantId } = verification.payload;
  if (!isValidTenantVideoKey(r2Key, tenantId)) {
    return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
  }

  const bucketRef = await getVideoBucket();
  if (!bucketRef) {
    return NextResponse.json({ error: 'VIDEO_BUCKET_UNAVAILABLE' }, { status: 503 });
  }

  const object = await bucketRef.bucket.get(r2Key);
  if (!object) {
    return NextResponse.json({ error: 'MEDIA_NOT_FOUND' }, { status: 404 });
  }

  const contentType = object.httpMetadata?.contentType || inferContentType(r2Key);
  return new Response(object.body, {
    status: 200,
    headers: {
      'Content-Type': contentType,
      'Content-Length': String(object.size),
      'Cache-Control': 'private, no-store',
    },
  });
}
