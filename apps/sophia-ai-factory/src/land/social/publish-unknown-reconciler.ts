/**
 * Read-Only Official API Reconciler for SUBMISSION_UNKNOWN Publish Jobs.
 *
 * When a network timeout occurs after media upload or post ID issuance, the job is
 * locked in `SUBMISSION_UNKNOWN` to prevent duplicate re-uploads. This reconciler
 * performs strictly read-only Official API status lookups before transitioning the
 * job to `PUBLISHED` or `FAILED`.
 *
 * Layer: land/social | Zero :any | Zero console.log.
 * @module land/social/publish-unknown-reconciler
 */

import type { D1Database } from '@/seed/db/client';
import {
  getPublishJob,
  transitionUnknownPublishJobStatus,
  type StoredPublishJob,
} from './publish-job-store';

const RECONCILE_FETCH_TIMEOUT_MS = 15_000;

export type UnknownPublishResolution =
  | 'CONFIRMED_PUBLISHED'
  | 'CONFIRMED_ABSENT_MARKED_FAILED'
  | 'STILL_PROCESSING_OR_UNVERIFIABLE';

export interface ReconcileUnknownPublishJobParams {
  readonly jobId: string;
  readonly accessToken: string;
  readonly fetchImpl?: typeof fetch;
  readonly overrideDb?: D1Database;
}

export interface ReconcileUnknownPublishJobResult {
  readonly job: StoredPublishJob;
  readonly resolution: UnknownPublishResolution;
  readonly reason: string;
}

interface YouTubeVideosLookupResponse {
  readonly items?: ReadonlyArray<{ readonly id?: string }>;
}

interface TikTokStatusFetchResponse {
  readonly data?: {
    readonly status?: string;
    readonly publicaly_available_post_id?: ReadonlyArray<string | number>;
    readonly fail_reason?: string;
  };
}

interface InstagramMediaLookupResponse {
  readonly id?: string;
  readonly status_code?: string;
  readonly permalink?: string;
}

async function applyReconciliationOutcome(
  jobId: string,
  nextStatus: 'PUBLISHED' | 'FAILED',
  successResolution: 'CONFIRMED_PUBLISHED' | 'CONFIRMED_ABSENT_MARKED_FAILED',
  successReason: string,
  patch: { publishedUrl?: string; error?: string } | undefined,
  overrideDb?: D1Database,
): Promise<ReconcileUnknownPublishJobResult> {
  const { job: updated, transitioned } = await transitionUnknownPublishJobStatus(
    jobId,
    nextStatus,
    patch,
    overrideDb,
  );
  return {
    job: updated,
    resolution: transitioned ? successResolution : 'STILL_PROCESSING_OR_UNVERIFIABLE',
    reason: transitioned ? successReason : `Job ${jobId} transitioned concurrently to ${updated.status}`,
  };
}

async function reconcileYouTube(
  job: StoredPublishJob,
  platformPostId: string,
  accessToken: string,
  fetchFn: typeof fetch,
  overrideDb?: D1Database,
): Promise<ReconcileUnknownPublishJobResult> {
  const url = `https://www.googleapis.com/youtube/v3/videos?part=status&id=${encodeURIComponent(platformPostId)}`;
  try {
    const res = await fetchFn(url, {
      method: 'GET',
      headers: { Authorization: `Bearer ${accessToken}` },
      signal: AbortSignal.timeout(RECONCILE_FETCH_TIMEOUT_MS),
    });
    if (res.status !== 200) {
      return {
        job,
        resolution: 'STILL_PROCESSING_OR_UNVERIFIABLE',
        reason: `YouTube read-only status check returned HTTP ${res.status}; keeping SUBMISSION_UNKNOWN`,
      };
    }
    const body = (await res.json()) as YouTubeVideosLookupResponse;
    if (!Array.isArray(body.items)) {
      return {
        job,
        resolution: 'STILL_PROCESSING_OR_UNVERIFIABLE',
        reason: 'YouTube read-only status check returned malformed items payload',
      };
    }
    if (body.items.length > 0) {
      return applyReconciliationOutcome(
        job.id,
        'PUBLISHED',
        'CONFIRMED_PUBLISHED',
        `Read-only reconciliation confirmed YouTube videoId ${platformPostId} exists`,
        { publishedUrl: `https://www.youtube.com/watch?v=${platformPostId}` },
        overrideDb,
      );
    }
    const absentMsg = 'Read-only reconciliation confirmed YouTube videoId absent; safe to retry';
    return applyReconciliationOutcome(
      job.id,
      'FAILED',
      'CONFIRMED_ABSENT_MARKED_FAILED',
      absentMsg,
      { error: absentMsg },
      overrideDb,
    );
  } catch (error) {
    return {
      job,
      resolution: 'STILL_PROCESSING_OR_UNVERIFIABLE',
      reason: `YouTube read-only status check error: ${error instanceof Error ? error.message : String(error)}`,
    };
  }
}

async function reconcileTikTok(
  job: StoredPublishJob,
  platformPostId: string,
  accessToken: string,
  fetchFn: typeof fetch,
  overrideDb?: D1Database,
): Promise<ReconcileUnknownPublishJobResult> {
  const url = 'https://open.tiktokapis.com/v2/post/publish/status/fetch/';
  try {
    const res = await fetchFn(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json; charset=UTF-8',
      },
      body: JSON.stringify({ publish_id: platformPostId }),
      signal: AbortSignal.timeout(RECONCILE_FETCH_TIMEOUT_MS),
    });
    if (res.status !== 200) {
      return {
        job,
        resolution: 'STILL_PROCESSING_OR_UNVERIFIABLE',
        reason: `TikTok status/fetch returned HTTP ${res.status}; keeping SUBMISSION_UNKNOWN`,
      };
    }
    const body = (await res.json()) as TikTokStatusFetchResponse;
    const status = body.data?.status;
    if (status === 'PUBLISH_COMPLETE') {
      const publicId = body.data?.publicaly_available_post_id?.[0];
      const publishedUrl =
        publicId !== undefined && String(publicId).length > 0
          ? `https://www.tiktok.com/@${encodeURIComponent(job.channelId)}/video/${encodeURIComponent(String(publicId))}`
          : undefined;
      return applyReconciliationOutcome(
        job.id,
        'PUBLISHED',
        'CONFIRMED_PUBLISHED',
        `Read-only reconciliation confirmed TikTok publish_id ${platformPostId} PUBLISH_COMPLETE`,
        publishedUrl ? { publishedUrl } : undefined,
        overrideDb,
      );
    }
    if (status === 'FAILED') {
      const detail = body.data?.fail_reason ? `: ${body.data.fail_reason}` : '';
      return applyReconciliationOutcome(
        job.id,
        'FAILED',
        'CONFIRMED_ABSENT_MARKED_FAILED',
        `Read-only reconciliation confirmed TikTok publish_id ${platformPostId} FAILED`,
        { error: `Read-only reconciliation confirmed TikTok publish failed${detail}; safe to retry` },
        overrideDb,
      );
    }
    return {
      job,
      resolution: 'STILL_PROCESSING_OR_UNVERIFIABLE',
      reason: `TikTok publish_id ${platformPostId} still in status ${status ?? 'UNKNOWN'}`,
    };
  } catch (error) {
    return {
      job,
      resolution: 'STILL_PROCESSING_OR_UNVERIFIABLE',
      reason: `TikTok status/fetch error: ${error instanceof Error ? error.message : String(error)}`,
    };
  }
}

async function reconcileInstagram(
  job: StoredPublishJob,
  platformPostId: string,
  accessToken: string,
  fetchFn: typeof fetch,
  overrideDb?: D1Database,
): Promise<ReconcileUnknownPublishJobResult> {
  const url = `https://graph.facebook.com/v21.0/${encodeURIComponent(platformPostId)}?fields=id,status_code,permalink`;
  try {
    const res = await fetchFn(url, {
      method: 'GET',
      headers: { Authorization: `Bearer ${accessToken}` },
      signal: AbortSignal.timeout(RECONCILE_FETCH_TIMEOUT_MS),
    });
    if (res.status !== 200) {
      return {
        job,
        resolution: 'STILL_PROCESSING_OR_UNVERIFIABLE',
        reason: `Instagram Graph status lookup returned HTTP ${res.status}; keeping SUBMISSION_UNKNOWN`,
      };
    }
    const body = (await res.json()) as InstagramMediaLookupResponse;
    const hasPermalink = typeof body.permalink === 'string' && body.permalink.length > 0;
    if (body.status_code === 'PUBLISHED' || hasPermalink) {
      return applyReconciliationOutcome(
        job.id,
        'PUBLISHED',
        'CONFIRMED_PUBLISHED',
        `Read-only reconciliation confirmed Instagram media ${platformPostId} published`,
        hasPermalink ? { publishedUrl: body.permalink } : undefined,
        overrideDb,
      );
    }
    if (body.status_code === 'ERROR' || body.status_code === 'EXPIRED') {
      return applyReconciliationOutcome(
        job.id,
        'FAILED',
        'CONFIRMED_ABSENT_MARKED_FAILED',
        `Read-only reconciliation confirmed Instagram media ${platformPostId} ${body.status_code}`,
        { error: `Read-only reconciliation confirmed Instagram Reels status ${body.status_code}; safe to retry` },
        overrideDb,
      );
    }
    return {
      job,
      resolution: 'STILL_PROCESSING_OR_UNVERIFIABLE',
      reason: `Instagram media ${platformPostId} still in status_code ${body.status_code ?? 'UNKNOWN'}`,
    };
  } catch (error) {
    return {
      job,
      resolution: 'STILL_PROCESSING_OR_UNVERIFIABLE',
      reason: `Instagram Graph status lookup error: ${error instanceof Error ? error.message : String(error)}`,
    };
  }
}

export async function reconcileUnknownPublishJob(
  params: ReconcileUnknownPublishJobParams,
): Promise<ReconcileUnknownPublishJobResult> {
  const job = await getPublishJob(params.jobId, params.overrideDb);
  if (!job) {
    throw new Error(`Publish job not found: ${params.jobId}`);
  }
  if (job.status !== 'SUBMISSION_UNKNOWN') {
    return {
      job,
      resolution: 'STILL_PROCESSING_OR_UNVERIFIABLE',
      reason: `Job ${job.id} is in status ${job.status}, not SUBMISSION_UNKNOWN`,
    };
  }
  if (!job.platformPostId) {
    return {
      job,
      resolution: 'STILL_PROCESSING_OR_UNVERIFIABLE',
      reason: 'Missing platformPostId; cannot prove absence safely without risking duplicate upload',
    };
  }

  const fetchFn = params.fetchImpl ?? fetch;
  if (job.platform === 'YOUTUBE_SHORTS') {
    return reconcileYouTube(job, job.platformPostId, params.accessToken, fetchFn, params.overrideDb);
  }
  if (job.platform === 'TIKTOK_V2') {
    return reconcileTikTok(job, job.platformPostId, params.accessToken, fetchFn, params.overrideDb);
  }
  return reconcileInstagram(job, job.platformPostId, params.accessToken, fetchFn, params.overrideDb);
}
