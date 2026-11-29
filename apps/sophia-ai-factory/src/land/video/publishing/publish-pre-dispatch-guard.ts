/**
 * Pre-dispatch revalidation guard for durable publishing steps.
 * Runs unmemoized inside the dispatch step immediately before provider upload/send.
 * @module land/video/publishing/publish-pre-dispatch-guard
 */

import { createServerClient, type D1Database } from '@/seed/db/client';
import type { PublishingJob } from '@/seed/types';
import { getAffiliateKillSwitchState } from '@/tree/affiliate/kill-switch/kill-switch-store';
import { getPublishingQuiescenceState } from '@/tree/publishing/quiescence-store';
import {
  evaluatePublishApprovalPolicy,
  getPublishLedgerRecord,
  isPublicPublishIntent,
} from '@/tree/publishing/approval';
import { getCanonicalVideoUrl } from '@/land/video/storage/get-canonical-video-url';
import { sanitizeError } from './publish-url-utils';

export type PreDispatchRevalidationOutcome =
  | { readonly kind: 'proceed'; readonly job: PublishingJob }
  | { readonly kind: 'already_dispatched'; readonly externalPostId: string }
  | { readonly kind: 'stop'; readonly error?: string };

export interface RevalidateBeforeProviderDispatchArgs {
  db: ReturnType<typeof createServerClient>;
  jobId: string;
  tenantId: string;
  approvedVideoUrl: string;
  executionToken?: string;
  nowSec?: number;
}

function unwrapRawD1(db: ReturnType<typeof createServerClient>): D1Database | undefined {
  const candidate = db as unknown as { unwrap?: () => unknown; raw?: unknown; prepare?: unknown };
  const raw = typeof candidate.unwrap === 'function' ? candidate.unwrap() : candidate.raw ?? db;
  return raw && typeof (raw as { prepare?: unknown }).prepare === 'function' ? (raw as D1Database) : undefined;
}

async function markJobFailed(
  db: ReturnType<typeof createServerClient>,
  jobId: string,
  error: string,
  nowSec: number,
): Promise<void> {
  await db
    .from('publishing_jobs')
    .update({ status: 'failed', error: sanitizeError(error).slice(0, 200), claim_token: null, finished_at: nowSec })
    .eq('id', jobId);
}

export async function revalidateBeforeProviderDispatch(
  args: RevalidateBeforeProviderDispatchArgs,
): Promise<PreDispatchRevalidationOutcome> {
  const { db, jobId, tenantId, approvedVideoUrl, executionToken } = args;
  const nowSec = args.nowSec ?? Math.floor(Date.now() / 1000);

  const killState = await getAffiliateKillSwitchState(tenantId);
  if (killState.active || !killState.known) {
    const error = killState.known ? 'KILL_SWITCH_ACTIVE' : 'KILL_SWITCH_UNKNOWN';
    await markJobFailed(db, jobId, error, nowSec);
    return { kind: 'stop', error };
  }

  const { data: jobData } = await db.from('publishing_jobs').select('*').eq('id', jobId).single();
  const row = jobData as PublishingJob | null;
  if (!row) {
    return { kind: 'stop', error: 'JOB_NOT_FOUND' };
  }

  if (row.external_post_id) {
    return { kind: 'already_dispatched', externalPostId: row.external_post_id };
  }

  if (
    row.reconciliation_state === 'reconciliation_required' ||
    (row.status !== 'uploading' && row.status !== 'processing')
  ) {
    return { kind: 'stop' };
  }

  if ((executionToken && row.claim_token !== executionToken) || (!executionToken && row.claim_token)) {
    return { kind: 'stop', error: 'CLAIM_OWNERSHIP_LOST' };
  }

  const quiescence = await getPublishingQuiescenceState();
  if (quiescence.active || !quiescence.known) {
    await db
      .from('publishing_jobs')
      .update({ status: 'scheduled', claim_token: null, claimed_at: null })
      .eq('id', jobId);
    return {
      kind: 'stop',
      error: quiescence.known ? 'PUBLISHING_QUIESCENCE_ACTIVE' : 'PUBLISHING_QUIESCENCE_UNKNOWN',
    };
  }

  try {
    const liveVideoUrl = await getCanonicalVideoUrl(row.video_id, tenantId);
    if (liveVideoUrl !== approvedVideoUrl) {
      await markJobFailed(db, jobId, 'MEDIA_URL_CHANGED', nowSec);
      return { kind: 'stop', error: 'MEDIA_URL_CHANGED' };
    }
  } catch (err) {
    const error = sanitizeError(err);
    await markJobFailed(db, jobId, error, nowSec);
    return { kind: 'stop', error };
  }

  const requestedPrivacy = row.privacy_status ?? 'public';
  if (isPublicPublishIntent(requestedPrivacy)) {
    const ledgerRecord = await getPublishLedgerRecord(
      {
        tenantId,
        channelId: row.channel_id,
        platform: row.provider ?? '',
        mediaRef: approvedVideoUrl,
      },
      unwrapRawD1(db),
    );
    const policy = evaluatePublishApprovalPolicy({
      requestedPrivacy,
      approvalDisabled: false,
      existingApproval: ledgerRecord,
      nowSeconds: () => nowSec,
    });
    if (policy.outcome !== 'allowed') {
      const reason = policy.outcome === 'blocked' ? policy.reason : 'APPROVAL_NO_LONGER_VALID';
      await markJobFailed(db, jobId, reason, nowSec);
      return { kind: 'stop', error: reason };
    }
  }

  return { kind: 'proceed', job: row };
}
