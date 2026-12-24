/**
 * Niche Voiceover Generator
 *
 * Orchestrates text-to-speech synthesis for niche video campaigns
 * using strict tenant/workspace ElevenLabs BYOK credentials.
 * Never falls back to platform environment keys or mock audio as live success.
 *
 * Layer: tree (domain reusable logic)
 * @module tree/video/render/niche-voiceover-generator
 */

import { generateVoiceover, type VoiceoverOutput } from '@/seed/ai/text-to-speech-generator-elevenlabs';
import {
  formatUgcScriptWithCue,
  type UgcAudioCue,
  type WordTiming,
} from '@/seed/ai/elevenlabs-ugc-helpers';
import { logger } from '@/seed/utils/logger-utility';
import { toError } from '@/seed/utils/to-error';
import type { GlobalVideoLocale } from '@/seed/i18n/global-video-languages';
import { resolveVideoPersona } from '@/tree/audience/persona-gender-resolver';
import { lookupUserApiKey, type UserApiKeyLookupResult } from '@/tree/byok/user-api-key-store';
import { synthesizeFalUnifiedTts } from '@/tree/video/audio/fal-unified-tts-client';
import { sanitizeCommercialNarrationAndCta } from '@/tree/video/commercial-spine/commercial-script-cta-sanitizer';
import {
  ELEVENLABS_VOICE_ID_PATTERN,
  getPresetElevenLabsVoiceId,
  resolveMatchedConversationalVoiceId,
} from '@/tree/video/ugc-authenticity/elevenlabs-voice-matcher';

export interface GenerateNicheVoiceoverInput {
  planId: string;
  userId: string;
  tenantId?: string;
  narrationText: string;
  productName?: string;
  locale?: 'en' | 'vi';
  /** Native 12-language buyer locale for MiniMax TTS `language_boost` & CTA sanitizer. */
  videoLanguage?: GlobalVideoLocale;
  voiceId?: string;
  niche?: string;
  mabPreferredGender?: 'male' | 'female';
  /** Enable ElevenLabs v3 UGC conversational voice profile with v2 tag-stripping fallback. */
  ugcMode?: boolean;
  /** Request `/with-timestamps` word timings for karaoke captions. */
  withTimestamps?: boolean;
  /** Optional inline hook emotional delivery cue for ElevenLabs v3 (auto-stripped on v2 fallback). */
  hookCue?: UgcAudioCue;
  /** Prefer 1-Key `fal-ai` unified TTS directly without calling dedicated ElevenLabs first. */
  preferFalTts?: boolean;
}

export type VoiceoverFailureCode =
  | 'CREDENTIALS_MISSING'
  | 'PROVIDER_AUTH_FAILED'
  | 'PROVIDER_QUOTA_EXCEEDED'
  | 'PROVIDER_TIMEOUT'
  | 'MOCK_OUTPUT_REJECTED'
  | 'PROVIDER_FAILED';

export interface NicheVoiceoverResult {
  success: boolean;
  audioUrl?: string;
  durationSec?: number;
  provider: 'elevenlabs' | 'fal-tts' | 'mock';
  modelId?: string;
  wordTimings?: WordTiming[];
  error?: string;
  errorCode?: VoiceoverFailureCode;
  /** True when the HTTP request to ElevenLabs or fal.ai TTS was already dispatched or may have been dispatched. */
  providerRequestDispatched?: boolean;
  /** True when the provider outcome could not be determined (timeout / network drop after dispatch). */
  outcomeUncertain?: boolean;
}

export interface NicheVoiceoverDeps {
  resolveByokKey?: (ownerId: string) => Promise<string | null>;
  /** Status-aware resolver. When supplied it wins over `resolveByokKey`, so a
   *  store failure can be told apart from a genuinely absent key. */
  resolveByokKeyStatus?: (ownerId: string) => Promise<UserApiKeyLookupResult>;
  /** Optional status-aware resolver for 1-Key `fal-ai` unified TTS fallback. */
  resolveFalByokKeyStatus?: (ownerId: string) => Promise<UserApiKeyLookupResult>;
  synthesize?: typeof generateVoiceover;
  /** Optional override for 1-Key `fal-ai` unified TTS synthesizer (tests/orchestrators). */
  synthesizeFalTts?: typeof synthesizeFalUnifiedTts;
  /** Optional R2 upload callback injected by forest/ orchestrators to persist MP3 bytes. */
  uploadToR2?: (data: ArrayBuffer, mime: string, key: string) => Promise<string>;
  /** Optional fetch implementation for ElevenLabs `/v1/voices` conversational voice discovery. */
  fetchImpl?: typeof fetch;
  /** Optional custom voice matcher override for tests/orchestrators. */
  resolveVoiceId?: typeof resolveMatchedConversationalVoiceId;
}

function resolveOfflineFallbackVoiceId(params: {
  explicitVoiceId?: string;
  locale: 'en' | 'vi';
  targetGender?: 'male' | 'female';
}): string {
  const trimmed = params.explicitVoiceId?.trim();
  if (trimmed && ELEVENLABS_VOICE_ID_PATTERN.test(trimmed)) {
    return trimmed;
  }
  return getPresetElevenLabsVoiceId(params.locale, params.targetGender);
}

type VoiceKeyResolution =
  | { status: 'FOUND'; key: string }
  | { status: 'MISSING' }
  | { status: 'STORE_FAILED' };

function classifyLookupResult(result: UserApiKeyLookupResult): VoiceKeyResolution {
  if (result.status === 'FOUND') {
    const key = result.key?.trim();
    return key ? { status: 'FOUND', key } : { status: 'MISSING' };
  }
  return result.status === 'NOT_CONFIGURED' ? { status: 'MISSING' } : { status: 'STORE_FAILED' };
}

async function resolveOwnerVoiceKey(
  owner: string,
  deps?: NicheVoiceoverDeps,
): Promise<VoiceKeyResolution> {
  if (deps?.resolveByokKeyStatus) {
    return classifyLookupResult(await deps.resolveByokKeyStatus(owner));
  }
  if (deps?.resolveByokKey) {
    const legacyKey = (await deps.resolveByokKey(owner))?.trim();
    return legacyKey ? { status: 'FOUND', key: legacyKey } : { status: 'MISSING' };
  }
  return classifyLookupResult(await lookupUserApiKey(owner, 'elevenlabs'));
}

/**
 * Resolve the workspace's ElevenLabs key.
 *
 * Prefers the status-aware resolver, which can tell a store or decryption
 * failure from a genuinely absent key. The legacy `resolveByokKey` dep returns
 * a bare key or null and cannot convey a failure, so it keeps its existing
 * meaning: null is "no usable key".
 */
async function resolveTenantVoiceByokKey(
  userId: string,
  tenantId: string | undefined,
  deps?: NicheVoiceoverDeps,
): Promise<VoiceKeyResolution> {
  const owners = tenantId && tenantId !== userId ? [userId, tenantId] : [userId];

  let storeFailed = false;
  for (const owner of owners) {
    const resolved = await resolveOwnerVoiceKey(owner, deps);
    if (resolved.status === 'FOUND') {
      return resolved;
    }
    if (resolved.status === 'STORE_FAILED') {
      storeFailed = true;
    }
  }

  return storeFailed ? { status: 'STORE_FAILED' } : { status: 'MISSING' };
}

async function resolveTenantFalVoiceByokKey(
  userId: string,
  tenantId: string | undefined,
  deps?: NicheVoiceoverDeps,
): Promise<VoiceKeyResolution> {
  if (!deps?.resolveFalByokKeyStatus && (deps?.resolveByokKeyStatus || deps?.resolveByokKey)) {
    return { status: 'MISSING' };
  }

  const owners = tenantId && tenantId !== userId ? [userId, tenantId] : [userId];
  let storeFailed = false;
  for (const owner of owners) {
    const raw = deps?.resolveFalByokKeyStatus
      ? await deps.resolveFalByokKeyStatus(owner)
      : await lookupUserApiKey(owner, 'fal-ai');
    const resolved = classifyLookupResult(raw);
    if (resolved.status === 'FOUND') {
      return resolved;
    }
    if (resolved.status === 'STORE_FAILED') {
      storeFailed = true;
    }
  }

  return storeFailed ? { status: 'STORE_FAILED' } : { status: 'MISSING' };
}

function classifyFalTtsFailure(err: {
  code: string;
  message: string;
  statusCode?: number;
  providerRequestDispatched: boolean;
  outcomeUncertain: boolean;
}): NicheVoiceoverResult {
  let errorCode: VoiceoverFailureCode = 'PROVIDER_FAILED';
  if (err.statusCode === 401 || err.statusCode === 403) {
    errorCode = 'PROVIDER_AUTH_FAILED';
  } else if (err.statusCode === 429 || err.statusCode === 402) {
    errorCode = 'PROVIDER_QUOTA_EXCEEDED';
  } else if (err.code === 'PROVIDER_TIMEOUT' || err.code === 'ABORTED') {
    errorCode = 'PROVIDER_TIMEOUT';
  }
  return {
    success: false,
    provider: 'mock',
    error: `${errorCode}: ${err.message}`,
    errorCode,
    providerRequestDispatched: err.providerRequestDispatched,
    outcomeUncertain: err.outcomeUncertain,
  };
}

function classifyVoiceoverError(message: string): {
  errorCode: VoiceoverFailureCode;
  outcomeUncertain: boolean;
  providerRequestDispatched: boolean;
} {
  const lower = message.toLowerCase();
  if (lower.includes('circuit breaker')) {
    return { errorCode: 'PROVIDER_FAILED', outcomeUncertain: false, providerRequestDispatched: false };
  }
  if (lower.includes('401') || lower.includes('403') || lower.includes('invalid') || lower.includes('unauthorized')) {
    return { errorCode: 'PROVIDER_AUTH_FAILED', outcomeUncertain: false, providerRequestDispatched: true };
  }
  if (lower.includes('429') || lower.includes('402') || lower.includes('quota')) {
    return { errorCode: 'PROVIDER_QUOTA_EXCEEDED', outcomeUncertain: false, providerRequestDispatched: true };
  }
  if (/timeout|timed out|abort|econnreset|socket hang up|network|fetch failed/.test(lower)) {
    return { errorCode: 'PROVIDER_TIMEOUT', outcomeUncertain: true, providerRequestDispatched: true };
  }
  return { errorCode: 'PROVIDER_FAILED', outcomeUncertain: true, providerRequestDispatched: true };
}

async function tryFalUnifiedVoiceoverFallback(params: {
  planId: string;
  userId: string;
  tenantId?: string;
  preparedNarration: string;
  locale: GlobalVideoLocale;
  voiceId?: string;
  targetGender?: 'male' | 'female';
  withTimestamps: boolean;
  deps?: NicheVoiceoverDeps;
}): Promise<{ result: NicheVoiceoverResult } | { storeFailed: boolean }> {
  const { planId, userId, tenantId, preparedNarration, locale, voiceId, targetGender, withTimestamps, deps } = params;
  const falKey = await resolveTenantFalVoiceByokKey(userId, tenantId, deps);
  if (falKey.status !== 'FOUND') {
    return { storeFailed: falKey.status === 'STORE_FAILED' };
  }

  logger.info('generateNicheCampaignVoiceover: using 1-Key FAL_KEY unified TTS fallback', {
    planId,
    userId,
    locale,
    textLength: preparedNarration.length,
  });
  const falSynth = deps?.synthesizeFalTts ?? synthesizeFalUnifiedTts;
  const falOut = await falSynth({
    apiKey: falKey.key,
    text: preparedNarration,
    locale,
    voice: voiceId,
    targetGender,
    withTimestamps,
    userId: tenantId || userId,
    fetchImpl: deps?.fetchImpl,
  });
  if (!falOut.ok) {
    logger.warn('generateNicheCampaignVoiceover: 1-Key FAL_KEY TTS failed', {
      planId,
      errorCode: falOut.error.code,
      error: falOut.error.message,
    });
    return { result: classifyFalTtsFailure(falOut.error) };
  }
  return {
    result: {
      success: true,
      audioUrl: falOut.value.audioUrl,
      durationSec: falOut.value.durationSec,
      provider: 'fal-tts',
      modelId: falOut.value.modelId,
      ...(falOut.value.wordTimings ? { wordTimings: falOut.value.wordTimings } : {}),
      providerRequestDispatched: true,
      outcomeUncertain: false,
    },
  };
}

function buildMissingVoiceKeyResult(
  planId: string,
  userId: string,
  tenantId: string | undefined,
  storeFailed: boolean,
): NicheVoiceoverResult {
  logger.warn('generateNicheCampaignVoiceover: no usable tenant BYOK voice key', {
    planId,
    userId,
    tenantId: tenantId ?? null,
    storeFailed,
  });
  return {
    success: false,
    provider: 'mock',
    error: storeFailed
      ? 'CREDENTIALS_MISSING: ElevenLabs BYOK key could not be loaded for this workspace'
      : 'CREDENTIALS_MISSING: No ElevenLabs BYOK API key connected for this workspace',
    errorCode: 'CREDENTIALS_MISSING',
    providerRequestDispatched: false,
    outcomeUncertain: false,
  };
}

function resolveTargetGender(
  niche: string | undefined,
  mabPreferredGender: 'male' | 'female' | undefined,
): 'male' | 'female' | undefined {
  const persona = niche
    ? resolveVideoPersona({ niche, mabPreferredGender: mabPreferredGender ?? undefined })
    : null;
  if (persona?.gender === 'male' || persona?.gender === 'female') {
    return persona.gender;
  }
  return mabPreferredGender;
}

async function handleElevenLabsSynthesisError(params: {
  err: unknown;
  planId: string;
  userId: string;
  tenantId?: string;
  preparedNarration: string;
  locale: GlobalVideoLocale;
  voiceId?: string;
  targetGender?: 'male' | 'female';
  withTimestamps: boolean;
  deps?: NicheVoiceoverDeps;
}): Promise<NicheVoiceoverResult> {
  const error = toError(params.err);
  const classified = classifyVoiceoverError(error.message);
  logger.warn('generateNicheCampaignVoiceover: ElevenLabs synthesis failed', {
    planId: params.planId,
    errorCode: classified.errorCode,
    outcomeUncertain: classified.outcomeUncertain,
    error: error.message,
  });
  if (!classified.outcomeUncertain) {
    const falFallback = await tryFalUnifiedVoiceoverFallback({
      planId: params.planId,
      userId: params.userId,
      tenantId: params.tenantId,
      preparedNarration: params.preparedNarration,
      locale: params.locale,
      voiceId: params.voiceId,
      targetGender: params.targetGender,
      withTimestamps: params.withTimestamps,
      deps: params.deps,
    });
    if ('result' in falFallback) return falFallback.result;
  }
  return {
    success: false,
    provider: 'mock',
    error: `${classified.errorCode}: ${error.message}`,
    errorCode: classified.errorCode,
    providerRequestDispatched: classified.providerRequestDispatched,
    outcomeUncertain: classified.outcomeUncertain,
  };
}

function mapElevenLabsSuccessOutput(
  planId: string,
  output: VoiceoverOutput,
): NicheVoiceoverResult {
  const isMockOutput =
    output.isMock === true ||
    output.provider === 'mock' ||
    !output.audio_url ||
    output.audio_url.includes('cs.uic.edu');
  if (isMockOutput) {
    logger.warn('generateNicheCampaignVoiceover: rejected mock voiceover output', { planId });
    return {
      success: false,
      provider: 'mock',
      error: 'MOCK_OUTPUT_REJECTED: Mock audio cannot be recorded as live ElevenLabs output',
      errorCode: 'MOCK_OUTPUT_REJECTED',
      providerRequestDispatched: false,
      outcomeUncertain: false,
    };
  }
  return {
    success: true,
    audioUrl: output.audio_url,
    durationSec: output.duration,
    provider: 'elevenlabs',
    ...(output.modelId ? { modelId: output.modelId } : {}),
    ...(output.wordTimings ? { wordTimings: output.wordTimings } : {}),
    providerRequestDispatched: true,
    outcomeUncertain: false,
  };
}

async function resolveDirectFalOrMissingVoiceKey(params: {
  planId: string;
  userId: string;
  tenantId?: string;
  preparedNarration: string;
  locale: GlobalVideoLocale;
  voiceId?: string;
  targetGender?: 'male' | 'female';
  withTimestamps: boolean;
  preferFalTts?: boolean;
  deps?: NicheVoiceoverDeps;
}): Promise<{ kind: 'result'; result: NicheVoiceoverResult } | { kind: 'elevenlabs'; key: string }> {
  if (params.preferFalTts) {
    const falDirect = await tryFalUnifiedVoiceoverFallback(params);
    if ('result' in falDirect) return { kind: 'result', result: falDirect.result };
    if (falDirect.storeFailed) {
      return {
        kind: 'result',
        result: buildMissingVoiceKeyResult(params.planId, params.userId, params.tenantId, true),
      };
    }
  }

  const voiceKey = await resolveTenantVoiceByokKey(params.userId, params.tenantId, params.deps);
  if (voiceKey.status === 'FOUND') {
    return { kind: 'elevenlabs', key: voiceKey.key };
  }

  // A store failure on ElevenLabs stays fail-closed — never silently spend
  // another provider when the primary credential store is unavailable.
  let storeFailed = voiceKey.status === 'STORE_FAILED';
  if (!storeFailed && !params.preferFalTts) {
    const falFallback = await tryFalUnifiedVoiceoverFallback(params);
    if ('result' in falFallback) return { kind: 'result', result: falFallback.result };
    storeFailed = falFallback.storeFailed;
  }
  return {
    kind: 'result',
    result: buildMissingVoiceKeyResult(params.planId, params.userId, params.tenantId, storeFailed),
  };
}

export async function generateNicheCampaignVoiceover(
  input: GenerateNicheVoiceoverInput,
  deps?: NicheVoiceoverDeps,
): Promise<NicheVoiceoverResult> {
  const {
    planId,
    userId,
    tenantId,
    narrationText,
    locale = 'en',
    videoLanguage,
    voiceId,
    niche,
    mabPreferredGender,
    ugcMode,
    withTimestamps,
    hookCue,
    preferFalTts,
  } = input;
  const effectiveVideoLocale: GlobalVideoLocale = videoLanguage ?? locale;
  const targetGender = resolveTargetGender(niche, mabPreferredGender);

  const effectiveUgcMode = ugcMode ?? true;
  const effectiveWithTimestamps = withTimestamps ?? true;
  const sanitized = sanitizeCommercialNarrationAndCta({
    rawScript: narrationText,
    productName: input.productName?.trim() || 'Partner SaaS',
    locale: effectiveVideoLocale,
  });
  const spokenNarration = sanitized.spokenScript || narrationText;
  const preparedNarration =
    effectiveUgcMode && hookCue ? formatUgcScriptWithCue(spokenNarration, hookCue) : spokenNarration;

  const falFallbackParams = {
    planId,
    userId,
    tenantId,
    preparedNarration,
    locale: effectiveVideoLocale,
    voiceId,
    targetGender,
    withTimestamps: effectiveWithTimestamps,
    deps,
  };

  const resolvedProvider = await resolveDirectFalOrMissingVoiceKey({
    ...falFallbackParams,
    preferFalTts,
  });
  if (resolvedProvider.kind === 'result') {
    return resolvedProvider.result;
  }
  const voiceKey = { status: 'FOUND' as const, key: resolvedProvider.key };

  const shouldDiscoverVoice = Boolean(deps?.resolveVoiceId || deps?.fetchImpl || !deps?.synthesize);
  const selectedVoice = shouldDiscoverVoice
    ? await (deps?.resolveVoiceId ?? resolveMatchedConversationalVoiceId)({
        apiKey: voiceKey.key,
        locale,
        targetGender,
        explicitVoiceId: voiceId,
        fetchImpl: deps?.fetchImpl,
      })
    : resolveOfflineFallbackVoiceId({ explicitVoiceId: voiceId, locale, targetGender });

  logger.info('generateNicheCampaignVoiceover: generating voiceover with tenant BYOK', {
    planId, userId, locale, textLength: narrationText.length, voiceId: selectedVoice,
  });

  const synthesize = deps?.synthesize ?? generateVoiceover;
  try {
    const output: VoiceoverOutput = await synthesize(
      {
        text: preparedNarration,
        tier: 'PREMIUM',
        voiceId: selectedVoice,
        userId: tenantId || userId,
        ugcMode: effectiveUgcMode,
        withTimestamps: effectiveWithTimestamps,
      },
      {
        resolveApiKey: async () => voiceKey.key,
        allowEnvFallback: false,
        allowMockFallback: false,
        ...(deps?.uploadToR2 ? { uploadToR2: deps.uploadToR2 } : {}),
      },
    );
    return mapElevenLabsSuccessOutput(planId, output);
  } catch (err: unknown) {
    return handleElevenLabsSynthesisError({ ...falFallbackParams, err });
  }
}
