/**
 * 3-Key Economy Mode (`fal_3key_economy`) End-to-End Routing & Validation Tests.
 *
 * Verifies:
 * 1. `validateAndBuildNichePlan` accepts `talkingHeadMode: 'fal_3key_economy'` + `enableMmaudioFoley: true`
 *    and rejects invalid `talkingHeadMode` values.
 * 2. `execution-render-worker` routes A-Roll directly to `runFalTalkingHeadARollFallback` via `FAL_KEY`
 *    when `dispatch_json.talkingHeadMode === 'fal_3key_economy'` — even if the workspace ALSO has a
 *    HeyGen key (e.g. expired trial) or 0 HeyGen key!
 * 3. `execution-render-worker` fails closed with `CREDENTIALS_MISSING` when `talkingHeadMode === 'fal_3key_economy'`
 *    and the user has no `fal-ai` BYOK key.
 *
 * @module forest/inngest/functions/__tests__/execution-render-3key-talking-head.test
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { computeApprovalPayloadHash } from '@/seed/security/approval-payload-hash';

const mocks = vi.hoisted(() => ({
  mockGetD1: vi.fn(),
  mockGetKillState: vi.fn(async () => ({ active: false, known: true })),
  mockGetHeyGenKey: vi.fn(
    async (): Promise<{ key: string; source: string } | null> => ({
      key: 'heygen_expired_trial_key',
      source: 'user',
    }),
  ),
  mockLookupUserApiKey: vi.fn(),
  mockGetPersonaById: vi.fn(async () => null),
  mockGetExecutionRun: vi.fn(),
  mockGetCampaignApprovalById: vi.fn(),
  mockTransitionRun: vi.fn(async () => ({
    ok: true as const,
    value: { campaignId: 'camp_1', channelId: null },
  })),
  mockRecordVerifiedArtifact: vi.fn(async () => ({
    ok: true as const,
    value: {
      state: 'rendered',
      artifactId: 'art_run_3key',
      campaignId: 'camp_1',
      actualCostCents: 35,
      reservedCostCents: 35,
      channelId: null,
    },
  })),
  mockRunFalTalkingHeadARollFallback: vi.fn(),
  mockResolveOrSynthesizePortraitUrl: vi.fn(async () => 'https://v3.fal.media/files/portrait.png'),
  mockSubmitFalComposeJob: vi.fn(async () => ({
    kind: 'completed' as const,
    outputVideoUrl: 'https://v3.fal.media/files/composed-3key.mp4',
  })),
  mockSubmitFalAutoSubtitleJob: vi.fn(async () => ({
    kind: 'degraded' as const,
    reason: 'SKIPPED_IN_TEST',
  })),
  mockVerifyExternalMediaUrlZeroCogs: vi.fn(async () => ({
    storageKey: 'https://v3.fal.media/files/composed-3key.mp4',
    byteSize: 204800,
    checksumSha256: 'abc123sha256',
  })),
  mockRecordROI: vi.fn(async () => undefined),
}));

vi.mock('@/seed/inngest/client', () => ({
  inngest: {
    createFunction: (_cfg: unknown, _trig: unknown, handler: unknown) => ({ _handler: handler }),
  },
}));

vi.mock('@/seed/utils/logger-utility', () => {
  const mockLogger = { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() };
  return { logger: mockLogger, createLogger: () => mockLogger };
});

vi.mock('@/seed/db/client', () => ({
  getD1: mocks.mockGetD1,
  createServerClient: vi.fn(),
}));

vi.mock('@/tree/affiliate/kill-switch/kill-switch-store', () => ({
  getAffiliateKillSwitchState: mocks.mockGetKillState,
}));

vi.mock('@/tree/credentials/get-provider-key', () => ({
  getHeyGenKey: mocks.mockGetHeyGenKey,
}));

vi.mock('@/tree/byok/user-api-key-store', () => ({
  lookupUserApiKey: mocks.mockLookupUserApiKey,
}));

vi.mock('@/tree/affiliate/approval/campaign-approval-repo', () => ({
  getCampaignApprovalById: mocks.mockGetCampaignApprovalById,
}));

vi.mock('@/tree/affiliate/execution', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/tree/affiliate/execution')>();
  return {
    ...actual,
    getExecutionRun: mocks.mockGetExecutionRun,
    transitionRun: mocks.mockTransitionRun,
    recordVerifiedArtifact: mocks.mockRecordVerifiedArtifact,
  };
});

vi.mock('@/tree/roi/tracker', () => ({
  recordROI: mocks.mockRecordROI,
}));

vi.mock('@/land/personas', () => ({
  getPersonaById: mocks.mockGetPersonaById,
}));

vi.mock('@/land/video/assembly/ffmpeg/serverless-ffmpeg-composer', () => ({
  COMMERCIAL_SMARTPHONE_FPS: 30,
  submitFalComposeJob: mocks.mockSubmitFalComposeJob,
  submitFalAutoSubtitleJob: mocks.mockSubmitFalAutoSubtitleJob,
  submitFalMergeVideosJob: vi.fn(),
  pollFalComposeStatusOnce: vi.fn(),
}));

vi.mock('@/land/video/storage/byok-media-staging', () => ({
  isOperatorR2FallbackEnabled: () => false,
  verifyExternalMediaUrlZeroCogs: mocks.mockVerifyExternalMediaUrlZeroCogs,
}));

vi.mock('../execution-render-fal-talking-head', () => ({
  runFalTalkingHeadARollFallback: mocks.mockRunFalTalkingHeadARollFallback,
  resolveOrSynthesizePortraitUrl: mocks.mockResolveOrSynthesizePortraitUrl,
}));

vi.mock('../execution-render-shotstack-finisher', () => ({
  tryRunShotstackCloudNleFinisher: vi.fn(async () => ({ ok: false as const })),
}));

import { validateAndBuildNichePlan } from '@/forest/actions/niche-video-action-helpers';
import { createExecutionRenderWorkerHandler } from '../execution-render-worker';

function makeFakeDb() {
  return {
    prepare: vi.fn(() => ({
      bind: vi.fn(() => ({
        first: vi.fn(async () => ({
          voiceover_r2_key: null,
          voiceover_audio_url: 'https://v3.fal.media/files/broll-vo.mp3',
          broll_r2_key: 'https://v3.fal.media/files/broll-ready.mp4',
          aroll_voiceover_r2_key: null,
          aroll_voiceover_audio_url: 'https://v3.fal.media/files/aroll-vo.mp3',
          render_mode: 'TIER_1_5_HYBRID_20_80',
        })),
        run: vi.fn(async () => ({ success: true })),
      })),
    })),
  } as unknown as D1Database;
}

async function setupApprovedRun(talkingHeadMode: 'fal_3key_economy' | 'auto_heygen') {
  const payload = {
    scriptBody: 'Stop wasting 10 hours a week on manual sprint triage.',
    affiliateTargetUrl: 'https://aff.mekongmind.com/api/track/lnk_1',
    jurisdiction: 'GLOBAL',
    disclosureText: '#ad',
    maxRenderCostCents: 250,
  };
  const hash = await computeApprovalPayloadHash(payload);

  mocks.mockGetD1.mockResolvedValue(makeFakeDb());
  mocks.mockGetExecutionRun.mockResolvedValue({
    id: 'run_3key',
    tenantId: 'tenant_1',
    campaignId: 'camp_1',
    approvalId: 'appr_1',
    state: 'render_queued',
    reservedCostCents: 35,
    actualCostCents: null,
    providerJobId: null,
    artifactId: null,
    channelId: null,
  });
  mocks.mockGetCampaignApprovalById.mockResolvedValue({
    id: 'appr_1',
    tenantId: 'tenant_1',
    campaignId: 'camp_1',
    status: 'approved',
    approvalPayloadHash: hash,
    payloadJson: JSON.stringify(payload),
    dispatchJson: JSON.stringify({
      userId: 'user_1',
      niche: 'saas_global',
      productName: 'Linear',
      renderMode: 'TIER_1_5_HYBRID_20_80',
      brollScreenR2Key: 'https://v3.fal.media/files/broll-ready.mp4',
      voiceoverAudioUrl: 'https://v3.fal.media/files/broll-vo.mp3',
      arollVoiceoverAudioUrl: 'https://v3.fal.media/files/aroll-vo.mp3',
      arollDurationSec: 10,
      brollDurationSec: 20,
      talkingHeadMode,
      enableMmaudioFoley: true,
      locale: 'en',
    }),
    expiresAtMs: Date.now() + 60_000,
  });
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe('validateAndBuildNichePlan talkingHeadMode & enableMmaudioFoley validation', () => {
  it('accepts fal_3key_economy and enableMmaudioFoley boolean', () => {
    const res = validateAndBuildNichePlan({
      niche: 'saas_global',
      blueprintId: 'saas_problem_agitation_solution',
      productName: 'FlowCraft AI',
      productUrl: 'https://grsm.io/flowcraft',
      affiliateCode: 'FLOW20',
      talkingHeadMode: 'fal_3key_economy',
      enableMmaudioFoley: true,
    });
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.input.talkingHeadMode).toBe('fal_3key_economy');
      expect(res.input.enableMmaudioFoley).toBe(true);
    }
  });

  it('rejects invalid talkingHeadMode values', () => {
    const res = validateAndBuildNichePlan({
      niche: 'saas_global',
      blueprintId: 'saas_problem_agitation_solution',
      productName: 'Linear',
      productUrl: 'https://linear.app',
      talkingHeadMode: 'invalid_mode' as never,
    });
    expect(res.ok).toBe(false);
  });
});

describe('execution-render-worker fal_3key_economy routing', () => {
  it('routes directly to runFalTalkingHeadARollFallback via FAL_KEY even when a HeyGen key is present', async () => {
    await setupApprovedRun('fal_3key_economy');
    mocks.mockLookupUserApiKey.mockImplementation(async (_owner: string, provider: string) => {
      if (provider === 'fal-ai') return { status: 'FOUND', key: 'fal_live_key_123' };
      return { status: 'FOUND', key: 'heygen_expired_trial_key' };
    });
    mocks.mockRunFalTalkingHeadARollFallback.mockResolvedValueOnce({
      kind: 'completed',
      mediaUrl: 'https://v3.fal.media/files/kling-aroll.mp4',
      durationSec: 10,
    });

    const adapter = {
      provider: 'heygen' as const,
      submit: vi.fn(),
      fetchStatus: vi.fn(),
      downloadBytes: vi.fn(),
    };
    const handler = createExecutionRenderWorkerHandler(adapter);
    const step = {
      run: async <T,>(_name: string, fn: () => Promise<T>) => fn(),
      sleep: vi.fn(async () => undefined),
    };

    const result = await handler({
      event: { data: { tenantId: 'tenant_1', runId: 'run_3key' } },
      step,
    });

    expect(result.status).toBe('RENDERED');
    expect(mocks.mockRunFalTalkingHeadARollFallback).toHaveBeenCalledTimes(1);
    expect(adapter.submit).not.toHaveBeenCalled();
    expect(mocks.mockGetHeyGenKey).not.toHaveBeenCalled();
  });

  it('fails closed with CREDENTIALS_MISSING when fal_3key_economy is selected but fal-ai key is absent', async () => {
    await setupApprovedRun('fal_3key_economy');
    mocks.mockLookupUserApiKey.mockResolvedValue({ status: 'NOT_CONFIGURED' });

    const adapter = {
      provider: 'heygen' as const,
      submit: vi.fn(),
      fetchStatus: vi.fn(),
      downloadBytes: vi.fn(),
    };
    const handler = createExecutionRenderWorkerHandler(adapter);
    const step = {
      run: async <T,>(_name: string, fn: () => Promise<T>) => fn(),
      sleep: vi.fn(async () => undefined),
    };

    const result = await handler({
      event: { data: { tenantId: 'tenant_1', runId: 'run_3key' } },
      step,
    });

    expect(result).toEqual({ status: 'FAILED', reason: 'CREDENTIALS_MISSING' });
    expect(mocks.mockRunFalTalkingHeadARollFallback).not.toHaveBeenCalled();
    expect(adapter.submit).not.toHaveBeenCalled();
  });

  it('fails closed with HYBRID_AROLL_AUDIO_REQUIRED when fal_3key_economy lacks A-Roll audio even if HeyGen key exists', async () => {
    await setupApprovedRun('fal_3key_economy');
    // Override D1 and approval to have no A-Roll voiceover audio
    mocks.mockGetD1.mockResolvedValue({
      prepare: vi.fn(() => ({
        bind: vi.fn(() => ({
          first: vi.fn(async () => ({
            voiceover_r2_key: null,
            voiceover_audio_url: 'https://v3.fal.media/files/broll-vo.mp3',
            broll_r2_key: 'https://v3.fal.media/files/broll-ready.mp4',
            aroll_voiceover_r2_key: null,
            aroll_voiceover_audio_url: null,
            render_mode: 'TIER_1_5_HYBRID_20_80',
          })),
          run: vi.fn(async () => ({ success: true })),
        })),
      })),
    } as unknown as D1Database);
    const prevApproval = await mocks.mockGetCampaignApprovalById.getMockImplementation?.();
    void prevApproval;
    const baseApproval = await mocks.mockGetCampaignApprovalById();
    const parsedDispatch = JSON.parse(baseApproval.dispatchJson) as Record<string, unknown>;
    delete parsedDispatch.arollVoiceoverAudioUrl;
    mocks.mockGetCampaignApprovalById.mockResolvedValue({
      ...baseApproval,
      dispatchJson: JSON.stringify(parsedDispatch),
    });

    const adapter = {
      provider: 'heygen' as const,
      submit: vi.fn(),
      fetchStatus: vi.fn(),
      downloadBytes: vi.fn(),
    };
    const handler = createExecutionRenderWorkerHandler(adapter);
    const step = {
      run: async <T,>(_name: string, fn: () => Promise<T>) => fn(),
      sleep: vi.fn(async () => undefined),
    };

    const result = await handler({
      event: { data: { tenantId: 'tenant_1', runId: 'run_3key' } },
      step,
    });

    expect(result).toEqual({ status: 'FAILED', reason: 'HYBRID_AROLL_AUDIO_REQUIRED' });
    expect(mocks.mockGetHeyGenKey).not.toHaveBeenCalled();
    expect(adapter.submit).not.toHaveBeenCalled();
  });
});
