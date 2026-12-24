/**
 * 4-Beat Sun Tzu Viral B-Roll Planner & Caption Chunker.
 *
 * Replaces naive `.!?` sentence-splitting with structured Sun Tzu viral beats:
 *  - Beat 1 (0–4s):  KOL Avatar Hook (A-Roll, rendered by HeyGen)
 *  - Beat 2 (4–12s): Pain / Agitation Editorial Visual (AI still or Motion Pro I2V)
 *  - Beat 3 (12–20s): Branded SaaS Proof / ROI Visual Card (1080x1920 PNG card)
 *  - Beat 4 (20–26s): Workflow / Solution Transformation Visual (AI still or Motion Pro I2V)
 *  - Beat 5 (26–32s): Vanity Coupon + Link-in-Bio CTA Card (1080x1920 PNG card)
 *
 * Layer: tree/video/render
 * @module tree/video/render/suntzu-4beat-broll-planner
 */

import type { ScriptProofCard } from '@/seed/inngest/events/pipeline-autonomous-events';
import { isSafePublicHttpsUrl } from '@/seed/security/public-url-ssrf-guard';
import { sanitizeCommercialNarrationAndCta } from '@/tree/video/commercial-spine/commercial-script-cta-sanitizer';
import { buildDiverseDaylightDocumentaryBrollPrompt } from '@/tree/video/commercial-spine/daylight-iphone-optics';

export type SunTzuBrollMode = 'standard_4beat' | 'motion_pro_i2v';

export interface SunTzuBrollPlanInput {
  runId: string;
  scriptBody: string;
  productName?: string;
  productUrl?: string;
  niche?: 'saas_global' | 'crypto_global' | 'ecommerce_vn';
  vanityCoupon?: string | null;
  trackedUrl?: string;
  proofCard?: ScriptProofCard | null;
  disclosureText?: string;
  locale?: 'en' | 'vi';
  brollMode?: SunTzuBrollMode;
  aspectRatio?: '9:16' | '16:9';
  creatorAvatarUrl?: string;
}

export interface SunTzuVisualBeat {
  beatIndex: 1 | 2 | 3 | 4 | 5;
  role:
    | 'pain_agitation'
    | 'saas_demo_showcase'
    | 'proof_roi_card'
    | 'workflow_solution'
    | 'cta_coupon_card';
  kind: 'ai_visual' | 'data_card' | 'demo_video';
  animateInMotionPro: boolean;
  prompt: string;
  captionLine: string;
  targetDurationSec?: number;
  spokenTextWeight?: number;
  directVideoUrl?: string;
  /** Real harvested / zero-key Microlink SaaS UI screenshot HTTPS URL for 3D pan-zoom showcase. */
  realUiImageUrl?: string;
  cardFields?: Record<string, string | undefined>;
}

export interface SunTzu4BeatPlan {
  brollMode: SunTzuBrollMode;
  beats: SunTzuVisualBeat[];
  captionLines: string[];
}

function splitScriptIntoFourSegments(scriptBody: string): [string, string, string, string] {
  const cleaned = scriptBody.replace(/\s+/g, ' ').trim();
  if (!cleaned) {
    return [
      'Manual workflows drain hours every single week.',
      'Verified automation cuts overhead and scales output.',
      'One clean dashboard replaces five disconnected tools.',
      'Claim the exclusive partner link in bio today.',
    ];
  }
  const sentences = cleaned
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  // Skip sentence 0 when possible because Beat 1 (0-4s) is the A-Roll KOL hook.
  const body = sentences.length >= 4 ? sentences.slice(1) : sentences;
  const pick = (idx: number): string =>
    (body[Math.min(idx, body.length - 1)] ?? cleaned).slice(0, 180);

  return [pick(0), pick(1), pick(2), pick(3)];
}

const TRAILING_CONNECTORS = new Set([
  'a', 'an', 'and', 'as', 'at', 'by', 'for', 'from', 'in', 'into', 'of', 'on', 'or', 'that', 'the',
  'to', 'with', 'và', 'của', 'cho', 'với', 'trong', 'để',
]);

export function extractShortCaptionHook(text: string, maxWords = 6): string {
  const cleaned = text
    .replace(/[#*_`]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return '';
  const firstClause = cleaned.split(/[—–;:|]/)[0]?.trim() || cleaned;
  const words = firstClause.split(' ').filter(Boolean);
  const sliced = words.length <= maxWords ? words : words.slice(0, maxWords);
  while (
    sliced.length > 2 &&
    TRAILING_CONNECTORS.has(sliced[sliced.length - 1]!.replace(/[.,!?]+$/, '').toLowerCase())
  ) {
    sliced.pop();
  }
  return sliced.join(' ').replace(/[,;:\-]+$/, '').trim();
}

function extractDomainLabel(productUrl?: string, trackedUrl?: string): string {
  for (const raw of [productUrl, trackedUrl]) {
    if (!raw) continue;
    try {
      return new URL(raw).hostname.replace(/^www\./i, '');
    } catch {
      // try next candidate
    }
  }
  return 'partner.saas';
}

function formatShortTrackingLabel(
  trackedUrl?: string,
  productName = 'Partner SaaS',
  vanityCoupon?: string | null,
  locale: 'en' | 'vi' = 'en',
): string {
  const sanitized = sanitizeCommercialNarrationAndCta({
    rawScript: trackedUrl ?? '',
    productName,
    vanityCoupon: vanityCoupon ?? null,
    locale,
  });
  return sanitized.visualToastSubline;
}

function buildDemoOrShowcaseBeat(params: {
  harvestedDemoVideoUrl?: string;
  realUiImageUrl?: string;
  productName: string;
  proofHeadline: string;
  cardFields: Record<string, string | undefined>;
}): SunTzuVisualBeat {
  const { harvestedDemoVideoUrl, realUiImageUrl, productName, proofHeadline, cardFields } = params;
  if (harvestedDemoVideoUrl) {
    return {
      beatIndex: 2,
      role: 'saas_demo_showcase',
      kind: 'demo_video',
      animateInMotionPro: false,
      targetDurationSec: 4.0,
      directVideoUrl: harvestedDemoVideoUrl,
      prompt: `Live SaaS product micro-demo for ${productName}.`,
      captionLine: extractShortCaptionHook(proofHeadline, 6),
      cardFields,
    };
  }
  return {
    beatIndex: 2,
    role: 'saas_demo_showcase',
    kind: 'ai_visual',
    animateInMotionPro: true,
    targetDurationSec: 4.0,
    ...(realUiImageUrl ? { realUiImageUrl } : {}),
    prompt: buildDiverseDaylightDocumentaryBrollPrompt({
      productName,
      actionSummary: `smooth SaaS product workflow showcase highlighting ${proofHeadline}`,
      beatIndex: 1,
    }),
    captionLine: extractShortCaptionHook(proofHeadline, 6),
    cardFields,
  };
}

function resolveCtaCopy(
  couponCode: string,
  trackingLabel: string,
  locale?: 'en' | 'vi',
): { ctaCaption: string; ctaCardSubtitle: string } {
  const isVi = locale === 'vi';
  if (couponCode) {
    return {
      ctaCaption: `${isVi ? 'Mã ưu đãi' : 'Code'}: ${couponCode} • ${trackingLabel}`,
      ctaCardSubtitle: isVi
        ? `Link & mã ${couponCode} ghim ở bình luận đầu`
        : `Link & code ${couponCode} pinned in first comment`,
    };
  }
  return {
    ctaCaption: isVi ? 'Link ở bình luận đầu & bio' : 'Link in first comment & bio',
    ctaCardSubtitle: isVi
      ? 'Link đối tác ghim ở bình luận đầu & bio'
      : 'Partner link pinned in first comment & bio',
  };
}

function resolveSecondaryRealUiImageUrl(params: {
  harvestedDemoVideoUrl?: string;
  beat2RealUiImageUrl?: string;
  safeLiveShot?: string;
  safeFeatureImages: readonly string[];
  safeOgImage?: string;
}): string | undefined {
  const { harvestedDemoVideoUrl, beat2RealUiImageUrl, safeLiveShot, safeFeatureImages, safeOgImage } =
    params;
  const candidates = [
    ...(safeLiveShot ? [safeLiveShot] : []),
    ...safeFeatureImages,
    ...(safeOgImage ? [safeOgImage] : []),
  ];
  if (harvestedDemoVideoUrl) {
    return candidates[0];
  }
  if (!beat2RealUiImageUrl) {
    return undefined;
  }
  return candidates.find((url) => url !== beat2RealUiImageUrl);
}

function toSafeTrimmedUrl(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  return trimmed && isSafePublicHttpsUrl(trimmed) ? trimmed : undefined;
}

const LOGO_ONLY_URL_PATH_RE =
  /(?:^|\/)(?:logo|icon|favicon|apple-touch-icon|brand|mark)(?:[-_.]|$)|[-_](?:logo|favicon|apple-touch-icon)(?:[-_.]|$)/i;

export function isLikelyLogoOnlyUrl(rawUrl: string): boolean {
  try {
    return LOGO_ONLY_URL_PATH_RE.test(new URL(rawUrl).pathname);
  } catch {
    return false;
  }
}

function resolveProofCardMediaUrls(
  proofCard: ScriptProofCard | null | undefined,
  brollMode: SunTzuBrollMode,
): {
  realUiImageUrl?: string;
  primaryVisualUrl?: string;
  harvestedDemoVideoUrl?: string;
  secondaryRealUiUrl?: string;
} {
  const safeLiveShot = toSafeTrimmedUrl(proofCard?.liveScreenshotUrl);
  const safeFeatureImages = Array.isArray(proofCard?.featureImageUrls)
    ? proofCard.featureImageUrls
        .map((u) => toSafeTrimmedUrl(u))
        .filter((u): u is string => Boolean(u))
    : [];
  const realUiImageUrl = safeLiveShot ?? safeFeatureImages[0];
  const safeOgImage = toSafeTrimmedUrl(proofCard?.ogImageUrl);
  const usableOgImage =
    safeOgImage && !isLikelyLogoOnlyUrl(safeOgImage) ? safeOgImage : undefined;
  const harvestedDemoVideoUrl = Array.isArray(proofCard?.demoVideoUrls)
    ? proofCard.demoVideoUrls.map((u) => toSafeTrimmedUrl(u)).find((u) => Boolean(u))
    : undefined;
  const secondaryRealUiUrl =
    brollMode === 'motion_pro_i2v'
      ? resolveSecondaryRealUiImageUrl({
          harvestedDemoVideoUrl,
          beat2RealUiImageUrl: realUiImageUrl,
          safeLiveShot,
          safeFeatureImages,
          safeOgImage: usableOgImage,
        })
      : undefined;
  return {
    realUiImageUrl,
    primaryVisualUrl: realUiImageUrl ?? usableOgImage,
    harvestedDemoVideoUrl,
    secondaryRealUiUrl,
  };
}

const VIETNAMESE_DIACRITIC_RE =
  /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;

export function isLikelyRawEnglishCopy(text: string): boolean {
  const trimmed = text.normalize('NFC').trim();
  if (!trimmed) return false;
  if (VIETNAMESE_DIACRITIC_RE.test(trimmed)) return false;
  const asciiWords = trimmed.match(/[A-Za-z]{3,}/g) ?? [];
  return asciiWords.length >= 3;
}

function sanitizeProofPrice(
  rawPrice: string | undefined,
  couponCode: string,
  locale: 'en' | 'vi',
): string {
  const trimmed = rawPrice?.trim() ?? '';
  const isBogusPrice =
    !trimmed ||
    /^\$\s*[01](?:\.00?)?$/i.test(trimmed) ||
    /\$\s?\d+(?:\.\d+)?\s*[BMK]\b/i.test(trimmed) ||
    /\$\s?\d+(?:\.\d+)?\s*(?:billion|million|thousand)\b/i.test(trimmed);
  if (!isBogusPrice) {
    return trimmed;
  }
  if (couponCode) {
    return locale === 'vi' ? `Ưu đãi mã ${couponCode}` : `Partner code ${couponCode}`;
  }
  return locale === 'vi' ? 'Dùng thử ưu đãi đối tác' : 'Partner trial available';
}

function computeSpokenTextWeight(text: string): number {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(2, words);
}

function resolveStructuredProofCopy(params: {
  rawBullet0?: string;
  rawBullet1?: string;
  productName: string;
  couponCode: string;
  locale: 'en' | 'vi';
}): { proofHeadline: string; proofMetric: string } {
  const { rawBullet0, rawBullet1, productName, couponCode, locale } = params;
  if (locale === 'vi') {
    const proofHeadline =
      rawBullet0 && !isLikelyRawEnglishCopy(rawBullet0)
        ? rawBullet0
        : `Quy trình ${productName} tự động tinh gọn`;
    const proofMetric =
      rawBullet1 && !isLikelyRawEnglishCopy(rawBullet1)
        ? rawBullet1
        : couponCode
          ? `Nhập mã ${couponCode} tại bình luận đầu`
          : 'Tối ưu thời gian & chi phí vận hành';
    return { proofHeadline, proofMetric };
  }
  return {
    proofHeadline: rawBullet0 || `Verified ${productName} workflow`,
    proofMetric:
      rawBullet1 ||
      (couponCode ? `Use code ${couponCode} in first comment` : 'Instant creator automation'),
  };
}

function buildStandard4BeatSequence(params: {
  painBeat: SunTzuVisualBeat;
  solutionBeat: SunTzuVisualBeat;
  uiShowcaseCardFields?: Record<string, string | undefined>;
  proofCardFields: Record<string, string | undefined>;
  ctaCardFields: Record<string, string | undefined>;
  proofHeadline: string;
  proofMetric: string;
  ctaCaption: string;
  proofWeight: number;
  ctaWeight: number;
  antiTextStyleGuide: string;
}): SunTzuVisualBeat[] {
  const {
    painBeat,
    solutionBeat,
    uiShowcaseCardFields,
    proofCardFields,
    ctaCardFields,
    proofHeadline,
    proofMetric,
    ctaCaption,
    proofWeight,
    ctaWeight,
    antiTextStyleGuide,
  } = params;

  const ctaBeat = (beatIndex: 4 | 5): SunTzuVisualBeat => ({
    beatIndex,
    role: 'cta_coupon_card',
    kind: 'data_card',
    animateInMotionPro: false,
    targetDurationSec: 3.5,
    spokenTextWeight: ctaWeight,
    prompt: `Minimalist dark premium studio backdrop with glowing amber spotlight accent and clean composition. ${antiTextStyleGuide}.`,
    captionLine: extractShortCaptionHook(ctaCaption, 8),
    cardFields: ctaCardFields,
  });

  if (uiShowcaseCardFields) {
    return [
      painBeat,
      {
        beatIndex: 2,
        role: 'saas_demo_showcase',
        kind: 'data_card',
        animateInMotionPro: false,
        targetDurationSec: 3.4,
        spokenTextWeight: Math.max(2, Math.ceil(proofWeight / 2)),
        prompt: `Minimalist dark obsidian architectural studio texture with subtle indigo rim light. ${antiTextStyleGuide}.`,
        captionLine: extractShortCaptionHook(proofHeadline, 6),
        cardFields: { ...uiShowcaseCardFields, zoom: '1' },
      },
      {
        beatIndex: 3,
        role: 'proof_roi_card',
        kind: 'data_card',
        animateInMotionPro: false,
        targetDurationSec: 3.4,
        spokenTextWeight: Math.max(2, Math.floor(proofWeight / 2)),
        prompt: `Minimalist dark obsidian architectural studio texture with subtle indigo rim light. ${antiTextStyleGuide}.`,
        captionLine: extractShortCaptionHook(proofMetric, 6),
        cardFields: { ...uiShowcaseCardFields, zoom: '2' },
      },
      { ...solutionBeat, beatIndex: 4 },
      ctaBeat(5),
    ];
  }

  return [
    painBeat,
    {
      beatIndex: 2,
      role: 'proof_roi_card',
      kind: 'data_card',
      animateInMotionPro: false,
      targetDurationSec: 4.0,
      spokenTextWeight: proofWeight,
      prompt: `Minimalist dark obsidian architectural studio texture with subtle indigo rim light. ${antiTextStyleGuide}.`,
      captionLine: extractShortCaptionHook(proofHeadline, 6),
      cardFields: proofCardFields,
    },
    solutionBeat,
    ctaBeat(4),
  ];
}

export function planSunTzu4BeatBroll(input: SunTzuBrollPlanInput): SunTzu4BeatPlan {
  const brollMode: SunTzuBrollMode = input.brollMode ?? 'standard_4beat';
  const productName = input.productName?.trim() || 'Partner SaaS';
  const nicheLabel = input.niche === 'crypto_global' ? 'Crypto Trading' : 'B2B SaaS';
  const [painText, proofText, solutionText, ctaText] = splitScriptIntoFourSegments(input.scriptBody);

  const couponCode = input.vanityCoupon?.trim() || '';
  const locale: 'en' | 'vi' = input.locale === 'vi' ? 'vi' : 'en';
  const { proofHeadline, proofMetric } = resolveStructuredProofCopy({
    rawBullet0: input.proofCard?.proofBullets?.[0]?.trim(),
    rawBullet1: input.proofCard?.proofBullets?.[1]?.trim(),
    productName,
    couponCode,
    locale,
  });
  const proofPrice = sanitizeProofPrice(input.proofCard?.pricingTier, couponCode, locale);

  const trackingLabel = formatShortTrackingLabel(input.trackedUrl, productName, couponCode || null, locale);
  const { ctaCaption, ctaCardSubtitle } = resolveCtaCopy(couponCode, trackingLabel, locale);

  const aspectRatio: '9:16' | '16:9' = input.aspectRatio === '16:9' ? '16:9' : '9:16';
  const aspectCardField = aspectRatio === '16:9' ? { aspectRatio: '16:9' as const } : {};
  const antiTextStyleGuide =
    aspectRatio === '16:9'
      ? 'Horizontal 16:9 widescreen cinematic 4K studio photography, moody dark slate background with warm amber and subtle indigo rim lighting, shallow depth of field, strictly NO human face, NO portrait, strictly no computer screens facing camera, no UI text, no letters, no numbers, no charts, no typography'
      : 'Vertical 9:16 cinematic 4K studio photography, moody dark slate background with warm amber and subtle indigo rim lighting, shallow depth of field, strictly NO human face, NO portrait, strictly no computer screens facing camera, no UI text, no letters, no numbers, no charts, no typography';

  const {
    realUiImageUrl,
    primaryVisualUrl,
    harvestedDemoVideoUrl,
    secondaryRealUiUrl,
  } = resolveProofCardMediaUrls(input.proofCard, brollMode);

  const safeCreatorAvatarUrl = toSafeTrimmedUrl(input.creatorAvatarUrl);

  const uiShowcaseCardFields: Record<string, string | undefined> | undefined =
    primaryVisualUrl || safeCreatorAvatarUrl
      ? {
          type: 'ui_showcase',
          title: productName,
          domain: extractDomainLabel(input.productUrl, input.trackedUrl),
          ogImage: primaryVisualUrl,
          avatar: safeCreatorAvatarUrl,
          feature1: extractShortCaptionHook(proofHeadline, 10),
          feature2: extractShortCaptionHook(proofMetric, 10),
          price: proofPrice,
          zoom: '1',
          locale,
          ...aspectCardField,
        }
      : undefined;

  const proofCardFields: Record<string, string | undefined> = {
    type: 'proof',
    title: productName,
    category: nicheLabel,
    metric1: proofHeadline,
    metric2: proofMetric,
    metric3: proofPrice,
    caption: extractShortCaptionHook(proofText, 6),
    locale,
    ...aspectCardField,
  };

  const ctaCardFields: Record<string, string | undefined> = {
    type: 'cta',
    title: productName,
    coupon: couponCode || undefined,
    link: trackingLabel,
    caption: ctaCardSubtitle,
    disclosure: input.disclosureText?.slice(0, 80) || '#ad • Affiliate Partner',
    avatar: safeCreatorAvatarUrl,
    locale,
    ...aspectCardField,
  };

  const painWeight = computeSpokenTextWeight(painText);
  const proofWeight = computeSpokenTextWeight(proofText);
  const solutionWeight = computeSpokenTextWeight(solutionText);
  const ctaWeight = computeSpokenTextWeight(ctaText || ctaCaption);

  const painBeat: SunTzuVisualBeat = {
    beatIndex: 1,
    role: 'pain_agitation',
    kind: 'ai_visual',
    animateInMotionPro: true,
    targetDurationSec: 3.8,
    spokenTextWeight: painWeight,
    prompt: buildDiverseDaylightDocumentaryBrollPrompt({
      productName,
      actionSummary: `manual workflow friction and everyday desk clutter: ${painText}`,
      beatIndex: 0,
    }),
    captionLine: extractShortCaptionHook(painText, 6),
  };

  const solutionBeat: SunTzuVisualBeat = {
    beatIndex: 3,
    role: 'workflow_solution',
    kind: 'ai_visual',
    animateInMotionPro: true,
    targetDurationSec: 3.8,
    spokenTextWeight: solutionWeight,
    ...(secondaryRealUiUrl ? { realUiImageUrl: secondaryRealUiUrl } : {}),
    prompt: buildDiverseDaylightDocumentaryBrollPrompt({
      productName,
      actionSummary: `streamlined automated creator workflow in daylight workspace: ${solutionText}`,
      beatIndex: 2,
    }),
    captionLine: extractShortCaptionHook(solutionText, 6),
  };

  const beats: SunTzuVisualBeat[] =
    brollMode === 'motion_pro_i2v'
      ? [
          painBeat,
          {
            ...buildDemoOrShowcaseBeat({
              harvestedDemoVideoUrl,
              realUiImageUrl,
              productName,
              proofHeadline,
              cardFields: uiShowcaseCardFields ?? proofCardFields,
            }),
            spokenTextWeight: proofWeight,
          },
          solutionBeat,
          {
            beatIndex: 4,
            role: 'proof_roi_card',
            kind: 'ai_visual',
            animateInMotionPro: true,
            targetDurationSec: 3.2,
            spokenTextWeight: proofWeight,
            prompt: buildDiverseDaylightDocumentaryBrollPrompt({
              productName,
              actionSummary: `verified daylight creator studio results executing ${proofMetric}`,
              beatIndex: 3,
            }),
            captionLine: extractShortCaptionHook(proofMetric, 6),
            cardFields: proofCardFields,
          },
          {
            beatIndex: 5,
            role: 'cta_coupon_card',
            kind: 'data_card',
            animateInMotionPro: false,
            targetDurationSec: 3.5,
            spokenTextWeight: ctaWeight,
            prompt: buildDiverseDaylightDocumentaryBrollPrompt({
              productName,
              actionSummary: 'sunlit co-working desk closing shot ready for partner trial launch',
              beatIndex: 4,
            }),
            captionLine: extractShortCaptionHook(ctaCaption, 8),
            cardFields: ctaCardFields,
          },
        ]
      : buildStandard4BeatSequence({
          painBeat,
          solutionBeat,
          uiShowcaseCardFields,
          proofCardFields,
          ctaCardFields,
          proofHeadline,
          proofMetric,
          ctaCaption,
          proofWeight,
          ctaWeight,
          antiTextStyleGuide,
        });

  return {
    brollMode,
    beats,
    captionLines: beats.map((b) => b.captionLine),
  };
}
