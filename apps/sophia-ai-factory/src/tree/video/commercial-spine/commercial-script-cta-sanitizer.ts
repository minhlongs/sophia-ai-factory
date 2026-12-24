/**
 * Commercial Script & CTA Sanitizer (EN + VI)
 *
 * Purifies spoken narration for TTS / native dialogue engines by stripping
 * spoken legal/affiliate disclosures and raw tracking URLs, while returning
 * social post metadata disclosures and concise lower-third CTA pill copy.
 *
 * Layer: tree (imports seed only)
 * @module tree/video/commercial-spine/commercial-script-cta-sanitizer
 */

import {
  getGlobalVideoLanguageSpec,
  type GlobalVideoLocale,
} from '@/seed/i18n/global-video-languages';

export type CommercialLocale = GlobalVideoLocale;

export interface SanitizeCommercialNarrationInput {
  rawScript: string;
  productName: string;
  vanityCoupon?: string | null;
  locale: CommercialLocale;
}

export interface SanitizedCommercialNarration {
  spokenScript: string;
  postMetadataDisclosure: string;
  visualToastHeadline: string;
  visualToastSubline: string;
  strippedDisclosures: readonly string[];
  strippedUrls: readonly string[];
}

export const POST_METADATA_DISCLOSURE = '#ad • Affiliate Partner';
export const MAX_VISUAL_TOAST_CHARS = 48;

const DISCLOSURE_PATTERNS: readonly RegExp[] = [
  /\bcommission\s+possible\.?/gi,
  /\baffiliate\s+(?:disclosure|link\s+disclaimer)[^.!?]*[.!?]?/gi,
  /(?:^|(?<=[\s(["'•·—–-]))#ad\b\.?/gi,
  /có\s+thể\s+nhận\s+hoa\s+hồng\.?/gi,
];

const RAW_URL_PATTERN = /(?:https?:\/\/\S+|[a-z0-9.-]+\/api\/track\/\S+)/gi;

const COUPON_CALLOUT_PATTERN =
  /((?:\bmã(?:\s+(?:ưu\s+đãi|giảm\s+giá|khuyến\s+mãi|code))?|\bpromo\s+code|\bcoupon(?:\s+code)?|\buse\s+code|\bwith\s+code|\bnhập\s+mã|\bdùng\s+mã|\bcode|\bcódigo(?:\s+promo)?|\brabattcode|\bgutscheincode|\bkode(?:\s+promo)?|コード|쿠폰(?:\s*코드)?|โค้ด|कूपन|優惠碼|优惠码)(?:\s*[:=-]\s*|\s+)["'“”]?)([A-Za-z0-9_-]{3,24})(?![\p{L}\p{N}_-])(["'“”]?)/giu;

const NON_COUPON_UPPER_ACRONYMS: ReadonlySet<string> = new Set([
  'HTTP',
  'HTTPS',
  'HTML',
  'JSON',
  'YAML',
  'GRPC',
  'REST',
  'SAAS',
]);

const CURRENCY_OR_MAGNITUDE_RE = /^\d+(?:k|m|b|tr|usd|vnd)$/i;

/**
 * Strips raw URLs and any leading `Code:` prefix from a configured vanity coupon.
 * Returns an empty string when no usable coupon token remains.
 */
export function normalizeVanityCouponCode(vanityCoupon?: string | null): string {
  return stripRawUrlsFromLabel(vanityCoupon ?? '')
    .replace(/^code:\s*/i, '')
    .trim();
}

function looksLikeCouponToken(token: string): boolean {
  if (CURRENCY_OR_MAGNITUDE_RE.test(token)) {
    return false;
  }
  const hasLetter = /[A-Za-z]/.test(token);
  const hasDigit = /\d/.test(token);
  if (hasLetter && hasDigit) {
    return true;
  }
  if (/^[A-Z][A-Z0-9_-]{3,23}$/.test(token) && !NON_COUPON_UPPER_ACRONYMS.has(token)) {
    return true;
  }
  return false;
}

/**
 * Deterministically locks any spoken coupon code token in `spokenText` to match
 * the exact configured `vanityCoupon` (e.g. `Voice25` -> `VOICE22`) while never
 * overwriting ordinary words like `mã hóa`, `mã nguồn`, `mã QR`, `50k`, or `code review`.
 */
export function enforceExactSpokenCouponCode(
  spokenText: string,
  vanityCoupon?: string | null,
): string {
  const exactCoupon = normalizeVanityCouponCode(vanityCoupon);
  if (!exactCoupon || !spokenText) return spokenText;

  let result = spokenText.replace(
    COUPON_CALLOUT_PATTERN,
    (fullMatch: string, prefix: string, token: string, suffix: string) => {
      if (!looksLikeCouponToken(token)) {
        return fullMatch;
      }
      return `${prefix}${exactCoupon}${suffix}`;
    },
  );

  // Also normalize any standalone wrong-cased mention of the exact configured coupon.
  const escapedCoupon = exactCoupon.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const exactCaseRe = new RegExp(`(?<![A-Za-z0-9_-])${escapedCoupon}(?![A-Za-z0-9_-])`, 'gi');
  result = result.replace(exactCaseRe, () => exactCoupon);

  return result;
}

function clampToastText(text: string, maxChars = MAX_VISUAL_TOAST_CHARS): string {
  const normalized = text.replace(/\s+/g, ' ').trim();
  if (normalized.length <= maxChars) return normalized;
  return `${normalized.slice(0, maxChars - 1).trimEnd()}…`;
}

function stripRawUrlsFromLabel(text: string): string {
  return text.replace(RAW_URL_PATTERN, '').replace(/\s+/g, ' ').trim();
}

function normalizeSpokenWhitespace(text: string): string {
  return text
    .replace(/\s+([,.!?;:])/g, '$1')
    .replace(/([.!?])\s*\1+/g, '$1')
    .replace(/\(\s*\)/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function buildVisualToastHeadline(
  vanityCoupon: string | null | undefined,
  locale: CommercialLocale,
): string {
  const cleanCoupon = normalizeVanityCouponCode(vanityCoupon);
  if (cleanCoupon) {
    return clampToastText(`Code: ${cleanCoupon}`);
  }
  return clampToastText(getGlobalVideoLanguageSpec(locale).toastHeadline);
}

/**
 * Purifies spoken commercial narration and builds safe lower-third CTA toast copy.
 * Guarantees spoken text contains zero spoken affiliate disclosures and zero raw URLs,
 * and toast headline/subline stay strictly <= 48 characters.
 */
export function sanitizeCommercialNarrationAndCta(
  input: SanitizeCommercialNarrationInput,
): SanitizedCommercialNarration {
  const strippedDisclosures: string[] = [];
  const strippedUrls: string[] = [];
  const langSpec = getGlobalVideoLanguageSpec(input.locale);

  let working = input.rawScript;

  for (const pattern of DISCLOSURE_PATTERNS) {
    working = working.replace(pattern, (match) => {
      const cleaned = match.trim();
      if (cleaned) strippedDisclosures.push(cleaned);
      return ' ';
    });
  }

  const spokenLinkPhrase = langSpec.spokenLinkPhrase;
  working = working.replace(RAW_URL_PATTERN, (match) => {
    const trailingPunct = match.match(/[.,!?;:)]+$/)?.[0] ?? '';
    const cleanedUrl = trailingPunct ? match.slice(0, -trailingPunct.length) : match;
    if (cleanedUrl) strippedUrls.push(cleanedUrl);
    return `${spokenLinkPhrase}${trailingPunct}`;
  });

  // Deduplicate accidental consecutive link phrases if multiple URLs appeared back-to-back.
  const escapedPhrase = spokenLinkPhrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const duplicatePhraseRe = new RegExp(`(?:${escapedPhrase}\\s*){2,}`, 'gi');
  working = working.replace(duplicatePhraseRe, `${spokenLinkPhrase} `);

  working = enforceExactSpokenCouponCode(working, input.vanityCoupon);

  const spokenScript = normalizeSpokenWhitespace(working);
  const visualToastHeadline = buildVisualToastHeadline(input.vanityCoupon, input.locale);
  const visualToastSubline = clampToastText(stripRawUrlsFromLabel(langSpec.toastSubline));

  return {
    spokenScript,
    postMetadataDisclosure: POST_METADATA_DISCLOSURE,
    visualToastHeadline,
    visualToastSubline,
    strippedDisclosures,
    strippedUrls,
  };
}
