/**
 * Niche Script Synthesizer
 * Breaks down campaign storyboard plans into scene-by-scene script narrations.
 * Layer: tree/video/render (Domain Logic)
 * @module tree/video/render/niche-script-synthesizer
 */

import type { ScriptProofCard } from '@/seed/inngest/events/pipeline-autonomous-events';
import type { NicheVideoCampaignPlan } from '@/tree/video/blueprints/niche-video-service';
import type { CalculatedStoryboardScene } from '@/tree/video/prompts/storyboard-generator';
import { normalizeVanityCouponCode } from '@/tree/video/commercial-spine/commercial-script-cta-sanitizer';
import {
  countAsciiEnglishWords,
  isTextCompatibleWithLocale,
} from '@/tree/video/ugc-authenticity/locale-language-purity';
import {
  buildNaturalSceneNarration,
  pickNaturalUgcTemplate,
} from '@/tree/video/ugc-authenticity/ugc-natural-templates';

export type { ScriptProofCard };
export { isTextCompatibleWithLocale };

export type SceneRole = 'hook' | 'agitation' | 'solution' | 'cta';

export interface SynthesizedSceneScript {
  sceneId: string;
  order: number;
  role: SceneRole;
  durationSec: number;
  narrationText: string;
  visualPrompt: string;
  onScreenText?: string;
}

export interface SynthesizedCampaignScript {
  planId: string;
  productName: string;
  totalDurationSec: number;
  scenes: SynthesizedSceneScript[];
  fullNarration: string;
}

function resolveSceneRole(idx: number, total: number, name?: string): SceneRole {
  const nameLower = name?.toLowerCase() || '';
  if (idx === 0 || nameLower.includes('hook')) return 'hook';
  if (idx === 1 || nameLower.includes('agitation') || nameLower.includes('chaos')) return 'agitation';
  if (idx === total - 1 || nameLower.includes('cta') || nameLower.includes('end-card')) return 'cta';
  return 'solution';
}

interface SceneRoleContent {
  narration: string;
  visual: string;
  overlay: string;
}

type SceneContentBuilder = (
  isEn: boolean,
  productName: string,
  scene: CalculatedStoryboardScene,
) => SceneRoleContent;

const SCENE_CONTENT_BUILDERS: Record<SceneRole, SceneContentBuilder> = {
  hook: (isEn, productName, scene) => ({
    narration: isEn
      ? `I tested a dozen AI tools this month — only ${productName} stayed.`
      : `Mình đã test cả chục công cụ tháng này — chỉ giữ lại ${productName}.`,
    visual: scene.visualPrompt
      ? `${scene.visualPrompt}, vertical 9:16, high contrast`
      : `High-energy vertical 9:16 creator studio close-up introducing ${productName}, cinematic lighting`,
    overlay: scene.overlayText || (isEn ? 'ONLY ONE SURVIVED' : 'CHỈ GIỮ LẠI ĐÚNG 1 TOOL'),
  }),
  agitation: (isEn, _productName, scene) => ({
    narration: isEn
      ? `Juggling five messy tabs used to drain hours every week.`
      : `Mở năm bảy tab làm thủ công từng ngốn hàng giờ mỗi tuần.`,
    visual: scene.visualPrompt
      ? `${scene.visualPrompt}, vertical 9:16`
      : `Focused founder rubbing temples at moody dark studio desk, warm rim lighting, 9:16 vertical`,
    overlay: scene.overlayText || (isEn ? 'Manual work drains hours' : 'Làm thủ công quá tốn giờ'),
  }),
  solution: (isEn, productName, scene) => ({
    // Never inject internal scene.name metadata into spoken narration.
    narration: isEn
      ? `${productName} turns that whole process into one clean workflow.`
      : `${productName} gom gọn toàn bộ quy trình đó vào một luồng duy nhất.`,
    visual: scene.visualPrompt
      ? `${scene.visualPrompt}, vertical 9:16`
      : `Energetic creator studio transformation shot, crisp warm studio light, 9:16 vertical`,
    overlay: scene.overlayText || (isEn ? 'Clean One-Step Flow' : 'Một Luồng Gọn Nhẹ'),
  }),
  cta: (isEn, productName, scene) => ({
    // No unsourced bonus/discount claims: point to partner link with explicit commission disclosure.
    narration: isEn
      ? `I pinned the ${productName} partner link in the first comment and bio — I may earn a commission, #ad.`
      : `Mình đã ghim link đối tác ${productName} ở bình luận đầu và bio — mình có thể nhận hoa hồng, #ad.`,
    visual: scene.visualPrompt
      ? `${scene.visualPrompt}, vertical 9:16`
      : `Clean creator outro card with partner link and affiliate disclosure, 9:16`,
    overlay: scene.overlayText || (isEn ? 'LINK IN BIO & FIRST COMMENT' : 'LINK Ở BIO & BÌNH LUẬN ĐẦU'),
  }),
};

function getSceneContentByRole(
  role: SceneRole,
  isEn: boolean,
  productName: string,
  scene: CalculatedStoryboardScene,
): SceneRoleContent {
  return SCENE_CONTENT_BUILDERS[role](isEn, productName, scene);
}

export interface SynthesizeScriptOptions {
  readonly persona?: {
    readonly displayName?: string;
    readonly contrarianThesis?: string;
  };
  readonly hybridFormat?: boolean;
  readonly winningHook?: string;
  readonly proofCardSteps?: readonly string[];
  readonly proofCard?: ScriptProofCard;
  readonly vanityCoupon?: string | null;
  /** Rotate across 8 natural spoken UGC templates (EN/VI), avoiding AI clichés. */
  readonly deAiNaturalCadence?: boolean;
  /** Alias for `deAiNaturalCadence`. */
  readonly naturalCreatorVariant?: boolean;
  /** Omit spoken `"commission possible, #ad"` from CTA narration. */
  readonly cleanSpokenCta?: boolean;
}

function trimProofPhrase(text: string, maxWords = 8): string {
  const words = text.replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
  return words.length <= maxWords ? words.join(' ') : words.slice(0, maxWords).join(' ');
}

function buildSolutionNarration(params: {
  baseNarration: string;
  isEn: boolean;
  productName: string;
  solutionIdx: number;
  proofSteps: readonly string[];
  proofPricingTier?: string;
}): string {
  const { baseNarration, isEn, productName, solutionIdx, proofSteps, proofPricingTier } = params;
  const rawStep = proofSteps[solutionIdx % proofSteps.length];
  const stepText = rawStep ? trimProofPhrase(rawStep, 8) : undefined;
  if (!stepText) {
    return solutionIdx === 0
      ? baseNarration
      : isEn
        ? `Every step runs smoothly without extra busywork.`
        : `Mọi bước chạy đều tay mà không cần thao tác lặp.`;
  }
  if (solutionIdx === 0 && proofPricingTier) {
    return isEn
      ? `${productName} stands out: ${stepText} (${proofPricingTier}).`
      : `${productName} nổi bật ở điểm này: ${stepText} (${proofPricingTier}).`;
  }
  return isEn ? `Even better, ${stepText}.` : `Hay hơn nữa, ${stepText}.`;
}

function buildCtaNarration(
  isEn: boolean,
  productName: string,
  vanityCoupon?: string | null,
  cleanSpokenCta?: boolean,
): string {
  const coupon = vanityCoupon?.trim();
  if (cleanSpokenCta) {
    if (coupon) {
      return isEn
        ? `I pinned the ${productName} link and code ${coupon} in the first comment and bio.`
        : `Mình ghim link ${productName} kèm mã ${coupon} ngay ở bình luận đầu và bio nha.`;
    }
    return isEn
      ? `I pinned the ${productName} link in the first comment and bio if you want to check it out.`
      : `Mình ghim link ${productName} ngay ở bình luận đầu và bio để bạn xem thử nhé.`;
  }
  if (coupon) {
    return isEn
      ? `I pinned the ${productName} link and code ${coupon} in comment one — commission possible, #ad.`
      : `Mình đã ghim link ${productName} và mã ${coupon} ở bình luận đầu — có thể nhận hoa hồng, #ad.`;
  }
  return isEn
    ? `I pinned the ${productName} partner link in comment one — commission possible, #ad.`
    : `Mình đã ghim link đối tác ${productName} ở bình luận đầu — có thể nhận hoa hồng, #ad.`;
}

interface SceneNarrationContext {
  role: SceneRole;
  baseNarration: string;
  isEn: boolean;
  productName: string;
  solutionIdx: number;
  customHook?: string;
  proofSteps: readonly string[];
  proofPricingTier?: string;
  vanityCoupon?: string | null;
  cleanSpokenCta: boolean;
  naturalTemplate: ReturnType<typeof pickNaturalUgcTemplate> | null;
}

function resolveSceneNarration(ctx: SceneNarrationContext): string {
  if (ctx.role === 'hook' && ctx.customHook) return ctx.customHook;

  if (ctx.naturalTemplate) {
    if (ctx.role === 'cta' && !ctx.cleanSpokenCta) {
      return buildCtaNarration(ctx.isEn, ctx.productName, ctx.vanityCoupon, false);
    }
    const rawStep = ctx.role === 'solution' ? ctx.proofSteps[ctx.solutionIdx % ctx.proofSteps.length] : undefined;
    return buildNaturalSceneNarration({
      role: ctx.role,
      template: ctx.naturalTemplate,
      productName: ctx.productName,
      proofStep: rawStep ? trimProofPhrase(rawStep, 10) : undefined,
      pricingTier: ctx.solutionIdx === 0 ? ctx.proofPricingTier : undefined,
      vanityCoupon: ctx.vanityCoupon,
    });
  }

  if (ctx.role === 'solution') {
    return buildSolutionNarration({
      baseNarration: ctx.baseNarration,
      isEn: ctx.isEn,
      productName: ctx.productName,
      solutionIdx: ctx.solutionIdx,
      proofSteps: ctx.proofSteps,
      proofPricingTier: ctx.proofPricingTier,
    });
  }
  if (ctx.role === 'cta') {
    return buildCtaNarration(ctx.isEn, ctx.productName, ctx.vanityCoupon, ctx.cleanSpokenCta);
  }
  return ctx.baseNarration;
}

export function synthesizeNicheScript(
  plan: NicheVideoCampaignPlan,
  explicitLocale?: 'en' | 'vi',
  options?: SynthesizeScriptOptions,
): SynthesizedCampaignScript {
  const { planId, storyboard, prompts } = plan;
  const locale = explicitLocale ?? plan.locale ?? (prompts.systemPrompt.includes('Vietnamese') ? 'vi' : 'en');
  const isEn = locale === 'en';
  const total = storyboard.scenes.length;
  const allowedLocaleTokens = [
    plan.productName,
    normalizeVanityCouponCode(options?.vanityCoupon),
  ].filter(Boolean);
  const hookCandidates = [
    options?.winningHook?.trim(),
    options?.persona?.contrarianThesis?.trim(),
  ].filter((candidate): candidate is string => Boolean(candidate));
  const customHook = hookCandidates.find(
    (candidate) => isEn || isTextCompatibleWithLocale(candidate, locale, allowedLocaleTokens),
  );
  const rawProofSteps = options?.proofCardSteps?.length
    ? options.proofCardSteps
    : (options?.proofCard?.proofBullets ?? []);
  const proofSteps = rawProofSteps
    .map((s) => s.trim())
    .filter(
      (s) =>
        s.length > 0 &&
        (isEn || isTextCompatibleWithLocale(s, locale, allowedLocaleTokens)),
    );
  const rawPricingTier = options?.proofCard?.pricingTier?.trim();
  const proofPricingTier =
    rawPricingTier &&
    (isEn || countAsciiEnglishWords(rawPricingTier, allowedLocaleTokens) <= 3)
      ? rawPricingTier
      : undefined;
  const useNatural = options?.deAiNaturalCadence === true || options?.naturalCreatorVariant === true;
  const cleanSpokenCta = options?.cleanSpokenCta === true;
  const naturalTemplate = useNatural ? pickNaturalUgcTemplate(`${plan.productName}:${locale}`, locale) : null;
  let solutionIdx = 0;

  const synthesizedScenes: SynthesizedSceneScript[] = storyboard.scenes.map((scene, idx) => {
    const role = resolveSceneRole(idx, total, scene.name);
    const content = getSceneContentByRole(role, isEn, plan.productName, scene);
    const narrationText = resolveSceneNarration({
      role,
      baseNarration: content.narration,
      isEn,
      productName: plan.productName,
      solutionIdx,
      customHook,
      proofSteps,
      proofPricingTier,
      vanityCoupon: options?.vanityCoupon,
      cleanSpokenCta,
      naturalTemplate,
    });
    if (role === 'solution') solutionIdx++;

    return {
      sceneId: `scn_${idx + 1}`,
      order: idx + 1,
      role,
      durationSec: Math.round((scene.durationMs || 0) / 1000),
      narrationText,
      visualPrompt: options?.hybridFormat && role === 'solution'
        ? `${content.visual}, SaaS UI screen capture B-roll with PiP avatar`
        : content.visual,
      onScreenText: content.overlay,
    };
  });

  return {
    planId,
    productName: plan.productName,
    totalDurationSec: storyboard.totalDurationMs / 1000,
    scenes: synthesizedScenes,
    fullNarration: synthesizedScenes.map((s) => s.narrationText).join(' '),
  };
}
