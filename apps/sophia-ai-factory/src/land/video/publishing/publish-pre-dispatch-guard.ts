/**
 * Pre-dispatch revalidation guard for durable publishing steps.
 * Runs unmemoized inside the dispatch step immediately before provider upload/send.
 * @module land/video/publishing/publish-pre-dispatch-guard
 */

import { createServerClient, type D1Database } from '@/seed/db/client';
import type { PublishingJob } from '@/seed/types';
import { getAffiliateKillSwitchState } from '@/tree/affiliate/kill-switch/kill-switch-store';
import {
  evaluatePublishingAdmission,
  type PublishingAdmissionDenyReason,
} from '@/tree/publishing/publishing-admission';
import {
  evaluatePublishApprovalPolicy,
  getPublishLedgerRecord,
  isPublicPublishIntent,
} from '@/tree/publishing/approval';
import {
  evaluateDistributionLegality,
  type ComplianceGateInput,
} from '@/tree/affiliates/distribution-compliance-gate';
import { getCanonicalVideoUrl } from '@/land/video/storage/get-canonical-video-url';
import { sanitizeError } from './publish-url-utils';

export type PreDispatchRevalidationOutcome =
  | { readonly kind: 'proceed'; readonly job: PublishingJob }
  | { readonly kind: 'already_dispatched'; readonly externalPostId: string }
  | { readonly kind: 'deferred'; readonly reason: PublishingAdmissionDenyReason }
  | { readonly kind: 'stop'; readonly error?: string };

export interface RevalidateBeforeProviderDispatchArgs {
  db: ReturnType<typeof createServerClient>;
  jobId: string;
  tenantId: string;
  approvedVideoUrl: string;
  executionToken?: string;
  nowSec?: number;
  compliance?: ComplianceGateInput;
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

async function releaseClaimForDeferredAdmission(
  db: ReturnType<typeof createServerClient>,
  jobId: string,
  row: PublishingJob,
  executionToken: string | undefined,
  reason: PublishingAdmissionDenyReason,
): Promise<PreDispatchRevalidationOutcome> {
  const nextGeneration = ((row as PublishingJob & { dispatch_generation?: number | null }).dispatch_generation ?? 0) + 1;
  const rawDb = unwrapRawD1(db);
  if (rawDb) {
    const releaseResult = executionToken
      ? await rawDb
          .prepare(
            `UPDATE publishing_jobs
             SET status = 'scheduled',
                 claim_token = NULL,
                 claimed_at = NULL,
                 dispatch_generation = COALESCE(dispatch_generation, 0) + 1
             WHERE id = ?1
               AND claim_token = ?2
               AND status IN ('uploading', 'processing')
               AND external_post_id IS NULL
               AND reconciliation_state IS NULL`,
          )
          .bind(jobId, executionToken)
          .run()
      : await rawDb
          .prepare(
            `UPDATE publishing_jobs
             SET status = 'scheduled',
                 claim_token = NULL,
                 claimed_at = NULL,
                 dispatch_generation = COALESCE(dispatch_generation, 0) + 1
             WHERE id = ?1
               AND claim_token IS NULL
               AND status IN ('uploading', 'processing')
               AND external_post_id IS NULL
               AND reconciliation_state IS NULL`,
          )
          .bind(jobId)
          .run();

    const changes = (releaseResult as { meta?: { changes?: number } } | undefined)?.meta?.changes;
    if (typeof changes === 'number' && changes === 0) {
      const { data: latestData } = await db.from('publishing_jobs').select('*').eq('id', jobId).single();
      const latest = latestData as PublishingJob | null;
      if (latest?.external_post_id) {
        return { kind: 'already_dispatched', externalPostId: latest.external_post_id };
      }
      return { kind: 'stop', error: 'CLAIM_OWNERSHIP_LOST' };
    }
  } else {
    await db
      .from('publishing_jobs')
      .update({
        status: 'scheduled',
        claim_token: null,
        claimed_at: null,
        dispatch_generation: nextGeneration,
      })
      .eq('id', jobId);
  }
  return { kind: 'deferred', reason };
}

async function verifyPublicPublishApproval(
  db: ReturnType<typeof createServerClient>,
  row: PublishingJob,
  tenantId: string,
  approvedVideoUrl: string,
  jobId: string,
  nowSec: number,
): Promise<PreDispatchRevalidationOutcome | null> {
  const requestedPrivacy = row.privacy_status ?? 'public';
  if (!isPublicPublishIntent(requestedPrivacy)) return null;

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
  return null;
}

async function verifyDirectPublishCompliance(
  db: ReturnType<typeof createServerClient>,
  row: PublishingJob,
  jobId: string,
  nowSec: number,
  explicitCompliance?: ComplianceGateInput,
): Promise<PreDispatchRevalidationOutcome | null> {
  const rowRecord = row as unknown as Record<string, unknown>;
  const inferredName = [rowRecord.title, rowRecord.description]
    .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
    .join(' ');
  const descriptionStr = typeof rowRecord.description === 'string' ? rowRecord.description : '';
  const complianceInput: ComplianceGateInput = explicitCompliance ?? {
    offerCategory: typeof rowRecord.offer_category === 'string' ? rowRecord.offer_category : null,
    offerName: inferredName || null,
    jurisdiction: typeof rowRecord.jurisdiction === 'string' ? rowRecord.jurisdiction : null,
    hasAffiliateLink: /\/(?:api\/r|ref)\//.test(descriptionStr),
  };
  const legality = evaluateDistributionLegality(complianceInput);
  if (legality.allowed) return null;
  const reason = `COMPLIANCE_BLOCKED:${legality.reason ?? 'unknown'}`;
  await markJobFailed(db, jobId, reason, nowSec);
  return { kind: 'stop', error: reason };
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

  const admission = await evaluatePublishingAdmission();
  if (!admission.allowed) {
    return releaseClaimForDeferredAdmission(db, jobId, row, executionToken, admission.reason);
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

  const approvalOutcome = await verifyPublicPublishApproval(db, row, tenantId, approvedVideoUrl, jobId, nowSec);
  if (approvalOutcome) return approvalOutcome;

  const complianceOutcome = await verifyDirectPublishCompliance(db, row, jobId, nowSec, args.compliance);
  if (complianceOutcome) return complianceOutcome;

  return { kind: 'proceed', job: row };
}
