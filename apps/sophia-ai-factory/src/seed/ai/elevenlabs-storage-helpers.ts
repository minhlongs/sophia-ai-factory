/**
 * ElevenLabs Audio Storage, Voice Defaults, and Mock Generator Helpers.
 *
 * @module seed/ai/elevenlabs-storage-helpers
 */

import { logger } from '@/seed/utils/logger-utility';
import { Tier } from '@/seed/types';
import type { WordTiming } from './elevenlabs-ugc-helpers';

export interface VoiceoverOutput {
  audio_url: string;
  duration: number;
  audio_buffer?: ArrayBuffer;
  provider?: 'elevenlabs' | 'mock';
  isMock?: boolean;
  /** Model ID actually used for synthesis (e.g. eleven_v3 or eleven_multilingual_v2). */
  modelId?: string;
  /** Optional millisecond-accurate word timings parsed from /with-timestamps. */
  wordTimings?: WordTiming[];
}

/** Get default voice ID based on tier (ElevenLabs pre-made voice IDs) */
export function getDefaultVoiceId(tier: Tier): string {
  const voices: Record<Tier, string> = {
    MASTER: '21m00Tcm4TlvDq8ikWAM',     // Rachel - Professional
    ENTERPRISE: '21m00Tcm4TlvDq8ikWAM', // Rachel - Professional
    PREMIUM: 'EXAVITQu4vr4xnSDxMaL',    // Bella - Friendly
    BASIC: 'pNInz6obpgDQGcFmaJgB',       // Adam - Neutral
  };
  return process.env.ELEVENLABS_VOICE_ID || voices[tier];
}

/**
 * Upload audio buffer to Cloudflare R2 and return the public URL.
 * Falls back to a data URI when R2 is unavailable or R2_PUBLIC_BASE_URL not set.
 *
 * @param uploadToR2 - R2 upload function (injected to avoid layer violation)
 */
export async function uploadAudioToStorage(
  audioData: Uint8Array,
  opts?: { userId?: string; videoId?: string; uploadToR2?: (data: ArrayBuffer, mime: string, key: string) => Promise<string> },
): Promise<string> {
  const userId = opts?.userId ?? 'unknown';
  const videoId = opts?.videoId ?? 'unknown';
  const key = `audio/${userId}/${videoId}/${crypto.randomUUID()}.mp3`;

  if (opts?.uploadToR2) {
    return opts.uploadToR2(audioData.buffer as ArrayBuffer, 'audio/mpeg', key);
  }

  // Fallback when no R2 upload function is provided
  logger.warn('[ElevenLabs] No R2 upload function provided — returning data URI');
  const base64 = typeof Buffer !== 'undefined'
    ? Buffer.from(audioData.buffer, audioData.byteOffset, audioData.byteLength).toString('base64')
    : btoa(Array.from(audioData).map((b) => String.fromCharCode(b)).join(''));
  return `data:audio/mpeg;base64,${base64}`;
}

/** Mock voiceover generator for fallback when API key is absent or call fails */
export async function generateMockVoiceover(text: string, tier: Tier): Promise<VoiceoverOutput> {
  await new Promise(resolve => setTimeout(resolve, 2000));

  const mockAudioUrls = tier === 'ENTERPRISE'
    ? [
        'https://www2.cs.uic.edu/~i101/SoundFiles/BabyElephantWalk60.wav',
        'https://www2.cs.uic.edu/~i101/SoundFiles/CantinaBand60.wav',
      ]
    : [
        'https://www2.cs.uic.edu/~i101/SoundFiles/ImperialMarch60.wav',
        'https://www2.cs.uic.edu/~i101/SoundFiles/StarWars60.wav',
      ];

  const selectedUrl = mockAudioUrls[Math.floor(Math.random() * mockAudioUrls.length)];
  return {
    audio_url: selectedUrl,
    duration: Math.max(1, Math.floor(text.length / 15)),
    provider: 'mock',
    isMock: true,
  };
}
