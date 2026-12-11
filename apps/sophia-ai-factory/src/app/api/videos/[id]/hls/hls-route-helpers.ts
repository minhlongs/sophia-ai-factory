/**
 * Private cache headers and fallback URL builder for `/api/videos/[id]/hls`.
 * @module app/api/videos/[id]/hls/hls-route-helpers
 */

export const HLS_PRIVATE_HEADERS: Record<string, string> = {
  'Cache-Control': 'private, no-store',
  Vary: 'Cookie, Authorization',
};

export function buildHlsFallbackUrl(videoId: string): string {
  return `/api/videos/${encodeURIComponent(videoId)}/url`;
}
