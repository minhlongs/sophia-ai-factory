/**
 * 4-Tier BYOK AI Voice Router & Optional SSRF-Guarded Voice Clients
 *
 * Routes affiliate video narration across 4 BYOK voice tiers:
 * - Tier 1 (Hero): ElevenLabs v4 / v4 Turbo (`eleven_v4` / `fal-ai/elevenlabs/tts/eleven-v4-turbo`)
 * - Tier 2 (Batch VI/EN Hooks): Fish Audio S3 Pro (`https://api.fish.audio/v1/tts`, ~$0.0095/30s)
 * - Tier 3 (Instant Preview): Cartesia Sonic 3.6 (`https://api.cartesia.ai/tts/bytes`, <90ms TTFB)
 * - Tier 4 (1-Key Economy Fallback): MiniMax Speech 2.6 Turbo/HD via `FAL_KEY`
 *
 * Includes `trimAudioFirstSilenceWindow` to strip dead leading/trailing silence before
 * billing per-second avatar/OmniHuman lip-sync generation.
 *
 * Layer: tree (imports seed + sibling tree/video/audio only)
 * @module tree/video/audio/byok-voice-tier-router
 */

import {
  ELEVENLABS_V4_MODEL_ID,
  ELEVENLABS_V4_TURBO_MODEL_ID,
  scrubUnsupportedSsmlTagsForElevenV4,
  stripElevenLabsAudioTags,
} from '@/seed/ai/elevenlabs-ugc-helpers';
import { recordFailure, recordSuccess, shouldAllowRequest } from '@/seed/security/circuit-breaker';
import { fetchRejectRedirects } from '@/seed/security/fetch-reject-redirects';
import { classifyError, classifyHttpStatus, FailureKind } from '@/seed/types/failure-kind';
import { failure, success, type Result } from '@/seed/types/result';
import {
  FAL_ELEVENLABS_V4_TURBO_TTS_MODEL,
  FAL_MINIMAX_SPEECH_26_TURBO_MODEL,
} from './fal-unified-tts-client';

export const FISH_AUDIO_TTS_ENDPOINT = 'https://api.fish.audio/v1/tts';
export const FISH_AUDIO_S3_PRO_MODEL = 's3-pro';
export const CARTESIA_TTS_BYTES_ENDPOINT = 'https://api.cartesia.ai/tts/bytes';
export const CARTESIA_SONIC_36_MODEL = 'sonic-3.6';

const FISH_BREAKER_KEY = 'fish-audio-tts';
const CARTESIA_BREAKER_KEY = 'cartesia-tts';
const DEFAULT_BYOK_TTS_TIMEOUT_MS = 10_000;

export type ByokVoiceTier =
  | 'tier1_hero_eleven_v4'
  | 'tier2_batch_fish_s3_pro'
  | 'tier3_realtime_cartesia_sonic36'
  | 'tier4_economy_minimax_26';

export type ByokVoiceUseCase =
  | 'hero_commercial'
  | 'hook_batch_ab'
  | 'instant_preview'
  | 'economy_fallback';

export interface ByokVoiceKeyAvailability {
  readonly elevenLabs?: boolean;
  readonly fishAudio?: boolean;
  readonly cartesia?: boolean;
  readonly falKey?: boolean;
}

export interface SelectOptimalByokVoiceTierInput {
  readonly useCase: ByokVoiceUseCase;
  readonly locale?: 'vi' | 'en' | string;
  readonly availableKeys: ByokVoiceKeyAvailability;
  readonly preferUltraLowLatency?: boolean;
  readonly batchVariantCount?: number;
  readonly maxCostPer30sUsd?: number;
}

export interface ByokVoiceTierDecision {
  readonly tier: ByokVoiceTier;
  readonly provider: 'elevenlabs' | 'fal-tts' | 'fish-audio' | 'cartesia';
  readonly modelId: string;
  readonly estimatedCostPer30sUsd: number;
  readonly expectedTtfbMs: number;
  readonly reason: string;
  readonly fallbackChain: readonly ByokVoiceTier[];
}

export interface ByokVoiceClientError {
  readonly code: string;
  readonly message: string;
  readonly statusCode?: number;
  readonly providerRequestDispatched: boolean;
}

export interface ByokAudioBytesOutput {
  readonly audioBytes: Uint8Array;
  readonly contentType: string;
  readonly modelId: string;
  readonly provider: 'fish-audio' | 'cartesia';
}

export interface FishAudioS3ProInput {
  readonly apiKey: string;
  readonly text: string;
  readonly referenceId?: string;
  readonly format?: 'mp3' | 'wav' | 'pcm';
  readonly userId?: string;
  readonly timeoutMs?: number;
  readonly signal?: AbortSignal;
  readonly fetchImpl?: typeof fetch;
}

export interface CartesiaSonic36PreviewInput {
  readonly apiKey: string;
  readonly text: string;
  readonly voiceId: string;
  readonly language?: string;
  readonly sampleRate?: number;
  readonly userId?: string;
  readonly timeoutMs?: number;
  readonly signal?: AbortSignal;
  readonly fetchImpl?: typeof fetch;
}

export interface TrimSilenceOptions {
  readonly thresholdDbfs?: number;
  readonly padMs?: number;
}

export interface TrimSilenceResult {
  readonly samples: Float32Array;
  readonly trimmedLeadingMs: number;
  readonly trimmedTrailingMs: number;
  readonly originalDurationMs: number;
  readonly trimmedDurationMs: number;
  readonly savedBillableSeconds: number;
}

function buildTierSpec(
  tier: ByokVoiceTier,
  keys: ByokVoiceKeyAvailability,
  reason: string,
  fallbackChain: readonly ByokVoiceTier[],
): ByokVoiceTierDecision {
  switch (tier) {
    case 'tier1_hero_eleven_v4':
      return {
        tier,
        provider: keys.elevenLabs ? 'elevenlabs' : 'fal-tts',
        modelId: keys.elevenLabs ? ELEVENLABS_V4_MODEL_ID : FAL_ELEVENLABS_V4_TURBO_TTS_MODEL,
        estimatedCostPer30sUsd: keys.elevenLabs ? 0.045 : 0.036,
        expectedTtfbMs: 280,
        reason,
        fallbackChain,
      };
    case 'tier2_batch_fish_s3_pro':
      return {
        tier,
        provider: 'fish-audio',
        modelId: FISH_AUDIO_S3_PRO_MODEL,
        estimatedCostPer30sUsd: 0.0095,
        expectedTtfbMs: 220,
        reason,
        fallbackChain,
      };
    case 'tier3_realtime_cartesia_sonic36':
      return {
        tier,
        provider: 'cartesia',
        modelId: CARTESIA_SONIC_36_MODEL,
        estimatedCostPer30sUsd: 0.018,
        expectedTtfbMs: 85,
        reason,
        fallbackChain,
      };
    case 'tier4_economy_minimax_26':
      return {
        tier,
        provider: 'fal-tts',
        modelId: FAL_MINIMAX_SPEECH_26_TURBO_MODEL,
        estimatedCostPer30sUsd: 0.015,
        expectedTtfbMs: 320,
        reason,
        fallbackChain,
      };
  }
}

function selectInstantPreviewTier(
  availableKeys: ByokVoiceKeyAvailability,
): ByokVoiceTierDecision | null {
  if (availableKeys.cartesia) {
    return buildTierSpec(
      'tier3_realtime_cartesia_sonic36',
      availableKeys,
      'Instant preview routed to Cartesia Sonic 3.6 (<90ms TTFB)',
      ['tier1_hero_eleven_v4', 'tier4_economy_minimax_26'],
    );
  }
  if (availableKeys.elevenLabs) {
    return {
      tier: 'tier1_hero_eleven_v4',
      provider: 'elevenlabs',
      modelId: ELEVENLABS_V4_TURBO_MODEL_ID,
      estimatedCostPer30sUsd: 0.032,
      expectedTtfbMs: 190,
      reason: 'Cartesia key absent; low-latency preview routed to ElevenLabs v4 Turbo',
      fallbackChain: ['tier4_economy_minimax_26'],
    };
  }
  if (availableKeys.falKey) {
    return buildTierSpec(
      'tier1_hero_eleven_v4',
      availableKeys,
      'Cartesia key absent; low-latency preview routed to fal.ai ElevenLabs v4 Turbo',
      ['tier4_economy_minimax_26'],
    );
  }
  return null;
}

function selectBatchOrEconomyTier(
  input: SelectOptimalByokVoiceTierInput,
): ByokVoiceTierDecision | null {
  const { useCase, availableKeys, batchVariantCount, maxCostPer30sUsd } = input;
  const isHighVolumeBatch =
    useCase === 'hook_batch_ab' ||
    (batchVariantCount !== undefined && batchVariantCount >= 4) ||
    (maxCostPer30sUsd !== undefined && maxCostPer30sUsd <= 0.015);

  if (isHighVolumeBatch) {
    if (availableKeys.fishAudio) {
      return buildTierSpec(
        'tier2_batch_fish_s3_pro',
        availableKeys,
        'High-volume hook batch routed to Fish Audio S3 Pro (~$0.0095/30s)',
        ['tier4_economy_minimax_26', 'tier1_hero_eleven_v4'],
      );
    }
    if (availableKeys.falKey) {
      return buildTierSpec(
        'tier4_economy_minimax_26',
        availableKeys,
        'Fish Audio key absent; batch hooks routed to 1-Key FAL MiniMax Speech 2.6 Turbo',
        ['tier1_hero_eleven_v4'],
      );
    }
  }

  if (useCase === 'economy_fallback') {
    if (availableKeys.falKey) {
      return buildTierSpec(
        'tier4_economy_minimax_26',
        availableKeys,
        'Economy fallback routed to MiniMax Speech 2.6 Turbo via 1-Key FAL_KEY',
        ['tier2_batch_fish_s3_pro', 'tier1_hero_eleven_v4'],
      );
    }
    if (availableKeys.fishAudio) {
      return buildTierSpec(
        'tier2_batch_fish_s3_pro',
        availableKeys,
        'FAL_KEY absent; economy fallback routed to Fish Audio S3 Pro',
        ['tier1_hero_eleven_v4'],
      );
    }
  }

  return null;
}

/**
 * Deterministically selects the optimal BYOK AI voice tier based on use case,
 * key availability, batch volume, latency, and cost ceiling.
 */
export function selectOptimalByokVoiceTier(
  input: SelectOptimalByokVoiceTierInput,
): ByokVoiceTierDecision {
  const { useCase, availableKeys, preferUltraLowLatency } = input;

  if (useCase === 'instant_preview' || preferUltraLowLatency) {
    const previewDecision = selectInstantPreviewTier(availableKeys);
    if (previewDecision) return previewDecision;
  }

  const batchOrEconomy = selectBatchOrEconomyTier(input);
  if (batchOrEconomy) return batchOrEconomy;

  if (availableKeys.elevenLabs || availableKeys.falKey) {
    return buildTierSpec(
      'tier1_hero_eleven_v4',
      availableKeys,
      'Hero commercial narration routed to ElevenLabs v4 flagship tier',
      ['tier2_batch_fish_s3_pro', 'tier4_economy_minimax_26'],
    );
  }

  if (availableKeys.fishAudio) {
    return buildTierSpec(
      'tier2_batch_fish_s3_pro',
      availableKeys,
      'Only Fish Audio BYOK key available; routed to Fish Audio S3 Pro',
      ['tier4_economy_minimax_26'],
    );
  }

  if (availableKeys.cartesia) {
    return buildTierSpec(
      'tier3_realtime_cartesia_sonic36',
      availableKeys,
      'Only Cartesia BYOK key available; routed to Cartesia Sonic 3.6',
      ['tier4_economy_minimax_26'],
    );
  }

  return buildTierSpec(
    'tier4_economy_minimax_26',
    availableKeys,
    'Default 1-Key FAL MiniMax Speech 2.6 Turbo fallback (no BYOK keys configured)',
    ['tier1_hero_eleven_v4'],
  );
}

async function fetchByokNoRedirect(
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

async function postByokAudioBytes(params: {
  endpoint: string;
  breakerKey: string;
  provider: 'fish-audio' | 'cartesia';
  modelId: string;
  headers: Record<string, string>;
  payload: Record<string, unknown>;
  userId?: string;
  timeoutMs?: number;
  signal?: AbortSignal;
  fetchImpl?: typeof fetch;
}): Promise<Result<ByokAudioBytesOutput, ByokVoiceClientError>> {
  const { endpoint, breakerKey, provider, modelId, headers, payload, signal, fetchImpl } = params;
  const keyRef = params.userId?.trim() || undefined;
  const timeoutMs = params.timeoutMs ?? DEFAULT_BYOK_TTS_TIMEOUT_MS;

  if (signal?.aborted) {
    return failure({
      code: 'ABORTED',
      message: `${provider} TTS request aborted before dispatch`,
      providerRequestDispatched: false,
    });
  }
  if (!shouldAllowRequest(breakerKey, keyRef)) {
    return failure({
      code: 'CIRCUIT_BREAKER_OPEN',
      message: `${provider} TTS circuit breaker open`,
      providerRequestDispatched: false,
    });
  }

  const combinedSignal = AbortSignal.any([
    AbortSignal.timeout(timeoutMs),
    ...(signal ? [signal] : []),
  ]);

  try {
    const res = await fetchByokNoRedirect(
      endpoint,
      {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
        signal: combinedSignal,
      },
      fetchImpl,
    );

    if (!res.ok) {
      await res.body?.cancel().catch(() => undefined);
      if (res.status === 401 || res.status === 403 || res.status === 429 || res.status >= 500) {
        recordFailure(breakerKey, classifyHttpStatus(res.status), keyRef);
      }
      return failure({
        code: `HTTP_${res.status}`,
        message: `${provider} TTS (${modelId}) failed with HTTP ${res.status}`,
        statusCode: res.status,
        providerRequestDispatched: true,
      });
    }

    const buf = await res.arrayBuffer();
    if (buf.byteLength === 0) {
      return failure({
        code: 'EMPTY_AUDIO_RESPONSE',
        message: `${provider} TTS (${modelId}) returned empty audio body`,
        providerRequestDispatched: true,
      });
    }

    recordSuccess(breakerKey, keyRef);
    return success({
      audioBytes: new Uint8Array(buf),
      contentType: res.headers.get('Content-Type') ?? 'audio/mpeg',
      modelId,
      provider,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    const kind = classifyError(err);
    recordFailure(breakerKey, kind, keyRef);
    return failure({
      code: kind === FailureKind.TIMEOUT ? 'PROVIDER_TIMEOUT' : 'NETWORK_ERROR',
      message: `${provider} TTS (${modelId}) error: ${msg}`,
      providerRequestDispatched: true,
    });
  }
}

/**
 * Optional BYOK client for Fish Audio S3 Pro (`https://api.fish.audio/v1/tts`).
 * Optimized for ~$0.0095/30s Vietnamese & multilingual affiliate hook A/B batches.
 */
export async function synthesizeFishAudioS3ProByok(
  input: FishAudioS3ProInput,
): Promise<Result<ByokAudioBytesOutput, ByokVoiceClientError>> {
  const apiKey = input.apiKey.trim();
  const cleanText = stripElevenLabsAudioTags(scrubUnsupportedSsmlTagsForElevenV4(input.text));
  if (!apiKey) {
    return failure({
      code: 'CREDENTIALS_MISSING',
      message: 'Fish Audio BYOK API key is required',
      providerRequestDispatched: false,
    });
  }
  if (!cleanText) {
    return failure({
      code: 'INVALID_INPUT',
      message: 'Narration text must be non-empty for Fish Audio S3 Pro',
      providerRequestDispatched: false,
    });
  }

  return postByokAudioBytes({
    endpoint: FISH_AUDIO_TTS_ENDPOINT,
    breakerKey: FISH_BREAKER_KEY,
    provider: 'fish-audio',
    modelId: FISH_AUDIO_S3_PRO_MODEL,
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      model: FISH_AUDIO_S3_PRO_MODEL,
    },
    payload: {
      text: cleanText,
      format: input.format ?? 'mp3',
      ...(input.referenceId?.trim() ? { reference_id: input.referenceId.trim() } : {}),
    },
    userId: input.userId,
    timeoutMs: input.timeoutMs,
    signal: input.signal,
    fetchImpl: input.fetchImpl,
  });
}

/**
 * Optional BYOK client for Cartesia Sonic 3.6 (`https://api.cartesia.ai/tts/bytes`).
 * Optimized for <90ms TTFB instant studio preview playback.
 */
export async function synthesizeCartesiaSonic36PreviewByok(
  input: CartesiaSonic36PreviewInput,
): Promise<Result<ByokAudioBytesOutput, ByokVoiceClientError>> {
  const apiKey = input.apiKey.trim();
  const voiceId = input.voiceId.trim();
  const cleanText = stripElevenLabsAudioTags(scrubUnsupportedSsmlTagsForElevenV4(input.text));
  if (!apiKey) {
    return failure({
      code: 'CREDENTIALS_MISSING',
      message: 'Cartesia BYOK API key is required',
      providerRequestDispatched: false,
    });
  }
  if (!voiceId || !cleanText) {
    return failure({
      code: 'INVALID_INPUT',
      message: 'Cartesia Sonic 3.6 requires non-empty voiceId and narration text',
      providerRequestDispatched: false,
    });
  }

  return postByokAudioBytes({
    endpoint: CARTESIA_TTS_BYTES_ENDPOINT,
    breakerKey: CARTESIA_BREAKER_KEY,
    provider: 'cartesia',
    modelId: CARTESIA_SONIC_36_MODEL,
    headers: {
      'X-API-Key': apiKey,
      'Cartesia-Version': '2025-04-16',
      'Content-Type': 'application/json',
    },
    payload: {
      model_id: CARTESIA_SONIC_36_MODEL,
      transcript: cleanText,
      voice: { mode: 'id', id: voiceId },
      language: input.language?.trim() || 'en',
      output_format: {
        container: 'wav',
        encoding: 'pcm_f32le',
        sample_rate: input.sampleRate ?? 24000,
      },
    },
    userId: input.userId,
    timeoutMs: input.timeoutMs,
    signal: input.signal,
    fetchImpl: input.fetchImpl,
  });
}

/**
 * Strips dead leading and trailing silence from Float32 PCM audio before billing
 * per-second avatar/OmniHuman lip-sync generation.
 */
export function trimAudioFirstSilenceWindow(
  samples: Float32Array,
  sampleRate: number,
  options: TrimSilenceOptions = {},
): TrimSilenceResult {
  const safeRate = Number.isFinite(sampleRate) && sampleRate >= 8000 ? sampleRate : 48000;
  if (samples.length === 0) {
    return {
      samples: new Float32Array(0),
      trimmedLeadingMs: 0,
      trimmedTrailingMs: 0,
      originalDurationMs: 0,
      trimmedDurationMs: 0,
      savedBillableSeconds: 0,
    };
  }

  const thresholdDbfs = options.thresholdDbfs ?? -45;
  const padMs = Math.max(0, options.padMs ?? 35);
  const thresholdLinear = Math.pow(10, thresholdDbfs / 20);
  const padSamples = Math.round((padMs / 1000) * safeRate);

  let firstActive = -1;
  let lastActive = -1;
  for (let i = 0; i < samples.length; i += 1) {
    const v = samples[i] ?? 0;
    if (Number.isFinite(v) && Math.abs(v) >= thresholdLinear) {
      if (firstActive === -1) firstActive = i;
      lastActive = i;
    }
  }

  const originalDurationMs = Math.round((samples.length / safeRate) * 1000);
  if (firstActive === -1 || lastActive === -1) {
    return {
      samples: new Float32Array(0),
      trimmedLeadingMs: originalDurationMs,
      trimmedTrailingMs: 0,
      originalDurationMs,
      trimmedDurationMs: 0,
      savedBillableSeconds: Math.round((originalDurationMs / 1000) * 100) / 100,
    };
  }

  const startIdx = Math.max(0, firstActive - padSamples);
  const endIdx = Math.min(samples.length, lastActive + 1 + padSamples);
  const trimmed = samples.slice(startIdx, endIdx);
  const trimmedLeadingMs = Math.round((startIdx / safeRate) * 1000);
  const trimmedTrailingMs = Math.round(((samples.length - endIdx) / safeRate) * 1000);
  const trimmedDurationMs = Math.round((trimmed.length / safeRate) * 1000);
  const savedBillableSeconds =
    Math.round(((trimmedLeadingMs + trimmedTrailingMs) / 1000) * 100) / 100;

  return {
    samples: trimmed,
    trimmedLeadingMs,
    trimmedTrailingMs,
    originalDurationMs,
    trimmedDurationMs,
    savedBillableSeconds,
  };
}
