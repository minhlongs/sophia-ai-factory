/**
 * Platform Upload Executor — performs HTTP uploads for social publish jobs.
 * Never invents a platform post id or URL; only provider-returned IDs succeed.
 * Layer: tree (domain reusable logic — imports seed/tree only)
 * @module tree/social/publisher/upload-executor
 */

import type { SocialPlatform } from '@/seed/types/social-publisher-types';
import { shouldAllowRequest, recordSuccess, recordFailure } from '@/seed/security/circuit-breaker';
import { classifyError, FailureKind } from '@/seed/types/failure-kind';
import { logger } from '@/seed/utils/logger-utility';
import { isProvenanceBlockedError } from '@/tree/publishing/synthetic-media-disclosure';
import { resolveTikTokPublishMode } from '@/tree/publishing/tiktok-chunked-upload';
import {
  buildYouTubeInitRequest,
  parseTikTokPublishStatus,
  buildTikTokInitPayload,
  buildTikTokInboxInitPayload,
  buildTikTokStatusPollingRequest,
  buildInstagramContainerInit,
  buildInstagramPublishRequest,
} from './platform-adapters';
import {
  fetchTikTokCreatorInfo,
  isDurationAllowed,
  resolveTikTokPublishPlan,
  logPublishDowngrade,
  CreatorInfoUnavailableError,
} from './tiktok-creator-info';
import { buildPublishIdempotencyKey } from './publish-idempotency';
import {
  fetchWithTransientRetry,
  MissingCredentialsError,
  PlatformHttpError,
  postInstagramStep,
  postJson,
  readString,
  ProviderResultUnverifiableError,
  type UploadExecutionInput,
  type UploadExecutionResult,
} from './upload-executor-http';

export {
  MissingCredentialsError,
  PlatformHttpError,
  ProviderResultUnverifiableError,
  type UploadExecutionInput,
  type UploadExecutionResult,
};

const BREAKER_KEY = (platform: SocialPlatform) => `social_upload:${platform}`;
const inFlightUploads = new Map<string, Promise<UploadExecutionResult>>();
const NO_RETRY_POLICY = { maxTransientRetries: 0, maxRateLimitRetries: 0 } as const;

function assertValidYouTubeUploadLocation(location: string): string {
  let parsed: URL;
  try {
    parsed = new URL(location);
  } catch {
    throw new ProviderResultUnverifiableError('YOUTUBE_SHORTS', 'resumable session URL is malformed');
  }
  const host = parsed.hostname.toLowerCase();
  const isGoogleUploadHost =
    host === 'www.googleapis.com' ||
    host.endsWith('.googleapis.com') ||
    host.endsWith('.googleapis.test');
  if (parsed.protocol !== 'https:' || !isGoogleUploadHost) {
    throw new ProviderResultUnverifiableError('YOUTUBE_SHORTS', 'resumable session URL failed host allowlist');
  }
  return parsed.toString();
}

function validateUploadInput(input: UploadExecutionInput): void {
  if (!input.accessToken || input.accessToken.trim().length === 0) {
    throw new MissingCredentialsError(input.platform, 'access token is missing or empty');
  }
  if (!input.channelId || input.channelId.trim().length === 0) {
    throw new MissingCredentialsError(input.platform, 'channelId is missing or empty');
  }
}

async function uploadToYouTube(
  input: UploadExecutionInput,
  req: ReturnType<typeof buildYouTubeInitRequest>,
  fetchImpl: typeof fetch,
): Promise<UploadExecutionResult> {
  const res = await fetchWithTransientRetry(
    () =>
      fetchImpl(req.endpoint, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${input.accessToken}`,
          'x-goog-api-format-version': '2',
          'Content-Type': 'application/json; charset=UTF-8',
          'X-Upload-Content-Type': 'video/*',
          'X-Upload-Content-Length': String(input.totalSizeBytes ?? 10 * 1024 * 1024),
        },
        body: JSON.stringify(req.body),
      }),
    input.retryPolicy,
  );

  const location = res.headers.get('Location') ?? res.headers.get('location') ?? '';
  if (!location) {
    throw new ProviderResultUnverifiableError('YOUTUBE_SHORTS', 'resumable session URL absent in response headers');
  }
  const safeLocation = assertValidYouTubeUploadLocation(location);

  const putRes = await fetchWithTransientRetry(
    () =>
      fetchImpl(safeLocation, {
        method: 'PUT',
        headers: { Authorization: `Bearer ${input.accessToken}`, 'Content-Type': 'video/*' },
        body: JSON.stringify({ sourceUrl: input.videoUrl }),
      }),
    NO_RETRY_POLICY,
  );
  const payload = (await putRes.json().catch(() => null)) as unknown;
  const videoId = readString(payload, ['id']);
  if (!videoId) throw new ProviderResultUnverifiableError('YOUTUBE_SHORTS', 'no id in provider response');
  return { platformPostId: videoId, publishedUrl: `https://www.youtube.com/shorts/${videoId}` };
}

async function resolveTikTokInitRequest(
  input: UploadExecutionInput,
  fetchImpl: typeof fetch,
): Promise<{ endpoint: string; body: Record<string, unknown> }> {
  const publishMode = resolveTikTokPublishMode(input.publishMode, input.grantedScopes);
  const totalSizeBytes = input.totalSizeBytes ?? 10 * 1024 * 1024;
  if (publishMode === 'inbox_draft') {
    const req = buildTikTokInboxInitPayload(totalSizeBytes);
    return { endpoint: req.endpoint, body: req.body };
  }

  const capabilities = await fetchTikTokCreatorInfo(input.accessToken, fetchImpl, input.tenantId);
  const requestedIntent =
    input.tiktokPrivacyLevel === 'SELF_ONLY'
      ? 'self_only'
      : input.tiktokPrivacyLevel === 'MUTUAL_FOLLOW_FRIENDS'
        ? 'private'
        : 'public';
  const plan = resolveTikTokPublishPlan({ capabilities, requested: requestedIntent, onUnavailable: 'downgrade' });
  const effectivePrivacy =
    input.tiktokPrivacyLevel === 'MUTUAL_FOLLOW_FRIENDS' &&
    capabilities.availablePrivacyLevels.includes('MUTUAL_FOLLOW_FRIENDS')
      ? 'MUTUAL_FOLLOW_FRIENDS'
      : plan.privacyLevel;
  if (plan.downgraded) logPublishDowngrade({ channelId: input.channelId, jobId: input.jobId, plan });

  if (input.durationSeconds !== undefined && !isDurationAllowed(capabilities, input.durationSeconds)) {
    throw new CreatorInfoUnavailableError(
      `video is ${input.durationSeconds}s but this creator may publish at most ${capabilities.maxVideoDurationSeconds}s`,
    );
  }

  const req = buildTikTokInitPayload({
    title: input.title,
    totalSizeBytes,
    privacyLevel: effectivePrivacy,
    disableComment: plan.disableComment,
    disableDuet: plan.disableDuet,
    disableStitch: plan.disableStitch,
    ...(typeof input.brandOrganicToggle === 'boolean' ? { brandOrganicToggle: input.brandOrganicToggle } : {}),
    ...(typeof input.brandContentToggle === 'boolean' ? { brandContentToggle: input.brandContentToggle } : {}),
  });
  return { endpoint: req.endpoint, body: req.body };
}

async function uploadToTikTok(input: UploadExecutionInput, fetchImpl: typeof fetch): Promise<UploadExecutionResult> {
  const req = await resolveTikTokInitRequest(input, fetchImpl);

  const authHeaders = { Authorization: `Bearer ${input.accessToken}` };
  // Never inline-retry TikTok direct publish init (non-idempotent mutation)
  const payload = await postJson(req.endpoint, req.body, authHeaders, fetchImpl, NO_RETRY_POLICY);
  const publishId = readString(payload, ['data', 'publish_id']);
  if (!publishId) throw new ProviderResultUnverifiableError('TIKTOK_V2', 'no publish_id in provider response');

  const poll = buildTikTokStatusPollingRequest(publishId);
  const statusPayload = await postJson(poll.endpoint, poll.body, authHeaders, fetchImpl, input.retryPolicy);
  const parsed = parseTikTokPublishStatus(statusPayload);
  if (!parsed.isTerminal) {
    throw new ProviderResultUnverifiableError('TIKTOK_V2', `provider is still processing (${parsed.status}); not a confirmed publish`);
  }
  if (parsed.status === 'FAILED') {
    throw new ProviderResultUnverifiableError(
      'TIKTOK_V2',
      parsed.failReason ? `provider reported FAILED: ${parsed.failReason}` : 'provider reported FAILED',
    );
  }
  return { platformPostId: publishId, publishedUrl: `https://www.tiktok.com/@${input.channelId}/video/${publishId}` };
}

async function uploadToInstagram(
  input: UploadExecutionInput,
  container: ReturnType<typeof buildInstagramContainerInit>,
  fetchImpl: typeof fetch,
): Promise<UploadExecutionResult> {
  const creationId = await postInstagramStep(
    container.endpoint, container.body, input.accessToken, fetchImpl,
    'no container creation id in provider response', input.retryPolicy,
  );
  const publish = buildInstagramPublishRequest(input.channelId, creationId);
  // Never inline-retry media_publish (irreversible live publish mutation)
  const mediaId = await postInstagramStep(
    publish.endpoint, publish.body, input.accessToken, fetchImpl,
    'no published media id in provider response; the container id is not a live reel', NO_RETRY_POLICY,
  );
  return { platformPostId: mediaId, publishedUrl: `https://www.instagram.com/reel/${mediaId}/` };
}

function isNonBreakerClientError(err: unknown): boolean {
  if (isProvenanceBlockedError(err)) return true;
  if (err instanceof CreatorInfoUnavailableError && !err.status) return true;
  if (
    err instanceof PlatformHttpError &&
    err.status >= 400 &&
    err.status < 500 &&
    err.status !== 401 &&
    err.status !== 403 &&
    err.status !== 429 &&
    err.status !== 408
  ) {
    return true;
  }
  return false;
}

function recordUploadFailure(key: string, err: unknown, tenantId?: string): void {
  if (isNonBreakerClientError(err)) return;
  const failureKind = err instanceof PlatformHttpError ? err.failureKind : classifyError(err);
  if (failureKind === FailureKind.AUTH_FAILURE && tenantId) {
    recordFailure(key, failureKind, tenantId);
  } else {
    recordFailure(key, failureKind);
  }
}

export async function executePlatformUpload(input: UploadExecutionInput): Promise<UploadExecutionResult> {
  validateUploadInput(input);
  const fetchImpl = input.fetchImpl ?? (globalThis.fetch as typeof fetch);
  const { platform, channelId, jobId, tenantId } = input;

  const youtubeInitReq = platform === 'YOUTUBE_SHORTS'
    ? buildYouTubeInitRequest({
        title: input.title,
        description: input.description,
        tags: input.tags,
        totalSizeBytes: input.totalSizeBytes ?? 10 * 1024 * 1024,
        containsSyntheticMedia: input.containsSyntheticMedia,
        provenance: input.provenance,
      })
    : null;

  const instagramInitReq = platform === 'INSTAGRAM_REELS'
    ? buildInstagramContainerInit(channelId, {
        videoUrl: input.videoUrl,
        caption: input.description || input.title,
      })
    : null;

  const key = BREAKER_KEY(platform);
  if (!shouldAllowRequest(key)) throw new Error(`CIRCUIT_OPEN:${platform}`);
  if (tenantId && !shouldAllowRequest(key, tenantId)) throw new Error(`CIRCUIT_OPEN:${platform}:${tenantId}`);

  const idemKey = buildPublishIdempotencyKey({
    tenantId: tenantId ?? 'default',
    videoId: input.videoUrl?.trim() || jobId,
    platform,
    accountId: channelId,
  });
  const existingInFlight = inFlightUploads.get(idemKey);
  if (existingInFlight) return existingInFlight;

  const uploadPromise = (async (): Promise<UploadExecutionResult> => {
    try {
      const result = youtubeInitReq
        ? await uploadToYouTube(input, youtubeInitReq, fetchImpl)
        : instagramInitReq
          ? await uploadToInstagram(input, instagramInitReq, fetchImpl)
          : await uploadToTikTok(input, fetchImpl);

      recordSuccess(key);
      if (tenantId) recordSuccess(key, tenantId);
      logger.info('executePlatformUpload: provider confirmed post id', {
        jobId, platform, channelId, idLength: result.platformPostId.length,
      });
      return result;
    } catch (err: unknown) {
      recordUploadFailure(key, err, tenantId);
      logger.warn('executePlatformUpload: provider upload failed', {
        jobId, platform, channelId, error: err instanceof Error ? err.message : String(err),
      });
      throw err;
    }
  })();

  inFlightUploads.set(idemKey, uploadPromise);
  try {
    return await uploadPromise;
  } finally {
    if (inFlightUploads.get(idemKey) === uploadPromise) inFlightUploads.delete(idemKey);
  }
}

export { FailureKind };
