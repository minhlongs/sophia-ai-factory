import { createServerClient, getD1 } from '@/seed/db/client';
import { decryptToken } from '@/tree/crypto/token-crypto';
import { isProvenanceBlockedError } from '@/tree/publishing/synthetic-media-disclosure';
import { parseTikTokScopes } from '@/tree/publishing/tiktok/tiktok-token-manager';
import type { PublishingChannel, PublishStatus } from '@/seed/types';
import { TikTokPublisher } from '../providers/tiktok-publisher';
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
  publishMode?: 'direct' | 'inbox_draft';
  effectivePrivacyLevel?: 'PUBLIC_TO_EVERYONE' | 'MUTUAL_FOLLOW_FRIENDS' | 'SELF_ONLY' | 'INBOX_DRAFT';
  downgradeWarning?: string;
};

export type FinalPublishStatus = 'live' | 'draft_pending_manual' | 'live_private' | 'failed' | 'timeout';

function parseStoredTikTokScopes(raw: string): string[] | undefined {
  try {
    const parsed = JSON.parse(raw) as {
      grantedScopes?: unknown;
      scopes?: unknown;
      scope?: unknown;
    };
    const arr = Array.isArray(parsed.grantedScopes)
      ? parsed.grantedScopes
      : Array.isArray(parsed.scopes)
        ? parsed.scopes
        : null;
    if (arr) {
      const normalized = arr.filter((s): s is string => typeof s === 'string' && s.trim().length > 0);
      return normalized.length > 0 ? normalized : undefined;
    }
    if (typeof parsed.scope === 'string') {
      const normalized = parseTikTokScopes(parsed.scope);
      return normalized.length > 0 ? normalized : undefined;
    }
    return undefined;
  } catch {
    return undefined;
  }
}

async function loadTikTokGrantedScopes(
  tenantId: string,
  channel: Pick<PublishingChannel, 'provider' | 'external_account_id'>,
): Promise<string[] | undefined> {
  if (channel.provider !== 'tiktok' || !channel.external_account_id) return undefined;
  try {
    const d1 = await getD1();
    if (!d1 || typeof d1.prepare !== 'function') return undefined;
    const key = `tiktok_granted_scopes:${tenantId}:${channel.external_account_id}`;
    const row = await d1
      .prepare('SELECT encrypted_value FROM platform_configs WHERE key = ? LIMIT 1')
      .bind(key)
      .first<{ encrypted_value?: string | null }>();
    return row?.encrypted_value ? parseStoredTikTokScopes(row.encrypted_value) : undefined;
  } catch {
    return undefined;
  }
}

function buildProviderUploadMeta(
  args: Pick<UploadToProviderArgs, 'job' | 'compliance' | 'provenance' | 'tenantId'>,
  resolvedOwnerUserId: string | undefined,
  grantedScopes?: readonly string[],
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
    ...(grantedScopes && grantedScopes.length > 0 ? { grantedScopes } : {}),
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
  const grantedScopes = await loadTikTokGrantedScopes(args.tenantId, channel);

  try {
    const metaInput = buildProviderUploadMeta(args, resolvedOwnerUserId, grantedScopes);
    if (pub instanceof TikTokPublisher) {
      const uploadMeta = await pub.uploadWithMeta(videoUrl, metaInput);
      return {
        externalPostId: uploadMeta.publishId,
        shouldRetry: false,
        publishMode: uploadMeta.publishMode,
        effectivePrivacyLevel: uploadMeta.effectivePrivacyLevel,
        ...(uploadMeta.downgradeWarning ? { downgradeWarning: uploadMeta.downgradeWarning } : {}),
      };
    }
    const externalPostId = await pub.upload(videoUrl, metaInput);
    return { externalPostId, shouldRetry: false };
  } catch (uploadErr) {
    return handleProviderUploadFailure(args, uploadErr);
  }
}

export async function pollStatusUntilFinal(args: PollStatusArgs): Promise<FinalPublishStatus> {
  const { step, tenantId, provider, channelId, externalPostId, uploadMeta } = args;
  const MAX_POLL_ATTEMPTS = 12;
  const POLL_INTERVAL = '30s';

  for (let attempt = 0; attempt < MAX_POLL_ATTEMPTS; attempt++) {
    await step.sleep(`poll-${attempt}`, POLL_INTERVAL);

    const pollResult = (await step.run(`poll-check-${attempt}`, async () => {
      try {
        const db = createServerClient();
        let query = db
          .from('publishing_channels')
          .select('provider,access_token,external_account_id,user_id,tenant_id')
          .eq('tenant_id', tenantId)
          .eq('provider', provider);
        if (channelId) {
          query = query.eq('id', channelId);
        }
        const { data: chData } = await query.single();

        const ch = chData as
          | (Pick<PublishingChannel, 'provider' | 'access_token' | 'external_account_id'> &
              Partial<Pick<PublishingChannel, 'user_id' | 'tenant_id'>>)
          | null;
        if (!ch?.access_token) return 'failed' as const;

        const tok = await decryptToken(ch.access_token);
        const pub = buildPublisher(ch, tok);

        if (pub instanceof TikTokPublisher && uploadMeta) {
          return await pub.pollStatus(externalPostId, uploadMeta);
        }
        return (await pub.pollStatus(externalPostId)) as PublishStatus;
      } catch {
        // Polling errors are non-fatal — continue until max attempts
        return 'pending' as const;
      }
    })) as PublishStatus | 'pending';

    if (
      pollResult === 'live' ||
      pollResult === 'draft_pending_manual' ||
      pollResult === 'live_private' ||
      pollResult === 'failed'
    ) {
      return pollResult;
    }
  }

  return 'timeout';
}
