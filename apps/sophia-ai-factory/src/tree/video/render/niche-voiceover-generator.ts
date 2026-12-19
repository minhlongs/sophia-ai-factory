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
import { logger } from '@/seed/utils/logger-utility';
import { toError } from '@/seed/utils/to-error';
import { resolveVideoPersona } from '@/tree/audience/persona-gender-resolver';
import { lookupUserApiKey, type UserApiKeyLookupResult } from '@/tree/byok/user-api-key-store';

export interface GenerateNicheVoiceoverInput {
  planId: string;
  userId: string;
  tenantId?: string;
  narrationText: string;
  locale?: 'en' | 'vi';
  voiceId?: string;
  niche?: string;
  mabPreferredGender?: 'male' | 'female';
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
  provider: 'elevenlabs' | 'mock';
  error?: string;
  errorCode?: VoiceoverFailureCode;
  /** True when the HTTP request to ElevenLabs was already dispatched or may have been dispatched. */
  providerRequestDispatched?: boolean;
  /** True when the provider outcome could not be determined (timeout / network drop after dispatch). */
  outcomeUncertain?: boolean;
}

export interface NicheVoiceoverDeps {
  resolveByokKey?: (ownerId: string) => Promise<string | null>;
  /** Status-aware resolver. When supplied it wins over `resolveByokKey`, so a
   *  store failure can be told apart from a genuinely absent key. */
  resolveByokKeyStatus?: (ownerId: string) => Promise<UserApiKeyLookupResult>;
  synthesize?: typeof generateVoiceover;
  /** Optional R2 upload callback injected by forest/ orchestrators to persist MP3 bytes. */
  uploadToR2?: (data: ArrayBuffer, mime: string, key: string) => Promise<string>;
}

const ELEVENLABS_VOICE_ID_PATTERN = /^[A-Za-z0-9]{15,32}$/;

const VOICE_PRESETS = {
  en: {
    female: '21m00Tcm4TlvDq8ikWAM', // Rachel - energetic, authoritative
    male: 'pNInz6obpgDQGcFmaJgB', // Adam - authoritative narration
  },
  vi: {
    female: 'EXAVITQu4vr4xnSDxMaL', // Sarah - multilingual female
    male: 'pNInz6obpgDQGcFmaJgB', // Adam - multilingual male
  },
} as const;

function resolveElevenLabsVoiceId(params: {
  explicitVoiceId?: string;
  locale: 'en' | 'vi';
  gender?: string;
}): string {
  const trimmed = params.explicitVoiceId?.trim();
  if (trimmed && ELEVENLABS_VOICE_ID_PATTERN.test(trimmed)) {
    return trimmed;
  }
  const localePresets = VOICE_PRESETS[params.locale] ?? VOICE_PRESETS.en;
  return params.gender === 'male' ? localePresets.male : localePresets.female;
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

export async function generateNicheCampaignVoiceover(
  input: GenerateNicheVoiceoverInput,
  deps?: NicheVoiceoverDeps,
): Promise<NicheVoiceoverResult> {
  const { planId, userId, tenantId, narrationText, locale = 'en', voiceId, niche, mabPreferredGender } = input;
  const persona = niche
    ? resolveVideoPersona({ niche, mabPreferredGender: mabPreferredGender ?? undefined })
    : null;
  const selectedVoice = resolveElevenLabsVoiceId({
    explicitVoiceId: voiceId,
    locale,
    gender: persona?.gender,
  });

  const voiceKey = await resolveTenantVoiceByokKey(userId, tenantId, deps);
  if (voiceKey.status !== 'FOUND') {
    // A store failure is not "no key connected": the caller must not read it
    // as a prompt to ask the customer for credentials that may already exist.
    const storeFailed = voiceKey.status === 'STORE_FAILED';
    logger.warn('generateNicheCampaignVoiceover: no usable tenant BYOK voice key', {
      planId, userId, tenantId: tenantId ?? null, storeFailed,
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

  logger.info('generateNicheCampaignVoiceover: generating voiceover with tenant BYOK', {
    planId, userId, locale, textLength: narrationText.length,
  });

  const synthesize = deps?.synthesize ?? generateVoiceover;
  try {
    const output: VoiceoverOutput = await synthesize(
      { text: narrationText, tier: 'PREMIUM', voiceId: selectedVoice, userId: tenantId || userId },
      {
        resolveApiKey: async () => voiceKey.key,
        allowEnvFallback: false,
        allowMockFallback: false,
        ...(deps?.uploadToR2 ? { uploadToR2: deps.uploadToR2 } : {}),
      },
    );

    const isMockOutput =
      output.isMock === true || output.provider === 'mock' || !output.audio_url || output.audio_url.includes('cs.uic.edu');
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
      providerRequestDispatched: true,
      outcomeUncertain: false,
    };
  } catch (err: unknown) {
    const error = toError(err);
    const classified = classifyVoiceoverError(error.message);
    logger.warn('generateNicheCampaignVoiceover: ElevenLabs synthesis failed', {
      planId, errorCode: classified.errorCode, outcomeUncertain: classified.outcomeUncertain, error: error.message,
    });
    return {
      success: false,
      provider: 'mock',
      error: `${classified.errorCode}: ${error.message}`,
      errorCode: classified.errorCode,
      providerRequestDispatched: classified.providerRequestDispatched,
      outcomeUncertain: classified.outcomeUncertain,
    };
  }
}
