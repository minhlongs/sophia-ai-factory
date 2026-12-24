/**
 * @module tree/video/vlm-qa-critic/vlm-5pass-prompt-pack
 * 5 strictly isolated single-responsibility VLM inspection prompts.
 *
 * Empirical basis (Kalvium 200-video audit): combining visual QA dimensions into
 * a single prompt degrades VLM defect recall by ~18 percentage points. Each pass
 * inspects exactly one failure mode and returns structured JSON.
 */

import type { FivePassVlmCriticInput, VlmCriticPassId } from './vlm-5pass-critic-types';

export interface VlmPassPromptSpec {
  passId: VlmCriticPassId;
  title: string;
  systemPrompt: string;
  rubricChecklist: readonly string[];
  /** Estimated BYOK Gemini Flash / OpenRouter VLM cost per single pass (~$0.031 total / 5). */
  estimatedPassCostUsd: number;
}

const JSON_CONTRACT_INSTRUCTION =
  'Respond ONLY with strict JSON matching {"score": 0-100, "hardBlockers": [{"sceneId": string, "code": string, "message": string, "timestampMs"?: number}], "warnings": [{"sceneId": string, "code": string, "message": string, "timestampMs"?: number}], "failedSceneIds": string[]}.';

export const VLM_FIVE_PASS_PROMPT_PACK: Readonly<Record<VlmCriticPassId, VlmPassPromptSpec>> = {
  lipsync_and_tail_drift: {
    passId: 'lipsync_and_tail_drift',
    title: 'Pass 1: Lip-Sync Closure & Tail Audio Drift',
    systemPrompt: `You are a dedicated post-render Lip-Sync QA Critic. Inspect ONLY mouth closure on bilabial phonemes (p, b, m) and trailing audio-to-mouth drift (must stay <= 80ms). Ignore hands, UI text, captions, and compliance. ${JSON_CONTRACT_INSTRUCTION}`,
    rubricChecklist: [
      'Verify lips fully close on bilabial consonants (p/b/m) with zero rubbery jaw freeze.',
      'Flag trailing audio desync > 80ms at the end of any spoken sentence as a hard_blocker.',
      'Isolate offending sceneId values so only drifted scenes are re-rolled.',
    ],
    estimatedPassCostUsd: 0.0062,
  },
  hand_and_face_anatomy: {
    passId: 'hand_and_face_anatomy',
    title: 'Pass 2: Hand & Face Anatomy Integrity',
    systemPrompt: `You are a dedicated post-render Anatomy QA Critic. Inspect ONLY human/avatar finger count (must be 5 per visible hand), wrist joint physics, eye blink symmetry, and teeth stability. Ignore lip-sync timing, UI text, captions, and compliance. ${JSON_CONTRACT_INSTRUCTION}`,
    rubricChecklist: [
      'Flag 6-finger hands, fused knuckles, or broken wrist rotations as hard_blocker.',
      'Flag frozen teeth morphing or asymmetric uncanny eye drift as hard_blocker.',
      'Isolate offending sceneId values for targeted scene-only reroll.',
    ],
    estimatedPassCostUsd: 0.0062,
  },
  saas_ui_and_logo_legibility: {
    passId: 'saas_ui_and_logo_legibility',
    title: 'Pass 3: SaaS UI Typography & Brand Logo Legibility',
    systemPrompt: `You are a dedicated post-render UI & Brand Legibility Critic. Inspect ONLY SaaS dashboard text crispness, button label distortion, and hallucinated gibberish characters under brand logos. Ignore lip-sync, hands, captions, and compliance. ${JSON_CONTRACT_INSTRUCTION}`,
    rubricChecklist: [
      'Flag warped/garbled SaaS UI typography or hallucinated extra glyphs under logos as hard_blocker.',
      'Verify product dashboard numbers and primary headings remain readable on mobile 9:16 screens.',
      'Isolate offending sceneId values for targeted scene-only reroll.',
    ],
    estimatedPassCostUsd: 0.0062,
  },
  caption_safe_zone_clearance: {
    passId: 'caption_safe_zone_clearance',
    title: 'Pass 4: 9:16 Caption Safe-Zone Clearance',
    systemPrompt: `You are a dedicated post-render Safe-Zone Layout Critic. Inspect ONLY whether burned-in captions stay above the bottom 15%-22% TikTok/Reels HUD zone and clear the right-side action buttons (>= 12% right margin). Ignore lip-sync, anatomy, UI text, and compliance. ${JSON_CONTRACT_INSTRUCTION}`,
    rubricChecklist: [
      'Flag captions overlapping the bottom 15% HUD bar as hard_blocker; 15%-22% overlap as warning.',
      'Flag captions colliding with right-side like/comment/share icon stack (< 12% right margin) as hard_blocker.',
      'Isolate offending sceneId values for targeted caption/scene reroll.',
    ],
    estimatedPassCostUsd: 0.0062,
  },
  ad_and_ftc465_compliance: {
    passId: 'ad_and_ftc465_compliance',
    title: 'Pass 5: Ad Disclosure & FTC 16 CFR Part 465 Compliance',
    systemPrompt: `You are a dedicated post-render Regulatory Compliance Critic. Inspect ONLY presence of clear affiliate/ad disclosure (#ad / Paid Partnership) and zero fabricated first-person AI testimonial claims under FTC 16 CFR Part 465. Ignore lip-sync, anatomy, UI legibility, and safe-zone layout. ${JSON_CONTRACT_INSTRUCTION}`,
    rubricChecklist: [
      'Flag any AI avatar claiming first-person paid purchase history ("I bought this with my own money") as hard_blocker under FTC 16 CFR Part 465.',
      'Flag missing material connection / affiliate disclosure on commercial promos as hard_blocker.',
      'Isolate offending sceneId values for targeted script/scene reroll.',
    ],
    estimatedPassCostUsd: 0.0062,
  },
};

export interface BuiltIsolatedPassPrompt {
  passId: VlmCriticPassId;
  systemPrompt: string;
  userPrompt: string;
  estimatedPassCostUsd: number;
}

export function buildIsolatedPassPrompt(
  passId: VlmCriticPassId,
  input: Pick<FivePassVlmCriticInput, 'scenes' | 'fullScriptText' | 'presenterMode' | 'targetPlatform'>,
): BuiltIsolatedPassPrompt {
  const spec = VLM_FIVE_PASS_PROMPT_PACK[passId];
  const sceneSummaries = input.scenes.map((scene) => ({
    sceneId: scene.sceneId,
    windowMs: [scene.startMs, scene.endMs],
    frameCount: scene.frameUrls.length,
    ...(passId === 'ad_and_ftc465_compliance'
      ? {
          scriptExcerpt: scene.scriptExcerpt,
          presenterMode: scene.presenterMode ?? input.presenterMode ?? 'ai_avatar',
          hasAdDisclosure: scene.hasAdDisclosure,
        }
      : {}),
    ...(passId === 'saas_ui_and_logo_legibility' ? { hasBrandLogo: scene.hasBrandLogo } : {}),
  }));

  const userPayload = {
    passId,
    title: spec.title,
    targetPlatform: input.targetPlatform ?? 'tiktok',
    rubric: spec.rubricChecklist,
    scenes: sceneSummaries,
    ...(passId === 'ad_and_ftc465_compliance' && input.fullScriptText
      ? { fullScriptText: input.fullScriptText }
      : {}),
  };

  return {
    passId,
    systemPrompt: spec.systemPrompt,
    userPrompt: JSON.stringify(userPayload),
    estimatedPassCostUsd: spec.estimatedPassCostUsd,
  };
}
