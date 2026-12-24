/**
 * Handler: voice:clone — KOL Voice Cloning via ElevenLabs Instant Voice Cloning.
 *
 * Live wiring (Phase 04 Batch C, P15): when the user has an ElevenLabs BYOK key
 * stored and supplies `sample_urls`, this handler proxies a multipart upload to
 * ElevenLabs `POST /v1/voices/add` and returns the resulting `voice_id`. Without
 * a key or samples it falls back to the historical stub response so existing
 * callers (and Telegram demo) remain unbroken.
 *
 * Mission params (all optional except `sample_urls` for live mode):
 *   - voice_name?:   string
 *   - description?:  string
 *   - sample_urls?:  string[]  (HTTPS URLs to audio samples — R2, S3, etc.)
 *   - labels?:       Record<string, string>  (passed verbatim to ElevenLabs)
 */

import { resolveUserApiKey } from '@/tree/byok/resolve-user-api-key'
import type { MissionContext, MissionHandlerResult } from '@/forest/missions/types'
import { logger } from '@/seed/utils/logger-utility'
import { shouldAllowRequest, recordSuccess, recordFailure } from '@/seed/security/circuit-breaker'
import { classifyError } from '@/seed/types/failure-kind'
import {
  ELEVENLABS_VOICES_ADD_URL,
  MAX_VOICE_CLONE_AGGREGATE_BYTES,
  parseParams,
  stubResponse,
  fetchAudioBlob,
  type ElevenLabsAddResponse,
} from './voice-clone-helpers'

export async function handle(ctx: MissionContext): Promise<MissionHandlerResult> {
  const params = parseParams(ctx.params)
  const name = params.voice_name ?? 'My Voice Clone'
  const description = params.description ?? ''

  const apiKey = await resolveUserApiKey(ctx.userId, 'elevenlabs')

  if (!apiKey) return stubResponse(name, description, 'no_byok_key')
  if (!params.sample_urls || params.sample_urls.length === 0) {
    return stubResponse(name, description, 'no_sample_urls')
  }

  if (!shouldAllowRequest('elevenlabs')) {
    logger.warn('[voice:clone] Circuit breaker open for elevenlabs, returning stub')
    return stubResponse(name, description, 'circuit_breaker_open')
  }

  const form = new FormData()
  form.append('name', name)
  if (description) form.append('description', description)
  if (params.labels) form.append('labels', JSON.stringify(params.labels))

  // Download user-supplied samples outside the ElevenLabs circuit-breaker try/catch
  // so invalid or oversized customer sample URLs cannot trip the shared provider breaker.
  try {
    let remainingAggregateBytes = MAX_VOICE_CLONE_AGGREGATE_BYTES
    for (const url of params.sample_urls) {
      const blob = await fetchAudioBlob(url, remainingAggregateBytes)
      remainingAggregateBytes = Math.max(0, remainingAggregateBytes - blob.size)
      form.append('files', blob, 'sample.mp3')
    }
  } catch (err) {
    logger.error('[voice:clone] sample download failed', err instanceof Error ? err : new Error(String(err)))
    return { ok: false, error: 'voice_clone_failed' }
  }

  try {
    const res = await fetch(ELEVENLABS_VOICES_ADD_URL, {
      method: 'POST',
      headers: { 'xi-api-key': apiKey },
      body: form,
    })

    if (!res.ok) {
      const errorText = await res.text().catch((err) => {
        logger.warn('Failed to read response text', { error: String(err), context: 'voiceClone' });
        return '<unreadable>';
      })
      recordFailure('elevenlabs', classifyError(new Error(`HTTP ${res.status}`)))
      logger.warn('[voice:clone] ElevenLabs rejected', { status: res.status, body: errorText.slice(0, 500) })
      return {
        ok: false,
        error: `elevenlabs_${res.status}`,
      }
    }

    recordSuccess('elevenlabs');
    const data = (await res.json()) as ElevenLabsAddResponse
    return {
      ok: true,
      data: {
        voice_id: data.voice_id ?? 'unknown',
        name: data.name ?? name,
        description,
        status: data.status ?? 'ready',
        requires_verification: data.requires_verification ?? false,
        is_stub: false,
      },
    }
  } catch (err) {
    recordFailure('elevenlabs', classifyError(err))
    logger.error('[voice:clone] live call failed', err instanceof Error ? err : new Error(String(err)))
    return { ok: false, error: 'voice_clone_failed' }
  }
}
