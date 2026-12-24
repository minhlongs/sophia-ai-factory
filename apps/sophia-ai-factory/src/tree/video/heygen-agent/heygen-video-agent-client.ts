/**
 * Official HeyGen v3 Video Agent (Hyperframes) API Client.
 *
 * Supports:
 *  - `GET  /v3/video-agents/styles` (commercial social/UGC style discovery)
 *  - `POST /v3/video-agents` (Hyperframes job submission with SSRF asset guards)
 *  - `GET  /v3/videos/{video_id}` (non-blocking single-shot status poll)
 *
 * Layer: tree/video/heygen-agent
 * @module tree/video/heygen-agent/heygen-video-agent-client
 */

import { assertSafePublicHttpsUrl } from '@/seed/security/public-url-ssrf-guard';
import { failure, success, type Result } from '@/seed/types/result';
import { createLogger } from '@/seed/utils/logger-utility';
import { requestHeyGenJson } from './heygen-agent-http';
import { HEYGEN_API_ORIGIN, type HeyGenAgentError } from './heygen-agent-types';
import {
  extractStylesFromPayload,
  MAX_VIDEO_AGENT_PROMPT_LENGTH,
  parseHeyGenPollPayload,
  pickBestSocialPortraitStyleId,
  validateVideoAgentAssetUrls,
  type HeyGenVideoAgentPollResult,
  type HeyGenVideoAgentStyleItem,
} from './heygen-video-agent-helpers';

export type { HeyGenVideoAgentPollResult, HeyGenVideoAgentStyleItem };

const log = createLogger('tree/video/heygen-agent/client');

const VIDEO_AGENTS_URL = `${HEYGEN_API_ORIGIN}/v3/video-agents`;
const VIDEO_AGENT_STYLES_URL = `${HEYGEN_API_ORIGIN}/v3/video-agents/styles`;
const VIDEOS_BASE_URL = `${HEYGEN_API_ORIGIN}/v3/videos`;

export interface ListHeyGenVideoAgentStylesParams {
  readonly apiKey: string;
  readonly userId?: string;
  readonly fetchImpl?: typeof fetch;
}

export interface SubmitHeyGenVideoAgentJobParams {
  readonly apiKey: string;
  readonly prompt: string;
  readonly avatarId?: string;
  readonly voiceId?: string;
  readonly styleId?: string;
  readonly orientation?: 'portrait' | 'landscape';
  readonly assetUrls?: readonly string[];
  readonly callbackUrl?: string;
  readonly callbackId?: string;
  readonly userId?: string;
  readonly fetchImpl?: typeof fetch;
}

export interface HeyGenVideoAgentSubmission {
  readonly videoId: string;
  readonly status: 'pending';
}

export interface PollHeyGenVideoAgentOnceParams {
  readonly apiKey: string;
  readonly videoId: string;
  readonly userId?: string;
  readonly fetchImpl?: typeof fetch;
}

/**
 * Calls `GET /v3/video-agents/styles` and selects the best social/UGC portrait
 * commercial `style_id`. Gracefully returns `undefined` on empty list, 404, or error.
 */
export async function listHeyGenVideoAgentStyles(
  params: ListHeyGenVideoAgentStylesParams,
): Promise<string | undefined> {
  const res = await requestHeyGenJson({
    url: VIDEO_AGENT_STYLES_URL,
    method: 'GET',
    apiKey: params.apiKey,
    userId: params.userId,
    fetchImpl: params.fetchImpl,
    contextLabel: 'HeyGen styles request',
  });
  if (!res.ok) {
    log.warn('HeyGen style discovery returned no style', { code: res.error.code, status: res.error.status });
    return undefined;
  }
  return pickBestSocialPortraitStyleId(extractStylesFromPayload(res.value));
}

function buildSubmitPayload(
  params: SubmitHeyGenVideoAgentJobParams,
  prompt: string,
  files: readonly { readonly url: string }[],
  safeCallbackUrl?: string,
): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    prompt,
    mode: 'generate',
    orientation: params.orientation ?? 'portrait',
    incognito_mode: true,
  };
  const optionalPairs: ReadonlyArray<readonly [string, string | undefined]> = [
    ['avatar_id', params.avatarId?.trim()],
    ['voice_id', params.voiceId?.trim()],
    ['style_id', params.styleId?.trim()],
    ['callback_url', safeCallbackUrl],
    ['callback_id', params.callbackId?.trim()],
  ];
  for (const [key, val] of optionalPairs) {
    if (val) payload[key] = val;
  }
  if (files.length > 0) payload.files = files;
  return payload;
}

/**
 * Submits a commercial Hyperframes job to `POST https://api.heygen.com/v3/video-agents`.
 * Enforces SSRF guards on all asset/callback URLs before any network request and
 * returns `VIDEO_AGENT_PLAN_UNSUPPORTED` on HTTP 402/403/404 without poisoning the breaker.
 */
export async function submitHeyGenVideoAgentJob(
  params: SubmitHeyGenVideoAgentJobParams,
): Promise<Result<HeyGenVideoAgentSubmission, HeyGenAgentError>> {
  const prompt = params.prompt.trim();
  if (!prompt || prompt.length > MAX_VIDEO_AGENT_PROMPT_LENGTH) {
    return failure({
      code: 'INVALID_PROMPT',
      message: `Prompt must be between 1 and ${MAX_VIDEO_AGENT_PROMPT_LENGTH} characters`,
    });
  }

  const validatedFiles = validateVideoAgentAssetUrls(params.assetUrls);
  if (!validatedFiles.ok) return validatedFiles;

  let safeCallbackUrl: string | undefined;
  if (params.callbackUrl) {
    try {
      safeCallbackUrl = assertSafePublicHttpsUrl(params.callbackUrl).toString();
    } catch (err) {
      return failure({
        code: 'INVALID_ASSET_URL',
        message: err instanceof Error ? err.message : 'Invalid callback URL',
      });
    }
  }

  const payload = buildSubmitPayload(params, prompt, validatedFiles.value, safeCallbackUrl);

  const res = await requestHeyGenJson({
    url: VIDEO_AGENTS_URL,
    method: 'POST',
    apiKey: params.apiKey,
    userId: params.userId,
    body: payload,
    fetchImpl: params.fetchImpl,
    mapPlanUnsupportedStatuses: true,
    contextLabel: 'HeyGen Video Agent submit',
  });
  if (!res.ok) return res;

  const parsed = res.value as { data?: { video_id?: string }; video_id?: string };
  const videoId = (parsed?.data?.video_id ?? parsed?.video_id ?? '').trim();
  if (!videoId) {
    return failure({ code: 'HEYGEN_INVALID_RESPONSE', message: 'HeyGen Video Agent response missing video_id' });
  }
  return success({ videoId, status: 'pending' });
}

/** Performs a single status check against `GET https://api.heygen.com/v3/videos/{videoId}`. */
export async function pollHeyGenVideoAgentOnce(
  params: PollHeyGenVideoAgentOnceParams,
): Promise<Result<HeyGenVideoAgentPollResult, HeyGenAgentError>> {
  const videoId = params.videoId.trim();
  if (!videoId || videoId === '.' || videoId === '..' || /[/\\]/.test(videoId)) {
    return failure({ code: 'INVALID_VIDEO_ID', message: 'videoId is required and must be a valid identifier' });
  }

  const res = await requestHeyGenJson({
    url: `${VIDEOS_BASE_URL}/${encodeURIComponent(videoId)}`,
    method: 'GET',
    apiKey: params.apiKey,
    userId: params.userId,
    fetchImpl: params.fetchImpl,
    contextLabel: 'HeyGen video poll',
  });
  if (!res.ok) return res;

  return parseHeyGenPollPayload(videoId, res.value);
}
