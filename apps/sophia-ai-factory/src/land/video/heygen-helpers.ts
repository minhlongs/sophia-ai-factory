/**
 * HeyGen API Helpers
 *
 * Provides functions for creating AI avatar videos via HeyGen API.
 */

import { logger } from '@/seed/utils/logger-utility'
import { shouldAllowRequest, recordSuccess, recordFailure } from '@/seed/security/circuit-breaker'
import { classifyError } from '@/seed/types/failure-kind'
import { getCachedDefaultHeyGenLook, resolveDefaultHeyGenLook } from '@/land/video/templates/heygen-helpers'

export interface CreateHeyGenVideoParams {
  apiKey: string;
  script: string;
  title: string;
}

export interface CreateHeyGenVideoResult {
  videoId: string;
}

const HEYGEN_VIDEO_URL = 'https://api.heygen.com/v3/videos'
const DEFAULT_V3_AVATAR_ID = 'e0e84faea390465896db75a83be45085'
const DEFAULT_V3_VOICE_ID = '330290724a1b470fb63153f34d4c0183'

export async function createHeyGenVideo(params: CreateHeyGenVideoParams): Promise<CreateHeyGenVideoResult> {
  const { apiKey, script, title } = params;

  if (!apiKey) {
    throw new Error('HeyGen API key is required');
  }

  // Circuit breaker: check if HeyGen is available before fetch
  if (!shouldAllowRequest('heygen')) {
    throw new Error('Circuit breaker open for HeyGen — too many failures');
  }

  try {
    const cached = !process.env.HEYGEN_DEFAULT_AVATAR_ID ? getCachedDefaultHeyGenLook() : null;
    const payload = {
      type: 'avatar',
      title,
      script,
      avatar_id: process.env.HEYGEN_DEFAULT_AVATAR_ID || cached?.avatarId || DEFAULT_V3_AVATAR_ID,
      voice_id: process.env.HEYGEN_DEFAULT_VOICE_ID || cached?.voiceId || DEFAULT_V3_VOICE_ID,
      resolution: '1080p',
      aspect_ratio: '16:9',
    };
    const sendCreate = () =>
      fetch(HEYGEN_VIDEO_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': apiKey,
        },
        body: JSON.stringify(payload),
      });

    let response = await sendCreate();
    if (response.status === 404 && !process.env.HEYGEN_DEFAULT_AVATAR_ID) {
      const resolved = await resolveDefaultHeyGenLook(apiKey);
      if (resolved && resolved.avatarId !== payload.avatar_id) {
        payload.avatar_id = resolved.avatarId;
        if (!process.env.HEYGEN_DEFAULT_VOICE_ID && resolved.voiceId) payload.voice_id = resolved.voiceId;
        response = await sendCreate();
      }
    }

    if (!response.ok) {
      const body = await response.text().catch((err) => {
        logger.warn('Failed to read HeyGen response body', { error: String(err), context: 'createHeyGenVideo' });
        return '';
      });
      const kind = classifyError(new Error(`HTTP ${response.status}`))
      recordFailure('heygen', kind)
      throw new Error(`HeyGen video creation failed: HTTP ${response.status} — ${body.slice(0, 200)}`);
    }

    const data = await response.json() as { data?: { video_id?: string }; video_id?: string };

    // HeyGen returns video_id in the response
    const videoId = data.data?.video_id || data.video_id;

    if (!videoId) {
      throw new Error('HeyGen response did not contain video_id');
    }

    // Circuit breaker: record success
    recordSuccess('heygen')
    logger.info('[heygen-helpers] Video created', { videoId, title });

    return { videoId }
  } catch (err) {
    // Circuit breaker: classify and record failure for all errors
    const kind = classifyError(err)
    recordFailure('heygen', kind)
    logger.error('[heygen-helpers] createHeyGenVideo exception', err instanceof Error ? err : undefined)
    throw err
  }
}