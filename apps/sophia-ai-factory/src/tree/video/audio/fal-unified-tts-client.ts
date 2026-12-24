/**
 * Unified 1-Key `FAL_KEY` Text-to-Speech Client
 *
 * Synthesizes Vietnamese & English UGC voiceovers using a single `FAL_KEY`:
 * - Primary: `fal-ai/elevenlabs/tts/eleven-v3` (`timestamps: true` -> normalized `WordTiming[]`)
 * - Failover: Chinese economy `fal-ai/minimax/speech-02-turbo` ($0.06/1k chars, multilingual VN/EN)
 *
 * Security invariants:
 * - `Authorization: Key ...` is ONLY sent to allowlisted `https://fal.run/...` endpoints.
 * - Redirects are strictly rejected (Cloudflare Workers-safe `redirect: 'manual'` + 3xx throw).
 * - Returned `audio.url` / `audio_url` MUST pass `isAllowedFalMediaUrl` (`https://*.fal.media`).
 * - Tenant-isolated circuit breaker guards against upstream 429/5xx storms.
 *
 * Layer: tree (reusable domain logic — imports seed + tree only)
 * @module tree/video/audio/fal-unified-tts-client
 */

import {
  getGlobalVideoLanguageSpec,
  normalizeGlobalVideoLocale,
  type GlobalVideoLocale,
} from '@/seed/i18n/global-video-languages';
import {
  alignCharactersToWords,
  scrubUnsupportedSsmlTagsForElevenV4,
  stripElevenLabsAudioTags,
  type ElevenLabsCharacterAlignment,
  type WordTiming,
} from '@/seed/ai/elevenlabs-ugc-helpers';
import { recordFailure, recordSuccess, shouldAllowRequest } from '@/seed/security/circuit-breaker';
import { fetchRejectRedirects } from '@/seed/security/fetch-reject-redirects';
import { classifyError, classifyHttpStatus, FailureKind } from '@/seed/types/failure-kind';
import { failure, success, type Result } from '@/seed/types/result';
import { logger } from '@/seed/utils/logger-utility';
import {
  assertAllowedFalQueueApiUrl,
  isAllowedFalMediaUrl,
} from '@/tree/video/realism/fal-queue-ssrf-client';

export const FAL_RUN_BASE = 'https://fal.run';
export const FAL_ELEVENLABS_V4_TURBO_TTS_MODEL = 'fal-ai/elevenlabs/tts/eleven-v4-turbo';
export const FAL_ELEVENLABS_V3_TTS_MODEL = 'fal-ai/elevenlabs/tts/eleven-v3';
export const FAL_MINIMAX_SPEECH_26_HD_MODEL = 'fal-ai/minimax/speech-2.6-hd';
export const FAL_MINIMAX_SPEECH_26_TURBO_MODEL = 'fal-ai/minimax/speech-2.6-turbo';
export const FAL_MINIMAX_SPEECH_HD_MODEL = 'fal-ai/minimax/speech-02-hd';
export const FAL_MINIMAX_SPEECH_TURBO_MODEL = 'fal-ai/minimax/speech-02-turbo';

const FAL_TTS_BREAKER_KEY = 'fal-tts';
const DEFAULT_FAL_TTS_TIMEOUT_MS = 12_000;
const WORDS_PER_SECOND_ESTIMATE = 2.5;

export interface FalUnifiedTtsInput {
  apiKey: string;
  text: string;
  locale?: GlobalVideoLocale;
  voice?: string;
  targetGender?: 'male' | 'female';
  withTimestamps?: boolean;
  userId?: string;
  timeoutMs?: number;
  signal?: AbortSignal;
  fetchImpl?: typeof fetch;
}

export interface FalUnifiedTtsOutput {
  audioUrl: string;
  durationSec: number;
  modelId: string;
  provider: 'fal-tts';
  wordTimings?: WordTiming[];
  usedFallbackModel: boolean;
}

export interface FalUnifiedTtsError {
  code: string;
  message: string;
  statusCode?: number;
  providerRequestDispatched: boolean;
  outcomeUncertain: boolean;
}

interface RawTimestampItem {
  text?: string;
  word?: string;
  start?: number;
  end?: number;
  start_time?: number;
  end_time?: number;
}

interface FalTtsRawResponse {
  audio?: { url?: string; duration?: number };
  audio_url?: string;
  duration?: number;
  timestamps?: RawTimestampItem[] | ElevenLabsCharacterAlignment;
  alignment?: ElevenLabsCharacterAlignment;
}

function estimateDurationFromText(text: string): number {
  const words = stripElevenLabsAudioTags(text).split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round((words / WORDS_PER_SECOND_ESTIMATE) * 10) / 10);
}

function normalizeWordTimestampItems(items: RawTimestampItem[]): WordTiming[] {
  const result: WordTiming[] = [];
  for (const item of items) {
    const rawWord = (item.word ?? item.text ?? '').trim();
    const start = item.start ?? item.start_time;
    const end = item.end ?? item.end_time;
    if (!rawWord || typeof start !== 'number' || !Number.isFinite(start)) continue;
    const safeEnd = typeof end === 'number' && Number.isFinite(end) ? end : start;
    result.push({
      word: rawWord,
      startSec: Math.round(start * 1000) / 1000,
      endSec: Math.round(safeEnd * 1000) / 1000,
    });
  }
  return result;
}

export function extractFalWordTimings(raw: FalTtsRawResponse): WordTiming[] | undefined {
  const ts = raw.timestamps;
  if (Array.isArray(ts)) {
    const normalized = normalizeWordTimestampItems(ts);
    return normalized.length > 0 ? normalized : undefined;
  }
  const alignment = (ts && typeof ts === 'object' ? ts : undefined) ?? raw.alignment;
  if (alignment && Array.isArray(alignment.characters)) {
    const words = alignCharactersToWords(alignment);
    return words.length > 0 ? words : undefined;
  }
  return undefined;
}

function resolveDurationSec(
  raw: FalTtsRawResponse,
  wordTimings: WordTiming[] | undefined,
  text: string,
): number {
  const explicit = raw.audio?.duration ?? raw.duration;
  if (typeof explicit === 'number' && Number.isFinite(explicit) && explicit > 0) {
    return Math.round(explicit * 100) / 100;
  }
  const lastTiming = wordTimings?.[wordTimings.length - 1];
  if (lastTiming && Number.isFinite(lastTiming.endSec) && lastTiming.endSec > 0) {
    return Math.round(lastTiming.endSec * 100) / 100;
  }
  return estimateDurationFromText(text);
}

const ELEVENLABS_PRIVATE_VOICE_UID_PATTERN = /^[A-Za-z0-9]{15,32}$/;
const LEGACY_SUNSET_FAL_VOICE_NAMES = new Set(['brian', 'rachel', 'sarah', 'george']);

export function resolveFalElevenInfinityVoice(
  voice: string | undefined,
  targetGender?: 'male' | 'female',
): string {
  const trimmed = voice?.trim();
  if (
    trimmed &&
    !trimmed.startsWith('prof-') &&
    !ELEVENLABS_PRIVATE_VOICE_UID_PATTERN.test(trimmed) &&
    !LEGACY_SUNSET_FAL_VOICE_NAMES.has(trimmed.toLowerCase())
  ) {
    return trimmed;
  }
  return targetGender === 'male' ? 'Liam' : 'Aria';
}

export const resolveElevenV3Voice = resolveFalElevenInfinityVoice;

function resolveMiniMaxVoiceId(targetGender?: 'male' | 'female'): string {
  return targetGender === 'male' ? 'Deep_Voice_Man' : 'Wise_Woman';
}

async function fetchNoRedirect(
  url: string,
  init: RequestInit,
  fetchImpl?: typeof fetch,
): Promise<Response> {
  if (!fetchImpl) return fetchRejectRedirects(url, init);
  const res = await fetchImpl(url, { ...init, redirect: 'manual' });
  if (res.status >= 300 && res.status < 400) {
    await res.body?.cancel().catch(() => undefined);
    throw new Error(`HTTP redirect rejected: ${res.status}`);
  }
  return res;
}

function isNonRetryableTtsError(err: FalUnifiedTtsError): boolean {
  return (
    err.statusCode === 401 ||
    err.statusCode === 403 ||
    err.code === 'CIRCUIT_BREAKER_OPEN' ||
    err.code === 'ABORTED'
  );
}

function parseFalTtsSuccessResponse(params: {
  raw: FalTtsRawResponse;
  modelId: string;
  originalText: string;
  usedFallbackModel: boolean;
  keyRef?: string;
}): Result<FalUnifiedTtsOutput, FalUnifiedTtsError> {
  const { raw, modelId, originalText, usedFallbackModel, keyRef } = params;
  const rawAudioUrl = (raw.audio?.url ?? raw.audio_url ?? '').trim();
  if (!rawAudioUrl) {
    return failure({
      code: 'FAL_MISSING_AUDIO_URL',
      message: `fal.ai TTS (${modelId}) returned no audio URL`,
      providerRequestDispatched: true,
      outcomeUncertain: false,
    });
  }
  if (!isAllowedFalMediaUrl(rawAudioUrl)) {
    return failure({
      code: 'FAL_SSRF_BLOCKED',
      message: 'FAL_SSRF_BLOCKED: fal.ai TTS returned disallowed media host',
      providerRequestDispatched: true,
      outcomeUncertain: false,
    });
  }

  recordSuccess(FAL_TTS_BREAKER_KEY, keyRef);
  const wordTimings = extractFalWordTimings(raw);
  const durationSec = resolveDurationSec(raw, wordTimings, originalText);

  return success({
    audioUrl: rawAudioUrl,
    durationSec,
    modelId,
    provider: 'fal-tts',
    ...(wordTimings ? { wordTimings } : {}),
    usedFallbackModel,
  });
}

async function invokeFalTtsModel(params: {
  apiKey: string;
  modelId: string;
  payload: Record<string, unknown>;
  originalText: string;
  usedFallbackModel: boolean;
  keyRef?: string;
  timeoutMs: number;
  signal?: AbortSignal;
  fetchImpl?: typeof fetch;
}): Promise<Result<FalUnifiedTtsOutput, FalUnifiedTtsError>> {
  const {
    apiKey,
    modelId,
    payload,
    originalText,
    usedFallbackModel,
    keyRef,
    timeoutMs,
    signal,
    fetchImpl,
  } = params;

  if (signal?.aborted) {
    return failure({
      code: 'ABORTED',
      message: 'fal.ai TTS request aborted before dispatch',
      providerRequestDispatched: false,
      outcomeUncertain: false,
    });
  }

  if (!shouldAllowRequest(FAL_TTS_BREAKER_KEY, keyRef)) {
    return failure({
      code: 'CIRCUIT_BREAKER_OPEN',
      message: 'fal.ai TTS circuit breaker open',
      providerRequestDispatched: false,
      outcomeUncertain: false,
    });
  }

  const targetUrl = assertAllowedFalQueueApiUrl(`${FAL_RUN_BASE}/${modelId}`, 'fal_tts_url');
  const combinedSignal = AbortSignal.any([
    AbortSignal.timeout(timeoutMs),
    ...(signal ? [signal] : []),
  ]);

  try {
    const res = await fetchNoRedirect(
      targetUrl,
      {
        method: 'POST',
        headers: {
          Authorization: `Key ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
        signal: combinedSignal,
      },
      fetchImpl,
    );

    if (!res.ok) {
      await res.body?.cancel().catch(() => undefined);
      const kind = classifyHttpStatus(res.status);
      if (res.status === 401 || res.status === 403 || res.status === 429 || res.status >= 500) {
        recordFailure(FAL_TTS_BREAKER_KEY, kind, keyRef);
      }
      return failure({
        code: `HTTP_${res.status}`,
        message: `fal.ai TTS (${modelId}) failed with HTTP ${res.status}`,
        statusCode: res.status,
        providerRequestDispatched: true,
        outcomeUncertain: res.status >= 500,
      });
    }

    const raw = (await res.json()) as FalTtsRawResponse;
    return parseFalTtsSuccessResponse({ raw, modelId, originalText, usedFallbackModel, keyRef });
  } catch (err: unknown) {
    if (signal?.aborted) {
      return failure({
        code: 'ABORTED',
        message: 'fal.ai TTS request aborted by caller',
        providerRequestDispatched: true,
        outcomeUncertain: true,
      });
    }
    const message = err instanceof Error ? err.message : String(err);
    const kind = classifyError(err);
    recordFailure(FAL_TTS_BREAKER_KEY, kind, keyRef);
    return failure({
      code: kind === FailureKind.TIMEOUT ? 'PROVIDER_TIMEOUT' : 'NETWORK_ERROR',
      message: `fal.ai TTS (${modelId}) error: ${message}`,
      providerRequestDispatched: true,
      outcomeUncertain: true,
    });
  }
}

/**
 * Synthesize speech via 1-Key `FAL_KEY` unified TTS:
 * 1. Primary: `fal-ai/elevenlabs/tts/eleven-v3` (with optional `timestamps: true` for karaoke).
 * 2. Automatic failover on 429/5xx/network/404: Chinese `fal-ai/minimax/speech-02-turbo`
 *    with inline `[...]` emotion cues stripped so they are never spoken aloud.
 */
export async function synthesizeFalUnifiedTts(
  input: FalUnifiedTtsInput,
): Promise<Result<FalUnifiedTtsOutput, FalUnifiedTtsError>> {
  const apiKey = input.apiKey.trim();
  const text = input.text.trim();
  if (!apiKey) {
    return failure({
      code: 'CREDENTIALS_MISSING',
      message: 'FAL_KEY is required for unified fal.ai TTS synthesis',
      providerRequestDispatched: false,
      outcomeUncertain: false,
    });
  }
  if (!text) {
    return failure({
      code: 'INVALID_INPUT',
      message: 'Narration text must be non-empty for fal.ai TTS synthesis',
      providerRequestDispatched: false,
      outcomeUncertain: false,
    });
  }

  const locale = normalizeGlobalVideoLocale(input.locale, 'en');
  const keyRef = input.userId?.trim() || undefined;
  const timeoutMs = input.timeoutMs ?? DEFAULT_FAL_TTS_TIMEOUT_MS;
  const withTimestamps = input.withTimestamps ?? true;
  const scrubbedText = scrubUnsupportedSsmlTagsForElevenV4(text) || text;

  const primaryPayload: Record<string, unknown> = {
    text: scrubbedText,
    voice: resolveFalElevenInfinityVoice(input.voice, input.targetGender),
    stability: 0.38,
    timestamps: withTimestamps,
  };

  const primary = await invokeFalTtsModel({
    apiKey,
    modelId: FAL_ELEVENLABS_V3_TTS_MODEL,
    payload: primaryPayload,
    originalText: scrubbedText,
    usedFallbackModel: false,
    keyRef,
    timeoutMs,
    signal: input.signal,
    fetchImpl: input.fetchImpl,
  });

  if (primary.ok || isNonRetryableTtsError(primary.error)) {
    return primary;
  }

  logger.warn('synthesizeFalUnifiedTts: primary eleven-v3 failed, failing over to minimax/speech-02-hd', {
    errorCode: primary.error.code,
    locale,
  });

  const cleanText = stripElevenLabsAudioTags(scrubbedText) || scrubbedText;
  const fallbackPayload: Record<string, unknown> = {
    text: cleanText,
    voice_setting: {
      voice_id: resolveMiniMaxVoiceId(input.targetGender),
      speed: 1.0,
      vol: 1.0,
      pitch: 0,
    },
    language_boost: getGlobalVideoLanguageSpec(locale).minimaxLanguageBoost,
    english_normalization: true,
    output_format: 'url',
  };

  const hdFallback = await invokeFalTtsModel({
    apiKey,
    modelId: FAL_MINIMAX_SPEECH_HD_MODEL,
    payload: fallbackPayload,
    originalText: cleanText,
    usedFallbackModel: true,
    keyRef,
    timeoutMs,
    signal: input.signal,
    fetchImpl: input.fetchImpl,
  });

  if (hdFallback.ok || isNonRetryableTtsError(hdFallback.error)) {
    return hdFallback;
  }

  logger.warn('synthesizeFalUnifiedTts: minimax/speech-02-hd failed, failing over to minimax/speech-02-turbo', {
    errorCode: hdFallback.error.code,
    locale,
  });

  return invokeFalTtsModel({
    apiKey,
    modelId: FAL_MINIMAX_SPEECH_TURBO_MODEL,
    payload: fallbackPayload,
    originalText: cleanText,
    usedFallbackModel: true,
    keyRef,
    timeoutMs,
    signal: input.signal,
    fetchImpl: input.fetchImpl,
  });
}
