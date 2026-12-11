/**
 * Signed Private Media Streaming Endpoint for Omnichannel Publishers (e.g. Instagram Reels).
 *
 * GET /api/publishing/media?token=<hmac-signed-token>
 * Validates short-lived HMAC token via `verifySignedDownloadToken`, parses the
 * canonical `r2://private/distribution/...` URI, and streams directly from
 * `MEDIA_BUCKET` without buffering the MP4 in isolate memory.
 *
 * @module app/api/publishing/media/route
 */

import { NextRequest, NextResponse } from 'next/server';
import {
  base64UrlToString,
  verifySignedDownloadToken,
} from '@/seed/security/signed-url';
import {
  parseCanonicalPrivateR2Uri,
  resolvePrivateMediaStream,
} from '@/tree/publishing/private-media-resolver';

function extractCandidateVideoId(token: string): string | null {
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

function mapMediaStreamError(error: unknown): NextResponse {
  const message = error instanceof Error ? error.message : 'MEDIA_UNAVAILABLE';
  if (message.includes('not found')) {
    return NextResponse.json({ error: 'MEDIA_NOT_FOUND' }, { status: 404 });
  }
  if (message.includes('Cross-user') || message.includes('Cross-workspace')) {
    return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
  }
  return NextResponse.json({ error: 'MEDIA_BUCKET_UNAVAILABLE' }, { status: 503 });
}

export async function GET(request: NextRequest): Promise<Response> {
  const secret = process.env.VIDEO_DOWNLOAD_SIGNING_SECRET || process.env.AUTH_SECRET;
  if (!secret) {
    return NextResponse.json({ error: 'MEDIA_SIGNING_NOT_CONFIGURED' }, { status: 503 });
  }

  const token = request.nextUrl.searchParams.get('token')?.trim();
  const candidateVideoId = token ? extractCandidateVideoId(token) : null;
  if (!token || !candidateVideoId) {
    return NextResponse.json({ error: token ? 'INVALID_TOKEN' : 'MISSING_TOKEN' }, { status: 401 });
  }

  const verification = await verifySignedDownloadToken({ token, videoId: candidateVideoId, secret });
  if (!verification.valid || !verification.payload) {
    return NextResponse.json(
      { error: verification.expired ? 'TOKEN_EXPIRED' : 'INVALID_TOKEN' },
      { status: 401 },
    );
  }

  const { videoId, userId, tenantId } = verification.payload;
  if (!parseCanonicalPrivateR2Uri(videoId)) {
    return NextResponse.json({ error: 'INVALID_MEDIA_URI' }, { status: 400 });
  }

  try {
    const stream = await resolvePrivateMediaStream({
      uri: videoId,
      expectedUserId: userId,
      ...(tenantId && tenantId !== 'default-tenant' ? { expectedOrgId: tenantId } : {}),
    });

    return new Response(stream.body, {
      status: 200,
      headers: {
        'Content-Type': stream.contentType,
        'Content-Length': String(stream.byteSize),
        'Cache-Control': 'private, no-store',
      },
    });
  } catch (error) {
    return mapMediaStreamError(error);
  }
}
