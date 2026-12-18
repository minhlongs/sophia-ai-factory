/**
 * @module land/video/assembly/ffmpeg/serverless-ffmpeg-composer
 * Serverless FFmpeg composition via fal.ai using tenant BYOK key.
 * Resolves public HTTPS URLs, polls async fal.ai queue until COMPLETED,
 * and streams the resulting physical MP4 directly into R2 (F10).
 */

import { getVideoBucket, tenantScopedKey } from '@/land/video/storage/r2-binding';
import { resolveRenderAssetHttpsUrl } from '@/land/video/storage/r2-render-asset-url';
import { streamUrlToR2 } from '@/land/video/storage/video-storage-service';
import { recordCost } from '@/land/video/templates/cost-ledger';
import { shouldAllowRequest, recordSuccess, recordFailure } from '@/seed/security/circuit-breaker';
import { fetchRejectRedirects } from '@/seed/security/fetch-reject-redirects';
import { assertSafePublicHttpsUrl } from '@/seed/security/public-url-ssrf-guard';
import { classifyError, classifyHttpStatus } from '@/seed/types/failure-kind';
import { logger } from '@/seed/utils/logger-utility';
import type { ComposeInput, ComposeResult } from './types';

const FAL_COMPOSE_ENDPOINT = 'https://queue.fal.run/fal-ai/ffmpeg-api/compose';
const MIN_MP4_SIZE_BYTES = 100_000;
const FAL_POLL_MAX_ATTEMPTS = 25;
const FAL_POLL_INTERVAL_MS = 2_000;

function assertSafeFalQueueUrl(rawUrl: string): string {
  const parsed = assertSafePublicHttpsUrl(rawUrl);
  const host = parsed.hostname.toLowerCase();
  const isFalHost = host === 'queue.fal.run' || host.endsWith('.fal.run') || host.endsWith('.fal.ai');
  if (!isFalHost) {
    throw new Error(`[ServerlessComposer] Refusing to send fal.ai credentials to untrusted host: ${host}`);
  }
  return parsed.toString();
}

interface FalQueueSubmitResponse {
  request_id?: string;
  status?: string;
  status_url?: string;
  response_url?: string;
  video_url?: string;
  video?: { url?: string };
  output?: { video_url?: string; url?: string };
}

interface FalQueueStatusResponse {
  status?: string;
  error?: string;
  response_url?: string;
}

function resolvePublicMediaUrl(keyOrUrl: string, publicBaseUrl: string | null): string {
  const trimmed = keyOrUrl.trim();
  if (trimmed.startsWith('https://')) {
    return assertSafePublicHttpsUrl(trimmed).toString();
  }
  const envBase =
    publicBaseUrl ??
    process.env.R2_PUBLIC_BASE_URL ??
    (process.env.R2_PUBLIC_HOSTNAME ? `https://${process.env.R2_PUBLIC_HOSTNAME}` : null);
  const normalizedBase = envBase?.trim().replace(/\/$/, '') ?? null;
  if (!normalizedBase) {
    throw new Error(
      `[ServerlessComposer] Cannot resolve public HTTPS URL for R2 key "${trimmed}": R2_PUBLIC_BASE_URL / R2_PUBLIC_HOSTNAME not configured`,
    );
  }
  const normalizedKey = trimmed.replace(/^\/+/, '');
  return assertSafePublicHttpsUrl(`${normalizedBase}/${normalizedKey}`).toString();
}

function extractOutputVideoUrl(payload: FalQueueSubmitResponse): string | null {
  return (
    payload.video_url ??
    payload.video?.url ??
    payload.output?.video_url ??
    payload.output?.url ??
    null
  );
}

async function fetchCompletedFalVideoUrl(responseUrl: string, falApiKey: string): Promise<string> {
  const safeResponseUrl = assertSafeFalQueueUrl(responseUrl);
  const finalRes = await fetchRejectRedirects(safeResponseUrl, {
    headers: { Authorization: `Key ${falApiKey}` },
    signal: AbortSignal.timeout(15_000),
  });
  if (!finalRes.ok) {
    await finalRes.body?.cancel().catch(() => undefined);
    throw new Error(`[ServerlessComposer] fal.ai result fetch failed: ${finalRes.status}`);
  }
  const resultBody = (await finalRes.json()) as FalQueueSubmitResponse;
  const videoUrl = extractOutputVideoUrl(resultBody);
  if (!videoUrl) {
    throw new Error('[ServerlessComposer] fal.ai completed response missing video_url');
  }
  return videoUrl;
}

async function pollFalQueueForVideoUrl(
  submitData: FalQueueSubmitResponse,
  falApiKey: string,
): Promise<string> {
  const immediateUrl = extractOutputVideoUrl(submitData);
  if (immediateUrl) return immediateUrl;

  if (!submitData.status_url || !submitData.response_url) {
    throw new Error('[ServerlessComposer] fal.ai queue response missing status_url/response_url');
  }

  const statusUrl = assertSafeFalQueueUrl(submitData.status_url);
  let responseUrl = assertSafeFalQueueUrl(submitData.response_url);

  for (let attempt = 0; attempt < FAL_POLL_MAX_ATTEMPTS; attempt++) {
    const statusRes = await fetchRejectRedirects(statusUrl, {
      headers: { Authorization: `Key ${falApiKey}` },
      signal: AbortSignal.timeout(15_000),
    });
    if (!statusRes.ok) {
      await statusRes.body?.cancel().catch(() => undefined);
      throw new Error(`[ServerlessComposer] fal.ai status poll failed: ${statusRes.status}`);
    }
    const statusBody = (await statusRes.json()) as FalQueueStatusResponse;
    if (statusBody.response_url) {
      responseUrl = assertSafeFalQueueUrl(statusBody.response_url);
    }
    if (statusBody.status === 'COMPLETED') {
      return fetchCompletedFalVideoUrl(responseUrl, falApiKey);
    }
    if (statusBody.status === 'FAILED' || statusBody.status === 'CANCELED') {
      throw new Error(
        `[ServerlessComposer] fal.ai compose job failed: ${statusBody.error ?? statusBody.status}`,
      );
    }
    await new Promise((resolve) => setTimeout(resolve, FAL_POLL_INTERVAL_MS));
  }

  throw new Error(`[ServerlessComposer] fal.ai compose job timed out after ${FAL_POLL_MAX_ATTEMPTS} polls`);
}

export interface FalSingleTrackComposePayload {
  visual_url: string;
  audio_url?: string;
  watermark?: string;
}

export interface FalHybridTrackEntry {
  id: 'aroll_hook' | 'broll_screen' | 'voiceover' | 'bg_music' | 'subtitles';
  type: 'video' | 'audio' | 'subtitle';
  url: string;
  start_sec?: number;
}

export interface FalHybridComposePayload {
  mode: 'hybrid_20_80';
  tracks: FalHybridTrackEntry[];
  pip_overlay?: {
    position: 'bottom-right' | 'bottom-left';
    scale: number;
  };
  zoom_keyframes?: Array<{
    time_sec: number;
    x: number;
    y: number;
    scale: number;
  }>;
  watermark?: string;
}

export type FalComposePayload = FalSingleTrackComposePayload | FalHybridComposePayload;

function clampUnit(value: number): number {
  if (!Number.isFinite(value)) return 0.5;
  return Math.min(Math.max(value, 0), 1);
}

function resolveStartSec(arollDurationSec?: number): number | undefined {
  return typeof arollDurationSec === 'number' &&
    Number.isFinite(arollDurationSec) &&
    arollDurationSec > 0
    ? arollDurationSec
    : undefined;
}

function buildHybridComposePayloadFromResolved(params: {
  arollHookUrl: string;
  brollScreenUrl: string;
  voiceoverUrl?: string;
  bgMusicUrl?: string;
  subtitlesUrl?: string;
  hybridTracks: NonNullable<ComposeInput['hybridTracks']>;
  watermark?: string;
}): FalHybridComposePayload {
  const startSec = resolveStartSec(params.hybridTracks.arollDurationSec);
  const startSecProp = startSec !== undefined ? { start_sec: startSec } : {};

  const tracks: FalHybridTrackEntry[] = [
    { id: 'aroll_hook', type: 'video', url: params.arollHookUrl },
    { id: 'broll_screen', type: 'video', url: params.brollScreenUrl, ...startSecProp },
  ];
  if (params.voiceoverUrl) {
    tracks.push({ id: 'voiceover', type: 'audio', url: params.voiceoverUrl, ...startSecProp });
  }
  if (params.bgMusicUrl) {
    tracks.push({ id: 'bg_music', type: 'audio', url: params.bgMusicUrl });
  }
  if (params.subtitlesUrl) {
    tracks.push({ id: 'subtitles', type: 'subtitle', url: params.subtitlesUrl });
  }

  return {
    mode: 'hybrid_20_80',
    tracks,
    pip_overlay: params.hybridTracks.pipOverlay
      ? {
          position: params.hybridTracks.pipOverlay.position,
          scale: Math.min(Math.max(params.hybridTracks.pipOverlay.scale, 0.1), 0.5),
        }
      : undefined,
    zoom_keyframes: params.hybridTracks.zoomKeyframes?.map((kf) => ({
      time_sec: Math.max(0, Number.isFinite(kf.timeSec) ? kf.timeSec : 0),
      x: clampUnit(kf.x),
      y: clampUnit(kf.y),
      scale: Math.min(Math.max(Number.isFinite(kf.scale) ? kf.scale : 1, 1), 2.5),
    })),
    watermark: params.watermark,
  };
}

/**
 * Builds the fal.ai FFmpeg compose payload.
 * Fails closed when R2 keys cannot be resolved to public HTTPS URLs.
 */
export function buildFalComposePayload(
  input: ComposeInput,
  publicBaseUrl: string | null,
): FalComposePayload {
  const { hybridTracks } = input;
  if (!hybridTracks) {
    const visualUrl = resolvePublicMediaUrl(input.visualR2Key, publicBaseUrl);
    const audioUrl = input.audioR2Key
      ? resolvePublicMediaUrl(input.audioR2Key, publicBaseUrl)
      : undefined;
    return {
      visual_url: visualUrl,
      audio_url: audioUrl,
      watermark: input.watermark?.text,
    };
  }

  return buildHybridComposePayloadFromResolved({
    arollHookUrl: resolvePublicMediaUrl(hybridTracks.arollHookR2Key, publicBaseUrl),
    brollScreenUrl: resolvePublicMediaUrl(hybridTracks.brollScreenR2Key, publicBaseUrl),
    voiceoverUrl: input.audioR2Key ? resolvePublicMediaUrl(input.audioR2Key, publicBaseUrl) : undefined,
    bgMusicUrl: hybridTracks.bgMusicR2Key
      ? resolvePublicMediaUrl(hybridTracks.bgMusicR2Key, publicBaseUrl)
      : undefined,
    subtitlesUrl: hybridTracks.subtitlesR2Key
      ? resolvePublicMediaUrl(hybridTracks.subtitlesR2Key, publicBaseUrl)
      : undefined,
    hybridTracks,
    watermark: input.watermark?.text,
  });
}

export type FalComposeSubmitOutcome =
  | { readonly kind: 'degraded'; readonly reason: string }
  | { readonly kind: 'completed'; readonly outputVideoUrl: string }
  | { readonly kind: 'queued'; readonly statusUrl: string; readonly responseUrl: string };

export type FalComposePollOutcome =
  | { readonly status: 'IN_PROGRESS'; readonly responseUrl: string }
  | { readonly status: 'COMPLETED'; readonly outputVideoUrl: string }
  | { readonly status: 'FAILED'; readonly error: string };

async function resolveMediaUrlForCompose(
  keyOrUrl: string,
  tenantId: string,
  publicBaseUrl: string | null,
): Promise<string> {
  const trimmed = keyOrUrl.trim();
  if (trimmed.startsWith('https://')) {
    return assertSafePublicHttpsUrl(trimmed).toString();
  }
  const resolvedUrl = await resolveRenderAssetHttpsUrl({
    r2Key: trimmed,
    tenantId,
    publicBaseUrl,
  });
  return assertSafePublicHttpsUrl(resolvedUrl).toString();
}

/**
 * Builds the fal.ai FFmpeg compose payload asynchronously, supporting pre-resolved
 * HTTPS URLs, `R2_PUBLIC_BASE_URL`, or HMAC-signed `/api/media/render-asset` URLs.
 */
export async function buildFalComposePayloadAsync(
  input: ComposeInput,
  publicBaseUrl: string | null,
): Promise<FalComposePayload> {
  const { hybridTracks, tenantId } = input;
  if (!hybridTracks) {
    const visualUrl = await resolveMediaUrlForCompose(input.visualR2Key, tenantId, publicBaseUrl);
    const audioUrl = input.audioR2Key
      ? await resolveMediaUrlForCompose(input.audioR2Key, tenantId, publicBaseUrl)
      : undefined;
    return {
      visual_url: visualUrl,
      audio_url: audioUrl,
      watermark: input.watermark?.text,
    };
  }

  const [arollHookUrl, brollScreenUrl, voiceoverUrl, bgMusicUrl, subtitlesUrl] = await Promise.all([
    resolveMediaUrlForCompose(hybridTracks.arollHookR2Key, tenantId, publicBaseUrl),
    resolveMediaUrlForCompose(hybridTracks.brollScreenR2Key, tenantId, publicBaseUrl),
    input.audioR2Key
      ? resolveMediaUrlForCompose(input.audioR2Key, tenantId, publicBaseUrl)
      : Promise.resolve(undefined),
    hybridTracks.bgMusicR2Key
      ? resolveMediaUrlForCompose(hybridTracks.bgMusicR2Key, tenantId, publicBaseUrl)
      : Promise.resolve(undefined),
    hybridTracks.subtitlesR2Key
      ? resolveMediaUrlForCompose(hybridTracks.subtitlesR2Key, tenantId, publicBaseUrl)
      : Promise.resolve(undefined),
  ]);

  return buildHybridComposePayloadFromResolved({
    arollHookUrl,
    brollScreenUrl,
    voiceoverUrl,
    bgMusicUrl,
    subtitlesUrl,
    hybridTracks,
    watermark: input.watermark?.text,
  });
}

const FAL_COMPOSE_BREAKER_KEY = 'fal-ffmpeg-compose';
const DEFAULT_SLIDESHOW_DURATION_SEC = 48;

async function postFalComposeRequest(
  payload: unknown,
  falApiKey: string,
): Promise<FalComposeSubmitOutcome> {
  let res: Response;
  try {
    res = await fetchRejectRedirects(FAL_COMPOSE_ENDPOINT, {
      method: 'POST',
      headers: {
        Authorization: `Key ${falApiKey}`,
        'Content-Type': 'application/json',
      },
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

  const submitData = (await res.json()) as FalQueueSubmitResponse;
  const immediateUrl = extractOutputVideoUrl(submitData);
  if (immediateUrl) {
    recordSuccess(FAL_COMPOSE_BREAKER_KEY);
    return { kind: 'completed', outputVideoUrl: immediateUrl };
  }
  if (!submitData.status_url || !submitData.response_url) {
    return { kind: 'degraded', reason: 'FAL_QUEUE_URLS_MISSING' };
  }
  return {
    kind: 'queued',
    statusUrl: assertSafeFalQueueUrl(submitData.status_url),
    responseUrl: assertSafeFalQueueUrl(submitData.response_url),
  };
}

/**
 * Non-blocking submit for Inngest `step.run` + `step.sleep()` orchestration.
 * Supports pre-resolved HTTPS URLs, `R2_PUBLIC_BASE_URL`, or signed render-asset URLs.
 * Gracefully degrades (never throws) when falApiKey or media URL resolution is unavailable.
 */
export async function submitFalComposeJob(
  input: ComposeInput,
  falApiKey?: string | null,
): Promise<FalComposeSubmitOutcome> {
  if (!falApiKey?.trim()) {
    return { kind: 'degraded', reason: 'FAL_API_KEY_MISSING' };
  }
  if (!shouldAllowRequest(FAL_COMPOSE_BREAKER_KEY)) {
    return { kind: 'degraded', reason: 'FAL_CIRCUIT_BREAKER_OPEN' };
  }
  const ref = await getVideoBucket().catch(() => null);
  const publicBaseUrl = ref?.publicBaseUrl ?? null;
  let payload: FalComposePayload;
  try {
    payload = await buildFalComposePayloadAsync(input, publicBaseUrl);
  } catch {
    return { kind: 'degraded', reason: 'R2_PUBLIC_BASE_URL_MISSING' };
  }

  return postFalComposeRequest(payload, falApiKey.trim());
}

export interface SubmitFalSlideshowBrollParams {
  imageUrls: string[];
  apiKey: string;
  durationSec?: number;
  tenantId: string;
}

/**
 * Submits a `fal-ai/ffmpeg-api/compose` slideshow job from 2-3 verified public
 * `https://` image URLs to auto-produce a 9:16 B-Roll MP4 under the $0.45 cap.
 */
export async function submitFalSlideshowBrollJob(
  params: SubmitFalSlideshowBrollParams,
): Promise<FalComposeSubmitOutcome> {
  const apiKey = params.apiKey.trim();
  if (!apiKey) {
    return { kind: 'degraded', reason: 'FAL_API_KEY_MISSING' };
  }
  if (!shouldAllowRequest(FAL_COMPOSE_BREAKER_KEY)) {
    return { kind: 'degraded', reason: 'FAL_CIRCUIT_BREAKER_OPEN' };
  }
  const trimmedUrls = params.imageUrls.map((u) => u.trim()).filter(Boolean);
  if (trimmedUrls.length < 2 || trimmedUrls.length > 3) {
    return { kind: 'degraded', reason: 'SLIDESHOW_IMAGE_COUNT_INVALID' };
  }
  let safeUrls: string[];
  try {
    safeUrls = trimmedUrls.map((url) => assertSafePublicHttpsUrl(url).toString());
  } catch {
    return { kind: 'degraded', reason: 'SLIDESHOW_IMAGE_URL_INVALID' };
  }

  const requestedDuration = params.durationSec ?? DEFAULT_SLIDESHOW_DURATION_SEC;
  const totalDurationSec =
    Number.isFinite(requestedDuration) && requestedDuration > 0
      ? Math.min(Math.max(requestedDuration, 3), 120)
      : DEFAULT_SLIDESHOW_DURATION_SEC;
  const perImageSec = Number((totalDurationSec / safeUrls.length).toFixed(2));

  const payload = {
    mode: 'broll_slideshow' as const,
    tenant_id: params.tenantId.trim(),
    aspect_ratio: '9:16' as const,
    duration_sec: totalDurationSec,
    tracks: [
      {
        id: 'broll_slideshow' as const,
        type: 'video' as const,
        keyframes: safeUrls.map((url, idx) => ({
          url,
          timestamp: Number((idx * perImageSec).toFixed(2)),
          duration: perImageSec,
        })),
      },
    ],
  };

  return postFalComposeRequest(payload, apiKey);
}

/**
 * Single non-blocking status check for Inngest `step.sleep()` polling loops.
 */
export async function pollFalComposeStatusOnce(
  statusUrl: string,
  responseUrl: string,
  falApiKey: string,
): Promise<FalComposePollOutcome> {
  const safeStatusUrl = assertSafeFalQueueUrl(statusUrl);
  let nextResponseUrl = assertSafeFalQueueUrl(responseUrl);
  const statusRes = await fetchRejectRedirects(safeStatusUrl, {
    headers: { Authorization: `Key ${falApiKey}` },
    signal: AbortSignal.timeout(15_000),
  });
  if (!statusRes.ok) {
    await statusRes.body?.cancel().catch(() => undefined);
    recordFailure('fal-ffmpeg-compose', classifyHttpStatus(statusRes.status));
    return { status: 'FAILED', error: `fal.ai status poll HTTP ${statusRes.status}` };
  }
  const statusBody = (await statusRes.json()) as FalQueueStatusResponse;
  if (statusBody.response_url) {
    nextResponseUrl = assertSafeFalQueueUrl(statusBody.response_url);
  }
  if (statusBody.status === 'COMPLETED') {
    const outputVideoUrl = await fetchCompletedFalVideoUrl(nextResponseUrl, falApiKey);
    recordSuccess('fal-ffmpeg-compose');
    return { status: 'COMPLETED', outputVideoUrl };
  }
  if (statusBody.status === 'FAILED' || statusBody.status === 'CANCELED') {
    return { status: 'FAILED', error: statusBody.error ?? statusBody.status };
  }
  return { status: 'IN_PROGRESS', responseUrl: nextResponseUrl };
}

export async function finalizeFalComposeToR2(params: {
  readonly jobId: string;
  readonly tenantId: string;
  readonly outputVideoUrl: string;
}): Promise<ComposeResult> {
  const finalR2Key = tenantScopedKey(params.tenantId, params.jobId, 'final.mp4');
  await streamUrlToR2({
    url: params.outputVideoUrl,
    r2Key: finalR2Key,
    contentType: 'video/mp4',
    cacheControl: 'public, max-age=31536000, immutable',
    breakerKey: 'r2',
  });
  await recordCost({
    jobId: params.jobId,
    stage: 'compose',
    provider: 'fal-serverless-ffmpeg',
    units: 1,
    costUsd: 0.01,
  });
  return { finalR2Key, costUsd: 0.01, degraded: false };
}

export async function composeServerlessVideo(
  input: ComposeInput,
  falApiKey?: string | null,
): Promise<ComposeResult> {
  const { jobId, tenantId } = input;
  const finalR2Key = tenantScopedKey(tenantId, jobId, 'final.mp4');

  if (!falApiKey) {
    logger.warn('[ServerlessComposer] falApiKey missing -- skipping external compose', { jobId });
    return { finalR2Key, costUsd: 0, degraded: true };
  }

  const breakerKey = 'fal-ffmpeg-compose';
  if (!shouldAllowRequest(breakerKey)) {
    throw new Error('[ServerlessComposer] Circuit breaker open for fal-ffmpeg-compose');
  }

  let failureRecorded = false;
  try {
    const ref = await getVideoBucket();
    const publicBaseUrl = ref?.publicBaseUrl ?? null;
    const payload = buildFalComposePayload(input, publicBaseUrl);

    const res = await fetchRejectRedirects(FAL_COMPOSE_ENDPOINT, {
      method: 'POST',
      headers: {
        Authorization: `Key ${falApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(30_000),
    });

    if (!res.ok) {
      await res.body?.cancel().catch(() => undefined);
      recordFailure(breakerKey, classifyHttpStatus(res.status));
      failureRecorded = true;
      throw new Error(`[ServerlessComposer] fal.ai compose failed: ${res.status}`);
    }

    const submitData = (await res.json()) as FalQueueSubmitResponse;
    const outputVideoUrl = await pollFalQueueForVideoUrl(submitData, falApiKey);
    recordSuccess(breakerKey);
    failureRecorded = true; // Downstream R2 stream uses its own 'r2' breaker.

    const streamed = await streamUrlToR2({
      url: outputVideoUrl,
      r2Key: finalR2Key,
      contentType: 'video/mp4',
      cacheControl: 'public, max-age=31536000, immutable',
      breakerKey: 'r2',
    });

    if (streamed.uploaded && streamed.sizeBytes > 0 && streamed.sizeBytes < MIN_MP4_SIZE_BYTES) {
      logger.warn('[ServerlessComposer] Warning: received payload below expected MP4 threshold', {
        byteLength: streamed.sizeBytes,
      });
    }

    if (streamed.uploaded) {
      logger.info('[ServerlessComposer] Physical MP4 streamed to R2', {
        jobId,
        finalR2Key,
        sizeBytes: streamed.sizeBytes,
      });
    }

    await recordCost({ jobId, stage: 'compose', provider: 'fal-serverless-ffmpeg', units: 1, costUsd: 0.01 });
    return { finalR2Key, costUsd: 0.01, degraded: false };
  } catch (err) {
    if (!failureRecorded) {
      recordFailure(breakerKey, classifyError(err));
    }
    throw err;
  }
}
