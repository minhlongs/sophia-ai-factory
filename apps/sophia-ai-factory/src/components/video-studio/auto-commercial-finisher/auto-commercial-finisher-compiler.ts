/**
 * Cloud Artifact -> 4-Layer Commercial SophiaFlowProjectIR Compiler.
 *
 * Beat 1 (0..3.2s): Full-screen lip-synced KOL hook + top verified SaaS badge.
 * Beat 2-4 (3.2s..(duration - 3.4s)): Demo track (real video or real SaaS UI screenshots)
 *   + 3x 1.85x spring zooms + SFX + PiP/Split KOL.
 * Beat 5 ((duration - 3.4s)..duration): Full-screen CTA KOL return + caption-quiet CTA toast.
 *
 * @module components/video-studio/auto-commercial-finisher/auto-commercial-finisher-compiler
 */

import {
  compileDefault21sAffiliateFlowIR,
  parseSophiaFlowProjectIR,
  type FlowProductDemoSource,
  type SophiaFlowProjectIR,
} from '@/seed/video/flow-nle';
import {
  buildDemoCanvasSegments,
  buildExactTimedCaptionWords,
  buildSafeTimedCaptionWords,
  buildThreeCrispZoomKeyframes,
  isValidHttpUrl,
  resolveHttpsUrl,
  sanitizeCommercialCopy,
  type CommercialWordTiming,
} from './auto-commercial-copy-sanitizer';

export {
  buildExactTimedCaptionWords,
  buildSafeTimedCaptionWords,
  sanitizeCommercialCopy,
  type CommercialWordTiming,
} from './auto-commercial-copy-sanitizer';

export type AutoCommercialLayout = 'pip_bottom_right' | 'split_bottom_40';

export interface AutoCommercialFinisherInput {
  readonly runId: string;
  readonly cloudVideoUrl: string;
  readonly arollVideoUrl?: string;
  readonly demoVideoUrl?: string;
  readonly ctaArollVideoUrl?: string;
  readonly kolPortraitUrl?: string;
  readonly productName: string;
  readonly productDomain?: string;
  readonly vanityCoupon?: string | null;
  readonly pricingSignal?: string;
  readonly scriptText?: string;
  readonly wordTimings?: readonly CommercialWordTiming[];
  readonly realUiScreenshots?: readonly string[];
  readonly durationSec?: number;
  readonly preferredLayout?: AutoCommercialLayout;
  readonly locale: 'vi' | 'en';
}

const DEFAULT_KOL_PORTRAIT_HTTPS = 'https://aff.mekongmind.com/assets/kol-studio-default.jpg';
const DEFAULT_DURATION_MS = 21_500;
const HOOK_END_MS = 3_200;
const CTA_WINDOW_MS = 3_400;

export function compileCommercialMasterFlowIR(
  input: AutoCommercialFinisherInput,
): SophiaFlowProjectIR {
  const durationMs = Math.min(
    26_000,
    Math.max(18_000, Math.round((input.durationSec ?? DEFAULT_DURATION_MS / 1000) * 1000)),
  );
  const ctaStartMs = durationMs - CTA_WINDOW_MS;
  const layout: AutoCommercialLayout = input.preferredLayout ?? 'pip_bottom_right';
  const cleanProduct = (sanitizeCommercialCopy(input.productName) || 'SaaS Studio').slice(0, 96);
  const cleanCoupon = (sanitizeCommercialCopy(input.vanityCoupon ?? '') || 'SOPHIA30').slice(0, 48);
  const cleanPricing = (
    sanitizeCommercialCopy(input.pricingSignal ?? '') ||
    (input.locale === 'vi'
      ? 'Tiết kiệm 3x thời gian • Kết quả thực'
      : '3x Faster Workflow • Real Output')
  ).slice(0, 120);
  const cleanDomain = (sanitizeCommercialCopy(input.productDomain ?? '') || 'aff.mekongmind.com').slice(0, 160);

  const kolVideoUrl = isValidHttpUrl(input.arollVideoUrl)
    ? input.arollVideoUrl
    : input.cloudVideoUrl;
  const ctaKolVideoUrl = isValidHttpUrl(input.ctaArollVideoUrl)
    ? input.ctaArollVideoUrl
    : kolVideoUrl;
  const realScreenshots = (input.realUiScreenshots ?? []).filter((u): u is string => isValidHttpUrl(u));
  const demoVideoCandidate = isValidHttpUrl(input.demoVideoUrl)
    ? input.demoVideoUrl
    : realScreenshots.length === 0 && isValidHttpUrl(input.arollVideoUrl)
      ? input.cloudVideoUrl
      : undefined;

  const zoomKeyframes = buildThreeCrispZoomKeyframes(HOOK_END_MS, ctaStartMs);
  const productDemoSource: FlowProductDemoSource = demoVideoCandidate
    ? { kind: 'screen_video', videoUrl: demoVideoCandidate, focalClicks: zoomKeyframes }
    : {
        kind: 'interactive_steps',
        screenshots: realScreenshots,
        steps: [`${cleanProduct} Workspace`, 'Live 1-Click Automation', cleanPricing],
        domain: cleanDomain,
        productName: cleanProduct,
        pricingSignal: cleanPricing,
      };

  const defaultScript =
    input.locale === 'vi'
      ? `Xem ${cleanProduct} xử lý quy trình nhanh gấp 3 lần chỉ với một cú nhấp chuột.`
      : `Watch ${cleanProduct} automate this entire workflow 3x faster in one click.`;
  const exactCaptions = input.wordTimings?.length
    ? buildExactTimedCaptionWords(input.wordTimings, ctaStartMs, cleanCoupon)
    : [];
  const captionWords =
    exactCaptions.length > 0
      ? exactCaptions
      : buildSafeTimedCaptionWords(input.scriptText ?? defaultScript, ctaStartMs, cleanCoupon);

  const ctaHeadline =
    input.locale === 'vi'
      ? `Mã: ${cleanCoupon} • Link ở Bình luận ghim`
      : `Code: ${cleanCoupon} • Link in Pinned Comment`;
  const ctaSubline =
    input.locale === 'vi'
      ? 'Chạm link ghim bên dưới để dùng thử ngay'
      : 'Tap the pinned link below to start in 60 seconds';
  const roiSubline =
    input.locale === 'vi'
      ? 'Ghi hình trực tiếp trên sản phẩm thật'
      : 'Measured live on real dashboard';

  const baseIr = compileDefault21sAffiliateFlowIR({
    ingredients: {
      personaId: `auto-finisher-${input.runId.slice(0, 48)}`,
      kolPortraitHttpsUrl: resolveHttpsUrl(input.kolPortraitUrl, DEFAULT_KOL_PORTRAIT_HTTPS),
      productDemoSource,
    },
    kolVideoUrl,
    voiceoverUrl: kolVideoUrl,
    voiceoverDurationMs: durationMs,
    persistentTopBadge:
      input.locale === 'vi' ? `${cleanProduct} • Đã xác thực` : `${cleanProduct} • Verified Demo`,
    preferredLayout: layout,
    captionWords,
    roiHeadline: cleanPricing,
    roiSubline,
    couponCode: cleanCoupon,
    ctaHeadline,
    ctaSubline,
    handheldAuthenticity: { enabled: true },
  });

  const roiStartMs = Math.max(HOOK_END_MS + 1_000, ctaStartMs - 3_200);
  return parseSophiaFlowProjectIR({
    ...baseIr,
    handheldAuthenticity: { enabled: true },
    kolTrack: [
      { startMs: 0, endMs: HOOK_END_MS, mode: 'fullscreen', videoUrl: kolVideoUrl },
      { startMs: HOOK_END_MS, endMs: ctaStartMs, mode: layout, videoUrl: kolVideoUrl },
      { startMs: ctaStartMs, endMs: durationMs, mode: 'fullscreen', videoUrl: ctaKolVideoUrl },
    ],
    canvasTrack: [
      { startMs: 0, endMs: HOOK_END_MS, kind: 'kol_primary', mediaUrl: kolVideoUrl },
      ...buildDemoCanvasSegments(HOOK_END_MS, ctaStartMs, demoVideoCandidate, realScreenshots, zoomKeyframes),
      { startMs: ctaStartMs, endMs: durationMs, kind: 'kol_primary', mediaUrl: ctaKolVideoUrl },
    ],
    overlays: [
      {
        kind: 'roi_pricing_pill',
        startMs: roiStartMs,
        endMs: ctaStartMs,
        headline: cleanPricing,
        subline: roiSubline,
      },
      {
        kind: 'cta_coupon_toast',
        startMs: ctaStartMs,
        endMs: durationMs,
        headline: ctaHeadline,
        subline: ctaSubline,
        couponCode: cleanCoupon,
      },
    ],
  });
}
