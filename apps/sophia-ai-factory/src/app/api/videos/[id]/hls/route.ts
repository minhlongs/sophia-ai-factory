/**
 * GET /api/videos/[id]/hls
 *
 * Authenticated HLS endpoint. Enforces session auth and video ownership via
 * `authorizeVideoAccess`, sets `Cache-Control: private, no-store` (never public
 * CDN caching or wildcard CORS), and returns HTTP 501 with `fallbackUrl` until
 * real HLS transcoding and sub-playlist delivery are implemented.
 *
 * @module app/api/videos/[id]/hls
 */

import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/seed/auth/better-auth-session';
import { authorizeVideoAccess } from '@/land/video/publishing/video-access-control';
import { logger } from '@/seed/utils/logger-utility';
import { HLS_PRIVATE_HEADERS, buildHlsFallbackUrl } from './hls-route-helpers';

export const dynamic = 'force-dynamic';

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
): Promise<Response> {
  const { id: videoId } = await params;

  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: 'unauthorized' },
        { status: 401, headers: HLS_PRIVATE_HEADERS },
      );
    }

    const accessResult = await authorizeVideoAccess(videoId, user.id);
    if ('denied' in accessResult) {
      switch (accessResult.reason) {
        case 'not_found':
          return NextResponse.json(
            { error: 'not_found' },
            { status: 404, headers: HLS_PRIVATE_HEADERS },
          );
        case 'unauthorized':
          return NextResponse.json(
            { error: 'forbidden' },
            { status: 403, headers: HLS_PRIVATE_HEADERS },
          );
        case 'revoked':
          logger.warn('[VideoHlsRoute] Access revoked for refunded video', { videoId });
          return NextResponse.json(
            { error: 'access_revoked' },
            { status: 403, headers: HLS_PRIVATE_HEADERS },
          );
        case 'not_ready':
          return NextResponse.json(
            { error: 'not_ready', message: 'Video rendering in progress' },
            { status: 425, headers: HLS_PRIVATE_HEADERS },
          );
        case 'db_error':
        case 'r2_unavailable':
          return NextResponse.json(
            { error: accessResult.reason },
            { status: 503, headers: HLS_PRIVATE_HEADERS },
          );
      }
    }

    return NextResponse.json(
      {
        error: 'hls_not_implemented',
        message: 'HLS adaptive streaming is not yet available for this video. Use fallbackUrl for direct MP4 playback.',
        fallbackUrl: buildHlsFallbackUrl(videoId),
      },
      { status: 501, headers: HLS_PRIVATE_HEADERS },
    );
  } catch (err) {
    logger.error(
      '[VideoHlsRoute] Error handling HLS request',
      err instanceof Error ? err : undefined,
      { videoId },
    );
    return NextResponse.json(
      { error: 'internal_error' },
      { status: 500, headers: HLS_PRIVATE_HEADERS },
    );
  }
}

export async function OPTIONS(): Promise<Response> {
  return new Response(null, { status: 204, headers: HLS_PRIVATE_HEADERS });
}
