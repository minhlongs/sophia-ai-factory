/**
 * Anti-AI-Slop Director Prompt Builder & Strict JSON Script Parser
 *
 * Layer: tree (imports seed + tree only)
 * @module tree/video/ugc-authenticity/llm-ugc-prompt-builder
 */

import {
  getGlobalVideoLanguageSpec,
  type GlobalVideoLocale,
} from '@/seed/i18n/global-video-languages';
import type { NicheVideoCampaignPlan } from '@/tree/video/blueprints/niche-video-service';
import type {
  SceneRole,
  SynthesizedCampaignScript,
  SynthesizedSceneScript,
  SynthesizeScriptOptions,
} from '@/tree/video/render/niche-script-synthesizer';
import {
  enforceExactSpokenCouponCode,
  normalizeVanityCouponCode,
  sanitizeCommercialNarrationAndCta,
} from '@/tree/video/commercial-spine/commercial-script-cta-sanitizer';
import { buildRtkLlmRequestBudget, RTK_LLM_DEFAULT_BUDGET } from '@/tree/video/fal-rtk';
import { isTextCompatibleWithLocale } from './locale-language-purity';
import { containsAiSlopCliche } from './ugc-natural-templates';

export const RTK_UGC_LLM_BUDGET = RTK_LLM_DEFAULT_BUDGET;

const VALID_ROLES: ReadonlySet<SceneRole> = new Set(['hook', 'agitation', 'solution', 'cta']);

export interface ParsedLlmScene {
  role: SceneRole;
  narrationText: string;
  onScreenText?: string;
}

export function buildAntiSlopDirectorSystemPrompt(locale: GlobalVideoLocale): string {
  const spec = getGlobalVideoLanguageSpec(locale);
  const langRule = spec.directorPromptRule;

  return buildRtkLlmRequestBudget(
    [
      'You are an anti-AI-slop 2026–2027 viral affiliate UGC script director.',
      langRule,
      'LANGUAGE PURITY: Every single scene MUST be 100% pure in the target locale. Never mix English sentences or raw scraped English website boilerplate into non-English scripts.',
      'STRICTLY FORBIDDEN clichés (instant reject): "tested a dozen AI tools", "juggling five messy tabs", "game-changer", "revolutionize", "streamlined workflow", "stands out", "delve", "unlock", "seamless", "Did you know that", "more ... than you think", "Bạn có tin không?", "hơn bạn nghĩ", "thực sự hữu ích", "cực kỳ ấn tượng", "không cần lo lắng".',
      'STRICTLY FORBIDDEN in spoken narrationText: "#ad", "Commission possible", "có thể nhận hoa hồng", any affiliate disclosure, or any raw URL (https://, http://, /api/track/).',
      'Target total spoken length: 52-68 words across 4 tight conversion beats (~19-23s zero-fluff viral rhythm):',
      '1) hook (0-3.2s, strictly <= 11 words): Sharp quantified cost/time contrast or counter-intuitive workflow proof (NEVER "Bạn có tin không?" / "Did you know?"). Start with [curious] or [skeptical].',
      '2) agitation (3.2-9.5s, 15-19 words): Direct visual callout to the live product screen ("Nhìn thẳng giao diện trên màn hình này..." / "Watch the live screen right above me...") + concrete capability.',
      '3) solution (9.5-16.0s, 15-18 words): Concrete time/money saved in real daily production with natural micro-pause (... or —).',
      '4) cta (16.0-21.0s, 11-15 words): Exact vanityCoupon verbatim character-for-character (NEVER alter digits or spelling!) + pinned first comment call-to-action.',
      'Return ONLY valid JSON with shape: {"scenes":[{"role":"hook"|"agitation"|"solution"|"cta","narrationText":"...","onScreenText":"..."}]}. No markdown fences, no commentary.',
    ].join('\n'),
  ).prompt;
}

export function buildUgcUserPrompt(params: {
  plan: NicheVideoCampaignPlan;
  locale: GlobalVideoLocale;
  options?: SynthesizeScriptOptions;
}): string {
  const { plan, locale, options } = params;
  const spec = getGlobalVideoLanguageSpec(locale);
  const bullets = options?.proofCardSteps?.length
    ? options.proofCardSteps
    : (options?.proofCard?.proofBullets ?? []);
  const lines = [
    `Product: ${plan.productName}`,
    `Niche: ${plan.blueprint.niche}`,
    `Locale: ${spec.code}`,
    ...(spec.code !== 'en' && spec.code !== 'vi'
      ? [`Native output language: ${spec.nativeName} (${spec.code})`]
      : []),
    `Scene count: ${plan.storyboard.scenes.length}`,
  ];
  if (options?.proofCard?.title) lines.push(`Proof title: ${options.proofCard.title}`);
  if (options?.proofCard?.pricingTier) lines.push(`Pricing tier: ${options.proofCard.pricingTier}`);
  if (bullets.length > 0) lines.push(`Proof facts:\n- ${bullets.slice(0, 5).join('\n- ')}`);
  if (options?.winningHook) lines.push(`Hook angle hint: ${options.winningHook}`);
  if (options?.vanityCoupon) {
    lines.push(
      `Vanity coupon code (MUST appear verbatim in CTA, NEVER change digits): ${options.vanityCoupon}`,
    );
  }
  return buildRtkLlmRequestBudget(lines.join('\n')).prompt;
}

function extractJsonObject(raw: string): string | null {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced?.[1]?.trim() ?? trimmed;
  const start = candidate.indexOf('{');
  const end = candidate.lastIndexOf('}');
  if (start === -1 || end <= start) return null;
  return candidate.slice(start, end + 1);
}

function normalizeRole(value: unknown, idx: number, total: number): SceneRole {
  if (typeof value === 'string' && VALID_ROLES.has(value as SceneRole)) {
    return value as SceneRole;
  }
  if (idx === 0) return 'hook';
  if (idx === 1) return 'agitation';
  if (idx === total - 1) return 'cta';
  return 'solution';
}

function parseSingleScene(item: unknown, idx: number, total: number): ParsedLlmScene | null {
  if (!item || typeof item !== 'object') return null;
  const record = item as { role?: unknown; narrationText?: unknown; onScreenText?: unknown };
  const narration = typeof record.narrationText === 'string' ? record.narrationText.trim() : '';
  if (!narration) return null;
  const onScreen = typeof record.onScreenText === 'string' ? record.onScreenText.trim() : undefined;
  return {
    role: normalizeRole(record.role, idx, total),
    narrationText: narration,
    ...(onScreen ? { onScreenText: onScreen } : {}),
  };
}

export function parseLlmUgcScenesJson(
  rawContent: string,
  locale?: GlobalVideoLocale,
  allowedTokens?: readonly string[],
): ParsedLlmScene[] | null {
  const jsonStr = extractJsonObject(rawContent);
  if (!jsonStr) return null;

  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonStr);
  } catch {
    return null;
  }

  const rawScenes =
    parsed && typeof parsed === 'object' ? (parsed as { scenes?: unknown }).scenes : null;
  if (!Array.isArray(rawScenes) || rawScenes.length < 2) return null;

  const scenes: ParsedLlmScene[] = [];
  for (let i = 0; i < rawScenes.length; i += 1) {
    const scene = parseSingleScene(rawScenes[i], i, rawScenes.length);
    if (!scene) return null;
    if (locale && locale !== 'en' && !isTextCompatibleWithLocale(scene.narrationText, locale, allowedTokens)) {
      return null;
    }
    scenes.push(scene);
  }

  return containsAiSlopCliche(scenes.map((s) => s.narrationText).join(' ')) ? null : scenes;
}

function ensureExactCouponInCtaNarration(
  narrationText: string,
  vanityCoupon: string | null | undefined,
  locale: GlobalVideoLocale,
): string {
  const coupon = normalizeVanityCouponCode(vanityCoupon);
  if (!coupon) return narrationText;

  const normalized = enforceExactSpokenCouponCode(narrationText, coupon);
  const escapedCoupon = coupon.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const hasCouponRe = new RegExp(`(?<![A-Za-z0-9_-])${escapedCoupon}(?![A-Za-z0-9_-])`, 'i');
  if (hasCouponRe.test(normalized)) {
    return normalized;
  }

  const suffix =
    locale === 'vi'
      ? `Nhập mã ${coupon} ở bình luận đầu nhé.`
      : locale === 'en'
        ? `Use code ${coupon} in the pinned comment.`
        : `(${coupon})`;

  if (locale === 'vi' || locale === 'en') {
    const needsPeriod = !/[.!?…]$/.test(normalized);
    return `${normalized}${needsPeriod ? '.' : ''} ${suffix}`;
  }
  return `${normalized} ${suffix}`;
}

export function mapLlmScenesToCampaignScript(params: {
  plan: NicheVideoCampaignPlan;
  llmScenes: readonly ParsedLlmScene[];
  locale: GlobalVideoLocale;
  options?: SynthesizeScriptOptions;
}): SynthesizedCampaignScript | null {
  const { plan, llmScenes, locale, options } = params;
  const storyboardScenes = plan.storyboard.scenes;
  const scenes: SynthesizedSceneScript[] = [];

  for (let idx = 0; idx < llmScenes.length; idx += 1) {
    const llmScene = llmScenes[idx]!;
    const sbIdx =
      idx === llmScenes.length - 1 && storyboardScenes.length > 0
        ? storyboardScenes.length - 1
        : Math.min(idx, Math.max(0, storyboardScenes.length - 1));
    const sbScene = storyboardScenes[sbIdx];
    const sanitized = sanitizeCommercialNarrationAndCta({
      rawScript: llmScene.narrationText,
      productName: plan.productName,
      vanityCoupon: options?.vanityCoupon,
      locale,
    });
    const role = llmScene.role;
    const isFinalCta = role === 'cta' || idx === llmScenes.length - 1;
    const rawSanitizedNarration = sanitized.spokenScript.trim();
    if (!rawSanitizedNarration) return null;
    const narrationText = isFinalCta
      ? ensureExactCouponInCtaNarration(rawSanitizedNarration, options?.vanityCoupon, locale)
      : rawSanitizedNarration;

    const baseVisual = sbScene?.visualPrompt
      ? `${sbScene.visualPrompt}, vertical 9:16`
      : `Handheld vertical 9:16 creator shot for ${plan.productName}`;
    const durationSec = sbScene
      ? Math.round((sbScene.durationMs || 0) / 1000)
      : Math.max(3, Math.round(plan.storyboard.totalDurationMs / 1000 / llmScenes.length));
    scenes.push({
      sceneId: `scn_${idx + 1}`,
      order: idx + 1,
      role,
      durationSec,
      narrationText,
      visualPrompt:
        options?.hybridFormat && role === 'solution'
          ? `${baseVisual}, SaaS UI screen capture B-roll with PiP avatar`
          : baseVisual,
      onScreenText: llmScene.onScreenText || sbScene?.overlayText,
    });
  }

  return {
    planId: plan.planId,
    productName: plan.productName,
    totalDurationSec: plan.storyboard.totalDurationMs / 1000,
    scenes,
    fullNarration: scenes.map((s) => s.narrationText).join(' '),
  };
}
