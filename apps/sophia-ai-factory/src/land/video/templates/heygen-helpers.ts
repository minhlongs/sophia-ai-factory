/**
 * HeyGen shared helpers — video creation + status polling
 * Used by both Inngest pipeline (video-visual) and onboarding flow.
 */

import { logger } from '@/seed/utils/logger-utility';
import { shouldAllowRequest, recordSuccess, recordFailure } from '@/seed/security/circuit-breaker';
import { classifyError, classifyHttpStatus, FailureKind } from '@/seed/types/failure-kind';

export const HEYGEN_API_URL = 'https://api.heygen.com/v2';
export const HEYGEN_STATUS_URL = 'https://api.heygen.com/v1/video_status.get';

const DEFAULT_AVATAR_ID = 'Anna_public_3_20240108';
const DEFAULT_VOICE_ID = '2d5b0e6cf36f460aa7fc47e3eee4ba54';
const VIDEO_DIMENSION = { width: 1920, height: 1080 };

/**
 * Deterministic, edge-safe 16-hex-char fingerprint for scoping BYOK circuit breakers
 * when a caller omits `userId`, so distinct API keys never share a global breaker.
 */
function shortKeyHash(apiKey: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < apiKey.length; i += 1) {
    const c = apiKey.charCodeAt(i);
    h1 ^= c;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= c + i;
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  return `${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`;
}

/**
 * Resolve per-customer circuit breaker keyRef matching `pilot-heygen-byok-client.ts`.
 * `breakerKey('heygen', ref)` produces `heygen:byok:${userId}` or `heygen:byok:key_${hash}`.
 */
export function resolveHeyGenBreakerRef(userId: string | undefined, apiKey: string): string {
  const cleanUserId = userId?.trim();
  if (cleanUserId) {
    return `byok:${cleanUserId}`;
  }
  return `byok:key_${shortKeyHash(apiKey)}`;
}

/**
 * Customer HTTP 401/402/403 (invalid key, insufficient credit, forbidden) and other 4xx
 * client errors belong to that customer, not a HeyGen outage. Trip only on 429 or 5xx.
 */
export function shouldRecordHeyGenHttpFailure(status: number): boolean {
  return status === 429 || status >= 500;
}

function classifyNetworkFailure(err: unknown): FailureKind {
  const kind = classifyError(err);
  return kind === FailureKind.UNKNOWN ? FailureKind.NETWORK : kind;
}

export interface HeyGenCreateResult {
  videoId: string;
}

export async function createHeyGenVideo(params: {
  script: string;
  title?: string;
  apiKey: string;
  userId?: string;
  avatarId?: string;
  voiceId?: string;
  /** Optional webhook callback URL. HeyGen will POST status events here. */
  callbackUrl?: string;
}): Promise<HeyGenCreateResult> {
  const { script, title, apiKey, userId, avatarId, voiceId, callbackUrl } = params;

  const bodyPayload: Record<string, unknown> = {
    video_inputs: [{
      character: { type: 'avatar', avatar_id: avatarId ?? DEFAULT_AVATAR_ID, avatar_style: 'normal' },
      voice: { type: 'text', input_text: script, voice_id: voiceId ?? DEFAULT_VOICE_ID },
    }],
    dimension: VIDEO_DIMENSION,
    title,
  };

  if (callbackUrl) {
    bodyPayload.callback_url = callbackUrl;
  }

  const breakerRef = resolveHeyGenBreakerRef(userId, apiKey);
  if (!shouldAllowRequest('heygen', breakerRef)) {
    throw new Error('Circuit breaker open for HeyGen — too many failures');
  }

  let res: Response;
  try {
    res = await fetch(`${HEYGEN_API_URL}/video/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Api-Key': apiKey },
      body: JSON.stringify(bodyPayload),
      signal: AbortSignal.timeout(30_000),
    });
  } catch (err) {
    recordFailure('heygen', classifyNetworkFailure(err), breakerRef);
    throw err;
  }

  if (!res.ok) {
    if (shouldRecordHeyGenHttpFailure(res.status)) {
      recordFailure('heygen', classifyHttpStatus(res.status), breakerRef);
    }
    const errText = await res.text().catch((err) => {
      logger.warn('Failed to read HeyGen error response', { error: String(err), context: 'createHeyGenVideo' });
      return '';
    });
    throw new Error(`HeyGen createVideo ${res.status}: ${errText.slice(0, 200)}`);
  }

  recordSuccess('heygen', breakerRef);
  const data = await res.json() as { data?: { video_id?: string } };
  const videoId = data.data?.video_id;
  if (!videoId) throw new Error('HeyGen: missing video_id in response');

  logger.info('[HeyGenHelpers] Video created', { videoId });
  return { videoId };
}

export async function pollHeyGenStatus(params: {
  videoId: string;
  apiKey: string;
  userId?: string;
  maxWaitMs?: number;
}): Promise<string> {
  const { videoId, apiKey, userId, maxWaitMs = 15 * 60_000 } = params;
  const breakerRef = resolveHeyGenBreakerRef(userId, apiKey);
  const statusUrl = `${HEYGEN_STATUS_URL}?video_id=${encodeURIComponent(videoId)}`;
  const start = Date.now();

  while (Date.now() - start < maxWaitMs) {
    if (!shouldAllowRequest('heygen', breakerRef)) {
      throw new Error('Circuit breaker open for HeyGen — too many failures');
    }

    let res: Response;
    try {
      res = await fetch(statusUrl, {
        headers: { Accept: 'application/json', 'X-Api-Key': apiKey },
        signal: AbortSignal.timeout(10_000),
      });
    } catch (err) {
      recordFailure('heygen', classifyNetworkFailure(err), breakerRef);
      throw err;
    }

    if (!res.ok) {
      if (shouldRecordHeyGenHttpFailure(res.status)) {
        recordFailure('heygen', classifyHttpStatus(res.status), breakerRef);
      }
      throw new Error(`HeyGen status ${res.status}`);
    }

    recordSuccess('heygen', breakerRef);
    const json = await res.json() as { data?: { status?: string; video_url?: string; error?: { message?: string } } };
    const status = json.data?.status;

    if (status === 'completed' && json.data?.video_url) {
      return json.data.video_url;
    }
    if (status === 'failed') {
      const errorMsg = json.data?.error?.message ?? 'unknown';
      throw new Error(`HeyGen video failed: ${errorMsg}`);
    }

    await new Promise((r) => setTimeout(r, 10_000));
  }

  throw new Error(`HeyGen video timed out after ${maxWaitMs}ms`);
}
