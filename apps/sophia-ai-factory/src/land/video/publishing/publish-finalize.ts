/**
 * Finalization and metrics collection for video publishing results.
 * @module land/video/publishing/publish-finalize
 */

import { createServerClient, type D1Database } from '@/seed/db/client';
import { decryptToken } from '@/tree/crypto/token-crypto';
import { logger } from '@/seed/utils/logger-utility';
import type { PublishingChannel } from '@/seed/types';
import type { Step } from './publish-types';
import { buildPostUrl } from './publish-url-utils';
import { buildPublisher } from './publish-upload';

function unwrapRawD1(db: ReturnType<typeof createServerClient>): D1Database | null {
  const candidate = db as unknown as { unwrap?: () => unknown; raw?: unknown; prepare?: unknown };
  const raw = typeof candidate.unwrap === 'function' ? candidate.unwrap() : candidate.raw ?? db;
  return raw && typeof (raw as { prepare?: unknown }).prepare === 'function' ? (raw as D1Database) : null;
}

export async function collectMetricsAndBuildUrl(args: {
  db: ReturnType<typeof createServerClient>;
  tenantId: string;
  provider: string;
  externalPostId: string;
  channelId?: string;
}): Promise<{ postUrl: string | null; metricsJson: string | null }> {
  const { db, tenantId, provider, externalPostId, channelId } = args;
  let metricsJson: string | null = null;
  let externalAccountIdForUrl: string | undefined;

  try {
    let channelQuery = db
      .from('publishing_channels')
      .select('provider,access_token,external_account_id,user_id,tenant_id')
      .eq('tenant_id', tenantId)
      .eq('provider', provider);
    if (channelId) {
      channelQuery = channelQuery.eq('id', channelId);
    }
    const { data: chData } = await channelQuery.single();

    const ch = chData as
      | (Pick<PublishingChannel, 'provider' | 'access_token' | 'external_account_id'> &
          Partial<Pick<PublishingChannel, 'user_id' | 'tenant_id'>>)
      | null;
    if (ch?.access_token) {
      externalAccountIdForUrl = ch.external_account_id;
      const tok = await decryptToken(ch.access_token);
      const pub = buildPublisher(ch, tok);
      const metrics = await pub.getMetrics(externalPostId);
      metricsJson = JSON.stringify(metrics);
    }
  } catch {
    // Non-fatal
  }

  const postUrl = buildPostUrl(provider, externalPostId, externalAccountIdForUrl);
  return { postUrl, metricsJson };
}

export type FinalizedDbStatus = 'live' | 'draft_pending_manual' | 'live_private' | 'failed';
export type FinalizeInputStatus = FinalizedDbStatus | 'timeout';

async function persistFinalizedJobStatus(args: {
  db: ReturnType<typeof createServerClient>;
  jobId: string;
  dbStatus: FinalizedDbStatus;
  finalStatus: FinalizeInputStatus;
  finishedAt: number;
  errorMsg: string | null;
  executionToken?: string;
  externalPostId: string;
}): Promise<boolean> {
  const { db, jobId, dbStatus, finalStatus, finishedAt, errorMsg, executionToken, externalPostId } = args;
  const rawDb = executionToken ? unwrapRawD1(db) : null;
  if (executionToken && rawDb) {
    const sql =
      finalStatus === 'timeout'
        ? `UPDATE publishing_jobs
           SET status = ?1,
               finished_at = ?2,
               claim_token = NULL,
               reconciliation_state = 'reconciliation_required',
               error = ?3
           WHERE id = ?4
             AND status IN ('uploading', 'processing')
             AND claim_token = ?5`
        : `UPDATE publishing_jobs
           SET status = ?1,
               finished_at = ?2,
               claim_token = NULL,
               error = ?3
           WHERE id = ?4
             AND status IN ('uploading', 'processing')
             AND claim_token = ?5`;
    const updateRes = await rawDb
      .prepare(sql)
      .bind(dbStatus, finishedAt, errorMsg, jobId, executionToken)
      .run();

    if (Number(updateRes?.meta?.changes ?? 0) === 0) {
      logger.warn('[publishExecute] CLAIM_OWNERSHIP_LOST_AT_FINALIZE', {
        jobId,
        finalStatus,
        externalPostId,
      });
      return false;
    }
    return true;
  }

  await db
    .from('publishing_jobs')
    .update({
      status: dbStatus,
      finished_at: finishedAt,
      claim_token: null,
      ...(finalStatus === 'timeout' ? { reconciliation_state: 'reconciliation_required' } : {}),
      error: errorMsg,
    })
    .eq('id', jobId);
  return true;
}

export async function finalizePublishResult(args: {
  step: Step;
  db: ReturnType<typeof createServerClient>;
  jobId: string;
  tenantId: string;
  provider: string;
  channelId?: string;
  externalPostId: string;
  finalStatus: FinalizeInputStatus;
  eventId?: string;
  executionToken?: string;
  postUrlOverride?: string;
  downgradeWarning?: string;
}): Promise<void> {
  const {
    step,
    db,
    jobId,
    tenantId,
    provider,
    channelId,
    externalPostId,
    finalStatus,
    eventId,
    executionToken,
    postUrlOverride,
    downgradeWarning,
  } = args;

  await step.run('publish-finalize', async () => {
    const finishedAt = Math.floor(Date.now() / 1000);
    const dbStatus: FinalizedDbStatus =
      finalStatus === 'live' ||
      finalStatus === 'draft_pending_manual' ||
      finalStatus === 'live_private'
        ? finalStatus
        : 'failed';
    const errorMsg =
      finalStatus === 'timeout'
        ? 'Publish polling timed out; reconciliation required'
        : finalStatus === 'failed'
          ? 'Publish polling failed'
          : downgradeWarning ?? null;

    const owned = await persistFinalizedJobStatus({
      db,
      jobId,
      dbStatus,
      finalStatus,
      finishedAt,
      errorMsg,
      executionToken,
      externalPostId,
    });
    if (!owned) return;

    if (finalStatus === 'timeout') {
      logger.warn('[publishExecute] Job polling timed out; quarantined for reconciliation', {
        jobId,
        externalPostId,
      });
      return;
    }

    let metricsJson: string | null = null;
    let postUrl: string | null = null;
    if (finalStatus === 'live') {
      const metricsResult = await collectMetricsAndBuildUrl({
        db,
        tenantId,
        provider,
        channelId,
        externalPostId,
      });
      postUrl = postUrlOverride ?? metricsResult.postUrl;
      metricsJson = metricsResult.metricsJson;
    }

    const resultId = eventId ? `${eventId}:finalize` : `${jobId}:finalize`;
    await db.from('publishing_results').upsert({
      id: resultId,
      publishing_job_id: jobId,
      tenant_id: tenantId,
      channel_post_id: externalPostId,
      post_url: postUrl,
      metrics_json: metricsJson,
      published_at: finishedAt,
    });

    logger.info('[publishExecute] Job finalized', { jobId, status: dbStatus, externalPostId });
  });
}
