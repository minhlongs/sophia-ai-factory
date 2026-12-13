/**
 * Short-Video Retention Directives
 *
 * Reusable retention, pattern-interrupt, and platform-specific pacing directives
 * for 9:16 short-form affiliate video scripts (YouTube Shorts, TikTok, Instagram Reels).
 * Layer: tree (domain reusable prompt synthesis)
 * @module tree/video/prompts/short-video-retention-directives
 */

export type ShortVideoPlatform = 'youtube_shorts' | 'tiktok' | 'instagram_reels';

export interface ShortVideoRetentionOptions {
  platform?: ShortVideoPlatform;
  preserveEndCardSeconds?: number;
}

const PLATFORM_LABELS: Record<ShortVideoPlatform, string> = {
  youtube_shorts: 'YouTube Shorts',
  tiktok: 'TikTok',
  instagram_reels: 'Instagram Reels',
};

const PLATFORM_DIRECTIVES: Record<ShortVideoPlatform, string> = {
  youtube_shorts:
    '- Platform (YouTube Shorts): Open with clear search-intent framing in the first 3 seconds and direct viewers to a high-clarity pinned comment CTA.',
  tiktok:
    '- Platform (TikTok): Use a native, conversational spoken hook that feels unscripted and route the CTA to the bio link or TikTok showcase.',
  instagram_reels:
    '- Platform (Instagram Reels): Build toward a save-worthy or share-worthy payoff and keep all on-screen overlays inside center safe-zone margins away from right-edge icons and bottom captions.',
};

export function formatShortVideoPlatformLabel(platform: ShortVideoPlatform): string {
  return PLATFORM_LABELS[platform];
}

export function buildShortVideoRetentionDirectives(
  options: ShortVideoRetentionOptions = {},
): string[] {
  const { platform, preserveEndCardSeconds } = options;

  const reservedSec =
    typeof preserveEndCardSeconds === 'number' &&
    Number.isFinite(preserveEndCardSeconds) &&
    preserveEndCardSeconds > 0
      ? Math.min(Math.floor(preserveEndCardSeconds), 59)
      : 0;

  const activeEndSec = 60 - reservedSec;
  const formattedCutoff = `0:${String(activeEndSec).padStart(2, '0')}`;

  const endingDirective =
    reservedSec > 0
      ? `- Completion & End-Card Boundary: Close the active retention beat cleanly by ${formattedCutoff} so the final ${reservedSec}s remain strictly reserved for the calm legal disclosure end card without overriding or rushing compliance text.`
      : '- Loop & Completion Ending: Close the final beat with a tight payoff or seamless loop bridge back to the opening hook to maximize completion rate and replays.';

  const platformDirective = platform
    ? PLATFORM_DIRECTIVES[platform]
    : '- Platform (Universal Shorts / TikTok / Reels): Keep framing, safe-zone text placement, and CTA phrasing native across YouTube Shorts, TikTok, and Instagram Reels.';

  return [
    '- 0-3s Hook & Silent-Scroll Readability: Pair an immediate visual/verbal hook with bold frame-1 on-screen text readable on mute; zero generic greetings.',
    '- 2-3s Pattern-Interrupt Rhythm: Trigger a visual, framing, or caption shift every 2-3 seconds to prevent scroll drop-off and sustain completion rate.',
    endingDirective,
    platformDirective,
  ];
}
