/**
 * Tri-Modal SEO Metadata Compiler (YouTube Shorts, TikTok, Instagram Reels)
 *
 * Compiles platform-native metadata packs optimized for Phase-1 short-form
 * indexing (Spoken Transcript x On-Screen OCR x First-8-Words Title & Niche
 * Hashtags): hook-first captions (never `#ad` at char 0), standalone `#ad`
 * FTC compliance, zero raw URLs in TikTok/IG captions, and 3-hook cross-
 * platform anti-duplicate assignment.
 *
 * Layer: tree (pure domain logic — imports `seed` only, zero side effects)
 * @module tree/publishing/viral-distribution/tri-modal-metadata-compiler
 */

import {
  normalizeGlobalVideoLocale,
  type GlobalVideoLocale,
} from '@/seed/i18n/global-video-languages';

const RAW_URL_PATTERN = /(?:https?:\/\/|www\.)\S+/gi;
const LEADING_DISCLOSURE_PATTERN = /^(?:#?(?:ad|sponsored|paidpartnership|quangcao)\b[\s:·|-]*)+/i;
const DISCLOSURE_TAGS = new Set([
  'ad',
  'ads',
  'affiliate',
  'affiliatemarketing',
  'sponsored',
  'promo',
  'promotion',
  'shorts',
  'fyp',
  'foryou',
  'viral',
]);

const STOPWORDS = new Set([
  // English
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'your', 'you', 'are',
  'was', 'were', 'have', 'has', 'had', 'not', 'but', 'can', 'will', 'just',
  'into', 'over', 'more', 'most', 'very', 'also', 'than', 'then', 'when',
  'what', 'which', 'how', 'why', 'all', 'any', 'our', 'out', 'use', 'using',
  'get', 'now', 'here', 'there', 'they', 'them', 'their', 'about', 'after',
  'before', 'every', 'make', 'makes', 'made', 'only', 'save', 'bio', 'code',
  'link', 'comment', 'video', 'watch', 'stop', 'start', 'today', 'best',
  // Vietnamese
  'của', 'và', 'cho', 'với', 'này', 'kia', 'một', 'những', 'các', 'được',
  'trong', 'trên', 'dưới', 'khi', 'nếu', 'nhưng', 'vì', 'nên', 'rất', 'quá',
  'không', 'đã', 'đang', 'sẽ', 'như', 'cách', 'bạn', 'mình', 'tôi', 'chỉ',
  'ngay', 'luôn', 'thật', 'hơn', 'nhất', 'tại', 'đây', 'xem', 'dùng',
  // German / Portuguese / Spanish / French
  'der', 'die', 'das', 'und', 'für', 'mit', 'ein', 'eine', 'ist', 'sind',
  'para', 'com', 'uma', 'por', 'que', 'los', 'las', 'del', 'con', 'una',
  'les', 'des', 'pour', 'avec', 'dans', 'sur', 'pas', 'plus', 'vous',
]);

const FALLBACK_NICHE_TAGS = ['techreview', 'productdemo', 'creatorworkflow'] as const;

export interface ExtractTriModalHashtagsInput {
  readonly productName: string;
  readonly niche?: string;
  readonly scriptBody: string;
  readonly maxTags?: number;
}

export interface CompileMultiPlatformViralPackInput {
  readonly productName: string;
  readonly niche?: string;
  readonly scriptBody: string;
  readonly hookText?: string;
  readonly vanityCoupon?: string;
  readonly productLink?: string;
  readonly videoLocale?: GlobalVideoLocale;
  readonly hookVariants?: readonly [string, string, string];
  readonly baseSubId?: string;
}

export interface YouTubeViralMetadata {
  readonly title: string;
  readonly description: string;
  readonly hashtags: readonly string[];
  readonly containsSyntheticMedia: true;
  readonly assignedHookIndex: 0;
  readonly assignedSubId?: string;
}

export interface TikTokViralMetadata {
  readonly title: string;
  readonly caption: string;
  readonly hashtags: readonly string[];
  readonly isAigc: true;
  readonly brandContentToggle: true;
  readonly disableDuet: false;
  readonly disableStitch: false;
  readonly assignedHookIndex: 1;
  readonly assignedSubId?: string;
}

export interface InstagramViralMetadata {
  readonly caption: string;
  readonly hashtags: readonly string[];
  readonly shareToFeed: true;
  readonly assignedHookIndex: 2;
  readonly assignedSubId?: string;
}

export interface MultiPlatformViralPack {
  readonly videoLocale: GlobalVideoLocale;
  readonly nicheHashtags: readonly string[];
  readonly youtube: YouTubeViralMetadata;
  readonly tiktok: TikTokViralMetadata;
  readonly instagram: InstagramViralMetadata;
}

function normalizeTagToken(raw: string): string {
  return raw
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, '')
    .slice(0, 28);
}

function isValidTopicTag(tag: string): boolean {
  if (tag.length < 2 || tag.length > 28) return false;
  if (/^\d+$/.test(tag)) return false;
  if (DISCLOSURE_TAGS.has(tag)) return false;
  if (STOPWORDS.has(tag)) return false;
  return true;
}

function stripRawUrls(text: string): string {
  return text.replace(RAW_URL_PATTERN, '').replace(/[ \t]{2,}/g, ' ').trim();
}

function sanitizeHookText(raw: string, fallback: string): string {
  const cleaned = stripRawUrls(raw)
    .replace(/\s+/g, ' ')
    .replace(LEADING_DISCLOSURE_PATTERN, '')
    .trim();
  return cleaned.length > 0 ? cleaned : fallback;
}

function splitScriptSentences(scriptBody: string): string[] {
  const cleaned = stripRawUrls(scriptBody).replace(/\s+/g, ' ').trim();
  if (!cleaned) return [];
  return cleaned
    .split(/(?<=[.!?。！？])\s+|\n+/)
    .map((s) => s.replace(LEADING_DISCLOSURE_PATTERN, '').trim())
    .filter((s) => s.length >= 6);
}

function truncateText(text: string, maxLength: number): string {
  if (text.length <= maxLength) return text;
  if (maxLength <= 1) return text.slice(0, Math.max(0, maxLength));
  const slice = text.slice(0, maxLength - 1).trimEnd();
  const lastSpace = slice.lastIndexOf(' ');
  const cut = lastSpace >= Math.floor(maxLength * 0.6) ? slice.slice(0, lastSpace) : slice;
  return `${cut.replace(/[,.;:·-]+$/, '')}…`;
}

/**
 * Deterministically extracts 3–5 clean lowercase alphanumeric/Unicode niche tags
 * grounded in `productName`, `niche`, and recurring domain nouns in `scriptBody`.
 */
export function extractTriModalNicheHashtags(
  input: ExtractTriModalHashtagsInput,
): string[] {
  const rawMax =
    input.maxTags !== undefined && Number.isFinite(input.maxTags)
      ? Math.trunc(input.maxTags)
      : 4;
  const targetCount = Math.min(5, Math.max(3, rawMax));
  const ordered: string[] = [];
  const seen = new Set<string>();

  const pushTag = (candidate: string): void => {
    const tag = normalizeTagToken(candidate);
    if (!isValidTopicTag(tag) || seen.has(tag)) return;
    seen.add(tag);
    ordered.push(tag);
  };

  // 1. Primary product compound tag
  const cleanProduct = stripRawUrls(input.productName);
  pushTag(cleanProduct);

  // 2. Niche compound tag + component words
  if (input.niche) {
    const cleanNiche = stripRawUrls(input.niche);
    pushTag(cleanNiche);
    for (const part of cleanNiche.split(/[\s/,&-]+/)) {
      pushTag(part);
    }
  }

  // 3. Recurring domain nouns from scriptBody ranked by frequency then first index
  const cleanScript = stripRawUrls(input.scriptBody);
  const tokens = cleanScript.match(/[\p{L}\p{N}]{2,}/gu) ?? [];
  const freq = new Map<string, { count: number; firstIdx: number }>();

  tokens.forEach((rawToken, idx) => {
    const token = normalizeTagToken(rawToken);
    if (!isValidTopicTag(token)) return;
    const prev = freq.get(token);
    if (prev) {
      prev.count += 1;
    } else {
      freq.set(token, { count: 1, firstIdx: idx });
    }
  });

  const rankedScriptTags = [...freq.entries()]
    .sort((a, b) => {
      if (b[1].count !== a[1].count) return b[1].count - a[1].count;
      if (b[0].length !== a[0].length) return b[0].length - a[0].length;
      return a[1].firstIdx - b[1].firstIdx;
    })
    .map(([tag]) => tag);

  for (const tag of rankedScriptTags) {
    if (ordered.length >= targetCount) break;
    pushTag(tag);
  }

  // 4. Individual product tokens if still below targetCount
  for (const part of cleanProduct.split(/[\s/,&-]+/)) {
    if (ordered.length >= targetCount) break;
    pushTag(part);
  }

  // 5. Domain-safe fallback (never bare ["ad", "affiliate"])
  for (const fallback of FALLBACK_NICHE_TAGS) {
    if (ordered.length >= targetCount) break;
    pushTag(fallback);
  }

  return ordered.slice(0, targetCount);
}

function buildYouTubeTitle(hook: string, productName: string): string {
  const suffix = ' #Shorts';
  const cleanProduct = stripRawUrls(productName).trim();
  const baseHook = hook
    .replace(/#shorts\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(LEADING_DISCLOSURE_PATTERN, '')
    .trim();
  const effectiveHook = baseHook || cleanProduct || 'Creator workflow';
  const includesProduct =
    cleanProduct.length > 0 &&
    effectiveHook.toLowerCase().includes(cleanProduct.toLowerCase());

  const combined = includesProduct || !cleanProduct
    ? effectiveHook
    : `${effectiveHook} — ${cleanProduct}`;

  // Target <= 60 chars; expand up to 95 chars only when productName itself is long.
  const limit = cleanProduct.length > 24 ? 95 : 60;
  const maxBody = Math.max(12, limit - suffix.length);
  return `${truncateText(combined, maxBody)}${suffix}`;
}

function buildYouTubeMetadata(params: {
  hook: string;
  productName: string;
  sentences: readonly string[];
  nicheTags: readonly string[];
  vanityCoupon?: string;
  productLink?: string;
  baseSubId?: string;
}): YouTubeViralMetadata {
  const title = buildYouTubeTitle(params.hook, params.productName);
  const summaryLines = params.sentences.slice(0, 2);
  const ytTags = [...params.nicheTags.slice(0, 3), 'shorts'];
  const hashtagLine = ['#Shorts', ...params.nicheTags.slice(0, 3).map((t) => `#${t}`)].join(' ');

  const blocks: string[] = [`${params.hook} #ad`];
  if (summaryLines.length > 0) {
    blocks.push(summaryLines.join('\n'));
  }
  if (params.vanityCoupon?.trim()) {
    blocks.push(`CODE: ${params.vanityCoupon.trim()}`);
  }
  if (params.productLink?.trim()) {
    blocks.push(params.productLink.trim());
  }
  blocks.push(hashtagLine);

  return {
    title,
    description: blocks.join('\n\n'),
    hashtags: ytTags,
    containsSyntheticMedia: true,
    assignedHookIndex: 0,
    ...(params.baseSubId ? { assignedSubId: `${params.baseSubId}_yt` } : {}),
  };
}

function composeTikTokCaption(
  hookStr: string,
  couponPart: string,
  tags: readonly string[],
): string {
  const prefix = [hookStr, couponPart].filter(Boolean).join(' · ');
  const suffix = [...tags.map((t) => `#${t}`), '#ad'].join(' ');
  return stripRawUrls(prefix ? `${prefix} ${suffix}` : suffix);
}

function fitTikTokCaptionWithinLimit(
  hook: string,
  couponPart: string,
  tags: readonly string[],
  maxLen: number,
): { readonly caption: string; readonly selectedTags: string[] } {
  const boundedCoupon = couponPart.length > 44 ? truncateText(couponPart, 44) : couponPart;
  const initial = composeTikTokCaption(hook, boundedCoupon, tags);
  if (initial.length <= maxLen) {
    return { caption: initial, selectedTags: [...tags] };
  }

  for (let count = tags.length; count >= 0; count -= 1) {
    const candidateTags = tags.slice(0, count);
    const suffix = [...candidateTags.map((t) => `#${t}`), '#ad'].join(' ');
    const couponOverhead = boundedCoupon ? boundedCoupon.length + 3 : 0;
    const hookBudget = maxLen - suffix.length - 1 - couponOverhead;
    if (hookBudget >= 24 || count === 0) {
      const fittedHook = truncateText(hook, Math.max(8, hookBudget));
      const caption = composeTikTokCaption(fittedHook, boundedCoupon, candidateTags);
      if (caption.length <= maxLen) {
        return { caption, selectedTags: [...candidateTags] };
      }
      // Final safety clamp if boundedCoupon itself crowded out the minimum hook
      const bareBudget = Math.max(4, maxLen - suffix.length - 1);
      return {
        caption: composeTikTokCaption(truncateText(hook, bareBudget), '', candidateTags),
        selectedTags: [...candidateTags],
      };
    }
  }

  return {
    caption: composeTikTokCaption(truncateText(hook, maxLen - 4), '', []),
    selectedTags: [],
  };
}

function buildTikTokMetadata(params: {
  hook: string;
  nicheTags: readonly string[];
  vanityCoupon?: string;
  locale: GlobalVideoLocale;
  baseSubId?: string;
}): TikTokViralMetadata {
  const MAX_LEN = 145;
  const couponTrimmed = params.vanityCoupon?.trim() ?? '';
  const couponPart = couponTrimmed
    ? params.locale === 'vi'
      ? `Mã ${couponTrimmed} trong bio`
      : `Code ${couponTrimmed} in bio`
    : '';

  const { caption, selectedTags } = fitTikTokCaptionWithinLimit(
    params.hook,
    couponPart,
    params.nicheTags.slice(0, 4),
    MAX_LEN,
  );

  return {
    title: caption,
    caption,
    hashtags: selectedTags,
    isAigc: true,
    brandContentToggle: true,
    disableDuet: false,
    disableStitch: false,
    assignedHookIndex: 1,
    ...(params.baseSubId ? { assignedSubId: `${params.baseSubId}_tt` } : {}),
  };
}

function buildInstagramMetadata(params: {
  hook: string;
  productName: string;
  sentences: readonly string[];
  nicheTags: readonly string[];
  vanityCoupon?: string;
  locale: GlobalVideoLocale;
  baseSubId?: string;
}): InstagramViralMetadata {
  const igTags = params.nicheTags.slice(0, 4);
  const cleanProduct = stripRawUrls(params.productName).trim() || 'this tool';

  const fallbackBullets = params.locale === 'vi'
    ? [
        `Mở ${cleanProduct} và chọn đúng mẫu workflow`,
        'Áp dụng cấu hình tối ưu để rút ngắn thời gian xử lý',
        'Kiểm tra lại kết quả trước khi xuất bản hàng loạt',
      ]
    : [
        `Open ${cleanProduct} and pick the exact workflow template`,
        'Apply the core settings to cut manual production time',
        'Verify output quality before scaling across channels',
      ];

  const checklist: string[] = [];
  for (let i = 0; i < 3; i += 1) {
    const candidate = params.sentences[i]
      ? truncateText(stripRawUrls(params.sentences[i]), 90)
      : fallbackBullets[i];
    checklist.push(`• ${candidate}`);
  }

  const coupon = params.vanityCoupon?.trim();
  const saveCta = params.locale === 'vi'
    ? coupon
      ? `Lưu lại để thiết lập trên máy tính · Mã ${coupon} trong bio #ad`
      : 'Lưu lại để thiết lập trên máy tính · Link trong bio #ad'
    : coupon
      ? `Save this for your desktop setup · Code ${coupon} in bio #ad`
      : 'Save this for your desktop setup · Link in bio #ad';

  const hashtagLine = igTags.map((t) => `#${t}`).join(' ');
  const caption = stripRawUrls(
    [params.hook, checklist.join('\n'), saveCta, hashtagLine].join('\n\n'),
  );

  return {
    caption,
    hashtags: igTags,
    shareToFeed: true,
    assignedHookIndex: 2,
    ...(params.baseSubId ? { assignedSubId: `${params.baseSubId}_ig` } : {}),
  };
}

/**
 * Compiles platform-native YouTube Shorts, TikTok, and Instagram Reels viral
 * metadata packs with Tri-Modal SEO hashtags, hook-first FTC `#ad` placement,
 * zero raw social URLs, and 3-hook anti-duplicate assignment.
 */
export function compileMultiPlatformViralPack(
  input: CompileMultiPlatformViralPackInput,
): MultiPlatformViralPack {
  const videoLocale = normalizeGlobalVideoLocale(input.videoLocale, 'en');
  const nicheHashtags = extractTriModalNicheHashtags({
    productName: input.productName,
    niche: input.niche,
    scriptBody: input.scriptBody,
    maxTags: 4,
  });

  const sentences = splitScriptSentences(input.scriptBody);
  const fallbackHook = sentences[0]
    ? truncateText(sentences[0], 72)
    : `${stripRawUrls(input.productName).trim() || 'Creator workflow'} breakdown`;
  const primaryHook = sanitizeHookText(input.hookText ?? '', fallbackHook);

  const ytHook = sanitizeHookText(input.hookVariants?.[0] ?? primaryHook, primaryHook);
  const ttHook = sanitizeHookText(input.hookVariants?.[1] ?? primaryHook, primaryHook);
  const igHook = sanitizeHookText(input.hookVariants?.[2] ?? primaryHook, primaryHook);

  const baseSubId = input.baseSubId?.trim() || undefined;

  return {
    videoLocale,
    nicheHashtags,
    youtube: buildYouTubeMetadata({
      hook: ytHook,
      productName: input.productName,
      sentences,
      nicheTags: nicheHashtags,
      vanityCoupon: input.vanityCoupon,
      productLink: input.productLink,
      baseSubId,
    }),
    tiktok: buildTikTokMetadata({
      hook: ttHook,
      nicheTags: nicheHashtags,
      vanityCoupon: input.vanityCoupon,
      locale: videoLocale,
      baseSubId,
    }),
    instagram: buildInstagramMetadata({
      hook: igHook,
      productName: input.productName,
      sentences,
      nicheTags: nicheHashtags,
      vanityCoupon: input.vanityCoupon,
      locale: videoLocale,
      baseSubId,
    }),
  };
}
