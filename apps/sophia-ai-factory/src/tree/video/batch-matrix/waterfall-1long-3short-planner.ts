/**
 * Pure 1-Long (16:9 YouTube Pillar) + 3-Short (9:16 Viral Hook Shorts)
 * Conversion Waterfall Pack Planner.
 *
 * Deterministically plans 4 complementary affiliate videos with distinct
 * attribution `sub_id`s, niche-matched blueprints, transparent BYOK FAL_KEY
 * cost estimates (NO_FAKE_REVENUE = true), and YouTube Shorts -> Related Video
 * funnel cross-linking instructions.
 *
 * Pure tree-layer domain engine: zero DB, DOM, forest, or land imports.
 * @module tree/video/batch-matrix/waterfall-1long-3short-planner
 */

export type WaterfallNiche = 'saas_global' | 'crypto_global';
export type WaterfallBrollMode = 'auto_roi_tier' | 'standard_4beat' | 'motion_pro_i2v';
export type WaterfallSlotId =
  | 'pillar_16x9'
  | 'short_9x16_h1'
  | 'short_9x16_h2'
  | 'short_9x16_h3';
export type WaterfallSlotRole =
  | 'youtube_pillar_long'
  | 'viral_short_hook_1'
  | 'viral_short_hook_2'
  | 'viral_short_hook_3';

export interface WaterfallPackPlanInput {
  productName: string;
  productUrl: string;
  niche: WaterfallNiche;
  baseSubId?: string | null;
  vanityCoupon?: string | null;
  locale: 'vi' | 'en';
  brollMode?: WaterfallBrollMode;
}

export interface WaterfallSlotSpec {
  slotId: WaterfallSlotId;
  role: WaterfallSlotRole;
  aspectRatio: '16:9' | '9:16';
  blueprintId: string;
  subId: string;
  badge: string;
  title: string;
  funnelRoleNote: string;
}

export interface WaterfallPackPlan {
  locale: 'vi' | 'en';
  niche: WaterfallNiche;
  productName: string;
  productUrl: string;
  baseSubId: string;
  vanityCoupon: string | null;
  brollMode: WaterfallBrollMode;
  slots: readonly [WaterfallSlotSpec, WaterfallSlotSpec, WaterfallSlotSpec, WaterfallSlotSpec];
  estimatedPerSlotByokUsd: number;
  estimatedTotalByokUsd: number;
  costBasisLabel: string;
  relatedVideoCrossLinkGuide: string;
  readonly NO_FAKE_REVENUE: true;
}

const BLUEPRINTS_BY_NICHE: Record<
  WaterfallNiche,
  { readonly pain: string; readonly vs: string; readonly proof: string }
> = {
  saas_global: {
    pain: 'saas_problem_agitation_solution',
    vs: 'saas_tool_battle_vs',
    proof: 'saas_fast_listicle_top_tools',
  },
  crypto_global: {
    pain: 'crypto_fee_discount_signup_bonus',
    vs: 'crypto_trading_bot_copy_trading',
    proof: 'crypto_exchange_launchpool',
  },
};

/** Transparent per-slot BYOK FAL_KEY render cost in USD cents. */
const BYOK_SLOT_COST_CENTS: Record<WaterfallBrollMode, number> = {
  auto_roi_tier: 28,
  standard_4beat: 28,
  motion_pro_i2v: 75,
};

function sanitizeBaseSubId(raw: string | null | undefined, productName: string): string {
  const source = raw?.trim() ? raw : productName;
  const cleaned = source
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 36);
  return cleaned || 'waterfall';
}

function normalizeProductName(raw: string, locale: 'vi' | 'en'): string {
  const trimmed = raw.trim();
  return trimmed.length > 0 ? trimmed : locale === 'vi' ? 'Sản phẩm' : 'Product';
}

function normalizeCoupon(raw: string | null | undefined): string | null {
  const trimmed = raw?.trim();
  return trimmed ? trimmed.toUpperCase() : null;
}

function buildWaterfallSlots(params: {
  isVi: boolean;
  productName: string;
  cleanBase: string;
  couponSuffix: string;
  bp: { readonly pain: string; readonly vs: string; readonly proof: string };
}): readonly [WaterfallSlotSpec, WaterfallSlotSpec, WaterfallSlotSpec, WaterfallSlotSpec] {
  const { isVi, productName, cleanBase, couponSuffix, bp } = params;
  return [
    {
      slotId: 'pillar_16x9',
      role: 'youtube_pillar_long',
      aspectRatio: '16:9',
      blueprintId: bp.pain,
      subId: `${cleanBase}_long_16x9`,
      badge: isVi ? '1 DÀI · 16:9 YOUTUBE' : '1 LONG · 16:9 YOUTUBE',
      title: isVi
        ? `${productName} Review Sâu & Hướng Dẫn Thực Tế 16:9${couponSuffix}`
        : `${productName} Deep Review & Live Walkthrough 16:9${couponSuffix}`,
      funnelRoleNote: isVi
        ? 'Video trụ cột SEO 16:9 có link affiliate bấm được trong mô tả & làm đích "Video Liên Quan" (Related Video) cho 3 Short.'
        : 'SEO deep-review 16:9 pillar with clickable description affiliate link & YouTube Shorts "Related Video" destination.',
    },
    {
      slotId: 'short_9x16_h1',
      role: 'viral_short_hook_1',
      aspectRatio: '9:16',
      blueprintId: bp.pain,
      subId: `${cleanBase}_s1_pain`,
      badge: isVi ? 'SHORT #1 · 9:16 HOOK NỖI ĐAU' : 'SHORT #1 · 9:16 PAIN HOOK',
      title: isVi
        ? `${productName} — Hook #1: Khóa Nỗi Đau & Chi Phí Lãng Phí`
        : `${productName} — Hook #1: Pain & Cost Bottleneck`,
      funnelRoleNote: isVi
        ? 'Hook đầu phễu đánh thẳng nỗi đau/chi phí -> kéo người xem bấm "Video Liên Quan" về video 16:9 & bình luận ghim.'
        : 'Top-of-funnel pain/cost hook -> routes viewers to the 16:9 pillar via Related Video & pinned comment.',
    },
    {
      slotId: 'short_9x16_h2',
      role: 'viral_short_hook_2',
      aspectRatio: '9:16',
      blueprintId: bp.vs,
      subId: `${cleanBase}_s2_vs`,
      badge: isVi ? 'SHORT #2 · 9:16 SO SÁNH VS' : 'SHORT #2 · 9:16 VS HOOK',
      title: isVi
        ? `${productName} — Hook #2: So Sánh Trực Diện VS Công Cụ Cũ`
        : `${productName} — Hook #2: Direct VS Replacement Showdown`,
      funnelRoleNote: isVi
        ? 'Hook so sánh trực diện thay thế công cụ cũ -> kéo traffic ý định mua cao về video 16:9 & bình luận ghim.'
        : 'Direct VS replacement hook -> converts high-intent switchers into the 16:9 pillar & pinned comment.',
    },
    {
      slotId: 'short_9x16_h3',
      role: 'viral_short_hook_3',
      aspectRatio: '9:16',
      blueprintId: bp.proof,
      subId: `${cleanBase}_s3_proof`,
      badge: isVi ? 'SHORT #3 · 9:16 BẰNG CHỨNG ROI' : 'SHORT #3 · 9:16 ROI PROOF',
      title: isVi
        ? `${productName} — Hook #3: Bằng Chứng Số Đo & Stack Thực Chiến`
        : `${productName} — Hook #3: Hard Metric & Workflow Stack Proof`,
      funnelRoleNote: isVi
        ? 'Hook số đo thực tế & quy trình gọn -> chốt niềm tin và đẩy sang video 16:9 qua Related Video & link mô tả.'
        : 'Hard metric & workflow stack hook -> builds proof and funnels viewers into the 16:9 pillar & pinned comment.',
    },
  ];
}

export function buildWaterfall1Long3ShortPlan(
  input: WaterfallPackPlanInput,
): WaterfallPackPlan {
  const isVi = input.locale === 'vi';
  const productName = normalizeProductName(input.productName, input.locale);
  const cleanBase = sanitizeBaseSubId(input.baseSubId, productName);
  const vanityCoupon = normalizeCoupon(input.vanityCoupon);
  const brollMode: WaterfallBrollMode = input.brollMode ?? 'auto_roi_tier';
  const bp = BLUEPRINTS_BY_NICHE[input.niche];
  const couponSuffix = vanityCoupon
    ? isVi
      ? ` (mã ${vanityCoupon})`
      : ` (code ${vanityCoupon})`
    : '';

  const slots = buildWaterfallSlots({ isVi, productName, cleanBase, couponSuffix, bp });

  const perSlotCents = BYOK_SLOT_COST_CENTS[brollMode];
  const totalCents = perSlotCents * 4;

  return {
    locale: input.locale,
    niche: input.niche,
    productName,
    productUrl: input.productUrl.trim(),
    baseSubId: cleanBase,
    vanityCoupon,
    brollMode,
    slots,
    estimatedPerSlotByokUsd: perSlotCents / 100,
    estimatedTotalByokUsd: totalCents / 100,
    costBasisLabel: isVi
      ? 'Chi phí render BYOK FAL_KEY ước tính cho 4 video (không phải doanh thu)'
      : 'Estimated BYOK FAL_KEY render cost for 4 videos (not revenue)',
    relatedVideoCrossLinkGuide: isVi
      ? 'Mẹo chốt đơn YouTube 2026: Đăng video 1 Dài (16:9) trước kèm link affiliate trong mô tả, sau đó gắn video 16:9 đó vào mục "Video Liên Quan (Related Video)" của cả 3 Short 9:16 (H1/H2/H3) để gom toàn bộ traffic Shorts về 1 trang chốt đơn.'
      : 'YouTube Conversion Waterfall Tip: Publish the 1 Long (16:9) pillar first with your tracked affiliate link in the description, then attach it as the "Related Video" on all 3 Shorts (H1/H2/H3) to funnel Shorts traffic into clickable conversions.',
    NO_FAKE_REVENUE: true,
  };
}
