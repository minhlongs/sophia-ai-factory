/**
 * Sophia FAL-RTK — Outbound Queue Payload Compiler & Savings Receipt Generator
 *
 * Compiles any outbound `fal.ai` queue payload across all 5 billing modalities:
 * 1. Talking-Head (micro-acting <= 18 words, camera-shake verb stripping)
 * 2. Cinema Video / Image Portrait (<= 52 words, AI-slop stripping, anti-gibberish negative shield)
 * 3. Per-Character TTS (zero-width, markdown, URL, and unsupported [emotion] tag stripping)
 * 4. Duration Step-Cliff & Audio Tax Guard (Veo 4/6/8s, Kling 5/10s, Seedance 5s grace band)
 * 5. Deterministic SHA-256 Payload Fingerprint (`rtkHash`) for $0.00 deduplication
 *
 * Layer: tree (imports seed + local fal-rtk modules only)
 * @module tree/video/fal-rtk/fal-rtk-payload-compiler
 */

import { computeFalRtkHash } from './fal-rtk-dedup-cache';
import { hasIntentionalInlineDialogue, optimizeFalVideoBillingParams } from './fal-rtk-duration-guard';
import {
  classifyFalModelModality,
  compressPromptForFalModality,
  compressTtsTextRtk,
  RTK_ANTI_GIBBERISH_NEGATIVE_PROMPT,
} from './fal-rtk-prompt-compressor';
import type {
  FalRtkCompiledPayload,
  FalRtkCompileOptions,
} from './fal-rtk-types';

const HAILUO_DEFAULT_BRACKET = '[Static shot]';
const VEO_INLINE_DIALOGUE_MAX_WORDS = 80;

function isNonEmotionTtsModel(modelId: string): boolean {
  const slug = modelId.trim().toLowerCase();
  return slug.includes('minimax/speech') || /elevenlabs.*(?:v2|multilingual-v2|turbo-v2)/.test(slug);
}

function supportsNegativePromptField(modelId: string): boolean {
  const slug = modelId.trim().toLowerCase();
  return /kling-video\/v2\.|flux|sdxl|stable-diffusion|wan\/v2\.2|wan-v2\.2/.test(slug);
}

function isHailuoModel(modelId: string): boolean {
  return modelId.trim().toLowerCase().includes('hailuo');
}

function applyHailuoAndNegativeGuards(
  modelId: string,
  modality: ReturnType<typeof classifyFalModelModality>,
  nextPayload: Record<string, unknown>,
  opts?: FalRtkCompileOptions,
): number | null {
  let updatedCompiledChars: number | null = null;
  if (
    isHailuoModel(modelId) &&
    opts?.lockHailuoDocumentaryBracket !== false &&
    nextPayload.prompt_optimizer !== true &&
    typeof nextPayload.prompt === 'string' &&
    nextPayload.prompt.length > 0 &&
    !/\[[^\]]+\]/.test(nextPayload.prompt)
  ) {
    const bracketedPrompt = `${HAILUO_DEFAULT_BRACKET} ${nextPayload.prompt}`;
    nextPayload.prompt = bracketedPrompt;
    nextPayload.prompt_optimizer = false;
    updatedCompiledChars = bracketedPrompt.length;
  }

  if (
    (modality === 'cinema_video' || modality === 'image_portrait') &&
    nextPayload.negative_prompt === undefined &&
    (opts?.injectAntiGibberishNegative === true ||
      (opts?.injectAntiGibberishNegative !== false && supportsNegativePromptField(modelId)))
  ) {
    nextPayload.negative_prompt = RTK_ANTI_GIBBERISH_NEGATIVE_PROMPT;
  }

  return updatedCompiledChars;
}

export async function compileFalRtkQueuePayload(
  modelId: string,
  rawPayload: Record<string, unknown>,
  opts?: FalRtkCompileOptions,
): Promise<FalRtkCompiledPayload> {
  const modality = classifyFalModelModality(modelId);
  let nextPayload: Record<string, unknown> = { ...rawPayload };

  let originalChars = 0;
  let compiledChars = 0;
  let savedChars = 0;
  let strippedSlopTokens: readonly string[] = [];
  const rawInlineDialogue =
    modality === 'cinema_video' && hasIntentionalInlineDialogue(nextPayload.prompt);

  if (modality === 'tts_audio' && typeof nextPayload.text === 'string') {
    const supportsEmotionTags = opts?.supportsEmotionTags ?? !isNonEmotionTtsModel(modelId);
    const tts = compressTtsTextRtk(nextPayload.text, { supportsEmotionTags });
    nextPayload.text = tts.text;
    originalChars = tts.originalChars;
    compiledChars = tts.compiledChars;
    savedChars = tts.savedChars;
    strippedSlopTokens = tts.strippedTags;
  } else if (typeof nextPayload.prompt === 'string' && nextPayload.prompt.trim().length > 0) {
    const compressed = compressPromptForFalModality(nextPayload.prompt, modality, {
      allowTitleCardText: opts?.allowTitleCardText,
      ...(rawInlineDialogue ? { maxWords: VEO_INLINE_DIALOGUE_MAX_WORDS } : {}),
    });
    nextPayload.prompt = compressed.prompt;
    originalChars = compressed.originalChars;
    compiledChars = compressed.compiledChars;
    savedChars = compressed.savedChars;
    strippedSlopTokens = [...compressed.strippedSlopTokens, ...compressed.strippedCameraVerbs];
  }

  const updatedChars = applyHailuoAndNegativeGuards(modelId, modality, nextPayload, opts);
  if (updatedChars !== null) {
    compiledChars = updatedChars;
    savedChars = Math.max(0, originalChars - compiledChars);
  }

  let audioTaxBlocked = false;
  let durationClamped = false;

  if (modality === 'cinema_video') {
    const billingOpts =
      rawInlineDialogue && opts?.allowNativeModelAudio === undefined && nextPayload.generate_audio === true
        ? { ...opts, allowNativeModelAudio: true }
        : opts;
    const billed = optimizeFalVideoBillingParams(modelId, nextPayload, billingOpts);
    nextPayload = billed.payload;
    audioTaxBlocked = billed.audioTaxBlocked;
    durationClamped = billed.durationClamped;
  }

  const rtkHash = await computeFalRtkHash(modelId, nextPayload);

  return {
    payload: nextPayload,
    receipt: {
      modality,
      originalChars,
      compiledChars,
      savedChars,
      strippedSlopTokens,
      audioTaxBlocked,
      durationClamped,
      rtkHash,
    },
  };
}
