import { logger } from '@/seed/utils/logger-utility';
import { getErrorMessage } from '@/seed/utils/to-error';
import { Tier } from '@/seed/types';
import {
  generateElevenLabsVoiceover,
  generateMockVoiceover,
  type VoiceoverOutput,
} from './elevenlabs-api-client';

export type { VoiceoverOutput } from './elevenlabs-api-client';

interface GenerateVoiceoverInput {
  text: string;
  tier: Tier;
  voiceId?: string;
  userId?: string;
  licenseKey?: string;
  licenseNonce?: string;
  /** Enable ElevenLabs v3 UGC conversational voice profile with v2 tag-stripping fallback. */
  ugcMode?: boolean;
  /** Request `/with-timestamps` word-level alignment for karaoke captions. */
  withTimestamps?: boolean;
}

interface UsageTrackingDeps {
  resolveApiKey?: (userId: string, provider: string, fallback?: string) => Promise<string | null>;
  trackUsage?: (data: Record<string, unknown>) => Promise<void>;
  hashLicenseKey?: (key: string) => string;
  calculateCredits?: (service: string, action: string, _tokens?: number, tier?: Tier) => number;
  startTimer?: () => () => number;
  getUsageContext?: () => { userId?: string; licenseNonce?: string };
  withTimeout?: (url: string, options: RequestInit & { provider?: string }) => Promise<Response>;
  uploadToR2?: (data: ArrayBuffer, mime: string, key: string) => Promise<string>;
  /** When false, never fall back to process.env.ELEVENLABS_API_KEY (strict BYOK). */
  allowEnvFallback?: boolean;
  /** When false, throw on missing key or provider failure instead of returning mock audio. */
  allowMockFallback?: boolean;
}

async function resolveVoiceoverApiKey(userId: string, deps?: UsageTrackingDeps): Promise<string | null> {
  const envFallback = deps?.allowEnvFallback === false ? undefined : process.env.ELEVENLABS_API_KEY;
  if (deps?.resolveApiKey) {
    return deps.resolveApiKey(userId, 'elevenlabs', envFallback);
  }
  return envFallback || null;
}

async function recordVoiceoverUsage(
  deps: UsageTrackingDeps | undefined,
  payload: Record<string, unknown>,
): Promise<void> {
  if (deps?.trackUsage) {
    await deps.trackUsage(payload);
  }
}

/**
 * Generates voiceover using ElevenLabs API with mock fallback.
 *
 * @param deps - Injected dependencies to avoid static layer-boundary imports.
 */
export async function generateVoiceover(
  input: GenerateVoiceoverInput,
  deps?: UsageTrackingDeps,
): Promise<VoiceoverOutput> {
  const { text, tier, voiceId, userId, licenseKey, licenseNonce, ugcMode, withTimestamps } = input;
  const context = deps?.getUsageContext?.();
  const finalUserId = userId || context?.userId || 'unknown';
  const apiKey = await resolveVoiceoverApiKey(finalUserId, deps);
  const stopTimer = deps?.startTimer?.();
  const finalLicenseNonce = licenseNonce || context?.licenseNonce || 'unknown';
  const licenseKeyHash = deps?.hashLicenseKey?.(licenseKey || 'unknown') || 'unknown';

  if (apiKey) {
    try {
      const result = await generateElevenLabsVoiceover(text, tier, apiKey, voiceId, {
        withTimeout: deps?.withTimeout,
        uploadToR2: deps?.uploadToR2,
        userId: finalUserId,
        ...(ugcMode !== undefined ? { ugcMode } : {}),
        ...(withTimestamps !== undefined ? { withTimestamps } : {}),
      });
      await recordVoiceoverUsage(deps, {
        userId: finalUserId,
        licenseKeyHash,
        licenseNonce: finalLicenseNonce,
        service: 'elevenlabs',
        endpoint: `/text-to-speech/${voiceId || 'default'}`,
        action: 'text_to_speech',
        creditsUsed: deps?.calculateCredits?.('elevenlabs', 'textToSpeech', undefined, tier) ?? 0,
        tierAtRequest: tier,
        statusCode: 200,
        responseTimeMs: stopTimer?.(),
      });
      return { ...result, provider: 'elevenlabs', isMock: false };
    } catch (error) {
      const errMsg = getErrorMessage(error);
      logger.warn('[ElevenLabs] API failed, falling back to mock', { error: errMsg });
      await recordVoiceoverUsage(deps, {
        userId: finalUserId,
        licenseKeyHash,
        licenseNonce: finalLicenseNonce,
        service: 'elevenlabs',
        endpoint: `/text-to-speech/${voiceId || 'default'}`,
        action: 'text_to_speech',
        tierAtRequest: tier,
        statusCode: 500,
        errorMessage: errMsg,
        responseTimeMs: stopTimer?.(),
        creditsUsed: 0,
      });
      if (deps?.allowMockFallback === false) throw error;
    }
  } else if (deps?.allowMockFallback === false) {
    throw new Error('BYOK_VOICE_KEY_MISSING: No ElevenLabs BYOK API key configured for this workspace');
  }

  const mockResult = await generateMockVoiceover(text, tier);
  await recordVoiceoverUsage(deps, {
    userId: finalUserId,
    licenseKeyHash: 'mock',
    licenseNonce: finalLicenseNonce,
    service: 'elevenlabs',
    endpoint: '/mock',
    action: 'text_to_speech_mock',
    creditsUsed: 0,
    tierAtRequest: tier,
    statusCode: 200,
    responseTimeMs: stopTimer?.(),
  });

  return { ...mockResult, provider: 'mock', isMock: true };
}
