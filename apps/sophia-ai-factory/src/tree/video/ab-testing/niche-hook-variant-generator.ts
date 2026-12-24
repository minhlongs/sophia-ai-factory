/**
 * Niche Hook Variant Generator
 *
 * Synthesizes diverse psychological hook angles for A/B testing short videos.
 *
 * Layer: tree/video/ab-testing (Domain Reusable Logic)
 * @module tree/video/ab-testing/niche-hook-variant-generator
 */

import type { NicheVideoCampaignPlan } from '@/tree/video/blueprints/niche-video-service';
import type { HookVariant, HookVariantPackage } from './hook-variant-types';

type HookPlanInput = NicheVideoCampaignPlan & {
  readonly vanityCoupon?: string | null;
  readonly commissionTerms?: string | null;
};

interface HookContentBuilderParams {
  productName: string;
  isEn: boolean;
  isCrypto: boolean;
  vanityCoupon?: string;
  commissionTerms?: string;
}

function buildCuriosityHook(params: HookContentBuilderParams): Omit<HookVariant, 'id'> {
  const { productName, isEn, isCrypto } = params;
  return {
    angle: 'curiosity_gap',
    headline: isEn ? 'Inside the Real Operator Stack' : 'Bên trong quy trình vận hành thực tế',
    narration: isEn
      ? `Why active ${isCrypto ? 'traders' : 'operators'} are replacing their manual spreadsheet stack with ${productName}—walkthrough of the exact trigger step.`
      : `Vì sao các ${isCrypto ? 'trader' : 'nhà vận hành'} đang thay thế bảng tính thủ công bằng ${productName}—mở trực tiếp bước thiết lập cốt lõi.`,
    visualPrompt: `Close-up documentary shot of real ${productName} workspace interface with highlighted workflow trigger, authentic studio lighting, 9:16 vertical 4k`,
    overlayText: isEn ? 'WORKFLOW TEARDOWN: STEP BY STEP' : 'MỔ XẺ QUY TRÌNH TỪNG BƯỚC',
    estimatedRetentionScore: 88,
  };
}

function buildLossAversionHook(params: HookContentBuilderParams): Omit<HookVariant, 'id'> {
  const { productName, isEn, isCrypto, vanityCoupon } = params;
  const couponCue = vanityCoupon
    ? isEn
      ? ` (code ${vanityCoupon})`
      : ` (mã ${vanityCoupon})`
    : '';

  if (isCrypto) {
    return {
      angle: 'loss_aversion',
      headline: isEn ? 'Audit Your Trading Fee Drag' : 'Kiểm toán phí giao dịch bị rò rỉ',
      narration: isEn
        ? `Losing basis points on maker-taker fees and manual order routing every session? See the exact fee breakdown with ${productName}${couponCue}.`
        : `Mất phí giao dịch và trượt giá vì đặt lệnh thủ công mỗi phiên? Xem bảng bóc tách chi phí thực tế với ${productName}${couponCue}.`,
      visualPrompt: `Split-screen trader desk comparing high maker-taker fee ledger against clean ${productName} execution dashboard, documentary 9:16 vertical 4k`,
      overlayText: isEn
        ? 'AUDIT: FEE DRAG -> DIRECT EXECUTION'
        : 'SO SÁNH: PHÍ RÒ RỈ -> KHỚP LỆNH CHUẨN',
      estimatedRetentionScore: 94,
    };
  }

  return {
    angle: 'loss_aversion',
    headline: isEn ? 'Audit Your Manual Stack Cost' : 'Kiểm toán chi phí làm thủ công',
    narration: isEn
      ? `Paying for 4 separate tools and spending 4 hours a day on manual work? Here is the exact cost breakdown of switching to ${productName}${couponCue}.`
      : `Trả tiền cho 4 công cụ rời rạc và tốn 4 giờ mỗi ngày làm thủ công? Xem bảng bóc tách chi phí thực tế khi chuyển sang ${productName}${couponCue}.`,
    visualPrompt: `Split-screen operator desk comparing messy multi-tab billing invoice against clean ${productName} dashboard, documentary 9:16 vertical 4k`,
    overlayText: isEn ? 'AUDIT: 4 TOOLS -> 1 WORKFLOW' : 'SO SÁNH: 4 CÔNG CỤ -> 1 LUỒNG',
    estimatedRetentionScore: 94,
  };
}

function buildShockingStatHook(params: HookContentBuilderParams): Omit<HookVariant, 'id'> {
  const { productName, isEn, vanityCoupon, commissionTerms } = params;
  const anchorEn = commissionTerms
    ? ` (${commissionTerms})`
    : vanityCoupon
      ? ` using code ${vanityCoupon}`
      : '';
  const anchorVi = commissionTerms
    ? ` (${commissionTerms})`
    : vanityCoupon
      ? ` với mã ${vanityCoupon}`
      : '';

  return {
    angle: 'shocking_stat',
    headline: isEn ? 'Before vs. After Turnaround Proof' : 'Bằng chứng tốc độ trước và sau',
    narration: isEn
      ? `Side-by-side benchmark: 4 hours of manual setup vs. 60 seconds inside ${productName}${anchorEn}—every timestamp verified on screen.`
      : `Đối chiếu trực tiếp: 4 giờ thiết lập thủ công so với 60 giây trong ${productName}${anchorVi}—kiểm chứng từng mốc thời gian trên màn hình.`,
    visualPrompt: `Clean side-by-side timer comparison graphic showing 04:00:00 manual checklist vs 00:01:00 automated output in ${productName}, 9:16 vertical`,
    overlayText: isEn ? 'BENCHMARK: 4H MANUAL VS 60S' : 'ĐỐI CHIẾU: 4 GIỜ VS 60 GIÂY',
    estimatedRetentionScore: 85,
  };
}

function buildInstantBenefitHook(params: HookContentBuilderParams): Omit<HookVariant, 'id'> {
  const { productName, isEn, commissionTerms } = params;
  const termsCue = commissionTerms ? `—${commissionTerms}` : '';

  return {
    angle: 'instant_benefit',
    headline: isEn ? '4 Hours Down to 60 Seconds' : 'Từ 4 giờ xuống còn 60 giây',
    narration: isEn
      ? `Watch the unedited screen recording: ${productName} compresses a 4-hour manual workflow into a 60-second run${termsCue}.`
      : `Xem bản quay màn hình thực tế: ${productName} nén quy trình thủ công 4 giờ xuống còn đúng 60 giây${termsCue}.`,
    visualPrompt: `Over-the-shoulder smartphone and laptop screen capture showing live stopwatch ticking from 00:00 to 00:60 inside ${productName}, crisp natural lighting, 9:16 vertical`,
    overlayText: isEn ? 'LIVE DEMO: 4H -> 60S' : 'DEMO THỰC TẾ: 4 GIỜ -> 60 GIÂY',
    estimatedRetentionScore: 91,
  };
}

export function generateHookVariants(
  plan: HookPlanInput,
  locale: 'en' | 'vi' = 'en',
): HookVariantPackage {
  const isCrypto = plan.blueprint.niche === 'crypto_global';
  const isEn = locale === 'en';
  const vanityCoupon = plan.vanityCoupon?.trim() || undefined;
  const commissionTerms = plan.commissionTerms?.trim() || undefined;
  const params: HookContentBuilderParams = {
    productName: plan.productName,
    isEn,
    isCrypto,
    vanityCoupon,
    commissionTerms,
  };

  const builders = [
    buildLossAversionHook,
    buildInstantBenefitHook,
    buildCuriosityHook,
    buildShockingStatHook,
  ];

  const variants: HookVariant[] = builders.map((builder, idx) => {
    const raw = builder(params);
    return {
      id: `hkv_${idx + 1}`,
      ...raw,
    };
  });

  // Pick the highest estimated retention score as recommended
  const recommended = variants.reduce((prev, curr) =>
    curr.estimatedRetentionScore > prev.estimatedRetentionScore ? curr : prev,
  );

  return {
    planId: plan.planId,
    productName: plan.productName,
    niche: isCrypto ? 'crypto_global' : 'saas_global',
    variants,
    recommendedVariantId: recommended.id,
    generatedAt: new Date().toISOString(),
  };
}
