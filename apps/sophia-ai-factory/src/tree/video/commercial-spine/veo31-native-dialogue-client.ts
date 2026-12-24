/**
 * Veo 3.1 Native Inline Spoken Dialogue UGC Client (Option 3)
 *
 * Submits `fal-ai/veo3.1/fast` or `fal-ai/veo3.1/reference-to-video` jobs with
 * `generate_audio: true` using Google Veo 3.1's inline quoted dialogue formula
 * and a strict <= 22-word cap per 8s segment.
 *
 * Layer: tree (imports seed + sibling tree/video/realism only)
 * @module tree/video/commercial-spine/veo31-native-dialogue-client
 */

import { success, failure, type Result } from '@/seed/types/result';
import { estimateFalMediaCostCents, estimateFalMediaCostUsd } from '@/seed/config/fal-pricing';
import {
  assertHttpsMediaUrl,
  pollFalQueueStatus,
  submitFalQueueJob,
  type FalClientError,
} from '@/tree/video/realism/fal-queue-ssrf-client';
import {
  sanitizeCommercialNarrationAndCta,
  type CommercialLocale,
} from './commercial-script-cta-sanitizer';

export const VEO31_FAST_NATIVE_DIALOGUE_MODEL = 'fal-ai/veo3.1/fast';
export const VEO31_REFERENCE_NATIVE_DIALOGUE_MODEL = 'fal-ai/veo3.1/reference-to-video';
export const VEO31_MAX_WORDS_PER_8S_CLIP = 22;

export type Veo31ShotStyle = 'handheld_selfie_ugc' | 'podcast_desk_ugc';

export interface Veo31NativeDialoguePromptParams {
  spokenLine: string;
  shotStyle?: Veo31ShotStyle;
  productName: string;
  locale?: CommercialLocale;
}

export interface FormattedVeo31DialoguePrompt {
  readonly prompt: string;
  readonly sanitizedLine: string;
  readonly wordCount: number;
  readonly wasTruncated: boolean;
}

export interface Veo31NativeDialogueRequest {
  apiKey: string;
  spokenLine: string;
  productName: string;
  shotStyle?: Veo31ShotStyle;
  locale?: CommercialLocale;
  referenceImageUrls?: readonly string[];
  aspectRatio?: '9:16' | '16:9';
  resolution?: '720p' | '1080p';
  durationSec?: 4 | 6 | 8;
  userId?: string;
}

export interface Veo31DialogueJob {
  readonly jobId: string;
  readonly modelId: string;
  readonly status: 'QUEUED' | 'IN_PROGRESS' | 'COMPLETED';
  readonly generateAudio: true;
  readonly prompt: string;
  readonly spokenWordCount: number;
  readonly videoUrl?: string;
  readonly statusUrl?: string;
  readonly responseUrl?: string;
  readonly estimatedCostUsd: number;
  readonly estimatedCostCents: number;
}

const SHOT_PREFIX: Readonly<Record<Veo31ShotStyle, string>> = {
  handheld_selfie_ugc:
    'Vertical 9:16 handheld iPhone UGC shot of a charismatic 28-year-old tech creator in a modern studio, natural handheld micro-movement, expressive eye contact and hand gestures, speaking directly to camera with clear natural pacing',
  podcast_desk_ugc:
    'Vertical 9:16 eye-level studio UGC shot of a charismatic 28-year-old tech creator seated at a modern minimalist desk with a broadcast podcast microphone, subtle natural hand gestures, expressive eye contact, speaking directly to camera with clear natural pacing',
};

function capSpokenWords(text: string, maxWords: number): { line: string; wordCount: number; wasTruncated: boolean } {
  const cleanQuotes = text.replace(/["“”]/g, '').replace(/\s+/g, ' ').trim();
  if (!cleanQuotes) return { line: '', wordCount: 0, wasTruncated: false };
  const words = cleanQuotes.split(' ');
  if (words.length <= maxWords) return { line: cleanQuotes, wordCount: words.length, wasTruncated: false };
  const truncated = words.slice(0, maxWords).join(' ').replace(/[,;:\-]+$/, '').trim();
  return { line: truncated, wordCount: maxWords, wasTruncated: true };
}

/** Formats a sanitized spoken line into Veo 3.1's inline-dialogue UGC prompt (<= 22 words). */
export function formatVeo31NativeDialoguePrompt(
  params: Veo31NativeDialoguePromptParams,
): FormattedVeo31DialoguePrompt {
  const sanitized = sanitizeCommercialNarrationAndCta({
    rawScript: params.spokenLine,
    productName: params.productName,
    locale: params.locale ?? 'en',
  });
  const { line, wordCount, wasTruncated } = capSpokenWords(sanitized.spokenScript, VEO31_MAX_WORDS_PER_8S_CLIP);
  const style: Veo31ShotStyle = params.shotStyle ?? 'handheld_selfie_ugc';
  const prompt = `${SHOT_PREFIX[style]}: "${line}". Crisp room acoustics, strictly no burned-in subtitles, no on-screen text, no watermarks.`;
  return { prompt, sanitizedLine: line, wordCount, wasTruncated };
}

function extractVideoUrl(raw: Record<string, unknown>): string | undefined {
  const url = (raw.video as { url?: unknown } | undefined)?.url;
  return typeof url === 'string' && url.trim().length > 0 ? url.trim() : undefined;
}

function validateReferenceImages(refUrls: readonly string[]): Result<string[], FalClientError> {
  if (refUrls.length > 3) {
    return failure({ code: 'INVALID_REFERENCE_IMAGES', message: 'referenceImageUrls supports at most 3 HTTPS image URLs' });
  }
  try {
    return success(refUrls.map((url, i) => assertHttpsMediaUrl(url, `referenceImageUrls[${i}]`)));
  } catch (err) {
    return failure({ code: 'INVALID_MEDIA_URL', message: err instanceof Error ? err.message : String(err) });
  }
}

/**
 * Submits a Veo 3.1 native spoken dialogue UGC job (`generate_audio: true`).
 * Automatically routes to `fal-ai/veo3.1/reference-to-video` when 1-3 reference images are provided,
 * or `fal-ai/veo3.1/fast` for direct text-to-video UGC dialogue.
 */
export async function submitVeo31NativeDialogueClip(
  params: Veo31NativeDialogueRequest,
): Promise<Result<Veo31DialogueJob, FalClientError>> {
  const apiKey = params.apiKey.trim();
  if (!apiKey) return failure({ code: 'INVALID_API_KEY', message: 'fal.ai API key is required' });

  const formatted = formatVeo31NativeDialoguePrompt({
    spokenLine: params.spokenLine,
    shotStyle: params.shotStyle,
    productName: params.productName,
    locale: params.locale,
  });
  if (formatted.wordCount === 0) {
    return failure({ code: 'EMPTY_SPOKEN_DIALOGUE', message: 'spokenLine is empty after commercial sanitization' });
  }

  const refs = validateReferenceImages(params.referenceImageUrls ?? []);
  if (!refs.ok) return refs;

  const useReferenceModel = refs.value.length > 0;
  const modelId = useReferenceModel ? VEO31_REFERENCE_NATIVE_DIALOGUE_MODEL : VEO31_FAST_NATIVE_DIALOGUE_MODEL;
  const durationSec = useReferenceModel ? 8 : (params.durationSec ?? 8);
  const submitted = await submitFalQueueJob({
    apiKey,
    modelId,
    payload: {
      prompt: formatted.prompt,
      aspect_ratio: params.aspectRatio ?? '9:16',
      resolution: params.resolution ?? '1080p',
      duration: `${durationSec}s`,
      generate_audio: true,
      ...(useReferenceModel ? { image_urls: refs.value } : {}),
    },
    userId: params.userId,
  });
  if (!submitted.ok) return submitted;

  const videoUrl = extractVideoUrl(submitted.value.raw);
  return success({
    jobId: submitted.value.requestId,
    modelId,
    status: videoUrl ? 'COMPLETED' : submitted.value.status,
    generateAudio: true,
    prompt: formatted.prompt,
    spokenWordCount: formatted.wordCount,
    ...(videoUrl ? { videoUrl } : {}),
    statusUrl: submitted.value.statusUrl,
    responseUrl: submitted.value.responseUrl,
    estimatedCostUsd: estimateFalMediaCostUsd(modelId, durationSec, { withAudio: true }) ?? 0,
    estimatedCostCents: estimateFalMediaCostCents(modelId, durationSec, { withAudio: true }) ?? 0,
  });
}

export async function pollVeo31NativeDialogueClip(params: {
  apiKey: string;
  statusUrl: string;
  responseUrl?: string;
  userId?: string;
  maxWaitMs?: number;
  pollIntervalMs?: number;
}): Promise<Result<{ videoUrl: string; raw: Record<string, unknown> }, FalClientError>> {
  const polled = await pollFalQueueStatus(params);
  if (!polled.ok) return polled;

  const videoUrl = extractVideoUrl(polled.value);
  if (!videoUrl) {
    return failure({ code: 'FAL_MISSING_VIDEO_URL', message: 'fal.ai Veo 3.1 native dialogue job completed without video.url' });
  }
  return success({ videoUrl, raw: polled.value });
}
