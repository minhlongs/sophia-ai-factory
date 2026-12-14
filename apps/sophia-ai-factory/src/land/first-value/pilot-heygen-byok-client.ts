/**
 * Customer-isolated HeyGen BYOK client for Pilot 9:16 Avatar MP4 generation & status polling.
 *
 * Fixes upstream contract & breaker isolation:
 * 1. Submits 9:16 vertical (`720p`) renders to `POST https://api.heygen.com/v3/videos`.
 * 2. Polls `GET https://api.heygen.com/v3/videos/{video_id}`.
 * 3. Scopes circuit breaker per user (`byok:${userId}`) and never trips on 401/402/403 customer key/credit rejections.
 *
 * @module land/first-value/pilot-heygen-byok-client
 */

import {
  recordFailure,
  recordSuccess,
  shouldAllowRequest,
} from '@/seed/security/circuit-breaker';
import { runPolicyPreflight } from '@/seed/compliance/policy-preflight-engine';
import { classifyHttpStatus, FailureKind } from '@/seed/types/failure-kind';
import { getCachedDefaultHeyGenLook, resolveDefaultHeyGenLook } from '@/land/video/templates/heygen-helpers';

const HEYGEN_GENERATE_URL = 'https://api.heygen.com/v3/videos';
const HEYGEN_STATUS_URL = 'https://api.heygen.com/v3/videos';
const DEFAULT_AVATAR_ID = 'e0e84faea390465896db75a83be45085';
const DEFAULT_VOICE_ID = '330290724a1b470fb63153f34d4c0183';
const HEYGEN_MAX_SCRIPT_CHARS = 5000;

export function sanitizeScriptForHeyGenModeration(script: string): {
  readonly sanitized: string;
  readonly replacedCount: number;
} {
  const preflight = runPolicyPreflight({
    text: script,
    provider: 'heygen',
    maxChars: HEYGEN_MAX_SCRIPT_CHARS,
  });
  return {
    sanitized: preflight.sanitizedText,
    replacedCount: preflight.replacedCount,
  };
}

async function extractHeyGenErrorSuffix(res: Response): Promise<string> {
  const reqId = res.headers.get('x-heygen-request-id') ?? '';
  const retryAfter = res.status === 429 ? res.headers.get('retry-after') ?? '' : '';
  let code = '';
  try {
    const body = (await res.json()) as {
      error?: { code?: string; message?: string } | string;
      message?: string;
    };
    if (typeof body.error === 'string') {
      code = body.error.slice(0, 64);
    } else if (body.error?.code) {
      code = body.error.code.slice(0, 64);
    } else if (body.error?.message) {
      code = body.error.message.slice(0, 64);
    } else if (body.message) {
      code = body.message.slice(0, 64);
    }
  } catch {
    // Non-JSON upstream error body
  }
  const parts = [code, retryAfter ? `retry_after=${retryAfter}` : '', reqId ? `req=${reqId}` : ''].filter(Boolean);
  return parts.length > 0 ? `:${parts.join('|')}` : '';
}

const APPROVED_HEYGEN_MEDIA_SUFFIXES = [
  'heygen.ai',
  'heygen.com',
  'cloudfront.net',
  'amazonaws.com',
] as const;

export function assertSafeHeyGenMediaUrl(rawUrl: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new Error('HEYGEN_MEDIA_URL_INVALID');
  }
  if (parsed.protocol !== 'https:' || parsed.username || parsed.password) {
    throw new Error('HEYGEN_MEDIA_URL_UNSAFE_PROTOCOL');
  }
  const host = parsed.hostname.toLowerCase().replace(/\.$/, '');
  const allowed = APPROVED_HEYGEN_MEDIA_SUFFIXES.some(
    (suffix) => host === suffix || host.endsWith(`.${suffix}`),
  );
  if (!allowed) {
    throw new Error(`HEYGEN_MEDIA_HOST_NOT_ALLOWLISTED:${host}`);
  }
  return parsed;
}

export async function submitPilotHeyGenByokVideo(input: {
  readonly userId?: string;
  readonly apiKey: string;
  readonly script: string;
  readonly title: string;
}): Promise<{ readonly videoId: string }> {
  const cleanScript = input.script.trim();
  if (cleanScript.length === 0) {
    throw new Error('HEYGEN_SCRIPT_EMPTY');
  }
  if (cleanScript.length > HEYGEN_MAX_SCRIPT_CHARS) {
    throw new Error(`HEYGEN_SCRIPT_TOO_LONG:${cleanScript.length}>${HEYGEN_MAX_SCRIPT_CHARS}`);
  }

  const { sanitized: safeScript } = sanitizeScriptForHeyGenModeration(input.script.trim());
  if (safeScript.length > HEYGEN_MAX_SCRIPT_CHARS) {
    throw new Error(`HEYGEN_SCRIPT_TOO_LONG:${safeScript.length}>${HEYGEN_MAX_SCRIPT_CHARS}`);
  }

  const breakerRef = input.userId ? `byok:${input.userId}` : 'byok:pilot';
  if (!shouldAllowRequest('heygen', breakerRef)) {
    throw new Error('HEYGEN_BREAKER_OPEN');
  }

  const cached = getCachedDefaultHeyGenLook();
  const payload = {
    type: 'avatar',
    avatar_id: cached?.avatarId ?? DEFAULT_AVATAR_ID,
    voice_id: cached?.voiceId ?? DEFAULT_VOICE_ID,
    script: safeScript,
    resolution: '720p',
    aspect_ratio: '9:16',
    title: input.title,
  };
  const sendSubmit = () =>
    fetch(HEYGEN_GENERATE_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'X-Api-Key': input.apiKey,
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(30_000),
    });

  let res: Response;
  try {
    res = await sendSubmit();
    if (res.status === 404) {
      const resolved = await resolveDefaultHeyGenLook(input.apiKey);
      if (resolved && resolved.avatarId !== payload.avatar_id) {
        payload.avatar_id = resolved.avatarId;
        if (resolved.voiceId) payload.voice_id = resolved.voiceId;
        res = await sendSubmit();
      }
    }
  } catch (err) {
    recordFailure('heygen', FailureKind.NETWORK, breakerRef);
    throw err;
  }

  if (!res.ok) {
    if (res.status !== 401 && res.status !== 402 && res.status !== 403) {
      recordFailure('heygen', classifyHttpStatus(res.status), breakerRef);
    }
    const suffix = await extractHeyGenErrorSuffix(res);
    throw new Error(`HEYGEN_SUBMIT_HTTP_${res.status}${suffix}`);
  }

  recordSuccess('heygen', breakerRef);
  const json = (await res.json()) as { data?: { video_id?: string } };
  const videoId = json.data?.video_id?.trim();
  if (!videoId) {
    throw new Error('HEYGEN_MISSING_VIDEO_ID');
  }
  return { videoId };
}

export async function fetchPilotHeyGenByokStatus(input: {
  readonly userId?: string;
  readonly apiKey: string;
  readonly videoId: string;
}): Promise<{
  readonly status: 'processing' | 'completed' | 'failed';
  readonly mediaUrl?: string;
  readonly durationSec?: number;
  readonly errorMessage?: string;
  readonly assetPending?: boolean;
  readonly warningCode?: string;
}> {
  const breakerRef = input.userId ? `byok:${input.userId}` : 'byok:pilot';
  if (!shouldAllowRequest('heygen', breakerRef)) {
    throw new Error('HEYGEN_BREAKER_OPEN');
  }

  const url = `${HEYGEN_STATUS_URL}/${encodeURIComponent(input.videoId)}`;
  let res: Response;
  try {
    res = await fetch(url, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        'X-Api-Key': input.apiKey,
      },
      signal: AbortSignal.timeout(10_000),
    });
  } catch (err) {
    recordFailure('heygen', FailureKind.NETWORK, breakerRef);
    throw err;
  }

  if (!res.ok) {
    if (res.status !== 401 && res.status !== 402 && res.status !== 403) {
      recordFailure('heygen', classifyHttpStatus(res.status), breakerRef);
    }
    throw new Error(`HEYGEN_STATUS_HTTP_${res.status}`);
  }

  recordSuccess('heygen', breakerRef);
  const json = (await res.json()) as {
    data?: {
      status?: string;
      video_url?: string;
      duration?: number;
      error?: { message?: string } | string | null;
    };
  };
  const rawStatus = json.data?.status;
  if (rawStatus === 'completed') {
    if (!json.data?.video_url) {
      return {
        status: 'processing',
        assetPending: true,
        warningCode: 'HEYGEN_COMPLETED_ASSET_PENDING',
      };
    }
    const safeUrl = assertSafeHeyGenMediaUrl(json.data.video_url).toString();
    return {
      status: 'completed',
      mediaUrl: safeUrl,
      durationSec: typeof json.data?.duration === 'number' ? json.data.duration : undefined,
    };
  }
  if (rawStatus === 'failed') {
    const errObj = json.data?.error as
      | { code?: string; detail?: string; message?: string }
      | string
      | null
      | undefined;
    const msg =
      typeof errObj === 'string'
        ? errObj
        : [errObj?.code, errObj?.message, errObj?.detail].filter(Boolean).join(': ') ||
          'HeyGen reported render failure';
    return { status: 'failed', errorMessage: msg };
  }
  return { status: 'processing' };
}
