/**
 * Pre-Upload Platform Contract Linter (< 5ms, $0.00).
 *
 * Validates and sanitizes per-platform metadata and asset limits before
 * dispatching OAuth uploads (prevents burning YouTube quota units on `<`/`>`
 * titles, >2MB thumbnails, invalid schedule timestamps, or >30 IG hashtags).
 *
 * Layer: seed/publishing (pure primitive, zero external dependencies).
 * @module seed/publishing/pre-publish-platform-contract-linter
 */

export type PrePublishPlatform =
  | 'YOUTUBE_SHORTS'
  | 'YOUTUBE_LONG_16X9'
  | 'TIKTOK_V2'
  | 'INSTAGRAM_REELS';

export interface PrePublishContractInput {
  readonly platform: PrePublishPlatform;
  readonly title: string;
  readonly description: string;
  readonly tags?: readonly string[];
  readonly thumbnailByteSize?: number;
  readonly containsSyntheticMedia?: boolean;
  readonly publishAtIso?: string;
  readonly nowMs?: number;
}

export interface PrePublishContractLintResult {
  readonly valid: boolean;
  readonly sanitizedTitle: string;
  readonly sanitizedDescription: string;
  readonly sanitizedTags: readonly string[];
  readonly containsSyntheticMedia: boolean;
  readonly isAigc: boolean;
  readonly blockingViolations: readonly string[];
  readonly warnings: readonly string[];
}

export const YOUTUBE_MAX_TITLE_CHARS = 100;
export const YOUTUBE_MAX_DESCRIPTION_UTF8_BYTES = 5_000;
export const YOUTUBE_MAX_TAGS_TOTAL_CHARS = 500;
export const YOUTUBE_MAX_THUMBNAIL_BYTES = 2_097_152;
export const YOUTUBE_MIN_SCHEDULE_LEAD_MS = 15 * 60 * 1000;
export const TIKTOK_MAX_CAPTION_CHARS = 2_200;
export const INSTAGRAM_MAX_CAPTION_CHARS = 2_200;
export const INSTAGRAM_MAX_HASHTAGS = 30;

const utf8Encoder = new TextEncoder();

function stripAngleBrackets(value: string): string {
  return value.replace(/[<>]/g, '');
}

function truncateCodePoints(
  value: string,
  maxCodePoints: number,
): { readonly text: string; readonly truncated: boolean } {
  const chars = Array.from(value);
  if (chars.length <= maxCodePoints) {
    return { text: value, truncated: false };
  }
  return { text: chars.slice(0, maxCodePoints).join(''), truncated: true };
}

function clampUtf8Bytes(value: string, maxBytes: number): { readonly text: string; readonly truncated: boolean } {
  if (utf8Encoder.encode(value).byteLength <= maxBytes) {
    return { text: value, truncated: false };
  }
  let usedBytes = 0;
  let result = '';
  for (const ch of value) {
    const chBytes = utf8Encoder.encode(ch).byteLength;
    if (usedBytes + chBytes > maxBytes) break;
    result += ch;
    usedBytes += chBytes;
  }
  return { text: result, truncated: true };
}

function sanitizeYouTubeTags(
  rawTags: readonly string[] | undefined,
  warnings: string[],
): string[] {
  if (!rawTags || rawTags.length === 0) return [];
  const sanitized: string[] = [];
  let totalChars = 0;
  let droppedAny = false;

  for (const raw of rawTags) {
    const cleaned = stripAngleBrackets(raw).trim();
    if (!cleaned) continue;
    const nextTotal = totalChars + (sanitized.length > 0 ? 1 : 0) + cleaned.length;
    if (nextTotal > YOUTUBE_MAX_TAGS_TOTAL_CHARS) {
      droppedAny = true;
      continue;
    }
    sanitized.push(cleaned);
    totalChars = nextTotal;
  }

  if (droppedAny) {
    warnings.push('YOUTUBE_TAGS_TRUNCATED_TO_500_CHARS');
  }
  return sanitized;
}

function capInstagramHashtags(
  caption: string,
  maxHashtags: number,
): { readonly text: string; readonly totalCount: number } {
  let seen = 0;
  const text = caption.replace(/#[\p{L}\p{N}_]+/gu, (match) => {
    seen += 1;
    return seen <= maxHashtags ? match : '';
  });
  return {
    text: seen > maxHashtags ? text.replace(/[ \t]{2,}/g, ' ').trim() : caption,
    totalCount: seen,
  };
}

function validateYouTubeScheduleAndThumbnail(
  input: PrePublishContractInput,
  blockingViolations: string[],
): void {
  if (typeof input.thumbnailByteSize === 'number') {
    if (!Number.isFinite(input.thumbnailByteSize) || input.thumbnailByteSize <= 0) {
      blockingViolations.push('YOUTUBE_THUMBNAIL_EMPTY');
    } else if (input.thumbnailByteSize > YOUTUBE_MAX_THUMBNAIL_BYTES) {
      blockingViolations.push('YOUTUBE_THUMBNAIL_OVER_2MB');
    }
  }
  if (input.publishAtIso !== undefined) {
    const parsedMs = Date.parse(input.publishAtIso);
    const nowMs = input.nowMs ?? Date.now();
    if (!Number.isFinite(parsedMs)) {
      blockingViolations.push('YOUTUBE_PUBLISH_AT_INVALID_ISO');
    } else if (parsedMs < nowMs + YOUTUBE_MIN_SCHEDULE_LEAD_MS) {
      blockingViolations.push('YOUTUBE_PUBLISH_AT_TOO_SOON_MIN_15M');
    }
  }
}

function lintYouTubeContract(
  input: PrePublishContractInput,
  containsSyntheticMedia: boolean,
): PrePublishContractLintResult {
  const blockingViolations: string[] = [];
  const warnings: string[] = [];
  const rawTitleStripped = stripAngleBrackets(input.title).trim();
  const rawDescStripped = stripAngleBrackets(input.description);

  if (rawTitleStripped !== input.title.trim() || rawDescStripped !== input.description) {
    warnings.push('YOUTUBE_ANGLE_BRACKETS_STRIPPED');
  }
  if (rawTitleStripped.length === 0) {
    blockingViolations.push('YOUTUBE_TITLE_EMPTY');
  }

  const clampedTitle = truncateCodePoints(rawTitleStripped, YOUTUBE_MAX_TITLE_CHARS);
  const sanitizedTitle = clampedTitle.truncated ? clampedTitle.text.trimEnd() : clampedTitle.text;
  if (clampedTitle.truncated) {
    warnings.push('YOUTUBE_TITLE_TRUNCATED_TO_100_CHARS');
  }

  const clampedDesc = clampUtf8Bytes(rawDescStripped, YOUTUBE_MAX_DESCRIPTION_UTF8_BYTES);
  if (clampedDesc.truncated) {
    warnings.push('YOUTUBE_DESCRIPTION_TRUNCATED_TO_5000_BYTES');
  }

  const sanitizedTags = sanitizeYouTubeTags(input.tags, warnings);
  validateYouTubeScheduleAndThumbnail(input, blockingViolations);

  return {
    valid: blockingViolations.length === 0,
    sanitizedTitle,
    sanitizedDescription: clampedDesc.text,
    sanitizedTags,
    containsSyntheticMedia,
    isAigc: containsSyntheticMedia,
    blockingViolations,
    warnings,
  };
}

function lintTikTokContract(
  input: PrePublishContractInput,
  containsSyntheticMedia: boolean,
): PrePublishContractLintResult {
  const warnings: string[] = [];
  const clampedCaption = truncateCodePoints(input.description.trim(), TIKTOK_MAX_CAPTION_CHARS);
  const sanitizedDescription = clampedCaption.text;
  if (clampedCaption.truncated) {
    warnings.push('TIKTOK_CAPTION_TRUNCATED_TO_2200_CHARS');
  }
  if (/\bhttps?:\/\/\S+/i.test(sanitizedDescription)) {
    warnings.push('TIKTOK_RAW_URL_IN_CAPTION_REACH_PENALTY');
  }
  return {
    valid: true,
    sanitizedTitle: input.title.trim(),
    sanitizedDescription,
    sanitizedTags: (input.tags ?? []).map((t) => t.trim()).filter(Boolean),
    containsSyntheticMedia,
    isAigc: containsSyntheticMedia,
    blockingViolations: [],
    warnings,
  };
}

function lintInstagramReelsContract(
  input: PrePublishContractInput,
  containsSyntheticMedia: boolean,
): PrePublishContractLintResult {
  const blockingViolations: string[] = [];
  const warnings: string[] = [];
  let sanitizedDescription = input.description.trim();
  const hashtagAudit = capInstagramHashtags(sanitizedDescription, INSTAGRAM_MAX_HASHTAGS);
  if (hashtagAudit.totalCount > INSTAGRAM_MAX_HASHTAGS) {
    blockingViolations.push('IG_HASHTAG_LIMIT_EXCEEDED');
    sanitizedDescription = hashtagAudit.text;
  }
  const clampedCaption = truncateCodePoints(sanitizedDescription, INSTAGRAM_MAX_CAPTION_CHARS);
  if (clampedCaption.truncated) {
    sanitizedDescription = clampedCaption.text;
    warnings.push('IG_CAPTION_TRUNCATED_TO_2200_CHARS');
  }
  return {
    valid: blockingViolations.length === 0,
    sanitizedTitle: input.title.trim(),
    sanitizedDescription,
    sanitizedTags: (input.tags ?? []).map((t) => t.trim()).filter(Boolean),
    containsSyntheticMedia,
    isAigc: containsSyntheticMedia,
    blockingViolations,
    warnings,
  };
}

export function lintAndSanitizePrePublishContract(
  input: PrePublishContractInput,
): PrePublishContractLintResult {
  const containsSyntheticMedia = input.containsSyntheticMedia ?? true;
  if (input.platform === 'YOUTUBE_SHORTS' || input.platform === 'YOUTUBE_LONG_16X9') {
    return lintYouTubeContract(input, containsSyntheticMedia);
  }
  if (input.platform === 'TIKTOK_V2') {
    return lintTikTokContract(input, containsSyntheticMedia);
  }
  return lintInstagramReelsContract(input, containsSyntheticMedia);
}
