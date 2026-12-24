/**
 * ElevenLabs API Client — voice selection, API call, UGC v3 profile,
 * `/with-timestamps` word alignment, and audio storage.
 * Do not import from text-to-speech-generator-elevenlabs.ts here.
 *
 * @module ai/elevenlabs-api-client
 */

import { Tier } from '@/seed/types';
import { parseMp3DurationSeconds } from '@/seed/audio/mp3-duration';
import { ProviderQuotaExceededError, ProviderInvalidKeyError } from '@/seed/services/errors';
import { shouldAllowRequest, recordSuccess, recordFailure } from '@/seed/security/circuit-breaker';
import { classifyHttpStatus, classifyError } from '@/seed/types/failure-kind';
import {
  getDefaultVoiceId,
  uploadAudioToStorage,
  generateMockVoiceover,
  type VoiceoverOutput,
} from './elevenlabs-storage-helpers';
import {
  ELEVENLABS_V3_MODEL_ID,
  ELEVENLABS_V2_MODEL_ID,
  ELEVENLABS_UGC_VOICE_SETTINGS,
  stripElevenLabsAudioTags,
  alignCharactersToWords,
  decodeBase64ToBytes,
  type ElevenLabsCharacterAlignment,
  type WordTiming,
} from './elevenlabs-ugc-helpers';

export { getDefaultVoiceId, uploadAudioToStorage, generateMockVoiceover };
export type { VoiceoverOutput, WordTiming };

export interface ElevenLabsClientDeps {
  withTimeout?: (url: string, options: RequestInit & { provider?: string }) => Promise<Response>;
  uploadToR2?: (data: ArrayBuffer, mime: string, key: string) => Promise<string>;
  keyRef?: string;
  userId?: string;
  /** Enable ElevenLabs v3 UGC conversational voice profile with automatic v2 tag-stripping fallback. */
  ugcMode?: boolean;
  /** Request `/with-timestamps` to extract millisecond-accurate word timings for karaoke captions. */
  withTimestamps?: boolean;
}

const ELEVENLABS_BASE_URL = 'https://api.elevenlabs.io/v1/text-to-speech';
const ELEVENLABS_VOICES_URL = 'https://api.elevenlabs.io/v1/voices';
const FALLBACK_PREMADE_VOICE_ID = 'EXAVITQu4vr4xnSDxMaL';
const FALLBACK_HTTP_STATUSES = new Set([400, 404, 422]);

async function resolveAccessiblePremadeVoiceId(
  apiKey: string,
  failedVoiceId: string,
): Promise<string | null> {
  try {
    const res = await fetch(ELEVENLABS_VOICES_URL, {
      method: 'GET',
      headers: { 'xi-api-key': apiKey, Accept: 'application/json' },
      signal: AbortSignal.timeout(5_000),
    });
    if (res.ok) {
      const data = (await res.json()) as { voices?: Array<{ voice_id?: string; category?: string }> };
      const voices = Array.isArray(data.voices) ? data.voices : [];
      const candidate =
        voices.find((v) => v.voice_id && v.voice_id !== failedVoiceId && v.category === 'premade') ??
        voices.find((v) => v.voice_id && v.voice_id !== failedVoiceId);
      if (candidate?.voice_id) return candidate.voice_id;
    }
  } catch {
    // Fall back to known premade voice ID below
  }
  return failedVoiceId !== FALLBACK_PREMADE_VOICE_ID ? FALLBACK_PREMADE_VOICE_ID : null;
}

async function isLibraryVoicePaywallError(response: Response): Promise<boolean> {
  if (response.status !== 402) return false;
  const text = await response.clone().text().catch(() => '');
  return text.includes('paid_plan_required') || text.toLowerCase().includes('library voices');
}

function buildVoiceSettings(tier: Tier, ugcMode?: boolean) {
  if (ugcMode) return { ...ELEVENLABS_UGC_VOICE_SETTINGS };
  return {
    stability: 0.5,
    similarity_boost: 0.75,
    style: tier === 'ENTERPRISE' ? 0.5 : 0.0,
    use_speaker_boost: tier !== 'BASIC',
  };
}

async function callElevenLabsEndpoint(params: {
  voiceId: string;
  apiKey: string;
  text: string;
  modelId: string;
  voiceSettings: ReturnType<typeof buildVoiceSettings>;
  withTimestamps: boolean;
  deps?: ElevenLabsClientDeps;
}): Promise<Response> {
  const { voiceId, apiKey, text, modelId, voiceSettings, withTimestamps, deps } = params;
  const endpoint = withTimestamps
    ? `${ELEVENLABS_BASE_URL}/${encodeURIComponent(voiceId)}/with-timestamps`
    : `${ELEVENLABS_BASE_URL}/${encodeURIComponent(voiceId)}`;
  const headers: Record<string, string> = {
    Accept: withTimestamps ? 'application/json' : 'audio/mpeg',
    'Content-Type': 'application/json',
    'xi-api-key': apiKey,
  };
  const body = JSON.stringify({ text, model_id: modelId, voice_settings: voiceSettings });

  if (deps?.withTimeout) {
    return deps.withTimeout(endpoint, { method: 'POST', headers, body, provider: 'elevenlabs' });
  }
  return fetch(endpoint, { method: 'POST', headers, body });
}

async function executeWithFallbacks(params: {
  rawText: string;
  voiceId: string;
  apiKey: string;
  tier: Tier;
  deps?: ElevenLabsClientDeps;
}): Promise<{ response: Response; modelId: string; textUsed: string; usedTimestamps: boolean }> {
  const useUgc = params.deps?.ugcMode === true;
  let activeVoiceId = params.voiceId;
  let modelId = useUgc ? ELEVENLABS_V3_MODEL_ID : ELEVENLABS_V2_MODEL_ID;
  let textUsed = useUgc ? params.rawText : stripElevenLabsAudioTags(params.rawText);
  let usedTimestamps = params.deps?.withTimestamps === true;
  const voiceSettings = buildVoiceSettings(params.tier, useUgc);

  const invoke = () =>
    callElevenLabsEndpoint({
      voiceId: activeVoiceId,
      apiKey: params.apiKey,
      text: textUsed,
      modelId,
      voiceSettings,
      withTimestamps: usedTimestamps,
      deps: params.deps,
    });

  let response = await invoke();

  if (await isLibraryVoicePaywallError(response)) {
    const fallbackVoice = await resolveAccessiblePremadeVoiceId(params.apiKey, activeVoiceId);
    if (fallbackVoice) {
      activeVoiceId = fallbackVoice;
      response = await invoke();
    }
  }

  if (!response.ok && modelId === ELEVENLABS_V3_MODEL_ID && FALLBACK_HTTP_STATUSES.has(response.status)) {
    modelId = ELEVENLABS_V2_MODEL_ID;
    textUsed = stripElevenLabsAudioTags(params.rawText);
    response = await invoke();
  }

  if (!response.ok && usedTimestamps && FALLBACK_HTTP_STATUSES.has(response.status)) {
    usedTimestamps = false;
    response = await invoke();
  }

  return { response, modelId, textUsed, usedTimestamps };
}

async function throwElevenLabsHttpError(response: Response, keyRef?: string): Promise<never> {
  const isUpstreamOutage = response.status === 429 || response.status >= 500;
  const isScopedAuthFailure = Boolean(keyRef) && (response.status === 401 || response.status === 403);
  if (isUpstreamOutage || isScopedAuthFailure) {
    recordFailure('elevenlabs', classifyHttpStatus(response.status), keyRef);
  }
  const errorText = await response.text();
  if (response.status === 401 || response.status === 403) {
    throw new ProviderInvalidKeyError('elevenlabs', errorText);
  }
  if (response.status === 429 || response.status === 402) {
    throw new ProviderQuotaExceededError('elevenlabs', errorText);
  }
  throw new Error(`ElevenLabs API failed: ${response.status} - ${errorText}`);
}

async function decodeElevenLabsResponse(
  response: Response,
  usedTimestamps: boolean,
): Promise<{ audioBytes: Uint8Array; wordTimings?: WordTiming[] }> {
  if (!usedTimestamps) {
    return { audioBytes: new Uint8Array(await response.arrayBuffer()) };
  }
  const json = (await response.json()) as {
    audio_base64?: string;
    alignment?: ElevenLabsCharacterAlignment | null;
    normalized_alignment?: ElevenLabsCharacterAlignment | null;
  };
  if (!json.audio_base64) {
    throw new Error('ElevenLabs /with-timestamps returned missing audio_base64');
  }
  return {
    audioBytes: decodeBase64ToBytes(json.audio_base64),
    wordTimings: alignCharactersToWords(json.alignment ?? json.normalized_alignment),
  };
}

/** Real ElevenLabs API integration with per-tenant circuit breaker isolation */
export async function generateElevenLabsVoiceover(
  text: string,
  tier: Tier,
  apiKey: string,
  voiceId?: string,
  deps?: ElevenLabsClientDeps,
  keyRefParam?: string,
): Promise<VoiceoverOutput> {
  const effectiveKeyRef = deps?.keyRef ?? deps?.userId ?? keyRefParam;
  const defaultVoiceId = voiceId || getDefaultVoiceId(tier);

  if (!shouldAllowRequest('elevenlabs', effectiveKeyRef)) {
    throw new Error('[ElevenLabs] Circuit breaker open for elevenlabs');
  }

  let outcome: Awaited<ReturnType<typeof executeWithFallbacks>>;
  try {
    outcome = await executeWithFallbacks({ rawText: text, voiceId: defaultVoiceId, apiKey, tier, deps });
  } catch (error) {
    if (error instanceof Error && error.message.includes('Circuit breaker')) throw error;
    recordFailure('elevenlabs', classifyError(error), effectiveKeyRef);
    throw error;
  }

  if (!outcome.response.ok) {
    await throwElevenLabsHttpError(outcome.response, effectiveKeyRef);
  }

  recordSuccess('elevenlabs', effectiveKeyRef);
  const { audioBytes, wordTimings } = await decodeElevenLabsResponse(
    outcome.response,
    outcome.usedTimestamps,
  );

  const audioBuffer = audioBytes.buffer.slice(
    audioBytes.byteOffset,
    audioBytes.byteOffset + audioBytes.byteLength,
  ) as ArrayBuffer;
  const audioUrl = await uploadAudioToStorage(audioBytes, {
    userId: effectiveKeyRef || 'elevenlabs',
    uploadToR2: deps?.uploadToR2,
  });

  const parsedDuration = parseMp3DurationSeconds(audioBuffer);
  const lastWordEnd = wordTimings?.at(-1)?.endSec;
  const fallbackDuration =
    lastWordEnd && lastWordEnd > 0 ? Math.ceil(lastWordEnd) : Math.max(1, Math.floor(outcome.textUsed.length / 15));

  return {
    audio_url: audioUrl,
    duration: parsedDuration ?? fallbackDuration,
    audio_buffer: audioBuffer,
    provider: 'elevenlabs',
    isMock: false,
    modelId: outcome.modelId,
    ...(wordTimings ? { wordTimings } : {}),
  };
}
