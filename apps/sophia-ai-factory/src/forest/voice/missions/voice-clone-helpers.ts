/**
 * Helpers and types for voice:clone ElevenLabs Instant Voice Cloning handler.
 * @module forest/voice/missions/voice-clone-helpers
 */

import type { MissionHandlerResult } from '@/forest/missions/types'
import { isSafePublicHttpsUrl } from '@/seed/security/public-url-ssrf-guard'
import {
  DEFAULT_FETCH_TIMEOUT_MS,
  DEFAULT_MAX_AGGREGATE_BYTES,
  DEFAULT_MAX_FILE_BYTES,
  fetchSafeBoundedBlob,
} from '@/seed/security/safe-bounded-fetch'
import { getDefaultPublicOrigin } from '@/seed/domain';

export const ELEVENLABS_VOICES_ADD_URL = 'https://api.elevenlabs.io/v1/voices/add'
export const MAX_VOICE_CLONE_SAMPLES = 25
export const MAX_VOICE_CLONE_SAMPLE_BYTES = DEFAULT_MAX_FILE_BYTES
export const MAX_VOICE_CLONE_AGGREGATE_BYTES = DEFAULT_MAX_AGGREGATE_BYTES

export interface VoiceCloneParams {
  voice_name?: string
  description?: string
  sample_urls?: string[]
  labels?: Record<string, string>
}

export interface ElevenLabsAddResponse {
  voice_id?: string
  name?: string
  status?: string
  requires_verification?: boolean
}

export function parseParams(raw: Record<string, unknown>): VoiceCloneParams {
  return {
    voice_name: typeof raw.voice_name === 'string' ? raw.voice_name : undefined,
    description: typeof raw.description === 'string' ? raw.description : undefined,
    sample_urls: Array.isArray(raw.sample_urls)
      ? raw.sample_urls
          .filter((u): u is string => typeof u === 'string' && isSafePublicHttpsUrl(u))
          .slice(0, MAX_VOICE_CLONE_SAMPLES)
      : undefined,
    labels:
      typeof raw.labels === 'object' && raw.labels !== null
        ? (raw.labels as Record<string, string>)
        : undefined,
  }
}

export function stubResponse(name: string, description: string, reason: string): MissionHandlerResult {
  return {
    ok: true,
    data: {
      voice_id: 'stub-voice-preview-001',
      name,
      description,
      preview_url: `${getDefaultPublicOrigin()}/api/media/stub-voice-preview.mp3`,
      status: 'processing',
      is_stub: true,
      stub_reason: reason,
      upgrade_path:
        'Add an ElevenLabs API key in Settings > Integrations and provide sample_urls[] to create a real voice clone.',
    },
  }
}

export async function fetchAudioBlob(
  url: string,
  remainingAggregateBytes: number = MAX_VOICE_CLONE_AGGREGATE_BYTES,
): Promise<Blob> {
  const { blob } = await fetchSafeBoundedBlob(url, {
    maxBytes: MAX_VOICE_CLONE_SAMPLE_BYTES,
    remainingAggregateBytes,
    timeoutMs: DEFAULT_FETCH_TIMEOUT_MS,
  })
  return blob
}
