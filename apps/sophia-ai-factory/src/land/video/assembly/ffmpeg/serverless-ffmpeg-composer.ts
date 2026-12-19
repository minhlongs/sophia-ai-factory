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
const FAL_MERGE_VIDEOS_ENDPOINT = 'https://queue.fal.run/fal-ai/ffmpeg-api/merge-videos';
const DEFAULT_MERGE_TARGET_FPS = 25;
const DEFAULT_MERGE_RESOLUTION = { width: 1080, height: 1920 } as const;
const MAX_SLIDESHOW_KEYFRAME_MS = 2_000;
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

export interface FalComposeKeyframe {
  url: string;
  timestamp: number;
  duration: number;
}

export interface FalComposeTrackEntry {
  id: 'video_main' | 'audio_main' | 'hybrid_video' | 'voiceover' | 'bg_music' | 'broll_slideshow';
  type: 'video' | 'audio' | 'image';
  keyframes: FalComposeKeyframe[];
}

export type FalHybridTrackEntry = FalComposeTrackEntry;

export interface FalHybridComposePayload {
  tracks: FalComposeTrackEntry[];
}

export type FalComposePayload = FalHybridComposePayload;

const DEFAULT_AROLL_DURATION_MS = 12_000;
const DEFAULT_BROLL_DURATION_MS = 48_000;
const DEFAULT_SINGLE_TRACK_DURATION_MS = 60_000;

function resolveDurationMs(durationSec: number | undefined, fallbackMs: number): number {
  return typeof durationSec === 'number' && Number.isFinite(durationSec) && durationSec > 0
    ? Math.round(durationSec * 1000)
    : fallbackMs;
}

function buildSingleTrackComposePayloadFromResolved(params: {
  visualUrl: string;
  audioUrl?: string;
  startSec?: number;
  endSec?: number;
}): FalComposePayload {
  const clipDurationSec =
    typeof params.endSec === 'number' &&
    typeof params.startSec === 'number' &&
    params.endSec > params.startSec
      ? params.endSec - params.startSec
      : undefined;
  const durationMs = resolveDurationMs(clipDurationSec, DEFAULT_SINGLE_TRACK_DURATION_MS);

  const tracks: FalComposeTrackEntry[] = [
    {
      id: 'video_main',
      type: 'video',
      keyframes: [{ url: params.visualUrl, timestamp: 0, duration: durationMs }],
    },
  ];
  if (params.audioUrl) {
    tracks.push({
      id: 'audio_main',
      type: 'audio',
      keyframes: [{ url: params.audioUrl, timestamp: 0, duration: durationMs }],
    });
  }
  return { tracks };
}

function buildHybridComposePayloadFromResolved(params: {
  arollHookUrl: string;
  brollScreenUrl: string;
  voiceoverUrl?: string;
  bgMusicUrl?: string;
  hybridTracks: NonNullable<ComposeInput['hybridTracks']>;
}): FalHybridComposePayload {
  const arollDurationMs = resolveDurationMs(
    params.hybridTracks.arollDurationSec,
    DEFAULT_AROLL_DURATION_MS,
  );
  const brollDurationMs = resolveDurationMs(
    params.hybridTracks.brollDurationSec,
    DEFAULT_BROLL_DURATION_MS,
  );
  const totalDurationMs = arollDurationMs + brollDurationMs;

  const tracks: FalHybridTrackEntry[] = [
    {
      id: 'hybrid_video',
      type: 'video',
      keyframes: [
        { url: params.arollHookUrl, timestamp: 0, duration: arollDurationMs },
        { url: params.brollScreenUrl, timestamp: arollDurationMs, duration: brollDurationMs },
      ],
    },
  ];
  if (params.voiceoverUrl) {
    tracks.push({
      id: 'voiceover',
      type: 'audio',
      keyframes: [
        { url: params.voiceoverUrl, timestamp: arollDurationMs, duration: brollDurationMs },
      ],
    });
  }
  if (params.bgMusicUrl) {
    tracks.push({
      id: 'bg_music',
      type: 'audio',
      keyframes: [{ url: params.bgMusicUrl, timestamp: 0, duration: totalDurationMs }],
    });
  }

  return { tracks };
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
    return buildSingleTrackComposePayloadFromResolved({
      visualUrl,
      audioUrl,
      startSec: input.startSec,
      endSec: input.endSec,
    });
  }

  return buildHybridComposePayloadFromResolved({
    arollHookUrl: resolvePublicMediaUrl(hybridTracks.arollHookR2Key, publicBaseUrl),
    brollScreenUrl: resolvePublicMediaUrl(hybridTracks.brollScreenR2Key, publicBaseUrl),
    voiceoverUrl: input.audioR2Key ? resolvePublicMediaUrl(input.audioR2Key, publicBaseUrl) : undefined,
    bgMusicUrl: hybridTracks.bgMusicR2Key
      ? resolvePublicMediaUrl(hybridTracks.bgMusicR2Key, publicBaseUrl)
      : undefined,
    hybridTracks,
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
    return buildSingleTrackComposePayloadFromResolved({
      visualUrl,
      audioUrl,
      startSec: input.startSec,
      endSec: input.endSec,
    });
  }

  const [arollHookUrl, brollScreenUrl, voiceoverUrl, bgMusicUrl] = await Promise.all([
    resolveMediaUrlForCompose(hybridTracks.arollHookR2Key, tenantId, publicBaseUrl),
    resolveMediaUrlForCompose(hybridTracks.brollScreenR2Key, tenantId, publicBaseUrl),
    input.audioR2Key
      ? resolveMediaUrlForCompose(input.audioR2Key, tenantId, publicBaseUrl)
      : Promise.resolve(undefined),
    hybridTracks.bgMusicR2Key
      ? resolveMediaUrlForCompose(hybridTracks.bgMusicR2Key, tenantId, publicBaseUrl)
      : Promise.resolve(undefined),
  ]);

  return buildHybridComposePayloadFromResolved({
    arollHookUrl,
    brollScreenUrl,
    voiceoverUrl,
    bgMusicUrl,
    hybridTracks,
  });
}

const FAL_COMPOSE_BREAKER_KEY = 'fal-ffmpeg-compose';
const DEFAULT_SLIDESHOW_DURATION_SEC = 48;

async function postFalComposeRequest(
  payload: unknown,
  falApiKey: string,
  endpoint: string = FAL_COMPOSE_ENDPOINT,
): Promise<FalComposeSubmitOutcome> {
  let res: Response;
  try {
    res = await fetchRejectRedirects(endpoint, {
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
  audioUrl?: string;
  tenantId: string;
}

function buildDenseSlideshowKeyframes(
  safeUrls: string[],
  totalDurationMs: number,
): FalComposeKeyframe[] {
  const imageCount = safeUrls.length;
  const keyframes: FalComposeKeyframe[] = [];
  let cursorMs = 0;

  for (let imgIdx = 0; imgIdx < imageCount; imgIdx++) {
    const url = safeUrls[imgIdx]!;
    const blockEndMs =
      imgIdx === imageCount - 1
        ? totalDurationMs
        : Math.round(((imgIdx + 1) * totalDurationMs) / imageCount);
    const blockMs = Math.max(500, blockEndMs - cursorMs);
    const slices = Math.max(1, Math.ceil(blockMs / MAX_SLIDESHOW_KEYFRAME_MS));
    let remainingMs = blockMs;

    for (let s = 0; s < slices; s++) {
      const sliceMs = s === slices - 1 ? remainingMs : Math.round(remainingMs / (slices - s));
      keyframes.push({ url, timestamp: cursorMs, duration: sliceMs });
      cursorMs += sliceMs;
      remainingMs -= sliceMs;
    }
  }

  return keyframes;
}

/**
 * Submits a `fal-ai/ffmpeg-api/compose` slideshow job from 2-3 verified public
 * `https://` image URLs to auto-produce a 9:16 B-Roll MP4 under the $0.45 cap.
 * Subdivides each scene into <= 2000ms keyframes to avoid 1/16 fps truncation
 * and optionally muxes the B-Roll narration MP3 directly onto the slideshow.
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

  let safeAudioUrl: string | undefined;
  if (params.audioUrl?.trim()) {
    try {
      safeAudioUrl = assertSafePublicHttpsUrl(params.audioUrl.trim()).toString();
    } catch {
      return { kind: 'degraded', reason: 'SLIDESHOW_AUDIO_URL_INVALID' };
    }
  }

  const requestedDuration = params.durationSec ?? DEFAULT_SLIDESHOW_DURATION_SEC;
  const totalDurationSec =
    Number.isFinite(requestedDuration) && requestedDuration > 0
      ? Math.min(Math.max(requestedDuration, 3), 120)
      : DEFAULT_SLIDESHOW_DURATION_SEC;
  const totalDurationMs = Math.round(totalDurationSec * 1000);

  const tracks: FalComposeTrackEntry[] = [
    {
      id: 'broll_slideshow',
      type: 'image',
      keyframes: buildDenseSlideshowKeyframes(safeUrls, totalDurationMs),
    },
  ];
  if (safeAudioUrl) {
    tracks.push({
      id: 'voiceover',
      type: 'audio',
      keyframes: [{ url: safeAudioUrl, timestamp: 0, duration: totalDurationMs }],
    });
  }

  const payload: FalHybridComposePayload = { tracks };
  return postFalComposeRequest(payload, apiKey);
}

export interface SubmitFalMergeVideosParams {
  videoUrls: string[];
  falApiKey: string;
  targetFps?: number;
  resolution?: { width: number; height: number };
}

/**
 * Merges 2+ MP4 clips via `fal-ai/ffmpeg-api/merge-videos` with explicit
 * `target_fps` (default 25) and `resolution` (default 1080x1920) so low-FPS
 * slideshow B-Roll is resampled to smooth 25 fps instead of freezing.
 */
export async function submitFalMergeVideosJob(
  params: SubmitFalMergeVideosParams,
): Promise<FalComposeSubmitOutcome> {
  const apiKey = params.falApiKey.trim();
  if (!apiKey) {
    return { kind: 'degraded', reason: 'FAL_API_KEY_MISSING' };
  }
  if (!shouldAllowRequest(FAL_COMPOSE_BREAKER_KEY)) {
    return { kind: 'degraded', reason: 'FAL_CIRCUIT_BREAKER_OPEN' };
  }
  const trimmedUrls = params.videoUrls.map((u) => u.trim()).filter(Boolean);
  if (trimmedUrls.length < 2) {
    return { kind: 'degraded', reason: 'MERGE_VIDEO_COUNT_INVALID' };
  }
  let safeUrls: string[];
  try {
    safeUrls = trimmedUrls.map((url) => assertSafePublicHttpsUrl(url).toString());
  } catch {
    return { kind: 'degraded', reason: 'MERGE_VIDEO_URL_INVALID' };
  }

  const targetFps =
    typeof params.targetFps === 'number' &&
    Number.isFinite(params.targetFps) &&
    params.targetFps >= 1 &&
    params.targetFps <= 60
      ? Math.round(params.targetFps)
      : DEFAULT_MERGE_TARGET_FPS;
  const resolution = params.resolution ?? DEFAULT_MERGE_RESOLUTION;

  const payload = {
    video_urls: safeUrls,
    target_fps: targetFps,
    resolution,
  };

  return postFalComposeRequest(payload, apiKey, FAL_MERGE_VIDEOS_ENDPOINT);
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
