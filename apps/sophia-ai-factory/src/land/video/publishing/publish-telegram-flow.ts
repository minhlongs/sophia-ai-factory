/**
 * Telegram-specific claim and dispatch logic for video publishing.
 * @module land/video/publishing/publish-telegram-flow
 */

import { createServerClient, type D1Database } from '@/seed/db/client';
import { dispatchTelegramWithRetryHints } from '@/tree/telegram/dispatch-with-retry-hints';
import {
  VideoNotFoundError,
  VideoUnauthorizedError,
} from '@/land/video/storage/get-canonical-video-url';
import { logger } from '@/seed/utils/logger-utility';
import type { PublishingJob } from '@/seed/types';
import type { ClaimResult, Step } from './publish-types';
import { assertSafeVideoUrl } from './publish-url-utils';
import { revalidateBeforeProviderDispatch } from './publish-pre-dispatch-guard';

export async function handleTelegramClaim(args: {
  db: ReturnType<typeof createServerClient>;
  job: PublishingJob;
  jobId: string;
  tenantId: string;
  videoUrl?: string;
}): Promise<ClaimResult> {
  const { db, job, jobId, tenantId } = args;

  let videoUrl = args.videoUrl ?? '';
  if (!videoUrl) {
    try {
      const { getCanonicalVideoUrl: getVideoUrl } = await import('@/land/video/storage/get-canonical-video-url');
      videoUrl = await getVideoUrl(job.video_id, tenantId);
    } catch (urlErr) {
      if (urlErr instanceof VideoNotFoundError || urlErr instanceof VideoUnauthorizedError) {
        return { skipped: false, jobId, status: 'failed', externalPostId: '', provider: '' };
      }
      throw urlErr;
    }
  }
  assertSafeVideoUrl(videoUrl);

  const pairingRow = await db
    .from('telegram_paired_chats')
    .select('chat_id')
    .eq('chat_id', job.channel_id)
    .eq('paired_by', tenantId)
    .single();

  if (!pairingRow?.data) {
    throw new Error(
      `[publishExecute] Telegram chat not paired: channel_id=${job.channel_id}, tenant=${tenantId}`
    );
  }

  const caption = job.caption ?? '';

  return {
    skipped: false,
    jobId,
    status: 'telegram-claimed',
    provider: 'telegram',
    externalPostId: '',
    telegramPayload: { videoUrl, chatId: job.channel_id, caption },
  };
}

type TelegramSendStepOutcome =
  | { kind: 'dispatched'; externalPostId: string; externalUrl: string }
  | { kind: 'deferred'; reason: string }
  | { kind: 'stop'; error?: string };

export async function dispatchTelegramAndFinalize(args: {
  step: Step;
  db: ReturnType<typeof createServerClient>;
  jobId: string;
  tenantId: string;
  videoUrl: string;
  chatId: string;
  caption: string;
  eventId?: string;
  executionToken?: string;
}): Promise<{ externalPostId: string; externalUrl: string; stopped?: boolean; deferred?: boolean; error?: string }> {
  const { step, db, jobId, tenantId, videoUrl, chatId, caption, eventId, executionToken } = args;
  const sendResult = (await step.run('telegram-send', async (): Promise<TelegramSendStepOutcome> => {
    const guard = await revalidateBeforeProviderDispatch({
      db,
      jobId,
      tenantId,
      approvedVideoUrl: videoUrl,
      executionToken,
    });
    if (guard.kind === 'already_dispatched') {
      return { kind: 'dispatched', externalPostId: guard.externalPostId, externalUrl: '' };
    }
    if (guard.kind === 'deferred') {
      return { kind: 'deferred', reason: guard.reason };
    }
    if (guard.kind === 'stop') {
      return { kind: 'stop', error: guard.error };
    }
    const dispatched = await dispatchTelegramWithRetryHints({ jobId, userId: tenantId, videoUrl, caption, chatId });
    try {
      await db
        .from('publishing_jobs')
        .update({ status: 'processing', external_post_id: dispatched.externalPostId })
        .eq('id', jobId);
    } catch {
      // Best-effort persistence after dispatch
    }
    return { kind: 'dispatched', externalPostId: dispatched.externalPostId, externalUrl: dispatched.externalUrl };
  })) as TelegramSendStepOutcome;

  if (sendResult.kind === 'deferred') {
    return { externalPostId: '', externalUrl: '', stopped: true, deferred: true, error: sendResult.reason };
  }

  if (sendResult.kind === 'stop') {
    return { externalPostId: '', externalUrl: '', stopped: true, error: sendResult.error };
  }

  await step.run('telegram-finalize', async () => {
    const finishedAt = Math.floor(Date.now() / 1000);
    const candidate = db as unknown as { unwrap?: () => unknown; raw?: unknown; prepare?: unknown };
    const rawCandidate =
      typeof candidate.unwrap === 'function' ? candidate.unwrap() : candidate.raw ?? db;
    const rawDb =
      executionToken &&
      rawCandidate &&
      typeof (rawCandidate as { prepare?: unknown }).prepare === 'function'
        ? (rawCandidate as D1Database)
        : null;

    if (executionToken && rawDb) {
      const updateRes = await rawDb
        .prepare(
          `UPDATE publishing_jobs
           SET status = 'live', finished_at = ?1, claim_token = NULL
           WHERE id = ?2
             AND status IN ('uploading', 'processing')
             AND claim_token = ?3`,
        )
        .bind(finishedAt, jobId, executionToken)
        .run();

      if (Number(updateRes?.meta?.changes ?? 0) === 0) {
        logger.warn('[publishExecute/telegram] CLAIM_OWNERSHIP_LOST_AT_FINALIZE', {
          jobId,
          chatId,
          tgPostId: sendResult.externalPostId,
        });
        return;
      }
    } else {
      await db
        .from('publishing_jobs')
        .update({ status: 'live', finished_at: finishedAt, claim_token: null })
        .eq('id', jobId);
    }

    const resultId = eventId ? `${eventId}:telegram-finalize` : `${jobId}:telegram-finalize`;
    await db.from('publishing_results').upsert({
      id: resultId,
      publishing_job_id: jobId,
      tenant_id: tenantId,
      channel_post_id: sendResult.externalPostId,
      post_url: sendResult.externalUrl,
      metrics_json: null,
      published_at: finishedAt,
    });
    logger.info('[publishExecute/telegram] Posted and finalized', { jobId, chatId, tgPostId: sendResult.externalPostId });
  });

  return { externalPostId: sendResult.externalPostId, externalUrl: sendResult.externalUrl };
}

export async function handleTelegramFlow(args: {
  db: ReturnType<typeof createServerClient>;
  job: PublishingJob;
  jobId: string;
  tenantId: string;
  step: Step;
  eventId?: string;
  executionToken?: string;
  videoUrl?: string;
}): Promise<ClaimResult> {
  const { db, job, jobId, tenantId, step, eventId, executionToken, videoUrl } = args;
  const telegramResult = await handleTelegramClaim({ db, job, jobId, tenantId, videoUrl });

  if (telegramResult.status === 'failed') {
    return telegramResult;
  }

  if (telegramResult.status === 'telegram-claimed') {
    const payload = (telegramResult as { telegramPayload: { videoUrl: string; chatId: string; caption: string } }).telegramPayload;
    const result = await dispatchTelegramAndFinalize({
      step,
      db,
      jobId,
      tenantId,
      videoUrl: payload.videoUrl,
      chatId: payload.chatId,
      caption: payload.caption,
      eventId,
      executionToken,
    });
    if (result.deferred) {
      return {
        skipped: false,
        jobId,
        status: 'scheduled',
        externalPostId: '',
        provider: '',
        deferred: true,
        error: result.error,
      };
    }
    if (result.stopped) {
      return { skipped: false, jobId, status: 'failed', externalPostId: '', provider: '', error: result.error };
    }
    return { skipped: false, jobId, status: 'live' as const, externalPostId: result.externalPostId, provider: 'telegram' };
  }

  return telegramResult;
}
