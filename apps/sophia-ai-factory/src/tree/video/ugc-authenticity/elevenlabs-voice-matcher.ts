/**
 * ElevenLabs Gender-Matched Conversational UGC Voice Matcher
 *
 * Discovers conversational UGC voices via `GET /v1/voices`, enforces strict
 * gender parity with the cast creator, and de-prioritizes overused stock voices.
 *
 * Layer: tree (imports seed only)
 * @module tree/video/ugc-authenticity/elevenlabs-voice-matcher
 */

import { shouldAllowRequest, recordSuccess, recordFailure } from '@/seed/security/circuit-breaker';
import { logger } from '@/seed/utils/logger-utility';
import {
  classifyProviderHttpStatus,
  classifyProviderThrowError,
  fetchStrictNoRedirect,
  shortByokKeyHash,
} from './ugc-http-helpers';

export const ELEVENLABS_VOICE_ID_PATTERN = /^[A-Za-z0-9]{15,32}$/;
export const OVERUSED_STOCK_VOICE_IDS = { sarah: 'EXAVITQu4vr4xnSDxMaL', george: 'JBFqnCBsd6RMkjVDRZzb' } as const;
export const LEGACY_SUNSET_DEFAULT_VOICE_IDS = OVERUSED_STOCK_VOICE_IDS;
export const ELEVENLABS_INFINITY_PRESET_VOICE_IDS = {
  female: 'cgSgspJ2msm6clMCkdW9',
  male: 'cjVigY5qzO86Huf0OWal',
} as const;
export const LEGACY_DEFAULT_VOICE_SUNSET_EPOCH_MS = Date.parse('2027-01-01T00:00:00Z');

const ELEVENLABS_VOICES_URL = 'https://api.elevenlabs.io/v1/voices';
const VOICES_BREAKER_SERVICE = 'elevenlabs-voices';
const VOICES_TIMEOUT_MS = 8_000;
const VOICE_CACHE_TTL_MS = 10 * 60 * 1000;
const MAX_VOICE_CACHE_ENTRIES = 500;

const CONVERSATIONAL_UGC_RE = /\b(conversational|social_media|social media|ugc|casual|natural)\b/i;
const INFINITY_V4_RE = /\b(infinity|voice[_ -]?design[_ -]?v4)\b/i;
const PENALIZED_STYLE_RE = /\b(character|animation|audiobook|news|old|raspy|whisper)\b/i;
const YOUNG_OR_MIDDLE_AGE_RE = /^(young|middle[_ ]?aged)$/i;
const VIETNAMESE_OR_MULTI_RE = /\b(vi|vietnamese|multilingual)\b/i;

export interface ElevenLabsVoiceLabels {
  gender?: string;
  age?: string;
  use_case?: string;
  accent?: string;
  descriptive?: string;
  language?: string;
  [key: string]: string | undefined;
}

export interface ElevenLabsVoiceRecord {
  voice_id: string;
  name?: string;
  category?: string;
  description?: string;
  labels?: ElevenLabsVoiceLabels;
  verified_languages?: Array<{ language?: string; model_id?: string }>;
}

export interface ScoreConversationalVoiceParams {
  locale: 'en' | 'vi';
  targetGender?: 'male' | 'female';
  nowMs?: number;
}

export interface ResolveMatchedVoiceParams {
  apiKey: string;
  locale: 'en' | 'vi';
  targetGender?: 'male' | 'female';
  explicitVoiceId?: string;
  fetchImpl?: typeof fetch;
  nowMs?: number;
}

const voiceMatchCache = new Map<string, { voiceId: string; expiresAtMs: number }>();

export function clearElevenLabsVoiceMatchCache(): void {
  voiceMatchCache.clear();
}

export function getPresetElevenLabsVoiceId(
  _locale: 'en' | 'vi',
  targetGender?: 'male' | 'female',
): string {
  return targetGender === 'male'
    ? ELEVENLABS_INFINITY_PRESET_VOICE_IDS.male
    : ELEVENLABS_INFINITY_PRESET_VOICE_IDS.female;
}

function normalizeGender(raw?: string): 'male' | 'female' | null {
  const g = raw?.toLowerCase().trim();
  return g === 'male' || g === 'female' ? g : null;
}

function scoreVoiceTraitsAndLocale(
  voice: ElevenLabsVoiceRecord,
  labels: ElevenLabsVoiceLabels,
  locale: 'en' | 'vi',
): number {
  let score = 0;
  const descriptiveBlob = [labels.use_case, labels.descriptive, voice.description, voice.name]
    .filter(Boolean)
    .join(' ');
  if (CONVERSATIONAL_UGC_RE.test(descriptiveBlob)) score += 25;
  if (labels.age && YOUNG_OR_MIDDLE_AGE_RE.test(labels.age.trim())) score += 15;

  const infinityBlob = [voice.category, descriptiveBlob].filter(Boolean).join(' ');
  if (INFINITY_V4_RE.test(infinityBlob)) score += 20;

  if (locale === 'vi') {
    const langBlob = [
      labels.language,
      voice.description,
      ...(voice.verified_languages?.map((l) => `${l.language ?? ''} ${l.model_id ?? ''}`) ?? []),
    ]
      .filter(Boolean)
      .join(' ');
    if (VIETNAMESE_OR_MULTI_RE.test(langBlob)) score += 15;
  }

  const penaltyBlob = [labels.use_case, labels.descriptive, labels.age, voice.description]
    .filter(Boolean)
    .join(' ');
  if (PENALIZED_STYLE_RE.test(penaltyBlob)) score -= 40;
  return score;
}

export function scoreConversationalUgcVoice(
  voice: ElevenLabsVoiceRecord,
  params: ScoreConversationalVoiceParams,
): number {
  const { locale, targetGender } = params;
  const nowMs = params.nowMs ?? Date.now();
  const labels = voice.labels ?? {};
  const voiceGender = normalizeGender(labels.gender);

  if (targetGender && voiceGender && voiceGender !== targetGender) return -Infinity;

  const isLegacySunsetVoice =
    voice.voice_id === LEGACY_SUNSET_DEFAULT_VOICE_IDS.sarah ||
    voice.voice_id === LEGACY_SUNSET_DEFAULT_VOICE_IDS.george;

  if (isLegacySunsetVoice && nowMs >= LEGACY_DEFAULT_VOICE_SUNSET_EPOCH_MS) {
    return -Infinity;
  }

  let score = scoreVoiceTraitsAndLocale(voice, labels, locale);
  if (targetGender && voiceGender === targetGender) score += 40;
  else if (targetGender && !voiceGender) score -= 20;

  if (isLegacySunsetVoice) score -= 60;
  return score;
}

function setBoundedCacheEntry(cacheKey: string, voiceId: string, now: number): void {
  if (voiceMatchCache.size >= MAX_VOICE_CACHE_ENTRIES) {
    for (const [k, v] of voiceMatchCache.entries()) {
      if (v.expiresAtMs <= now) voiceMatchCache.delete(k);
    }
    if (voiceMatchCache.size >= MAX_VOICE_CACHE_ENTRIES) {
      const oldest = voiceMatchCache.keys().next().value;
      if (oldest) voiceMatchCache.delete(oldest);
    }
  }
  voiceMatchCache.set(cacheKey, { voiceId, expiresAtMs: now + VOICE_CACHE_TTL_MS });
}

async function fetchAccountVoices(apiKey: string, keyHash: string, fetchImpl?: typeof fetch): Promise<ElevenLabsVoiceRecord[] | null> {
  if (!shouldAllowRequest(VOICES_BREAKER_SERVICE, keyHash)) return null;
  const res = await fetchStrictNoRedirect(
    ELEVENLABS_VOICES_URL,
    { method: 'GET', headers: { 'xi-api-key': apiKey, Accept: 'application/json' }, signal: AbortSignal.timeout(VOICES_TIMEOUT_MS) },
    fetchImpl,
  );
  if (!res.ok) {
    recordFailure(VOICES_BREAKER_SERVICE, classifyProviderHttpStatus(res.status), keyHash);
    return null;
  }
  recordSuccess(VOICES_BREAKER_SERVICE, keyHash);
  const body = (await res.json()) as { voices?: unknown };
  return Array.isArray(body.voices) ? (body.voices as ElevenLabsVoiceRecord[]) : null;
}

export async function resolveMatchedConversationalVoiceId(params: ResolveMatchedVoiceParams): Promise<string> {
  const { apiKey, locale, targetGender, explicitVoiceId, fetchImpl } = params;
  const trimmedExplicit = explicitVoiceId?.trim();
  if (trimmedExplicit && ELEVENLABS_VOICE_ID_PATTERN.test(trimmedExplicit)) return trimmedExplicit;

  const fallbackId = getPresetElevenLabsVoiceId(locale, targetGender);
  const trimmedKey = apiKey.trim();
  if (!trimmedKey) return fallbackId;

  const now = params.nowMs ?? Date.now();
  const keyHash = shortByokKeyHash(trimmedKey);
  const cacheKey = `${keyHash}:${targetGender ?? 'any'}:${locale}`;
  const cached = voiceMatchCache.get(cacheKey);
  if (cached && cached.expiresAtMs > now) return cached.voiceId;

  try {
    const voices = await fetchAccountVoices(trimmedKey, keyHash, fetchImpl);
    if (!voices?.length) return fallbackId;

    let bestVoiceId: string | null = null;
    let bestScore = -Infinity;
    for (const voice of voices) {
      if (!voice?.voice_id || !ELEVENLABS_VOICE_ID_PATTERN.test(voice.voice_id)) continue;
      const score = scoreConversationalUgcVoice(voice, { locale, targetGender, nowMs: now });
      if (score > bestScore) {
        bestScore = score;
        bestVoiceId = voice.voice_id;
      }
    }
    if (!bestVoiceId || bestScore === -Infinity) return fallbackId;

    setBoundedCacheEntry(cacheKey, bestVoiceId, now);
    return bestVoiceId;
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    recordFailure(VOICES_BREAKER_SERVICE, classifyProviderThrowError(msg), keyHash);
    logger.warn('resolveMatchedConversationalVoiceId: /v1/voices failed, using preset', { locale, targetGender: targetGender ?? null, error: msg });
    return fallbackId;
  }
}
