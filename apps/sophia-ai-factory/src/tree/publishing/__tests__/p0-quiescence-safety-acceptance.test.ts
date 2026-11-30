/**
 * P0 Control-Plane Safety Acceptance Suite (A1–A4, A6)
 *
 * Verifies authoritative quiescence admission, zero bypasses across all 5
 * publishing paths, atomic claim-token CAS release, non-destructive resume,
 * and durable event generation without duplicate publications.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

const mocks = vi.hoisted(() => ({
  getPlatformConfigStrict: vi.fn(),
  setPlatformConfig: vi.fn(),
  getAffiliateKillSwitchState: vi.fn(),
  getCanonicalVideoUrl: vi.fn(),
  getPublishLedgerRecord: vi.fn(),
  executePlatformUploadAdapter: vi.fn(),
  getPublishJob: vi.fn(),
  claimPublishJobForUpload: vi.fn(),
  updatePublishJobStatus: vi.fn(),
  getCredential: vi.fn(),
  upsertCredential: vi.fn(),
  awaitPublishApproval: vi.fn(),
  decryptTokenVault: vi.fn(),
  createVideoPublish: vi.fn(),
  updateVideoPublishStatus: vi.fn(),
  getDecryptedCredentials: vi.fn(),
  getAdapter: vi.fn(),
  resolveAudienceJurisdiction: vi.fn(),
  decidePublishCompliance: vi.fn(),
  executePublish: vi.fn(),
  getDistributionPlan: vi.fn(),
  getDistributionPosts: vi.fn(),
  updateDistributionPostStatus: vi.fn(),
  inngestSend: vi.fn(),
  reconcileStuckPublishingJobs: vi.fn(),
}));

vi.mock('@/seed/db/platform-config-repo', () => ({
  getPlatformConfigStrict: mocks.getPlatformConfigStrict,
  setPlatformConfig: mocks.setPlatformConfig,
}));

vi.mock('@/tree/affiliate/kill-switch/kill-switch-store', () => ({
  getAffiliateKillSwitchState: mocks.getAffiliateKillSwitchState,
}));

vi.mock('@/land/video/storage/get-canonical-video-url', () => ({
  getCanonicalVideoUrl: mocks.getCanonicalVideoUrl,
}));

vi.mock('@/tree/publishing/approval', () => ({
  SYSTEM_REQUESTER_SENTINEL: 'system',
  evaluatePublishApprovalPolicy: () => ({ outcome: 'allowed' }),
  getPublishLedgerRecord: mocks.getPublishLedgerRecord,
  isPublicPublishIntent: () => false,
  awaitPublishApproval: mocks.awaitPublishApproval,
}));

vi.mock('@/forest/inngest/functions/social-direct-publish-steps', () => ({
  evaluatePacingStepDecision: () => ({ allowed: true, delayMs: 0, reason: 'OK' }),
  evaluateSafetyGuardsDecision: () => ({ allowed: true, reason: 'OK' }),
  executePlatformUploadAdapter: mocks.executePlatformUploadAdapter,
  buildPublishedResult: vi.fn(),
  computeNextDailyPostCount: () => 1,
  isPublishJobAlreadyAttempted: () => false,
}));

vi.mock('@/land/social/publish-job-store', () => ({
  getPublishJob: mocks.getPublishJob,
  claimPublishJobForUpload: mocks.claimPublishJobForUpload,
  updatePublishJobStatus: mocks.updatePublishJobStatus,
}));

vi.mock('@/land/social/platform-credentials-store', () => ({
  getCredential: mocks.getCredential,
  upsertCredential: mocks.upsertCredential,
}));

vi.mock('@/seed/security/oauth-token-vault', () => ({
  decryptTokenVault: mocks.decryptTokenVault,
}));

vi.mock('@/seed/db/repositories/video-publishes-repo', () => ({
  createVideoPublish: mocks.createVideoPublish,
  updateVideoPublishStatus: mocks.updateVideoPublishStatus,
}));

vi.mock('@/tree/publishing/credential-manager', () => ({
  getDecryptedCredentials: mocks.getDecryptedCredentials,
}));

vi.mock('@/tree/publishing/token-refresh-service', () => ({
  getAdapter: mocks.getAdapter,
}));

vi.mock('@/tree/affiliates/audience-jurisdiction', () => ({
  resolveAudienceJurisdiction: mocks.resolveAudienceJurisdiction,
}));

vi.mock('@/tree/affiliates/publish-compliance-decision', () => ({
  decidePublishCompliance: mocks.decidePublishCompliance,
}));

vi.mock('@/tree/publishing/distribution-registry', () => ({
  executePublish: mocks.executePublish,
}));

vi.mock('@/land/publish/distribution-plan', () => ({
  getDistributionPlan: mocks.getDistributionPlan,
  getDistributionPosts: mocks.getDistributionPosts,
  updateDistributionPostStatus: mocks.updateDistributionPostStatus,
}));

vi.mock('@/seed/inngest/client', () => ({
  inngest: {
    send: mocks.inngestSend,
    createFunction: (_cfg: unknown, _trigger: unknown, handler: unknown) => handler,
  },
}));

vi.mock('@/tree/publishing/publish-reconciler', () => ({
  reconcileStuckPublishingJobs: mocks.reconcileStuckPublishingJobs,
}));

let mockDbRows: Array<Record<string, unknown>> = [];
vi.mock('@/seed/db/client', () => ({
  createServerClient: () => ({
    prepare: () => ({
      bind: () => ({
        first: async () => ({ user_id: 'user-1' }),
      }),
    }),
    from: () => ({
      select: () => ({
        eq: () => ({
          lte: () => ({
            order: () => ({
              limit: async () => ({ data: mockDbRows, error: null }),
            }),
          }),
        }),
        in: async () => ({ data: [] }),
      }),
    }),
    execute: vi.fn(),
  }),
  getD1: vi.fn(),
}));

import { resetPublishingQuiescenceInMemoryCache } from '../quiescence-store';
import { processSocialDirectPublishJob } from '@/forest/inngest/functions/social-direct-publish-job';
import { publishVideo } from '@/land/video/publishing/service/video-publisher';
import { runDistribution } from '@/forest/inngest/functions/campaign/distribution-gateway';
import { distributionFanout } from '@/forest/inngest/functions/distribution-fanout';
import { fleetStaggerPublishJob } from '@/forest/inngest/functions/fleet-stagger-publish-job';
import { revalidateBeforeProviderDispatch } from '@/land/video/publishing/publish-pre-dispatch-guard';
import { runSchedulerCron } from '@/forest/publishing/scheduler-ops/scheduler-cron-runner';

const mockStep = {
  run: async <T>(_name: string, fn: () => Promise<T>): Promise<T> => fn(),
  sleep: async () => {},
  sendEvent: async () => ({}),
  waitForEvent: async () => null,
};

describe('P0 Quiescence Safety Acceptance (A1–A4, A6)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetPublishingQuiescenceInMemoryCache();
    mocks.getAffiliateKillSwitchState.mockResolvedValue({ active: false, known: true });
    mocks.getCanonicalVideoUrl.mockResolvedValue('https://cdn.example.com/v1.mp4');
    mocks.getCredential.mockResolvedValue({ encryptedTokens: 'enc', dailyPostCount: 0 });
    mocks.decryptTokenVault.mockResolvedValue({ accessToken: 'tok', expiresAt: Date.now() + 60_000 });
    mocks.claimPublishJobForUpload.mockResolvedValue(true);
    mocks.awaitPublishApproval.mockResolvedValue({ state: { outcome: 'allowed' }, compliance: {} });
    mocks.createVideoPublish.mockResolvedValue({ id: 'vp-1' });
    mocks.resolveAudienceJurisdiction.mockResolvedValue('US');
    mocks.decidePublishCompliance.mockReturnValue({
      mayPublish: true,
      description: 'desc',
      detail: 'ok',
      vertical: 'general',
      affiliateDisclosureEmitted: false,
      financialDisclaimerEmitted: false,
    });
    mocks.getDistributionPlan.mockResolvedValue({ id: 'plan-1', asset_id: 'https://cdn.example.com/v1.mp4', metadata: '{}' });
    mocks.getDistributionPosts.mockResolvedValue([{ id: 'post-1', platform: 'youtube' }]);
    mocks.reconcileStuckPublishingJobs.mockResolvedValue(undefined);
    mocks.inngestSend.mockResolvedValue({ ids: ['evt-1'] });
    mockDbRows = [];
  });

  it('blocks all 5 bypass paths with zero provider operations when quiescence is active or unknown', async () => {
    const uploadVideoSpy = vi.fn();
    mocks.getAdapter.mockReturnValue({ uploadVideo: uploadVideoSpy });

    for (const mode of ['active', 'unknown'] as const) {
      if (mode === 'active') {
        mocks.getPlatformConfigStrict.mockResolvedValue('true');
      } else {
        mocks.getPlatformConfigStrict.mockRejectedValue(new Error('D1 read timeout'));
      }

      // 1. social-direct-publish-job
      const directRes = await processSocialDirectPublishJob({
        event: {
          data: {
            jobId: 'dj-1',
            userId: 'user-1',
            tenantId: 'tenant-1',
            platform: 'youtube',
            channelId: 'ch-1',
            videoUrl: 'https://cdn.example.com/v1.mp4',
            title: 'Test',
          },
        },
        step: mockStep,
      });
      expect(directRes.status).toBe('DEFERRED_QUIESCENCE');
      expect(mocks.executePlatformUploadAdapter).not.toHaveBeenCalled();

      // 2. video-publisher
      const vpRes = await publishVideo(
        {
          videoId: 'vid-1',
          videoUrl: 'https://cdn.example.com/v1.mp4',
          platform: 'youtube',
          title: 'Test',
          description: 'Desc',
        },
        'user-1',
      );
      expect(vpRes.success).toBe(false);
      if (!vpRes.success) {
        expect(vpRes.deferred).toBe(true);
      }
      expect(uploadVideoSpy).not.toHaveBeenCalled();

      // 3. campaign distribution-gateway
      const distRes = await runDistribution({
        campaignId: 'camp-1',
        userId: 'user-1',
        videoUrl: 'https://cdn.example.com/v1.mp4',
        thumbnailUrl: '',
        title: 'Test',
        audience: 'general',
        tier: 'STARTER' as never,
        affiliateOffer: null,
      });
      expect(distRes.allSucceeded).toBe(false);
      expect(distRes.compliance.published).toBe(false);

      // 4. distribution-fanout
      const fanoutHandler = distributionFanout as unknown as (args: {
        event: { data: { planId: string; workspaceId: string } };
        step: typeof mockStep;
      }) => Promise<{ dispatched: number; deferred: number }>;
      const fanoutRes = await fanoutHandler({
        event: { data: { planId: 'plan-1', workspaceId: 'ws-1' } },
        step: mockStep,
      });
      expect(fanoutRes.dispatched).toBe(0);
      expect(fanoutRes.deferred).toBe(1);
      expect(mocks.executePublish).not.toHaveBeenCalled();

      // 5. fleet-stagger-publish-job
      const fleetHandler = fleetStaggerPublishJob as unknown as (args: {
        event: {
          data: {
            deploymentId: string;
            targetAccountIds: string[];
            hookAngles: string[];
            staggerMinutes: number;
          };
        };
        step: typeof mockStep;
      }) => Promise<{ deferred?: boolean; totalScheduled: number }>;
      const fleetRes = await fleetHandler({
        event: {
          data: {
            deploymentId: 'dep-1',
            targetAccountIds: ['acc-1'],
            hookAngles: ['h1'],
            staggerMinutes: 10,
          },
        },
        step: mockStep,
      });
      expect(fleetRes.deferred).toBe(true);
      expect(fleetRes.totalScheduled).toBe(0);
    }
  });

  it('releases claimed job atomically via claim-token CAS and advances durable generation for resume within 24h', async () => {
    let row = {
      id: 'job-cas-1',
      tenant_id: 'tenant-1',
      video_id: 'vid-1',
      channel_id: 'ch-1',
      provider: 'youtube',
      status: 'uploading',
      caption: 'Hello',
      privacy_status: 'private',
      scheduled_at: 1000,
      retry_count: 0,
      dispatch_generation: 0,
      claim_token: 'tok-A',
      claimed_at: 1000,
      external_post_id: null as string | null,
      reconciliation_state: null as string | null,
      updated_at: 1000,
    };

    const rawDb = {
      prepare: (sql: string) => ({
        bind: (...args: unknown[]) => ({
          run: async () => {
            if (
              sql.includes("SET status = 'scheduled'") &&
              row.id === args[0] &&
              row.claim_token === args[1] &&
              (row.status === 'uploading' || row.status === 'processing') &&
              row.external_post_id === null &&
              row.reconciliation_state === null
            ) {
              row = {
                ...row,
                status: 'scheduled',
                claim_token: null as unknown as string,
                claimed_at: null as unknown as number,
                dispatch_generation: ((row as { dispatch_generation?: number }).dispatch_generation ?? 0) + 1,
              };
              return { meta: { changes: 1 } };
            }
            return { meta: { changes: 0 } };
          },
        }),
      }),
    };

    const dbWrapper = {
      unwrap: () => rawDb,
      from: () => ({
        select: () => ({
          eq: () => ({
            single: async () => ({ data: row }),
          }),
        }),
      }),
    };

    // Initial scheduler tick at generation 0
    mocks.getPlatformConfigStrict.mockResolvedValue('false');
    mockDbRows = [{ ...row, status: 'scheduled' }];
    await runSchedulerCron({ nowSec: 1000 });
    const firstEventId = (mocks.inngestSend.mock.calls[0]?.[0] as { id: string }).id;
    expect(firstEventId).toBe('publish-job-cas-1-due-r0-g0-init');

    // Repeated scheduler tick before claim emits identical ID (preserves deduplication)
    await runSchedulerCron({ nowSec: 1005 });
    const repeatedEventId = (mocks.inngestSend.mock.calls[1]?.[0] as { id: string }).id;
    expect(repeatedEventId).toBe(firstEventId);

    // Pause activates -> pre-dispatch guard releases claim atomically and bumps dispatch_generation without mutating scheduled_at
    mocks.getPlatformConfigStrict.mockResolvedValue('true');
    const guardOutcome = await revalidateBeforeProviderDispatch({
      db: dbWrapper as never,
      jobId: 'job-cas-1',
      tenantId: 'tenant-1',
      approvedVideoUrl: 'https://cdn.example.com/v1.mp4',
      executionToken: 'tok-A',
      nowSec: 1000,
    });
    expect(guardOutcome).toEqual({ kind: 'deferred', reason: 'PUBLISHING_QUIESCENCE_ACTIVE' });
    expect(row.status).toBe('scheduled');
    expect(row.claim_token).toBeNull();
    expect(row.retry_count).toBe(0);
    expect(row.scheduled_at).toBe(1000);
    expect((row as { dispatch_generation?: number }).dispatch_generation).toBe(1);

    // Pause lifted within 24h -> scheduler emits NEW generation event ID
    mocks.getPlatformConfigStrict.mockResolvedValue('false');
    mockDbRows = [row];
    await runSchedulerCron({ nowSec: 1010 });
    const resumedEventId = (mocks.inngestSend.mock.calls[2]?.[0] as { id: string }).id;
    expect(resumedEventId).toBe('publish-job-cas-1-due-r0-g1-init');
    expect(resumedEventId).not.toBe(firstEventId);
  });
});
