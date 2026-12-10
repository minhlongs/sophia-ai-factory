import { createServerClient } from '@/seed/db/client';
import { decryptToken } from '@/tree/crypto/token-crypto';
import { isProvenanceBlockedError } from '@/tree/publishing/synthetic-media-disclosure';
import type { PublishingChannel } from '@/seed/types';
import { sanitizeError } from '../publish-url-utils';
import { buildPublisher } from './publisher-factory';
import { extractRetryAfterMs } from './channel-token-service';
import type { UploadToProviderArgs, PollStatusArgs } from './types';

const MAX_RETRIES = 5;

function isNonRetriableUploadError(err: unknown): boolean {
  if (isProvenanceBlockedError(err)) return true;
  if (!err || typeof err !== 'object') return false;
  const candidate = err as { nonRetriable?: boolean; name?: string; code?: string; statusCode?: number; message?: string };
  if (candidate.nonRetriable === true || candidate.name === 'NonRetriableError') return true;
  // Never blindly retry ambiguous publication timeouts (provider may have already accepted the post).
  // HTTP 408 (Request Timeout before processing) remains explicitly retriable per upload contract.
  if (candidate.statusCode === 408) return false;
  if (
    candidate.name === 'AbortError' ||
    candidate.name === 'TimeoutError' ||
    candidate.code === 'ETIMEDOUT' ||
    candidate.statusCode === 504 ||
    (typeof candidate.message === 'string' && /timed?\s*out|timeout|ambiguous/i.test(candidate.message))
  ) {
    return true;
  }
  if (typeof candidate.statusCode === 'number' && candidate.statusCode >= 400 && candidate.statusCode < 500) {
    return candidate.statusCode !== 429 && candidate.statusCode !== 408;
  }
  return false;
}

function isAmbiguousDispatchError(err: unknown, rawErrorMsg: string): boolean {
  if (!err || typeof err !== 'object') return false;
  const candidate = err as { name?: string; code?: string; statusCode?: number };
  if (candidate.statusCode === 408) return false;
  return (
    candidate.name === 'AbortError' ||
    candidate.name === 'TimeoutError' ||
    candidate.code === 'ETIMEDOUT' ||
    candidate.code === 'ECONNRESET' ||
    (typeof candidate.statusCode === 'number' && candidate.statusCode >= 500) ||
    /timed?\s*out|timeout|ambiguous|fetch failed|network|socket hang up/i.test(rawErrorMsg)
  );
}

type UploadOutcome = {
  externalPostId: string;
  shouldRetry: boolean;
  reconciliationRequired?: boolean;
  retryDelayMs?: number;
  error?: string;
};

function buildProviderUploadMeta(
  args: Pick<UploadToProviderArgs, 'job' | 'compliance' | 'provenance' | 'tenantId'>,
  resolvedOwnerUserId: string | undefined,
): Parameters<ReturnType<typeof buildPublisher>['upload']>[1] {
  const { job, compliance, provenance, tenantId } = args;
  return {
    caption: job.caption ?? '',
    hashtags: job.hashtags_json ? JSON.parse(job.hashtags_json) : [],
    ...(job.title ? { title: job.title } : {}),
    ...(job.product_link ? { productLink: job.product_link } : {}),
    ...(job.privacy_status ? { privacyStatus: job.privacy_status } : {}),
    ...(compliance?.privacyLevel ? { tiktokPrivacyLevel: compliance.privacyLevel } : {}),
    ...(typeof compliance?.brandOrganicToggle === 'boolean'
      ? { brandOrganicToggle: compliance.brandOrganicToggle }
      : {}),
    ...(typeof compliance?.brandContentToggle === 'boolean'
      ? { brandContentToggle: compliance.brandContentToggle }
      : {}),
    ...(typeof compliance?.containsSyntheticMedia === 'boolean'
      ? { containsSyntheticMedia: compliance.containsSyntheticMedia }
      : {}),
    ...(provenance ? { provenance } : {}),
    ownerOrgId: tenantId,
    ...(resolvedOwnerUserId ? { ownerUserId: resolvedOwnerUserId } : {}),
  } as Parameters<ReturnType<typeof buildPublisher>['upload']>[1];
}

async function handleProviderUploadFailure(
  args: UploadToProviderArgs & { deferRetryScheduling?: boolean },
  uploadErr: unknown,
): Promise<UploadOutcome> {
  const { db, jobId, retryCount, scheduleRetry, tenantId, userId } = args;
  const rawErrorMsg = sanitizeError(uploadErr);
  const isAmbiguous = isAmbiguousDispatchError(uploadErr, rawErrorMsg);
  const errorMsg = isAmbiguous ? `AMBIGUOUS_UPLOAD_TIMEOUT: ${rawErrorMsg}` : rawErrorMsg;
  const nonRetriable = isAmbiguous || isNonRetriableUploadError(uploadErr);
  const nextStatus = nonRetriable || retryCount >= MAX_RETRIES ? 'failed' : 'scheduled';
  const retryDelayMs = nextStatus === 'scheduled' ? extractRetryAfterMs(uploadErr) : undefined;

  await db.from('publishing_jobs').update({
    status: nextStatus,
    retry_count: retryCount,
    error: errorMsg,
    claim_token: null,
    claimed_at: null,
    ...(isAmbiguous ? { reconciliation_state: 'reconciliation_required' } : {}),
    finished_at: nextStatus === 'failed' ? Math.floor(Date.now() / 1000) : null,
  }).eq('id', jobId);

  if (nextStatus === 'scheduled' && !args.deferRetryScheduling) {
    await scheduleRetry(jobId, tenantId, userId, retryCount + 1, retryDelayMs);
  }

  return {
    externalPostId: '',
    shouldRetry: nextStatus === 'scheduled',
    ...(isAmbiguous ? { reconciliationRequired: true } : {}),
    ...(retryDelayMs !== undefined ? { retryDelayMs } : {}),
    error: errorMsg,
  };
}

export async function uploadToProvider(
  args: UploadToProviderArgs & { deferRetryScheduling?: boolean },
): Promise<UploadOutcome> {
  const { channel, accessToken, videoUrl, job, userId } = args;
  // Duplicate-event guard: if provider already returned an externalPostId, never re-upload.
  const existingExternalPostId = (job as { external_post_id?: string | null }).external_post_id;
  if (existingExternalPostId) {
    return { externalPostId: existingExternalPostId, shouldRetry: false };
  }
  const pub = buildPublisher(channel, accessToken);
  const resolvedOwnerUserId = userId && userId !== 'system' ? userId : channel.user_id;

  try {
    const externalPostId = await pub.upload(
      videoUrl,
      buildProviderUploadMeta(args, resolvedOwnerUserId),
    );
    return { externalPostId, shouldRetry: false };
  } catch (uploadErr) {
    return handleProviderUploadFailure(args, uploadErr);
  }
}

export async function pollStatusUntilFinal(args: PollStatusArgs): Promise<'live' | 'failed' | 'timeout'> {
  const { step, tenantId, provider, channelId, externalPostId } = args;
  const MAX_POLL_ATTEMPTS = 12;
  const POLL_INTERVAL = '30s';

  for (let attempt = 0; attempt < MAX_POLL_ATTEMPTS; attempt++) {
    await step.sleep(`poll-${attempt}`, POLL_INTERVAL);

    const pollResult = (await step.run(`poll-check-${attempt}`, async () => {
      try {
        const db = createServerClient();
        let query = db
          .from('publishing_channels')
          .select('provider,access_token,external_account_id')
          .eq('tenant_id', tenantId)
          .eq('provider', provider);
        if (channelId) {
          query = query.eq('id', channelId);
        }
        const { data: chData } = await query.single();

        const ch = chData as Pick<PublishingChannel, 'provider' | 'access_token' | 'external_account_id'> | null;
        if (!ch?.access_token) return 'failed' as const;

        const tok = await decryptToken(ch.access_token);
        const pub = buildPublisher(ch, tok);

        return (await pub.pollStatus(externalPostId)) as 'live' | 'failed' | 'pending';
      } catch {
        // Polling errors are non-fatal — continue until max attempts
        return 'pending' as const;
      }
    })) as 'live' | 'failed' | 'pending';

    if (pollResult === 'live' || pollResult === 'failed') {
      return pollResult;
    }
  }

  return 'timeout';
}
