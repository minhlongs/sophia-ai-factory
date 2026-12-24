/**
 * SSRF-Guarded BYOK Live SaaS Scrolling URL-to-MP4 Client (ScreenshotOne & Urlbox).
 *
 * Layer: tree (imports seed + sibling module only)
 * @module tree/video/cloud-nle-byok/live-saas-scroll-capture-client
 */

import { assertSafePublicHttpsUrl } from '@/seed/security/public-url-ssrf-guard';
import { shouldAllowRequest, recordSuccess, recordFailure } from '@/seed/security/circuit-breaker';
import { classifyError, classifyHttpStatus, FailureKind } from '@/seed/types/failure-kind';
import { success, failure, type Result } from '@/seed/types/result';
import { createLogger } from '@/seed/utils/logger-utility';
import {
  clampNumber,
  executeNoRedirectFetch,
  redactSecret,
  resolveTenantBreakerRef,
  type CaptureInteractiveSaasAhaMp4Params,
  type CaptureLiveSaasScrollingMp4Params,
  type CloudNleError,
  type InteractiveSaasAhaCaptureResult,
  type LiveSaasScrollCaptureResult,
  type ScreenshotOneScrollParams,
  type ScrollCaptureProvider,
  type ScrollCaptureViewportInput,
  type UrlboxScrollParams,
} from './cloud-nle-types';
import { compileInteractiveAhaScreencastPlan } from './interactive-aha-screencast-planner';

const log = createLogger('tree/video/cloud-nle-byok/scroll-capture');

export const SCREENSHOTONE_ANIMATE_ENDPOINT = 'https://api.screenshotone.com/animate';
export const URLBOX_RENDER_ENDPOINT = 'https://api.urlbox.io/v1/render/sync';

/** Builds mobile-first 9:16 retina scroll-capture POST JSON params for ScreenshotOne. */
export function buildScreenshotOneScrollingVideoParams(
  input: ScrollCaptureViewportInput,
): ScreenshotOneScrollParams {
  const safeUrl = assertSafePublicHttpsUrl(input.productUrl);
  return {
    url: safeUrl.toString(),
    format: 'mp4',
    scenario: 'scroll',
    viewport_width: Math.round(clampNumber(input.viewportWidth ?? 430, 320, 1920)),
    viewport_height: Math.round(clampNumber(input.viewportHeight ?? 932, 480, 2160)),
    device_scale_factor: 2,
    duration: clampNumber(input.durationSec ?? 6, 3, 12),
    scroll_delay: 350,
    scroll_duration: 1400,
    block_cookie_banners: true,
    block_ads: true,
    block_chats: true,
    cache: true,
    response_type: 'json',
    dark_mode: input.darkMode ?? false,
  };
}

/** Builds mobile-first 9:16 retina scroll-capture POST JSON params for Urlbox. */
export function buildUrlboxScrollingVideoParams(
  input: ScrollCaptureViewportInput,
): UrlboxScrollParams {
  const safeUrl = assertSafePublicHttpsUrl(input.productUrl);
  return {
    url: safeUrl.toString(),
    format: 'mp4',
    width: Math.round(clampNumber(input.viewportWidth ?? 430, 320, 1920)),
    height: Math.round(clampNumber(input.viewportHeight ?? 932, 480, 2160)),
    retina: true,
    video_scroll: true,
    duration: clampNumber(input.durationSec ?? 6, 3, 12),
    block_ads: true,
    hide_cookie_banners: true,
    dark_mode: input.darkMode ?? false,
  };
}

function extractVideoUrlFromPayload(raw: unknown): string | null {
  if (!raw || typeof raw !== 'object') return null;
  const rec = raw as Record<string, unknown>;
  const nested =
    typeof rec.data === 'object' && rec.data !== null
      ? (rec.data as Record<string, unknown>).url
      : undefined;
  for (const candidate of [rec.renderUrl, rec.video_url, rec.cache_url, rec.url, nested]) {
    if (typeof candidate === 'string' && candidate.trim()) return candidate.trim();
  }
  return null;
}

async function resolveVideoUrlFromResponse(res: Response): Promise<string | null> {
  const headerUrl = res.headers.get('x-cache-url') ?? res.headers.get('x-video-url');
  if (headerUrl?.trim()) {
    await res.body?.cancel().catch(() => undefined);
    return headerUrl.trim();
  }
  const contentType = (res.headers.get('content-type') ?? '').toLowerCase();
  if (contentType.includes('application/json')) {
    return extractVideoUrlFromPayload(await res.json());
  }
  await res.body?.cancel().catch(() => undefined);
  return null;
}

async function validateScrollCaptureResponse(
  res: Response,
  provider: ScrollCaptureProvider,
  apiKey: string,
  breakerRef: string,
  durationSec: number,
): Promise<Result<LiveSaasScrollCaptureResult, CloudNleError>> {
  if (!res.ok) {
    const errText = redactSecret((await res.text().catch(() => '')).slice(0, 200), apiKey);
    recordFailure(provider, classifyHttpStatus(res.status), breakerRef);
    return failure({
      code: 'PROVIDER_HTTP_ERROR',
      statusCode: res.status,
      message: `${provider} returned HTTP ${res.status}${errText ? `: ${errText}` : ''}`,
    });
  }

  const rawVideoUrl = await resolveVideoUrlFromResponse(res);
  if (!rawVideoUrl) {
    recordFailure(provider, FailureKind.SERVER_ERROR, breakerRef);
    return failure({
      code: 'MISSING_OUTPUT_URL',
      message: `${provider} response did not include a public MP4 URL`,
    });
  }

  if (rawVideoUrl.includes(apiKey) || rawVideoUrl.includes(encodeURIComponent(apiKey))) {
    return failure({
      code: 'SECRET_LEAK_BLOCKED',
      message: `${provider} returned an output URL containing credentials`,
    });
  }

  try {
    const safeUrl = assertSafePublicHttpsUrl(rawVideoUrl).toString();
    recordSuccess(provider, breakerRef);
    log.info('Captured live SaaS scrolling MP4', { provider, durationSec });
    return success({ videoUrl: safeUrl, provider, durationSec });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return failure({ code: 'INVALID_OUTPUT_URL', message: redactSecret(msg, apiKey) });
  }
}

/** Captures a live scrolling 9:16 SaaS product demo MP4 using customer BYOK credentials. */
export async function captureLiveSaasScrollingMp4(
  params: CaptureLiveSaasScrollingMp4Params,
): Promise<Result<LiveSaasScrollCaptureResult, CloudNleError>> {
  const apiKey = params.apiKey.trim();
  if (!apiKey) {
    return failure({ code: 'MISSING_API_KEY', message: 'BYOK scroll-capture API key is required' });
  }

  let body: ScreenshotOneScrollParams | UrlboxScrollParams;
  try {
    body =
      params.provider === 'screenshotone'
        ? buildScreenshotOneScrollingVideoParams(params)
        : buildUrlboxScrollingVideoParams(params);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return failure({ code: 'SSRF_BLOCKED', message: redactSecret(msg, apiKey) });
  }

  const breakerRef = resolveTenantBreakerRef('byok:scroll', params.userId, apiKey);
  if (!shouldAllowRequest(params.provider, breakerRef)) {
    return failure({
      code: 'CIRCUIT_BREAKER_OPEN',
      message: `${params.provider} scroll-capture circuit breaker is open`,
    });
  }

  const endpoint =
    params.provider === 'screenshotone' ? SCREENSHOTONE_ANIMATE_ENDPOINT : URLBOX_RENDER_ENDPOINT;
  const headers: Record<string, string> =
    params.provider === 'screenshotone'
      ? { 'Content-Type': 'application/json', 'X-Access-Key': apiKey }
      : { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` };

  try {
    const res = await executeNoRedirectFetch(
      endpoint,
      {
        method: 'POST',
        headers,
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(params.timeoutMs ?? 45_000),
      },
      params.fetchImpl,
    );
    return await validateScrollCaptureResponse(res, params.provider, apiKey, breakerRef, body.duration);
  } catch (err) {
    recordFailure(params.provider, classifyError(err), breakerRef);
    const msg = err instanceof Error ? err.message : String(err);
    return failure({ code: 'CAPTURE_REQUEST_FAILED', message: redactSecret(msg, apiKey) });
  }
}

/** Captures an interactive 1080p/30fps Aha-Moment SaaS UI screencast MP4 with HyperFrames 60fps keyframes. */
export async function captureInteractiveSaasAhaMp4(
  params: CaptureInteractiveSaasAhaMp4Params,
): Promise<Result<InteractiveSaasAhaCaptureResult, CloudNleError>> {
  const apiKey = params.apiKey.trim();
  if (!apiKey) {
    return failure({ code: 'MISSING_API_KEY', message: 'BYOK screencast API key is required' });
  }

  const planResult = compileInteractiveAhaScreencastPlan(params);
  if (!planResult.ok) {
    return failure({
      code: planResult.error.code,
      message: redactSecret(planResult.error.message, apiKey),
    });
  }
  const plan = planResult.value;

  const breakerRef = resolveTenantBreakerRef('byok:aha-screencast', params.userId, apiKey);
  if (!shouldAllowRequest(params.provider, breakerRef)) {
    return failure({
      code: 'CIRCUIT_BREAKER_OPEN',
      message: `${params.provider} interactive aha-screencast circuit breaker is open`,
    });
  }

  const endpoint =
    params.provider === 'screenshotone' ? SCREENSHOTONE_ANIMATE_ENDPOINT : URLBOX_RENDER_ENDPOINT;
  const headers: Record<string, string> =
    params.provider === 'screenshotone'
      ? { 'Content-Type': 'application/json', 'X-Access-Key': apiKey }
      : { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` };
  const payload =
    params.provider === 'screenshotone' ? plan.screenshotOnePayload : plan.urlboxPayload;

  try {
    const res = await executeNoRedirectFetch(
      endpoint,
      {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(params.timeoutMs ?? 60_000),
      },
      params.fetchImpl,
    );
    const baseResult = await validateScrollCaptureResponse(
      res,
      params.provider,
      apiKey,
      breakerRef,
      plan.effectiveDurationSec,
    );
    if (!baseResult.ok) return baseResult;

    return success({
      videoUrl: baseResult.value.videoUrl,
      provider: baseResult.value.provider,
      durationSec: baseResult.value.durationSec,
      trimInitialColdBootMs: plan.trimInitialColdBootMs,
      resolution: plan.resolution,
      fps: plan.fps,
      hyperFramesKeyframes: plan.hyperFramesKeyframes,
    });
  } catch (err) {
    recordFailure(params.provider, classifyError(err), breakerRef);
    const msg = err instanceof Error ? err.message : String(err);
    return failure({ code: 'CAPTURE_REQUEST_FAILED', message: redactSecret(msg, apiKey) });
  }
}
