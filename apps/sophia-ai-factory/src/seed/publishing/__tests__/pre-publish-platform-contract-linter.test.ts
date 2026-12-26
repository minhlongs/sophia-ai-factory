/**
 * Unit tests for Pre-Upload Platform Contract Linter (< 5ms, $0.00).
 */

import { describe, it, expect } from 'vitest';
import {
  INSTAGRAM_MAX_HASHTAGS,
  YOUTUBE_MAX_DESCRIPTION_UTF8_BYTES,
  YOUTUBE_MAX_THUMBNAIL_BYTES,
  YOUTUBE_MAX_TITLE_CHARS,
  lintAndSanitizePrePublishContract,
} from '../pre-publish-platform-contract-linter';

describe('Pre-Upload Platform Contract Linter', () => {
  const fixedNow = Date.parse('2026-12-26T12:00:00.000Z');

  it('sanitizes YouTube angle brackets, clamps title/UTF-8 description/tags, and enforces synthetic media default', () => {
    const multiByteDesc = 'Hướng dẫn SaaS '.repeat(400);
    const res = lintAndSanitizePrePublishContract({
      platform: 'YOUTUBE_LONG_16X9',
      title: `<Top> ${'X'.repeat(115)}`,
      description: `Compare <A> vs <B> ${multiByteDesc}`,
      tags: Array.from({ length: 40 }, (_, i) => `tag_number_${i}_affiliate`),
      thumbnailByteSize: 1_500_000,
      publishAtIso: '2026-12-26T12:30:00.000Z',
      nowMs: fixedNow,
    });

    expect(res.valid).toBe(true);
    expect(res.containsSyntheticMedia).toBe(true);
    expect(res.sanitizedTitle.length).toBeLessThanOrEqual(YOUTUBE_MAX_TITLE_CHARS);
    expect(res.sanitizedTitle).not.toContain('<');
    expect(res.sanitizedTitle).not.toContain('>');
    expect(new TextEncoder().encode(res.sanitizedDescription).byteLength).toBeLessThanOrEqual(
      YOUTUBE_MAX_DESCRIPTION_UTF8_BYTES,
    );
    expect(res.sanitizedTags.join(',').length).toBeLessThanOrEqual(500);
    expect(res.warnings).toContain('YOUTUBE_ANGLE_BRACKETS_STRIPPED');
    expect(res.warnings).toContain('YOUTUBE_TITLE_TRUNCATED_TO_100_CHARS');
    expect(res.warnings).toContain('YOUTUBE_DESCRIPTION_TRUNCATED_TO_5000_BYTES');
    expect(res.warnings).toContain('YOUTUBE_TAGS_TRUNCATED_TO_500_CHARS');
  });

  it('blocks YouTube uploads with empty title, >2MB thumbnail, or <15m scheduled publishAtIso', () => {
    const res = lintAndSanitizePrePublishContract({
      platform: 'YOUTUBE_SHORTS',
      title: '<<<>>>',
      description: 'Valid body',
      thumbnailByteSize: YOUTUBE_MAX_THUMBNAIL_BYTES + 1,
      publishAtIso: '2026-12-26T12:05:00.000Z',
      nowMs: fixedNow,
    });

    expect(res.valid).toBe(false);
    expect(res.blockingViolations).toContain('YOUTUBE_TITLE_EMPTY');
    expect(res.blockingViolations).toContain('YOUTUBE_THUMBNAIL_OVER_2MB');
    expect(res.blockingViolations).toContain('YOUTUBE_PUBLISH_AT_TOO_SOON_MIN_15M');
  });

  it('enforces TikTok isAigc default, 2200-char cap, and warns on raw URLs in caption', () => {
    const res = lintAndSanitizePrePublishContract({
      platform: 'TIKTOK_V2',
      title: 'TikTok Hook',
      description: `Check out https://aff.example.com/deal ${'a'.repeat(2300)}`,
    });

    expect(res.valid).toBe(true);
    expect(res.containsSyntheticMedia).toBe(true);
    expect(res.isAigc).toBe(true);
    expect(res.sanitizedDescription.length).toBeLessThanOrEqual(2200);
    expect(res.warnings).toContain('TIKTOK_CAPTION_TRUNCATED_TO_2200_CHARS');
    expect(res.warnings).toContain('TIKTOK_RAW_URL_IN_CAPTION_REACH_PENALTY');
  });

  it('flags and caps >30 Instagram Reels hashtags with IG_HASHTAG_LIMIT_EXCEEDED', () => {
    const hashtags = Array.from({ length: 35 }, (_, i) => `#tag${i + 1}`).join(' ');
    const res = lintAndSanitizePrePublishContract({
      platform: 'INSTAGRAM_REELS',
      title: 'Reel',
      description: `Launch reel ${hashtags}`,
    });

    expect(res.valid).toBe(false);
    expect(res.containsSyntheticMedia).toBe(true);
    expect(res.blockingViolations).toContain('IG_HASHTAG_LIMIT_EXCEEDED');
    const remainingTags = res.sanitizedDescription.match(/#[\p{L}\p{N}_]+/gu) ?? [];
    expect(remainingTags.length).toBe(INSTAGRAM_MAX_HASHTAGS);
  });
});
