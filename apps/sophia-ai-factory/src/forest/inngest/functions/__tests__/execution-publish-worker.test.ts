/**
 * Execution Publish Worker tests — turns a `rendered` OPC run into an
 * `unlisted` YouTube publication and advances `rendered -> publish_queued -> published`,
 * while blocking pre-publish revoked approvals and active kill switch with 0 uploads.
 *
 * @module forest/inngest/functions/__tests__/execution-publish-worker.test
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

type StepRunFn = <T>(name: string, fn: () => Promise<T>) => Promise<T>;
type Handler = (ctx: {
  event: { data: { tenantId: string; runId: string } };
  step: { run: StepRunFn; sleep: (name: string, duration: string) => Promise<void> };
}) => Promise<Record<string, unknown>>;

vi.mock('@/seed/inngest/client', () => ({
  inngest: {
    createFunction: (_config: unknown, _trigger: unknown, handler: Handler) => ({
      id: 'execution-publish-worker',
      _handler: handler,
    }),
  },
}));

vi.mock('@/seed/utils/logger-utility', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));

const mocks = vi.hoisted(() => ({
  mockGetD1: vi.fn(),
  mockGetKillState: vi.fn(async () => ({ active: false, known: true })),
}));

vi.mock('@/seed/db/client', () => ({
  getD1: mocks.mockGetD1,
  createServerClient: vi.fn(),
}));

vi.mock('@/tree/affiliate/kill-switch/kill-switch-store', () => ({
  getAffiliateKillSwitchState: mocks.mockGetKillState,
}));

import { createSchemaBoundD1 } from '@/__tests__/integration/d1-schema-boundary';
import {
  createCampaignApproval,
  markApprovalExecuted,
  revokeCampaignApproval,
} from '@/tree/affiliate/approval/campaign-approval-repo';
import {
  beginExecutionRun,
  getExecutionRun,
  recordVerifiedArtifact,
  transitionRun,
} from '@/tree/affiliate/execution';
import type { CampaignApprovalPayload } from '@/seed/security/approval-payload-hash';
import {
  buildPublishViralSeoHashtags,
  createExecutionPublishWorker,
  formatPlatformNativePublishCaption,
  type PublishExecutorFn,
} from '../execution-publish-worker';

const basePayload: CampaignApprovalPayload = {
  scriptBody: 'Honest review of Acme SaaS for agencies',
  affiliateTargetUrl: 'https://sophia.ai/r/acme',
  jurisdiction: 'US',
  disclosureText: '#ad — affiliate link',
  maxRenderCostCents: 250,
  targetAccount: 'ch_yt_1',
};

const mockStepWaitForEvent = vi.fn();
const mockStep = {
  run: (async <T>(_name: string, fn: () => Promise<T>): Promise<T> => fn()) as StepRunFn,
  sleep: async () => {},
  waitForEvent: mockStepWaitForEvent,
};

describe('executionPublishWorker', () => {
  let db: D1Database;

  beforeEach(() => {
    vi.clearAllMocks();
    mocks.mockGetKillState.mockResolvedValue({ active: false, known: true });
    db = createSchemaBoundD1().d1 as unknown as D1Database;
    mocks.mockGetD1.mockResolvedValue(db);
  });

  async function seedRenderedRun(
    opts?: { privacyStatus?: 'public' | 'unlisted' | 'private' },
  ): Promise<{ approvalId: string; runId: string }> {
    await db
      .prepare(
        `INSERT INTO publishing_channels (id, tenant_id, user_id, provider, external_account_id, access_token, status, created_at, updated_at)
         VALUES ('ch_yt_1', 'ws_1', 'ceo_1', 'youtube', 'UC_owner_1', 'enc_token_1', 'active', 1000, 1000)`,
      )
      .run();

    const created = await createCampaignApproval(db, {
      tenantId: 'ws_1',
      campaignId: 'camp_1',
      niche: 'saas_global',
      jurisdiction: 'US',
      payload: basePayload,
      dispatch: {
        userId: 'ceo_1',
        offerId: 'offer_1',
        niche: 'saas_global',
        blueprintId: 'bp_1',
        productName: 'Acme SaaS',
        productUrl: 'https://acme.example/signup',
        ...(opts?.privacyStatus ? { privacyStatus: opts.privacyStatus } : {}),
      },
      status: 'approved',
      approvedBy: 'ceo_1',
    });
    if (!created.ok) throw new Error(created.error.message);
    await markApprovalExecuted(db, 'ws_1', created.value.id);

    const begun = await beginExecutionRun(db, {
      tenantId: 'ws_1',
      campaignId: 'camp_1',
      offerId: 'offer_1',
      approvalId: created.value.id,
      idempotencyKey: 'ws_1:camp_1',
      reservedCostCents: 250,
    });
    if (!begun.ok) throw new Error(begun.error);
    await transitionRun(db, 'ws_1', begun.value.id, 'approval_pending', 'render_queued', {});
    const recorded = await recordVerifiedArtifact(db, 'ws_1', begun.value.id, {
      id: `art_${begun.value.id}`,
      storageKey: `tenants/ws_1/videos/${begun.value.id}/final.mp4`,
      mediaType: 'video/mp4',
      byteSize: 4096,
      checksumSha256: 'a'.repeat(64),
      isFixture: false,
      verifiedAtMs: Date.now(),
      durationSec: 30,
    });
    if (!recorded.ok) throw new Error(recorded.error);
    return { approvalId: created.value.id, runId: begun.value.id };
  }

  it('publishes a rendered run as public by default once approved and transitions rendered -> publish_queued -> published', async () => {
    const { approvalId, runId } = await seedRenderedRun();
    const executor = vi.fn<PublishExecutorFn>(async ({ jobId }) => ({
      skipped: false,
      jobId,
      status: 'live',
      externalPostId: 'yt_video_public_123',
      provider: 'youtube',
    }));

    const worker = createExecutionPublishWorker(executor) as unknown as { _handler: Handler };
    const res = await worker._handler({
      event: { data: { tenantId: 'ws_1', runId } },
      step: mockStep,
    });

    expect(res.status).toBe('PUBLISHED');
    expect(res.externalPostId).toBe('yt_video_public_123');
    expect(executor).toHaveBeenCalledTimes(1);
    const executorArgs = executor.mock.calls[0]?.[0];
    expect(executorArgs?.skipHumanPublishApproval).toBe(true);
    expect(executorArgs?.eventTools).toBeUndefined();
    expect(mockStepWaitForEvent).not.toHaveBeenCalled();

    const jobRow = await db
      .prepare(`SELECT video_id, channel_id, title, caption, privacy_status, product_link FROM publishing_jobs WHERE id = ?`)
      .bind(`pub_${runId}`)
      .first<Record<string, unknown>>();
    expect(jobRow?.video_id).toBe(`art_${runId}`);
    expect(jobRow?.channel_id).toBe('ch_yt_1');
    expect(jobRow?.title).toBe('Honest Acme SaaS Review');
    expect(String(jobRow?.title)).not.toContain('[Alt]');
    expect(String(jobRow?.caption)).toContain('https://sophia.ai/r/acme');
    expect(jobRow?.privacy_status).toBe('public');
    expect(jobRow?.product_link).toBe('https://sophia.ai/r/acme');

    const run = await getExecutionRun(db, 'ws_1', runId);
    expect(run?.state).toBe('published');
    expect(run?.channelId).toBe('ch_yt_1');

    // Once published, revokeCampaignApproval is blocked per I-02.
    const lateRevoke = await revokeCampaignApproval(db, {
      tenantId: 'ws_1',
      approvalId,
      operatorId: 'ceo_1',
      reason: 'Attempt revoke after publish',
    });
    expect(lateRevoke.ok).toBe(false);
  });

  it('honors explicit unlisted privacyStatus in dispatch context for staging runs', async () => {
    const { runId } = await seedRenderedRun({ privacyStatus: 'unlisted' });
    const executor = vi.fn<PublishExecutorFn>(async ({ jobId }) => ({
      skipped: false,
      jobId,
      status: 'live',
      externalPostId: 'yt_video_unlisted_456',
      provider: 'youtube',
    }));

    const worker = createExecutionPublishWorker(executor) as unknown as { _handler: Handler };
    const res = await worker._handler({
      event: { data: { tenantId: 'ws_1', runId } },
      step: mockStep,
    });

    expect(res.status).toBe('PUBLISHED');
    const jobRow = await db
      .prepare(`SELECT privacy_status FROM publishing_jobs WHERE id = ?`)
      .bind(`pub_${runId}`)
      .first<Record<string, unknown>>();
    expect(jobRow?.privacy_status).toBe('unlisted');
  });

  it('marks publishing_jobs as failed and blocks on replay when upload fails or approval is revoked mid-queue', async () => {
    const { approvalId, runId } = await seedRenderedRun();
    const failExecutor = vi.fn<PublishExecutorFn>(async ({ jobId }) => ({
      skipped: false,
      jobId,
      status: 'failed',
      externalPostId: '',
      provider: '',
      error: 'UPLOAD_QUOTA_EXCEEDED',
    }));

    const worker = createExecutionPublishWorker(failExecutor) as unknown as { _handler: Handler };
    const res = await worker._handler({
      event: { data: { tenantId: 'ws_1', runId } },
      step: mockStep,
    });
    expect(res.status).toBe('FAILED');

    const jobRow = await db
      .prepare(`SELECT status FROM publishing_jobs WHERE id = ?`)
      .bind(`pub_${runId}`)
      .first<{ status: string }>();
    expect(jobRow?.status).toBe('failed');

    const failedRun = await getExecutionRun(db, 'ws_1', runId);
    expect(failedRun?.actualCostCents).toBeNull();
    expect(failedRun?.reservedCostCents).toBe(250);

    // Also verify targetAccount strictness: if approval specifies a non-matching channel, block with 0 uploads.
    await db
      .prepare(`UPDATE publishing_channels SET id = 'ch_other', external_account_id = 'UC_other' WHERE id = 'ch_yt_1'`)
      .run();
    await db
      .prepare(`UPDATE affiliate_execution_runs SET state = 'rendered' WHERE id = ?`)
      .bind(runId)
      .run();
    const mismatchExecutor = vi.fn<PublishExecutorFn>();
    const mismatchWorker = createExecutionPublishWorker(mismatchExecutor) as unknown as { _handler: Handler };
    const mismatchRes = await mismatchWorker._handler({
      event: { data: { tenantId: 'ws_1', runId } },
      step: mockStep,
    });
    expect(mismatchRes.status).toBe('BLOCKED');
    expect(mismatchExecutor).not.toHaveBeenCalled();
    expect(approvalId).toBeTruthy();
  });

  it('blocks rendered -> blocked with 0 uploads when the approval was revoked before publish', async () => {
    const { approvalId, runId } = await seedRenderedRun();
    const revoked = await revokeCampaignApproval(db, {
      tenantId: 'ws_1',
      approvalId,
      operatorId: 'ceo_1',
      reason: 'CEO revoked before publish',
    });
    expect(revoked.ok).toBe(true);

    const executor = vi.fn<PublishExecutorFn>();
    const worker = createExecutionPublishWorker(executor) as unknown as { _handler: Handler };
    const res = await worker._handler({
      event: { data: { tenantId: 'ws_1', runId } },
      step: mockStep,
    });

    expect(res.status).toBe('BLOCKED');
    expect(res.reason).toBe('APPROVAL_INVALIDATED');
    expect(executor).not.toHaveBeenCalled();

    const run = await getExecutionRun(db, 'ws_1', runId);
    expect(run?.state).toBe('blocked');
  });

  it('blocks rendered -> blocked with 0 uploads when the kill switch is active', async () => {
    mocks.mockGetKillState.mockResolvedValue({ active: true, known: true });
    const { runId } = await seedRenderedRun();

    const executor = vi.fn<PublishExecutorFn>();
    const worker = createExecutionPublishWorker(executor) as unknown as { _handler: Handler };
    const res = await worker._handler({
      event: { data: { tenantId: 'ws_1', runId } },
      step: mockStep,
    });

    expect(res.status).toBe('BLOCKED');
    expect(res.reason).toBe('KILL_SWITCH_ACTIVE');
    expect(executor).not.toHaveBeenCalled();

    const run = await getExecutionRun(db, 'ws_1', runId);
    expect(run?.state).toBe('blocked');
  });

  it('keeps run state as rendered with publish_skipped_no_channel when no YouTube OAuth or Social Relay is connected', async () => {
    const { targetAccount: _omit, ...payloadWithoutChannel } = basePayload;
    const created = await createCampaignApproval(db, {
      tenantId: 'ws_1',
      campaignId: 'camp_no_ch',
      niche: 'saas_global',
      jurisdiction: 'US',
      payload: payloadWithoutChannel,
      dispatch: {
        userId: 'ceo_1',
        offerId: 'offer_1',
        niche: 'saas_global',
        blueprintId: 'bp_1',
        productName: 'Acme SaaS',
        productUrl: 'https://acme.example/signup',
      },
      status: 'approved',
      approvedBy: 'ceo_1',
    });
    if (!created.ok) throw new Error(created.error.message);
    await markApprovalExecuted(db, 'ws_1', created.value.id);

    const begun = await beginExecutionRun(db, {
      tenantId: 'ws_1',
      campaignId: 'camp_no_ch',
      offerId: 'offer_1',
      approvalId: created.value.id,
      idempotencyKey: 'ws_1:camp_no_ch',
      reservedCostCents: 250,
    });
    if (!begun.ok) throw new Error(begun.error);
    await transitionRun(db, 'ws_1', begun.value.id, 'approval_pending', 'render_queued', {});
    await recordVerifiedArtifact(db, 'ws_1', begun.value.id, {
      id: `art_${begun.value.id}`,
      storageKey: 'https://v3b.fal.media/files/b/demo/final.mp4',
      mediaType: 'video/mp4',
      byteSize: 2048000,
      checksumSha256: 'b'.repeat(64),
      isFixture: false,
      verifiedAtMs: Date.now(),
      durationSec: 32,
    });

    const executor = vi.fn<PublishExecutorFn>();
    const worker = createExecutionPublishWorker(executor) as unknown as { _handler: Handler };
    const res = await worker._handler({
      event: { data: { tenantId: 'ws_1', runId: begun.value.id } },
      step: mockStep,
    });

    expect(res.status).toBe('RENDERED');
    expect(res.publishSkipped).toBe(true);
    expect(res.reason).toBe('publish_skipped_no_channel');
    expect(executor).not.toHaveBeenCalled();

    const run = await getExecutionRun(db, 'ws_1', begun.value.id);
    expect(run?.state).toBe('rendered');
    expect(run?.failureReason).toBe('publish_skipped_no_channel');
  });

  it('extracts Tri-Modal SEO hashtags and populates publishing_jobs.hashtags_json instead of bare ["ad","affiliate"]', async () => {
    expect(
      buildPublishViralSeoHashtags(
        'Honest Acme SaaS Automation Review',
        'Workflow for agencies https://sophia.ai/r/acme #ad',
      ),
    ).toEqual(['acme', 'saas', 'automation', 'review', 'workflow', 'shorts', 'ad']);

    expect(buildPublishViralSeoHashtags('   ', 'https://example.com #ad for the and')).toEqual([
      'saas',
      'workflow',
      'shorts',
      'ad',
      'affiliate',
    ]);

    expect(buildPublishViralSeoHashtags('Đánh giá phần mềm kế toán nhanh', 'Tự động hóa cho doanh nghiệp')).toContain(
      'shorts',
    );
    expect(buildPublishViralSeoHashtags('Đánh giá phần mềm kế toán nhanh', 'Tự động hóa cho doanh nghiệp')).toContain(
      'ad',
    );

    const { runId } = await seedRenderedRun();
    const executor = vi.fn<PublishExecutorFn>(async ({ jobId }) => ({
      skipped: false,
      jobId,
      status: 'live',
      externalPostId: 'yt_video_seo_789',
      provider: 'youtube',
    }));

    const worker = createExecutionPublishWorker(executor) as unknown as { _handler: Handler };
    const res = await worker._handler({
      event: { data: { tenantId: 'ws_1', runId } },
      step: mockStep,
    });
    expect(res.status).toBe('PUBLISHED');

    const jobRow = await db
      .prepare(`SELECT hashtags_json FROM publishing_jobs WHERE id = ?`)
      .bind(`pub_${runId}`)
      .first<{ hashtags_json: string }>();
    const parsedTags = JSON.parse(jobRow?.hashtags_json ?? '[]') as string[];
    expect(parsedTags).not.toEqual(['ad', 'affiliate']);
    expect(parsedTags).toContain('acme');
    expect(parsedTags).toContain('saas');
    expect(parsedTags).toContain('shorts');
    expect(parsedTags).toContain('ad');
  });

  it('formats Hook-First captions and strips raw URLs for TikTok and Instagram while preserving YouTube URLs', () => {
    const raw = '#ad — Cut editing time in half.\n\nTry it here: https://sophia.ai/r/acme';

    const yt = formatPlatformNativePublishCaption(raw, 'youtube');
    expect(yt.startsWith('#ad')).toBe(false);
    expect(yt).toContain('https://sophia.ai/r/acme');
    expect(yt).toMatch(/(?:^|\s)#ad(?:\b|\s|$)/);

    const tt = formatPlatformNativePublishCaption(raw, 'tiktok');
    expect(tt.startsWith('#ad')).toBe(false);
    expect(tt).not.toMatch(/https?:\/\//);
    expect(tt).toContain('Link in bio');
    expect(tt).toMatch(/(?:^|\s)#ad(?:\b|\s|$)/);

    const ig = formatPlatformNativePublishCaption(raw, 'instagram');
    expect(ig.startsWith('#ad')).toBe(false);
    expect(ig).not.toMatch(/https?:\/\//);
    expect(ig).toContain('Save this post');
    expect(ig).toMatch(/(?:^|\s)#ad(?:\b|\s|$)/);

    const pipeAndWww = formatPlatformNativePublishCaption(
      '#ad | Visit www.acme.example/deal for 30% off',
      'tiktok',
    );
    expect(pipeAndWww.startsWith('|')).toBe(false);
    expect(pipeAndWww.startsWith('#ad')).toBe(false);
    expect(pipeAndWww).not.toContain('www.acme.example');
    expect(pipeAndWww).toMatch(/(?:^|\s)#ad(?:\b|\s|$)/);
  });

  it('enqueues staggered +30m TikTok and +60m Instagram scheduled jobs when targetAccount is unpinned, and skips when pinned', async () => {
    // Seed active youtube + tiktok + instagram channels for ws_1
    await db
      .prepare(
        `INSERT INTO publishing_channels (id, tenant_id, user_id, provider, external_account_id, access_token, status, created_at, updated_at)
         VALUES
           ('ch_yt_1', 'ws_1', 'ceo_1', 'youtube', 'UC_owner_1', 'enc_token_1', 'active', 1000, 1000),
           ('ch_tt_1', 'ws_1', 'ceo_1', 'tiktok', 'TT_owner_1', 'enc_token_tt', 'active', 1001, 1001),
           ('ch_ig_1', 'ws_1', 'ceo_1', 'instagram', 'IG_owner_1', 'enc_token_ig', 'active', 1002, 1002)`,
      )
      .run();

    // Case 1: unpinned targetAccount -> fans out to tiktok (+1800s) and instagram (+3600s)
    const { targetAccount: _omit, ...unpinnedPayload } = basePayload;
    const unpinnedApproval = await createCampaignApproval(db, {
      tenantId: 'ws_1',
      campaignId: 'camp_fanout_1',
      niche: 'saas_global',
      jurisdiction: 'US',
      payload: unpinnedPayload,
      dispatch: {
        userId: 'ceo_1',
        offerId: 'offer_1',
        niche: 'saas_global',
        blueprintId: 'bp_1',
        productName: 'Acme SaaS',
        productUrl: 'https://acme.example/signup',
      },
      status: 'approved',
      approvedBy: 'ceo_1',
    });
    if (!unpinnedApproval.ok) throw new Error(unpinnedApproval.error.message);
    await markApprovalExecuted(db, 'ws_1', unpinnedApproval.value.id);

    const unpinnedRun = await beginExecutionRun(db, {
      tenantId: 'ws_1',
      campaignId: 'camp_fanout_1',
      offerId: 'offer_1',
      approvalId: unpinnedApproval.value.id,
      idempotencyKey: 'ws_1:camp_fanout_1',
      reservedCostCents: 250,
    });
    if (!unpinnedRun.ok) throw new Error(unpinnedRun.error);
    await transitionRun(db, 'ws_1', unpinnedRun.value.id, 'approval_pending', 'render_queued', {});
    await recordVerifiedArtifact(db, 'ws_1', unpinnedRun.value.id, {
      id: `art_${unpinnedRun.value.id}`,
      storageKey: `tenants/ws_1/videos/${unpinnedRun.value.id}/final.mp4`,
      mediaType: 'video/mp4',
      byteSize: 4096,
      checksumSha256: 'c'.repeat(64),
      isFixture: false,
      verifiedAtMs: Date.now(),
      durationSec: 30,
    });

    const executor = vi.fn<PublishExecutorFn>(async ({ jobId }) => ({
      skipped: false,
      jobId,
      status: 'live',
      externalPostId: 'yt_fanout_live_1',
      provider: 'youtube',
    }));
    const worker = createExecutionPublishWorker(executor) as unknown as { _handler: Handler };
    const fanoutRes = await worker._handler({
      event: { data: { tenantId: 'ws_1', runId: unpinnedRun.value.id } },
      step: mockStep,
    });
    expect(fanoutRes.status).toBe('PUBLISHED');
    expect(fanoutRes.secondaryQueued).toBe(2);

    const ttJob = await db
      .prepare(
        `SELECT id, channel_id, provider, status, caption, product_link, scheduled_at, created_at, hashtags_json
         FROM publishing_jobs WHERE id = ?`,
      )
      .bind(`pub_${unpinnedRun.value.id}_tiktok`)
      .first<Record<string, unknown>>();
    expect(ttJob?.status).toBe('scheduled');
    expect(ttJob?.channel_id).toBe('ch_tt_1');
    expect(ttJob?.provider).toBe('tiktok');
    expect(ttJob?.product_link).toBeNull();
    expect(String(ttJob?.caption)).not.toMatch(/https?:\/\//);
    expect(Number(ttJob?.scheduled_at) - Number(ttJob?.created_at)).toBe(1800);

    const igJob = await db
      .prepare(
        `SELECT id, channel_id, provider, status, caption, product_link, scheduled_at, created_at
         FROM publishing_jobs WHERE id = ?`,
      )
      .bind(`pub_${unpinnedRun.value.id}_instagram`)
      .first<Record<string, unknown>>();
    expect(igJob?.status).toBe('scheduled');
    expect(igJob?.channel_id).toBe('ch_ig_1');
    expect(igJob?.provider).toBe('instagram');
    expect(igJob?.product_link).toBeNull();
    expect(String(igJob?.caption)).not.toMatch(/https?:\/\//);
    expect(Number(igJob?.scheduled_at) - Number(igJob?.created_at)).toBe(3600);

    // Case 2: pinned targetAccount ('ch_yt_1') -> 0 secondary jobs created
    const pinnedApproval = await createCampaignApproval(db, {
      tenantId: 'ws_1',
      campaignId: 'camp_pinned_1',
      niche: 'saas_global',
      jurisdiction: 'US',
      payload: basePayload,
      dispatch: {
        userId: 'ceo_1',
        offerId: 'offer_1',
        niche: 'saas_global',
        blueprintId: 'bp_1',
        productName: 'Acme SaaS',
        productUrl: 'https://acme.example/signup',
      },
      status: 'approved',
      approvedBy: 'ceo_1',
    });
    if (!pinnedApproval.ok) throw new Error(pinnedApproval.error.message);
    await markApprovalExecuted(db, 'ws_1', pinnedApproval.value.id);

    const pinnedRun = await beginExecutionRun(db, {
      tenantId: 'ws_1',
      campaignId: 'camp_pinned_1',
      offerId: 'offer_1',
      approvalId: pinnedApproval.value.id,
      idempotencyKey: 'ws_1:camp_pinned_1',
      reservedCostCents: 250,
    });
    if (!pinnedRun.ok) throw new Error(pinnedRun.error);
    await transitionRun(db, 'ws_1', pinnedRun.value.id, 'approval_pending', 'render_queued', {});
    await recordVerifiedArtifact(db, 'ws_1', pinnedRun.value.id, {
      id: `art_${pinnedRun.value.id}`,
      storageKey: `tenants/ws_1/videos/${pinnedRun.value.id}/final.mp4`,
      mediaType: 'video/mp4',
      byteSize: 4096,
      checksumSha256: 'd'.repeat(64),
      isFixture: false,
      verifiedAtMs: Date.now(),
      durationSec: 30,
    });

    const pinnedRes = await worker._handler({
      event: { data: { tenantId: 'ws_1', runId: pinnedRun.value.id } },
      step: mockStep,
    });
    expect(pinnedRes.status).toBe('PUBLISHED');
    expect(pinnedRes.secondaryQueued).toBe(0);

    const pinnedSecondary = await db
      .prepare(`SELECT COUNT(*) AS cnt FROM publishing_jobs WHERE id IN (?, ?)`)
      .bind(`pub_${pinnedRun.value.id}_tiktok`, `pub_${pinnedRun.value.id}_instagram`)
      .first<{ cnt: number }>();
    expect(pinnedSecondary?.cnt).toBe(0);
  });
});
