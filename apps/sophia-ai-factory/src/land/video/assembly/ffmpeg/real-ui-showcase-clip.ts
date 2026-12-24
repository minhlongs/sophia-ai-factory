/**
 * Real SaaS UI Screenshot 3D Pan-Zoom & 30fps Vertical Showcase Clip Helper.
 *
 * Turns a real harvested / Microlink SaaS UI screenshot HTTPS URL into either:
 *   - `'i2v_pan_zoom'` (default): a 3D handheld pan-zoom motion clip via
 *     `submitFalI2vMotionClipJob` (zero static `data_card` poster chrome)
 *   - `'compose_30fps_clip'`: a 1080x1920 30fps vertical clip via
 *     `fal-ai/ffmpeg-api/compose` with dense <= 2000ms keyframes
 *
 * Layer: land (imports seed + local assembly modules only)
 * @module land/video/assembly/ffmpeg/real-ui-showcase-clip
 */

import { shouldAllowRequest, recordSuccess, recordFailure } from '@/seed/security/circuit-breaker';
import { fetchRejectRedirects } from '@/seed/security/fetch-reject-redirects';
import { assertSafePublicHttpsUrl } from '@/seed/security/public-url-ssrf-guard';
import { classifyError, classifyHttpStatus } from '@/seed/types/failure-kind';
import {
  COMMERCIAL_SMARTPHONE_FPS,
  submitFalI2vMotionClipJob,
  type FalComposeKeyframe,
  type FalComposeSubmitOutcome,
} from './serverless-ffmpeg-composer';

const FAL_COMPOSE_ENDPOINT = 'https://queue.fal.run/fal-ai/ffmpeg-api/compose';
const FAL_COMPOSE_BREAKER_KEY = 'fal-ffmpeg-compose';
const MAX_KEYFRAME_SLICE_MS = 2_000;
const VERTICAL_RESOLUTION = { width: 1080, height: 1920 } as const;

export type RealUiShowcaseClipMode = 'i2v_pan_zoom' | 'compose_30fps_clip';

export interface SubmitRealUiPanZoomClipParams {
  readonly screenshotUrl: string;
  readonly apiKey: string;
  readonly productName?: string;
  readonly focusHint?: string;
  readonly durationSec?: number;
  readonly mode?: RealUiShowcaseClipMode;
}

interface FalSubmitReceipt {
  status_url?: string;
  response_url?: string;
  video_url?: string;
  video?: { url?: string };
  output?: { video_url?: string; url?: string };
}

/**
 * Validates that a harvested or Microlink SaaS UI screenshot URL is a safe
 * public HTTPS URL (blocks private IPs, loopback, file/data URIs).
 */
export function validateRealUiScreenshotUrl(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  try {
    return assertSafePublicHttpsUrl(trimmed).toString();
  } catch {
    return null;
  }
}

function assertSafeFalQueueUrl(rawUrl: string): string {
  const parsed = assertSafePublicHttpsUrl(rawUrl);
  const host = parsed.hostname.toLowerCase();
  if (host !== 'queue.fal.run' && !host.endsWith('.fal.run') && !host.endsWith('.fal.ai')) {
    throw new Error(`[RealUiShowcase] Refusing to follow untrusted fal queue host: ${host}`);
  }
  return parsed.toString();
}

function buildDenseUiKeyframes(url: string, durationMs: number): FalComposeKeyframe[] {
  const keyframes: FalComposeKeyframe[] = [];
  const slices = Math.max(1, Math.ceil(durationMs / MAX_KEYFRAME_SLICE_MS));
  let cursor = 0;
  let remaining = durationMs;
  for (let i = 0; i < slices; i++) {
    const sliceMs = i === slices - 1 ? remaining : Math.round(remaining / (slices - i));
    keyframes.push({ url, timestamp: cursor, duration: sliceMs });
    cursor += sliceMs;
    remaining -= sliceMs;
  }
  return keyframes;
}

function buildPanZoomPrompt(productName?: string, focusHint?: string): string {
  const subject = productName?.trim() ? `${productName.trim()} live SaaS interface` : 'live SaaS web dashboard';
  const focus = focusHint?.trim() ? ` focusing on ${focusHint.trim()}` : '';
  return (
    `Crisp 3D handheld pan-zoom glide over ${subject}${focus}, subtle parallax push-in on real UI controls, ` +
    'sharp readable text, natural screen glow, zero poster borders or static card chrome.'
  );
}

/**
 * Submits a real SaaS UI screenshot HTTPS URL for 3D pan-zoom motion or
 * 1080x1920 30fps vertical clip composition. Never throws; returns degraded outcome on error.
 */
export async function submitRealUiPanZoomClipJob(
  params: SubmitRealUiPanZoomClipParams,
): Promise<FalComposeSubmitOutcome> {
  const apiKey = params.apiKey.trim();
  if (!apiKey) return { kind: 'degraded', reason: 'FAL_API_KEY_MISSING' };

  const safeUrl = validateRealUiScreenshotUrl(params.screenshotUrl);
  if (!safeUrl) return { kind: 'degraded', reason: 'REAL_UI_SCREENSHOT_URL_INVALID' };

  const mode = params.mode ?? 'i2v_pan_zoom';
  if (mode === 'i2v_pan_zoom') {
    return submitFalI2vMotionClipJob({
      imageUrl: safeUrl,
      prompt: buildPanZoomPrompt(params.productName, params.focusHint),
      apiKey,
      aspectRatio: '9:16',
    });
  }

  if (!shouldAllowRequest(FAL_COMPOSE_BREAKER_KEY)) {
    return { kind: 'degraded', reason: 'FAL_CIRCUIT_BREAKER_OPEN' };
  }

  const clampedSec =
    typeof params.durationSec === 'number' && Number.isFinite(params.durationSec) && params.durationSec > 0
      ? Math.min(Math.max(params.durationSec, 1), 30)
      : 4;
  const payload = {
    tracks: [
      {
        id: 'broll_slideshow',
        type: 'image',
        keyframes: buildDenseUiKeyframes(safeUrl, Math.round(clampedSec * 1_000)),
      },
    ],
    fps: COMMERCIAL_SMARTPHONE_FPS,
    resolution: VERTICAL_RESOLUTION,
  };

  let res: Response;
  try {
    res = await fetchRejectRedirects(FAL_COMPOSE_ENDPOINT, {
      method: 'POST',
      headers: { Authorization: `Key ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(20_000),
    });
  } catch (err) {
    recordFailure(FAL_COMPOSE_BREAKER_KEY, classifyError(err));
    return { kind: 'degraded', reason: 'FAL_SUBMIT_NETWORK_ERROR' };
  }

  if (!res.ok) {
    await res.body?.cancel().catch(() => undefined);
    recordFailure(FAL_COMPOSE_BREAKER_KEY, classifyHttpStatus(res.status));
    return { kind: 'degraded', reason: `FAL_SUBMIT_HTTP_${res.status}` };
  }

  let body: FalSubmitReceipt;
  try {
    body = (await res.json()) as FalSubmitReceipt;
  } catch {
    recordFailure(FAL_COMPOSE_BREAKER_KEY, classifyHttpStatus(502));
    return { kind: 'degraded', reason: 'FAL_RESPONSE_PARSE_ERROR' };
  }

  const immediateUrl = body.video_url ?? body.video?.url ?? body.output?.video_url ?? body.output?.url ?? null;
  if (immediateUrl) {
    const safeOut = validateRealUiScreenshotUrl(immediateUrl);
    if (!safeOut) return { kind: 'degraded', reason: 'FAL_OUTPUT_URL_UNTRUSTED' };
    recordSuccess(FAL_COMPOSE_BREAKER_KEY);
    return { kind: 'completed', outputVideoUrl: safeOut };
  }
  if (!body.status_url || !body.response_url) {
    return { kind: 'degraded', reason: 'FAL_QUEUE_URLS_MISSING' };
  }
  try {
    return {
      kind: 'queued',
      statusUrl: assertSafeFalQueueUrl(body.status_url),
      responseUrl: assertSafeFalQueueUrl(body.response_url),
    };
  } catch {
    return { kind: 'degraded', reason: 'FAL_QUEUE_URL_UNTRUSTED' };
  }
}
