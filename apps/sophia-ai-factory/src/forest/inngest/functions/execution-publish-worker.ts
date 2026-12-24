/**
 * Execution Publish Worker — turns a `rendered` OPC run into a YouTube
 * publication (configurable `privacyStatus`, defaulting to `public` once approved)
 * and advances the run `rendered -> publish_queued -> published`.
 *
 * Re-verifies campaign approval (blocking `revoked`, expired, hash mismatch,
 * or active/unknown Kill Switch) via `verifyPublishReady` + `evaluatePublishGate`
 * immediately before touching `publishing_jobs` or YouTube APIs.
 *
 * Layer: forest (durable job)
 * @module forest/inngest/functions/execution-publish-worker
 */

import { inngest } from '@/seed/inngest/client';
import type { DurableStepAdapter } from '@/seed/workflows/durable-workflow-types';
import { getD1 } from '@/seed/db/client';
import { logger } from '@/seed/utils/logger-utility';
import { getCampaignApprovalById } from '@/tree/affiliate/approval/campaign-approval-repo';
import {
  getExecutionRun,
  transitionRun,
  verifyPublishReady,
  type PublishReadyContext,
} from '@/tree/affiliate/execution';
import {
  executePublishWorkflow,
  type ClaimResult,
  type ExecutePublishWorkflowArgs,
  type Step,
} from '@/land/video/publishing/execute';
import { refreshChannelToken } from '@/forest/publishing/oauth-token-refresher';
import { evaluatePublishingAdmission } from '@/tree/publishing/publishing-admission';
import { producePublishProvenance } from '@/tree/youtube-strategy/provenance-producer';

export type PublishExecutorFn = (args: ExecutePublishWorkflowArgs) => Promise<ClaimResult>;

export type PublishCaptionPlatform = 'youtube' | 'tiktok' | 'instagram';

const FALLBACK_VIRAL_SEO_HASHTAGS = ['saas', 'workflow', 'shorts', 'ad', 'affiliate'] as const;

const HASHTAG_STOPWORDS = new Set([
  'the', 'and', 'for', 'with', 'this', 'that', 'from', 'your', 'you', 'are', 'was', 'were',
  'have', 'has', 'had', 'not', 'but', 'all', 'can', 'our', 'out', 'try', 'here', 'full',
  'link', 'bio', 'more', 'how', 'why', 'what', 'when', 'where', 'who', 'will', 'just',
  'into', 'about', 'very', 'also', 'than', 'then', 'they', 'them', 'their', 'been', 'being',
  'honest', 'watch', 'video', 'click', 'check', 'affiliate', 'sponsored', 'shorts', 'ad',
  'của', 'cua', 'cho', 'với', 'voi', 'những', 'nhung', 'các', 'cac', 'một', 'mot',
  'này', 'nay', 'khi', 'như', 'nhu', 'được', 'duoc', 'không', 'khong', 'tại', 'tai',
  'trên', 'tren', 'trong', 'đến', 'den', 'cách', 'cach', 'bạn', 'ban', 'cùng', 'cung',
  'ngay', 'xem',
]);

const SECONDARY_PLATFORM_OFFSETS_SEC: Readonly<Record<'tiktok' | 'instagram', number>> = {
  tiktok: 30 * 60,
  instagram: 60 * 60,
};

/**
 * Extracts 3-5 lowercase topic/product SEO hashtags from title + caption
 * (Unicode-letter/digit safe, stripping URLs and EN/VI filler stopwords),
 * appends `'shorts'` and `'ad'`, and falls back when no topic tokens exist.
 */
export function buildPublishViralSeoHashtags(
  title: string | null | undefined,
  caption: string | null | undefined,
): string[] {
  const combined = `${title ?? ''} ${caption ?? ''}`
    .replace(/https?:\/\/\S+/gi, ' ')
    .replace(/\bwww\.\S+/gi, ' ');
  const matches = combined.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
  const topics: string[] = [];
  const seen = new Set<string>();

  for (const token of matches) {
    if (token.length < 3 || token.length > 24) continue;
    if (/^\d+$/.test(token)) continue;
    if (HASHTAG_STOPWORDS.has(token) || seen.has(token)) continue;
    seen.add(token);
    topics.push(token);
    if (topics.length >= 5) break;
  }

  if (topics.length === 0) {
    return [...FALLBACK_VIRAL_SEO_HASHTAGS];
  }

  return Array.from(new Set([...topics, 'shorts', 'ad']));
}

/**
 * Formats a publish caption to keep a Hook-First structure (never `#ad ` at index 0),
 * strips raw HTTP(S) URLs on TikTok/Instagram to avoid link-spam reach suppression,
 * and ensures a standalone trailing `#ad` FTC disclosure.
 */
export function formatPlatformNativePublishCaption(
  rawCaption: string,
  platform: PublishCaptionPlatform,
): string {
  let text = (rawCaption ?? '').trim();
  text = text.replace(/^#ad\b[\s—–:\-|]*/i, '').trim();

  if (platform === 'tiktok' || platform === 'instagram') {
    const urlPattern = /(?:https?:\/\/|\bwww\.)\S+/gi;
    if (urlPattern.test(text)) {
      text = text
        .replace(urlPattern, '')
        .replace(/[ \t]{2,}/g, ' ')
        .replace(/[ \t]*\n[ \t]*/g, '\n')
        .replace(/\n{3,}/g, '\n\n')
        .trim();
      const pointer =
        platform === 'tiktok'
          ? 'Link in bio for full details.'
          : 'Save this post & check link in bio.';
      text = text ? `${text}\n\n${pointer}` : pointer;
    }
  }

  if (!/(?:^|\s)#ad(?:\b|\s|$)/i.test(text)) {
    text = text ? `${text} #ad` : '#ad';
  }

  return text;
}

async function isSingleTargetAccountPinned(
  db: D1Database,
  tenantId: string,
  approvalId: string | null | undefined,
): Promise<boolean> {
  if (!approvalId) return false;
  const approval = await getCampaignApprovalById(db, tenantId, approvalId);
  if (!approval?.payloadJson) return false;
  try {
    const parsed = JSON.parse(approval.payloadJson) as { targetAccount?: unknown };
    return typeof parsed.targetAccount === 'string' && parsed.targetAccount.trim().length > 0;
  } catch {
    return false;
  }
}

async function enqueueSecondaryConnectedPlatformJobsBestEffort(params: {
  db: D1Database;
  tenantId: string;
  runId: string;
  approvalId: string | null | undefined;
  artifactId: string;
  title: string;
  caption: string;
  privacyStatus: string;
}): Promise<number> {
  const { db, tenantId, runId, approvalId, artifactId, title, caption, privacyStatus } = params;
  try {
    if (await isSingleTargetAccountPinned(db, tenantId, approvalId)) {
      return 0;
    }
    const rows = await db
      .prepare(
        `SELECT id, provider FROM publishing_channels
         WHERE tenant_id = ? AND status = 'active' AND provider IN ('tiktok', 'instagram')
         ORDER BY created_at DESC`,
      )
      .bind(tenantId)
      .all<{ id: string; provider: 'tiktok' | 'instagram' }>();
    const activeByProvider = new Map<'tiktok' | 'instagram', string>();
    for (const ch of rows.results ?? []) {
      if ((ch.provider === 'tiktok' || ch.provider === 'instagram') && !activeByProvider.has(ch.provider)) {
        activeByProvider.set(ch.provider, ch.id);
      }
    }
    if (activeByProvider.size === 0) return 0;

    const nowSec = Math.floor(Date.now() / 1000);
    const hashtagsJson = JSON.stringify(buildPublishViralSeoHashtags(title, caption));
    let queuedCount = 0;

    for (const [provider, channelId] of activeByProvider.entries()) {
      const scheduledAt = nowSec + SECONDARY_PLATFORM_OFFSETS_SEC[provider];
      const nativeCaption = formatPlatformNativePublishCaption(caption, provider);
      const res = await db
        .prepare(
          `INSERT OR IGNORE INTO publishing_jobs
             (id, tenant_id, video_id, channel_id, provider, status, title, caption,
              hashtags_json, product_link, privacy_status, scheduled_at, retry_count, created_at)
           VALUES (?, ?, ?, ?, ?, 'scheduled', ?, ?, ?, NULL, ?, ?, 0, ?)`,
        )
        .bind(
          `pub_${runId}_${provider}`,
          tenantId,
          artifactId,
          channelId,
          provider,
          title,
          nativeCaption,
          hashtagsJson,
          privacyStatus,
          scheduledAt,
          nowSec,
        )
        .run();
      if ((res.meta?.changes ?? 0) > 0) queuedCount += 1;
    }
    return queuedCount;
  } catch (err) {
    logger.warn('executionPublishWorker: secondary multi-platform fan-out skipped after error', {
      runId,
      tenantId,
      error: err instanceof Error ? err.message : String(err),
    });
    return 0;
  }
}

async function ensureClaimedPublishingJob(
  db: D1Database,
  tenantId: string,
  runId: string,
  ctx: PublishReadyContext,
): Promise<{ jobId: string; claimed: boolean }> {
  const jobId = `pub_${runId}`;
  const nowSec = Math.floor(Date.now() / 1000);
  const privacyStatus = ctx.privacyStatus ?? 'public';
  const hashtagsJson = JSON.stringify(buildPublishViralSeoHashtags(ctx.title, ctx.caption));
  const formattedCaption = formatPlatformNativePublishCaption(ctx.caption, 'youtube');
  const res = await db
    .prepare(
      `INSERT INTO publishing_jobs
         (id, tenant_id, video_id, channel_id, provider, status, title, caption,
          hashtags_json, product_link, privacy_status, scheduled_at, retry_count, claim_token, claimed_at, created_at)
       VALUES (?, ?, ?, ?, 'youtube', 'uploading', ?, ?, ?, ?, ?, ?, 4, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET status = 'uploading', privacy_status = excluded.privacy_status, hashtags_json = excluded.hashtags_json, caption = excluded.caption, retry_count = 4, claim_token = excluded.claim_token, claimed_at = excluded.claimed_at
       WHERE publishing_jobs.status NOT IN ('live', 'uploading', 'processing')`,
    )
    .bind(
      jobId,
      tenantId,
      ctx.artifactId,
      ctx.channelId,
      ctx.title,
      formattedCaption,
      hashtagsJson,
      ctx.productLink,
      privacyStatus,
      nowSec,
      runId,
      nowSec,
      nowSec,
    )
    .run();
  return { jobId, claimed: (res.meta?.changes ?? 0) > 0 };
}

export function createExecutionPublishWorkerHandler(runPublish: PublishExecutorFn = executePublishWorkflow) {
  return async ({
    event,
    step,
  }: {
    event: { data: unknown };
    step: Pick<DurableStepAdapter, 'run' | 'sleep'>;
  }) => {
    const { tenantId, runId } = event.data as { tenantId: string; runId: string };
    if (!tenantId || !runId) {
      return { status: 'FAILED' as const, reason: 'BAD_EVENT' };
    }

    const gate = await step.run('verify-publish-gate', async () => {
      const db = await getD1();
      if (!db) throw new Error('DB_UNAVAILABLE');
      const run = await getExecutionRun(db, tenantId, runId);
      if (!run) return { kind: 'missing' as const };
      if (run.state === 'published') return { kind: 'converged' as const };
      const verified = await verifyPublishReady({ db, tenantId, run });
      if (!verified.ok) {
        if (verified.noChannelConfigured && run.state === 'rendered') {
          await db
            .prepare(
              `UPDATE affiliate_execution_runs
               SET failure_reason = ?, updated_at = ?
               WHERE id = ? AND tenant_id = ? AND state = 'rendered'`,
            )
            .bind('publish_skipped_no_channel', Date.now(), runId, tenantId)
            .run();
          logger.info('executionPublishWorker: no publish channel connected; keeping run rendered', {
            runId,
            tenantId,
          });
          return {
            kind: 'skipped_no_channel' as const,
            reason: 'publish_skipped_no_channel' as const,
          };
        }
        if (run.state === 'rendered' || run.state === 'publish_queued') {
          await db
            .prepare(`UPDATE publishing_jobs SET status = 'failed' WHERE id = ? AND tenant_id = ?`)
            .bind(`pub_${runId}`, tenantId)
            .run();
          await transitionRun(db, tenantId, runId, run.state, 'blocked', {
            failureReason: `${verified.reason}: ${verified.message}`,
          });
        }
        return { kind: 'blocked' as const, reason: verified.reason };
      }
      const admission = await evaluatePublishingAdmission();
      if (!admission.allowed) {
        return { kind: 'deferred' as const, reason: admission.reason };
      }
      if (run.state === 'rendered') {
        const queued = await transitionRun(db, tenantId, runId, 'rendered', 'publish_queued', {
          channelId: verified.channelId,
        });
        if (!queued.ok) {
          return { kind: 'blocked' as const, reason: String(queued.error) };
        }
      }
      const { jobId, claimed } = await ensureClaimedPublishingJob(db, tenantId, runId, verified);
      if (!claimed) {
        return { kind: 'blocked' as const, reason: 'ALREADY_IN_FLIGHT' };
      }
      return {
        kind: 'ready' as const,
        jobId,
        approvalId: run.approvalId,
        artifactId: verified.artifactId,
        userId: verified.userId,
        channelId: verified.channelId,
        title: verified.title,
        caption: verified.caption,
        privacyStatus: verified.privacyStatus,
      };
    });

    if (gate.kind === 'missing') return { status: 'FAILED' as const, reason: 'RUN_NOT_FOUND' };
    if (gate.kind === 'converged') return { status: 'PUBLISHED' as const, converged: true };
    if (gate.kind === 'skipped_no_channel') {
      return { status: 'RENDERED' as const, publishSkipped: true, reason: gate.reason };
    }
    if (gate.kind === 'deferred') return { status: 'DEFERRED' as const, reason: gate.reason };
    if (gate.kind === 'blocked') return { status: 'BLOCKED' as const, reason: gate.reason };

    const provenance = producePublishProvenance({
      title: gate.title,
      caption: gate.caption,
    });

    const publishStep: Step = {
      run: <T>(id: string, fn: () => Promise<T>): Promise<T> => step.run(id, fn) as Promise<T>,
      sleep: (id: string, duration: string) => step.sleep(id, duration),
    };
    const outcome = await runPublish({
      jobId: gate.jobId,
      tenantId,
      userId: gate.userId,
      executionToken: runId,
      alreadyClaimed: true,
      provenance,
      step: publishStep,
      // `verifyPublishReady` already verified `approval.status IN ('approved', 'executed')`,
      // SHA-256 payload hash integrity, and kill-switch state; skip the duplicate human wait
      // while keeping media resolution and SSRF validation active inside `runPublishApprovalGate`.
      skipHumanPublishApproval: true,
      scheduleRetry: async () => {},
      refreshToken: refreshChannelToken,
    });

    return step.run('finalize-execution-publish', async () => {
      const db = await getD1();
      if (!db) throw new Error('DB_UNAVAILABLE');
      if (outcome.status === 'live' && outcome.externalPostId) {
        await transitionRun(db, tenantId, runId, 'publish_queued', 'published', {
          channelId: gate.channelId,
        });
        const secondaryQueued = await enqueueSecondaryConnectedPlatformJobsBestEffort({
          db,
          tenantId,
          runId,
          approvalId: gate.approvalId,
          artifactId: gate.artifactId,
          title: gate.title,
          caption: gate.caption,
          privacyStatus: gate.privacyStatus ?? 'public',
        });
        logger.info('executionPublishWorker: run published', {
          runId,
          jobId: gate.jobId,
          privacyStatus: gate.privacyStatus,
          externalPostId: outcome.externalPostId,
          secondaryQueued,
        });
        return {
          status: 'PUBLISHED' as const,
          jobId: gate.jobId,
          externalPostId: outcome.externalPostId,
          secondaryQueued,
        };
      }
      if (outcome.status === 'scheduled' && 'deferred' in outcome && outcome.deferred) {
        logger.info('executionPublishWorker: publish deferred due to quiescence; preserving scheduled job', {
          runId,
          jobId: gate.jobId,
          reason: outcome.error,
        });
        return {
          status: 'DEFERRED' as const,
          reason: outcome.error ?? 'PUBLISHING_QUIESCENCE_ACTIVE',
          jobId: gate.jobId,
        };
      }
      const reason = ('error' in outcome && outcome.error) || `PUBLISH_${outcome.status.toUpperCase()}`;
      await db
        .prepare(`UPDATE publishing_jobs SET status = 'failed' WHERE id = ? AND tenant_id = ?`)
        .bind(gate.jobId, tenantId)
        .run();
      await transitionRun(db, tenantId, runId, 'publish_queued', 'failed', {
        failureReason: reason,
      });
      return { status: 'FAILED' as const, reason, jobId: gate.jobId };
    });
  };
}

export const runExecutionPublishWorkerHandler = createExecutionPublishWorkerHandler();

export function createExecutionPublishWorker(runPublish: PublishExecutorFn = executePublishWorkflow) {
  const handler = createExecutionPublishWorkerHandler(runPublish);
  return inngest.createFunction(
    { id: 'execution-publish-worker', name: 'Execution Publish Worker', retries: 2 },
    { event: 'execution.publish.requested' },
    async ({ event, step }) =>
      handler({
        event,
        step: {
          run: <T>(id: string, fn: () => Promise<T>) => step.run(id, fn) as Promise<T>,
          sleep: (id, duration) => step.sleep(id, duration),
        },
      }),
  );
}

export const executionPublishWorker = createExecutionPublishWorker();
