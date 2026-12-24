/**
 * 3-Bus Commercial Soundscape Planner & fal.ai BGM Generator
 *
 * Submits `cassetteai/music-generator` instrumental BGM jobs and builds
 * SSRF-validated `fal-ai/ffmpeg-api/compose` `tracks[]` (video + voiceover + BGM + SFX).
 *
 * Layer: tree (imports seed + sibling tree/video/realism only)
 * @module tree/video/commercial-spine/commercial-soundscape-planner
 */

import { success, failure, type Result } from '@/seed/types/result';
import {
  assertHttpsMediaUrl,
  pollFalQueueStatus,
  submitFalQueueJob,
  type FalClientError,
} from '@/tree/video/realism/fal-queue-ssrf-client';

export const FAL_COMMERCIAL_BGM_MODEL = 'cassetteai/music-generator';
export const COMMERCIAL_BGM_MIN_DURATION_SEC = 15;
export const COMMERCIAL_BGM_MAX_DURATION_SEC = 30;

export type CommercialBgmMood = 'upbeat_tech_ugc' | 'minimal_lofi_saas';

export const COMMERCIAL_BGM_PROMPTS: Readonly<Record<CommercialBgmMood, string>> = {
  minimal_lofi_saas:
    'Subtle modern minimal tech lo-fi beat, clean sub-bass pulse, crisp rimshot groove, commercial SaaS ad underscore, strictly instrumental, no vocals, ducked mid-range clarity for voiceover',
  upbeat_tech_ugc:
    'Upbeat modern tech startup UGC instrumental underscore, light rhythmic synth pluck, tight soft kick and crisp percussion, energetic yet unobtrusive, strictly instrumental, no vocals, ducked mid-range clarity for voiceover',
};

export interface CommercialBgmJobParams {
  apiKey: string;
  durationSec: number;
  mood?: CommercialBgmMood;
  userId?: string;
}

export interface CommercialBgmJob {
  readonly jobId: string;
  readonly modelId: string;
  readonly mood: CommercialBgmMood;
  readonly durationSec: number;
  readonly status: 'QUEUED' | 'IN_PROGRESS' | 'COMPLETED';
  readonly audioUrl?: string;
  readonly statusUrl?: string;
  readonly responseUrl?: string;
}

export interface ComposeSegmentInput {
  readonly url: string;
  readonly timestampMs: number;
  readonly durationMs: number;
}

export interface FalComposeKeyframe {
  readonly url: string;
  readonly timestamp: number;
  readonly duration: number;
}

export interface FalComposeTrack {
  readonly id: 'primary_video' | 'voiceover' | 'bgm_bed' | 'transition_sfx' | 'room_tone_bed';
  readonly type: 'video' | 'audio';
  readonly keyframes: readonly FalComposeKeyframe[];
}

export interface BuildFalMultiAudioComposeTracksParams {
  readonly visualSegments: readonly ComposeSegmentInput[];
  readonly voiceoverUrl: string;
  readonly totalDurationMs: number;
  readonly bgmUrl?: string;
  readonly transitionSfxUrls?: readonly ComposeSegmentInput[];
  readonly roomToneUrl?: string;
}

function clampBgmDurationSec(durationSec: number): number {
  const safe = Number.isFinite(durationSec) ? Math.round(durationSec) : COMMERCIAL_BGM_MIN_DURATION_SEC;
  return Math.max(COMMERCIAL_BGM_MIN_DURATION_SEC, Math.min(COMMERCIAL_BGM_MAX_DURATION_SEC, safe));
}

function extractAudioUrl(raw: Record<string, unknown>): string | undefined {
  const candidates = [
    (raw.audio_file as { url?: unknown } | undefined)?.url,
    (raw.audio as { url?: unknown } | undefined)?.url,
  ];
  return candidates.find((u): u is string => typeof u === 'string' && u.trim().length > 0)?.trim();
}

function validateSegmentTiming(segment: ComposeSegmentInput, label: string): void {
  if (!Number.isFinite(segment.timestampMs) || segment.timestampMs < 0) {
    throw new Error(`INVALID_COMPOSE_TIMING: ${label}.timestampMs must be >= 0`);
  }
  if (!Number.isFinite(segment.durationMs) || Math.round(segment.durationMs) <= 0) {
    throw new Error(`INVALID_COMPOSE_TIMING: ${label}.durationMs must round to >= 1ms`);
  }
}

/**
 * Submits a fast instrumental commercial BGM job to `cassetteai/music-generator`.
 */
export async function submitFalCommercialBgmJob(
  params: CommercialBgmJobParams,
): Promise<Result<CommercialBgmJob, FalClientError>> {
  const apiKey = params.apiKey.trim();
  if (!apiKey) return failure({ code: 'INVALID_API_KEY', message: 'fal.ai API key is required' });

  const mood: CommercialBgmMood = params.mood ?? 'minimal_lofi_saas';
  const durationSec = clampBgmDurationSec(params.durationSec);
  const submitted = await submitFalQueueJob({
    apiKey,
    modelId: FAL_COMMERCIAL_BGM_MODEL,
    payload: { prompt: COMMERCIAL_BGM_PROMPTS[mood], duration: durationSec },
    userId: params.userId,
  });
  if (!submitted.ok) return submitted;

  const audioUrl = extractAudioUrl(submitted.value.raw);
  return success({
    jobId: submitted.value.requestId,
    modelId: FAL_COMMERCIAL_BGM_MODEL,
    mood,
    durationSec,
    status: audioUrl ? 'COMPLETED' : submitted.value.status,
    ...(audioUrl ? { audioUrl } : {}),
    statusUrl: submitted.value.statusUrl,
    responseUrl: submitted.value.responseUrl,
  });
}

export async function pollFalCommercialBgmJob(params: {
  apiKey: string;
  statusUrl: string;
  responseUrl?: string;
  userId?: string;
  maxWaitMs?: number;
  pollIntervalMs?: number;
}): Promise<Result<{ audioUrl: string; raw: Record<string, unknown> }, FalClientError>> {
  const polled = await pollFalQueueStatus(params);
  if (!polled.ok) return polled;

  const audioUrl = extractAudioUrl(polled.value);
  if (!audioUrl) {
    return failure({ code: 'FAL_MISSING_AUDIO_URL', message: 'fal.ai commercial BGM job completed without audio_file.url or audio.url' });
  }
  return success({ audioUrl, raw: polled.value });
}

/**
 * Builds SSRF-validated multi-track `fal-ai/ffmpeg-api/compose` `tracks[]`
 * combining primary video, voiceover, optional BGM bed, and optional transition SFX keyframes.
 */
export function buildFalMultiAudioComposeTracks(
  params: BuildFalMultiAudioComposeTracksParams,
): { readonly tracks: readonly FalComposeTrack[] } {
  if (params.visualSegments.length === 0) {
    throw new Error('INVALID_COMPOSE_TRACKS: visualSegments must contain at least one segment');
  }
  if (!Number.isFinite(params.totalDurationMs) || params.totalDurationMs <= 0) {
    throw new Error('INVALID_COMPOSE_TRACKS: totalDurationMs must be > 0');
  }

  const videoKeyframes: FalComposeKeyframe[] = params.visualSegments.map((seg, idx) => {
    validateSegmentTiming(seg, `visualSegments[${idx}]`);
    return {
      url: assertHttpsMediaUrl(seg.url, `visualSegments[${idx}].url`),
      timestamp: Math.round(seg.timestampMs),
      duration: Math.round(seg.durationMs),
    };
  });

  const safeVoiceoverUrl = assertHttpsMediaUrl(params.voiceoverUrl, 'voiceoverUrl');
  const totalMs = Math.round(params.totalDurationMs);
  const tracks: FalComposeTrack[] = [
    { id: 'primary_video', type: 'video', keyframes: videoKeyframes },
    { id: 'voiceover', type: 'audio', keyframes: [{ url: safeVoiceoverUrl, timestamp: 0, duration: totalMs }] },
  ];

  if (params.bgmUrl?.trim()) {
    const safeBgmUrl = assertHttpsMediaUrl(params.bgmUrl, 'bgmUrl');
    tracks.push({ id: 'bgm_bed', type: 'audio', keyframes: [{ url: safeBgmUrl, timestamp: 0, duration: totalMs }] });
  }

  if (params.transitionSfxUrls && params.transitionSfxUrls.length > 0) {
    const sfxKeyframes: FalComposeKeyframe[] = params.transitionSfxUrls.map((sfx, idx) => {
      validateSegmentTiming(sfx, `transitionSfxUrls[${idx}]`);
      return {
        url: assertHttpsMediaUrl(sfx.url, `transitionSfxUrls[${idx}].url`),
        timestamp: Math.round(sfx.timestampMs),
        duration: Math.round(sfx.durationMs),
      };
    });
    tracks.push({ id: 'transition_sfx', type: 'audio', keyframes: sfxKeyframes });
  }

  if (params.roomToneUrl?.trim()) {
    const safeRoomToneUrl = assertHttpsMediaUrl(params.roomToneUrl, 'roomToneUrl');
    tracks.push({
      id: 'room_tone_bed',
      type: 'audio',
      keyframes: [{ url: safeRoomToneUrl, timestamp: 0, duration: totalMs }],
    });
  }

  return { tracks };
}
