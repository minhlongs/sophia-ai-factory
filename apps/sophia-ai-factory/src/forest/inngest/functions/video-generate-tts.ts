/**
 * TTS step handler for video generation pipeline.
 * ElevenLabs (BYOK) → Fish Speech fallback → upload audio to R2.
 *
 * @module forest/inngest/functions/video-generate-tts
 */

import { logger } from '@/seed/utils/logger-utility';
import { selectWithStrategy, NoProvidersAvailableError } from '@/forest/quota/routing-strategy';
import type { RoutingContext } from '@/seed/config/routing-strategies';
import { generateElevenLabsVoiceover } from '@/seed/ai/elevenlabs-api-client';
import { lookupUserApiKey } from '@/tree/byok/user-api-key-store';
import { getHeyGenKey } from '@/tree/credentials/get-provider-key';
import { resolveUserTier } from '@/seed/db/resolve-user-tier';
import { buildProviderPool } from '@/forest/quota/provider-pool';
import { synthesizeWithKokoroOrByok } from '@/tree/video/audio/kokoro-tts-adapter';
import {
  emitProgress, writeStageCheckpoint,
  getVideoBucket,
  uploadBufferToR2, downloadToBuffer,
} from './video-generate-helpers';

/**
 * Raised when a BYOK credential could not be read, so the workflow must not
 * spend another provider. Carries the lookup status as a machine-readable
 * code so the caller can tell a store outage from a decryption failure.
 */
export class ByokLookupFailedError extends Error {
  readonly code: string;

  constructor(provider: string, code: string) {
    super(`[videoGenerate] ${provider} BYOK lookup failed: BYOK_${code}`);
    this.name = 'ByokLookupFailedError';
    this.code = `BYOK_${code}`;
  }
}

/** Parameters needed to execute the TTS step. */
export interface TtsStepParams {
  userId: string;
  tenantId: string;
  missionId: string;
  audioR2Key: string;
  voiceoverText: string;
  routingStrategy: string;
}

/** Result of TTS generation: audio duration and which provider was used. */
export interface TtsStepResult {
  durationSec: number;
  ttsProvider: string;
}

async function selectTtsRoutingDecision(
  ttsPool: Awaited<ReturnType<typeof buildProviderPool>>,
  ttsContext: RoutingContext,
  params: Pick<TtsStepParams, 'missionId' | 'tenantId' | 'routingStrategy'>,
): Promise<{ provider: string; strategy: string } | null> {
  if (ttsPool.length === 0) {
    logger.info('[videoGenerate] TTS provider pool empty, falling back to Fish Speech', { strategy: params.routingStrategy });
    return null;
  }
  try {
    const decision = selectWithStrategy(ttsPool, ttsContext, params.routingStrategy);
    return { provider: decision.provider, strategy: decision.strategy };
  } catch (err) {
    if (err instanceof NoProvidersAvailableError) {
      logger.info('[videoGenerate] No TTS providers available, falling back to Fish Speech', { strategy: params.routingStrategy });
      await emitProgress(params.missionId, 'error', 0, 'Không có nhà cung cấp khả dụng / No providers available for tts');
      await writeStageCheckpoint(params.missionId, 'generate_tts', 'failed', params.tenantId, {}, 'no_providers_available');
      return null;
    }
    throw err;
  }
}

async function tryElevenLabsTts(params: TtsStepParams): Promise<TtsStepResult | null> {
  const { userId, audioR2Key, voiceoverText, routingStrategy } = params;
  const elevenLookup = await lookupUserApiKey(userId, 'elevenlabs');
  if (elevenLookup.status !== 'FOUND' && elevenLookup.status !== 'NOT_CONFIGURED') {
    throw new ByokLookupFailedError('ElevenLabs', elevenLookup.status);
  }
  if (elevenLookup.status !== 'FOUND') return null;

  try {
    const tier = await resolveUserTier(userId);
    const uploadToR2 = async (data: ArrayBuffer, mime: string, _key: string): Promise<string> => {
      await uploadBufferToR2(audioR2Key, data, mime);
      const ref = await getVideoBucket();
      const base = ref?.publicBaseUrl?.replace(/\/$/, '');
      if (base) return `${base}/${audioR2Key}`;
      return `data:${mime};base64,${Buffer.from(data).toString('base64')}`;
    };
    const elevenResult = await generateElevenLabsVoiceover(voiceoverText, tier, elevenLookup.key, undefined, { uploadToR2 });
    logger.info('[videoGenerate] ElevenLabs TTS complete', { audioR2Key, duration: elevenResult.duration, strategy: routingStrategy });
    return { durationSec: elevenResult.duration, ttsProvider: 'elevenlabs' };
  } catch (err) {
    logger.warn('[videoGenerate] ElevenLabs TTS failed, falling back to Fish Speech', {
      strategy: routingStrategy,
      error: err instanceof Error ? err.message : String(err),
    });
    return null;
  }
}

async function tryKokoroTts(params: TtsStepParams): Promise<TtsStepResult | null> {
  const kokoroResult = await synthesizeWithKokoroOrByok({
    planId: params.missionId,
    userId: params.userId,
    tenantId: params.tenantId,
    text: params.voiceoverText,
  });
  if (kokoroResult.success && kokoroResult.audioBytes) {
    const arrayBuf = kokoroResult.audioBytes.buffer.slice(
      kokoroResult.audioBytes.byteOffset,
      kokoroResult.audioBytes.byteOffset + kokoroResult.audioBytes.byteLength,
    ) as ArrayBuffer;
    await uploadBufferToR2(params.audioR2Key, arrayBuf, 'audio/mpeg');
    return { durationSec: kokoroResult.durationSec ?? 1, ttsProvider: 'kokoro' };
  }
  if (kokoroResult.success && kokoroResult.audioUrl) {
    const audioBuffer = await downloadToBuffer(kokoroResult.audioUrl);
    await uploadBufferToR2(params.audioR2Key, audioBuffer, 'audio/mpeg');
    return { durationSec: kokoroResult.durationSec ?? 1, ttsProvider: kokoroResult.provider };
  }
  return null;
}

async function hasAudioIncludedVisualByok(userId: string): Promise<boolean> {
  const heygenLookup = await lookupUserApiKey(userId, 'heygen');
  if (heygenLookup.status === 'FOUND' && heygenLookup.key.trim()) return true;
  if (heygenLookup.status === 'NOT_CONFIGURED') {
    const legacyHeygen = await getHeyGenKey({ userId, fallbackToPlatform: false });
    if (legacyHeygen?.key?.trim()) return true;
  }
  const didLookup = await lookupUserApiKey(userId, 'd-id');
  return didLookup.status === 'FOUND' && Boolean(didLookup.key.trim());
}

function estimateVoiceoverDurationSec(text: string): number {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(5, Math.ceil(words / 2.5));
}

/**
 * Execute TTS generation with routing-strategy provider selection.
 * Returns audio duration in seconds and provider used. Uploads audio to R2 at `audioR2Key`.
 *
 * When the user has no standalone TTS BYOK key (ElevenLabs/Kokoro) but DOES have an
 * audio-included visual BYOK provider (HeyGen or D-ID, which synthesize voice directly),
 * skips redundant TTS synthesis instead of failing closed.
 */
export async function executeTtsStep(params: TtsStepParams): Promise<TtsStepResult> {
  const { userId, audioR2Key, voiceoverText, routingStrategy } = params;

  const ttsContext: RoutingContext = { taskType: 'tts', estimatedInputTokens: voiceoverText.length };
  const ttsPool = await buildProviderPool(userId, ttsContext);
  const ttsDecision = await selectTtsRoutingDecision(ttsPool, ttsContext, params);

  const hasElevenLabsKey = ttsPool.find((c) => c.provider === 'elevenlabs')?.hasUserKey;
  if (ttsDecision?.provider === 'elevenlabs' && hasElevenLabsKey) {
    const elevenRes = await tryElevenLabsTts(params);
    if (elevenRes) return elevenRes;
  }

  if (ttsDecision?.provider === 'kokoro') {
    const kokoroRes = await tryKokoroTts(params);
    if (kokoroRes) return kokoroRes;
  }

  // HeyGen and D-ID render integrated audio+video directly; do not block users
  // who configured HeyGen/D-ID BYOK without a separate ElevenLabs key.
  if (await hasAudioIncludedVisualByok(userId)) {
    const estimatedSec = estimateVoiceoverDurationSec(voiceoverText);
    logger.info('[videoGenerate] Skipping standalone TTS — audio-included visual BYOK available', {
      missionId: params.missionId,
      estimatedSec,
      strategy: routingStrategy,
    });
    return { durationSec: estimatedSec, ttsProvider: 'integrated-visual-audio' };
  }

  // F14 Strict BYOK fail-closed: never fall back to operator-funded Fish Speech.
  logger.warn('[videoGenerate] BYOK_REQUIRED: No customer TTS provider available', {
    audioR2Key,
    strategy: routingStrategy,
    selectedProvider: ttsDecision?.provider ?? 'none',
  });
  await emitProgress(
    params.missionId,
    'error',
    0,
    'Cần cấu hình khóa BYOK ElevenLabs / ElevenLabs BYOK key required for TTS synthesis',
  );
  await writeStageCheckpoint(params.missionId, 'generate_tts', 'failed', params.tenantId, {}, 'BYOK_REQUIRED');
  throw new ByokLookupFailedError('TTS', 'REQUIRED');
}
