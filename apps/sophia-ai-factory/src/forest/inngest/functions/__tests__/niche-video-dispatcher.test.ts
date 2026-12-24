/**
 * Niche Video Dispatcher Vitest Suite — runtime boundary.
 *
 * Proves the canonical render-queue producer: rejected CEX jurisdictions,
 * unverified offers staged as drafts, side-effect gate (tenant/approval/halt),
 * fail-closed voiceover, and the invariant that a manifest is NOT media.
 *
 * @module forest/inngest/functions/__tests__/niche-video-dispatcher.test
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { getRouteStats, reset as resetTelemetryMetrics } from '@/seed/observability/telemetry/metrics';
import { logger } from '@/seed/utils/logger-utility';
import { STOP_LOSS_D1_FAIL_OPEN_METRIC } from '../niche-video-dispatcher';
import type { NicheVideoCampaignPlan } from '@/tree/video/blueprints/niche-video-service';
import type { SynthesizedCampaignScript } from '@/tree/video/render/niche-script-synthesizer';
import type { NicheRenderManifest } from '@/tree/video/render/niche-render-composer';

type StepRunFn = <T>(name: string, fn: () => Promise<T>) => Promise<T>;
type EventData = {
  userId: string;
  tenantId?: string;
  offerId?: string;
  termsVerified?: boolean;
  approvalHash?: string;
  approvalId?: string;
  maxRenderCostCents?: number;
  idempotencyKey?: string;
  niche: 'saas_global' | 'crypto_global';
  blueprintId: string;
  productName: string;
  productUrl: string;
  targetAudience?: string;
  jurisdiction?: string;
  affiliateCode?: string;
  subId?: string | null;
  vanityCoupon?: string | null;
  locale?: 'en' | 'vi';
  commissionUsd?: number;
  estimatedVideoCostUsd?: number;
  channelIntent?: 'SEARCH_HIGH_INTENT' | 'PROBLEM_AWARE' | 'FEED_COLD_FYP';
  funnelFriction?: 'LOW' | 'HIGH';
  renderTier?: 'TIER_1_FREE' | 'TIER_2_HEYGEN';
  isMockOffer?: boolean;
  hasByokCap?: boolean;
};
type InngestHandler = (ctx: {
  event: { data: EventData };
  step: { run: StepRunFn };
}) => Promise<{
  status?: string;
  state?: string;
  reason?: string;
  detail?: string;
  mieuToan?: {
    verdict: string;
    score: number;
    breakdown: { phap: number };
    vetoReasons: readonly string[];
    maxAllowedTier: string;
  };
  error?: unknown;
  planId?: string;
  summary?: Record<string, unknown>;
  plan?: NicheVideoCampaignPlan;
  script?: SynthesizedCampaignScript;
  manifest?: NicheRenderManifest;
  manifestIsMedia?: boolean;
  mediaReady?: boolean;
  artifactId?: string | null;
  nextAction?: string;
  approvalPayloadHash?: string;
}>;

vi.mock('@/seed/inngest/client', () => ({
  inngest: {
    createFunction: (
      _config: unknown,
      _trigger: unknown,
      handler: InngestHandler,
    ) => ({ id: 'niche-video-dispatcher', _handler: handler }),
  },
}));

vi.mock('@/seed/utils/logger-utility', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));

vi.mock('@/seed/security/approval-payload-hash', () => ({
  computeApprovalPayloadHash: vi.fn(async () => 'hash-v1'),
}));

vi.mock('@/seed/db/client', () => ({
  getD1: vi.fn(async () => null),
  createServerClient: vi.fn(),
}));

vi.mock('@/tree/affiliate/kill-switch/kill-switch-store', () => ({
  isAffiliateKillSwitchActive: vi.fn(async () => false),
  getAffiliateKillSwitchState: vi.fn(async () => ({ active: false, known: true })),
}));

vi.mock('@/tree/affiliate/approval/campaign-approval-repo', () => ({
  createCampaignApproval: vi.fn(async () => ({ ok: true, value: { id: 'app_1' } })),
  verifyAndEnforceCampaignApprovalD1: vi.fn(async () => ({ ok: true, value: { verifiedHash: 'hash-v1' } })),
  markApprovalExecuted: vi.fn(async () => ({ ok: true, value: { id: 'app_1', status: 'executed' } })),
}));

vi.mock('@/tree/video/render', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/tree/video/render')>();
  return {
    ...actual,
    generateNicheCampaignVoiceover: vi.fn(async () => ({
      success: true,
      provider: 'elevenlabs' as const,
      audioUrl: 'https://fixtures.local/audio.mp3',
      durationSec: 12,
    })),
  };
});

import { nicheVideoDispatcher } from '../niche-video-dispatcher';
import { generateNicheCampaignVoiceover } from '@/tree/video/render';
import { getAffiliateKillSwitchState } from '@/tree/affiliate/kill-switch/kill-switch-store';
import { computeApprovalPayloadHash } from '@/seed/security/approval-payload-hash';
import { getD1 } from '@/seed/db/client';
import { createFakeD1 } from '@/seed/testing/fake-d1-sqlite';
import { beginExecutionRun, getExecutionRun } from '@/tree/affiliate/execution';

function getHandler(): InngestHandler {
  return (nicheVideoDispatcher as unknown as { _handler: InngestHandler })._handler;
}

const mockStep = {
  run: (async <T>(_name: string, fn: () => Promise<T>): Promise<T> => await fn()) as StepRunFn,
  sendEvent: (async () => ({ ids: ['evt_test_1'] })) as (
    _name: string,
    _event: unknown,
  ) => Promise<{ ids: string[] }>,
};

function saasEvent(overrides: Partial<EventData> = {}): { data: EventData } {
  return {
    data: {
      userId: 'usr_agency_2',
      tenantId: 'ws_a',
      offerId: 'offer_1',
      termsVerified: true,
      approvalId: 'app_1',
      approvalHash: 'hash-v1',
      maxRenderCostCents: 250,
      commissionUsd: 40,
      estimatedVideoCostUsd: 2.5,
      channelIntent: 'SEARCH_HIGH_INTENT',
      idempotencyKey: 'ws_a:plan_1',
      niche: 'saas_global' as const,
      blueprintId: 'saas_problem_agitation_solution',
      productName: 'FlowCraft AI',
      productUrl: 'https://grsm.io/flowcraft',
      jurisdiction: 'GLOBAL',
      affiliateCode: 'SOPHIA_VIP',
      subId: 'yt_short_10',
      vanityCoupon: 'SAVE30',
      locale: 'en' as const,
      ...overrides,
    },
  };
}

describe('nicheVideoDispatcher Inngest Function (canonical render queue)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    const defaultDb = createFakeD1([
      `CREATE TABLE affiliate_execution_runs (
        id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, campaign_id TEXT NOT NULL,
        offer_id TEXT, approval_id TEXT, idempotency_key TEXT NOT NULL,
        state TEXT NOT NULL DEFAULT 'approval_pending', locale TEXT NOT NULL DEFAULT 'en',
        market TEXT, artifact_id TEXT, channel_id TEXT,
        reserved_cost_cents INTEGER NOT NULL DEFAULT 0, actual_cost_cents INTEGER,
        failure_reason TEXT, provider_job_id TEXT, render_attempts INTEGER NOT NULL DEFAULT 0,
        created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL
      );`,
      `CREATE UNIQUE INDEX idx_runs_idem ON affiliate_execution_runs(tenant_id, idempotency_key);`,
    ]) as unknown as D1Database;
    vi.mocked(getD1).mockResolvedValue(defaultDb);
    vi.mocked(getAffiliateKillSwitchState).mockResolvedValue({ active: false, known: true });
    vi.mocked(generateNicheCampaignVoiceover).mockResolvedValue({
      success: true,
      provider: 'elevenlabs',
      audioUrl: 'https://fixtures.local/audio.mp3',
      durationSec: 12,
    });
  });

  it('rejects a banned CEX jurisdiction before any side effect', async () => {
    const result = await getHandler()({
      event: {
        data: {
          userId: 'usr_agency_1',
          niche: 'crypto_global',
          blueprintId: 'crypto_fee_discount_signup_bonus',
          productName: 'Bybit',
          productUrl: 'https://bybit.com/register',
          jurisdiction: 'VN',
        },
      },
      step: mockStep,
    });

    expect(result.status).toBe('REJECTED');
    expect(result.state).toBe('blocked');
    expect(result.error).toMatchObject({ code: 'VIETNAM_PROMOTIONAL_BAN' });
    expect(generateNicheCampaignVoiceover).not.toHaveBeenCalled();
  });

  it('stages a campaign without approvalId as DRAFT_PENDING_CEO_APPROVAL ($0.00) even when termsVerified=true and compliance.isAllowed=true (D1)', async () => {
    const withoutApprovalId = await getHandler()({
      event: saasEvent({ approvalId: undefined, termsVerified: true }),
      step: mockStep,
    });
    expect(withoutApprovalId.status).toBe('DRAFT_PENDING_CEO_APPROVAL');
    expect(withoutApprovalId.state).toBe('approval_pending');
    expect(withoutApprovalId.mediaReady).toBe(false);
    expect(generateNicheCampaignVoiceover).not.toHaveBeenCalled();
  });

  it('stages an unverified offer / unknown jurisdiction as a draft without spending', async () => {
    const unknown = await getHandler()({ event: saasEvent({ termsVerified: false }), step: mockStep });
    expect(unknown.status).toBe('DRAFT_PENDING_CEO_APPROVAL');
    expect(unknown.state).toBe('approval_pending');
    expect(unknown.mediaReady).toBe(false);
    expect(generateNicheCampaignVoiceover).not.toHaveBeenCalled();

    const unknownJurisdiction = await getHandler()({
      event: {
        data: {
          userId: 'usr_x', tenantId: 'ws_a', niche: 'crypto_global',
          blueprintId: 'crypto_fee_discount_signup_bonus', productName: 'Bybit',
          productUrl: 'https://bybit.com/register', jurisdiction: 'GLOBAL',
          termsVerified: true,
        },
      },
      step: mockStep,
    });
    // Either rejected or staged as a draft is correct; spending is not.
    expect(['REJECTED', 'DRAFT_PENDING_CEO_APPROVAL']).toContain(unknownJurisdiction.status);
    expect(generateNicheCampaignVoiceover).not.toHaveBeenCalled();
  });

  it('blocks when no server-resolved tenant is present', async () => {
    const result = await getHandler()({ event: saasEvent({ tenantId: undefined }), step: mockStep });
    expect(result.status).toBe('BLOCKED');
    expect(result.reason).toBe('TENANT_REQUIRED');
    expect(generateNicheCampaignVoiceover).not.toHaveBeenCalled();
  });

  it('blocks when the approved payload hash changed after approval', async () => {
    const { verifyAndEnforceCampaignApprovalD1 } = await import(
      '@/tree/affiliate/approval/campaign-approval-repo'
    );
    vi.mocked(verifyAndEnforceCampaignApprovalD1).mockResolvedValueOnce({
      ok: false,
      error: {
        code: 'APPROVAL_INVALIDATED_BY_MUTATION',
        message: 'Payload hash mismatch',
        nextStatus: 'invalidated_by_mutation',
        computedHash: 'hash-v1',
      },
    });
    const result = await getHandler()({ event: saasEvent({ approvalHash: 'hash-v2' }), step: mockStep });
    expect(result.status).toBe('BLOCKED');
    expect(result.reason).toBe('APPROVAL_INVALIDATED_BY_MUTATION');
    expect(generateNicheCampaignVoiceover).not.toHaveBeenCalled();
  });

  it('blocks when the kill switch is active (re-checked at the side-effect boundary)', async () => {
    vi.mocked(getAffiliateKillSwitchState).mockResolvedValue({ active: true, known: true });
    const result = await getHandler()({ event: saasEvent(), step: mockStep });
    expect(result.status).toBe('BLOCKED');
    expect(result.reason).toBe('KILL_SWITCH_ACTIVE');
    expect(generateNicheCampaignVoiceover).not.toHaveBeenCalled();
  });

  it('fails closed when TTS fails — no manifest is emitted', async () => {
    vi.mocked(generateNicheCampaignVoiceover).mockResolvedValue({
      success: false,
      provider: 'mock',
      error: 'ElevenLabs BYOK missing',
    });
    const result = await getHandler()({ event: saasEvent(), step: mockStep });
    expect(result.status).toBe('FAILED');
    expect(result.state).toBe('failed');
    expect(result.reason).toBe('PROVIDER_UNAVAILABLE');
    expect(result.manifest).toBeUndefined();
    expect(result.mediaReady).toBe(false);
  });

  it('queues a compliant SaaS campaign as a manifest only — never RENDER_READY/media', async () => {
    const result = await getHandler()({ event: saasEvent(), step: mockStep });

    expect(result.status).toBe('RENDER_QUEUED');
    expect(result.state).toBe('render_queued');
    expect(result.mediaReady).toBe(false);
    expect(result.manifestIsMedia).toBe(false);
    expect(result.artifactId).toBeNull();
    expect(result.nextAction).toBe('render_worker');
    expect(result.plan?.planId).toMatch(/^nvp_[a-f0-9]{16}$/);
    expect(result.summary?.planId).toMatch(/^nvp_[a-f0-9]{16}$/);
    expect(result.script?.scenes.length).toBe(5);
    expect(result.manifest?.resolution).toEqual({ width: 1080, height: 1920 });
    expect(result.manifest?.ffmpegFilter).toContain('Disclosure: Partner Link');
  });

  it('queues a compliant CEX campaign with the regulatory overlay spec', async () => {
    const result = await getHandler()({
      event: {
        data: {
          userId: 'usr_agency_3', tenantId: 'ws_a', offerId: 'offer_cex',
          termsVerified: true, approvalId: 'app_1', approvalHash: 'hash-v1',
          maxRenderCostCents: 250, commissionUsd: 40, estimatedVideoCostUsd: 2.5,
          channelIntent: 'SEARCH_HIGH_INTENT',
          niche: 'crypto_global', blueprintId: 'crypto_fee_discount_signup_bonus',
          productName: 'Binance', productUrl: 'https://accounts.binance.com/register',
          jurisdiction: 'US', affiliateCode: 'BINANCE20', locale: 'en',
        },
      },
      step: mockStep,
    });

    expect(result.status).toBe('RENDER_QUEUED');
    expect(result.plan?.overlaySpec).toBeDefined();
    expect(result.manifest?.audio.backgroundMusicDuckingDb).toBe(-18);
    expect(result.manifest?.ffmpegFilter).toContain('drawtext');
    expect(result.mediaReady).toBe(false);
  });

  it('defaults maxRenderCostCents to 1000 ($10.00 per video) when omitted', async () => {
    await getHandler()({ event: saasEvent({ maxRenderCostCents: undefined }), step: mockStep });
    expect(computeApprovalPayloadHash).toHaveBeenCalledWith(
      expect.objectContaining({ maxRenderCostCents: 1000 }),
    );
  });

  it('blocks before calling paid voiceover TTS when cumulative $1,000 vertical budget is exhausted', async () => {
    const db = createFakeD1([
      `CREATE TABLE affiliate_execution_runs (
        id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, campaign_id TEXT NOT NULL,
        offer_id TEXT, approval_id TEXT, idempotency_key TEXT NOT NULL,
        state TEXT NOT NULL DEFAULT 'approval_pending', locale TEXT NOT NULL DEFAULT 'en',
        market TEXT, artifact_id TEXT, channel_id TEXT,
        reserved_cost_cents INTEGER NOT NULL DEFAULT 0, actual_cost_cents INTEGER,
        failure_reason TEXT, provider_job_id TEXT, render_attempts INTEGER NOT NULL DEFAULT 0,
        created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL
      );`,
      `CREATE UNIQUE INDEX idx_runs_idem ON affiliate_execution_runs(tenant_id, idempotency_key);`,
    ]) as unknown as D1Database;
    vi.mocked(getD1).mockResolvedValue(db);

    await beginExecutionRun(db, {
      tenantId: 'ws_a',
      campaignId: 'camp_existing',
      idempotencyKey: 'ws_a:existing',
      niche: 'saas_global',
      reservedCostCents: 99_900,
    });

    const result = await getHandler()({
      event: saasEvent({ idempotencyKey: 'ws_a:overflow_run' }),
      step: mockStep,
    });

    expect(result.status).toBe('BLOCKED');
    expect(result.reason).toBe('BUDGET_EXCEEDED');
    expect(generateNicheCampaignVoiceover).not.toHaveBeenCalled();
  });

  it('releases the pre-submit execution run reservation to failed if voiceover fails after reservation', async () => {
    const db = createFakeD1([
      `CREATE TABLE affiliate_execution_runs (
        id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, campaign_id TEXT NOT NULL,
        offer_id TEXT, approval_id TEXT, idempotency_key TEXT NOT NULL,
        state TEXT NOT NULL DEFAULT 'approval_pending', locale TEXT NOT NULL DEFAULT 'en',
        market TEXT, artifact_id TEXT, channel_id TEXT,
        reserved_cost_cents INTEGER NOT NULL DEFAULT 0, actual_cost_cents INTEGER,
        failure_reason TEXT, provider_job_id TEXT, render_attempts INTEGER NOT NULL DEFAULT 0,
        created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL
      );`,
      `CREATE UNIQUE INDEX idx_runs_idem ON affiliate_execution_runs(tenant_id, idempotency_key);`,
    ]) as unknown as D1Database;
    vi.mocked(getD1).mockResolvedValue(db);
    vi.mocked(generateNicheCampaignVoiceover).mockResolvedValue({
      success: false,
      provider: 'mock',
      error: 'ElevenLabs quota exceeded',
    });

    const result = await getHandler()({
      event: saasEvent({ idempotencyKey: 'ws_a:tts_fail_1' }),
      step: mockStep,
    });

    expect(result.status).toBe('FAILED');
    const row = await db
      .prepare(`SELECT id, state FROM affiliate_execution_runs WHERE tenant_id = 'ws_a' AND idempotency_key = 'ws_a:tts_fail_1'`)
      .first<{ id: string; state: string }>();
    expect(row?.state).toBe('failed');
    if (row) {
      const checkRun = await getExecutionRun(db, 'ws_a', row.id);
      expect(checkRun?.failureReason).toContain('PROVIDER_UNAVAILABLE');
    }
  });

  it('fails closed with DB_UNAVAILABLE before calling TTS when getD1() returns null', async () => {
    vi.mocked(getD1).mockResolvedValue(null);

    const result = await getHandler()({
      event: saasEvent({ idempotencyKey: 'ws_a:no_db' }),
      step: mockStep,
    });

    expect(result.status).toBe('BLOCKED');
    expect(result.state).toBe('blocked');
    expect(result.reason).toBe('DB_UNAVAILABLE');
    expect(generateNicheCampaignVoiceover).not.toHaveBeenCalled();
  });

  it('fails closed with RESERVATION_FAILED before calling TTS when D1 reservation throws or mismatches idempotency key', async () => {
    const db = (await getD1())!;
    await beginExecutionRun(db, {
      tenantId: 'ws_a',
      campaignId: 'camp_other_campaign',
      idempotencyKey: 'ws_a:collision_key',
      niche: 'saas_global',
      reservedCostCents: 250,
    });

    const result = await getHandler()({
      event: saasEvent({ idempotencyKey: 'ws_a:collision_key' }),
      step: mockStep,
    });

    expect(result.status).toBe('BLOCKED');
    expect(result.state).toBe('blocked');
    expect(result.reason).toBe('RESERVATION_FAILED');
    expect(result.detail).toBe('IDEMPOTENCY_KEY_CAMPAIGN_MISMATCH');
    expect(generateNicheCampaignVoiceover).not.toHaveBeenCalled();
  });

  it('skips generateNicheCampaignVoiceover on idempotent replay when the run already advanced past approval_pending', async () => {
    const first = await getHandler()({
      event: saasEvent({ idempotencyKey: 'ws_a:replay_key' }),
      step: mockStep,
    });
    expect(first.status).toBe('RENDER_QUEUED');
    expect(generateNicheCampaignVoiceover).toHaveBeenCalledTimes(1);

    vi.mocked(generateNicheCampaignVoiceover).mockClear();

    const replay = await getHandler()({
      event: saasEvent({ idempotencyKey: 'ws_a:replay_key' }),
      step: mockStep,
    });
    expect(replay.status).toBe('RUN_ALREADY_ADVANCED');
    expect(replay.state).toBe('render_queued');
    expect(generateNicheCampaignVoiceover).not.toHaveBeenCalled();
  });

  it('transitions run to blocked (UNCERTAIN_OUTCOME) and keeps reservation locked when TTS times out after dispatch', async () => {
    const db = (await getD1())!;
    vi.mocked(generateNicheCampaignVoiceover).mockResolvedValue({
      success: false,
      provider: 'mock',
      error: 'PROVIDER_TIMEOUT: Request timed out after 15000ms',
      errorCode: 'PROVIDER_TIMEOUT',
      providerRequestDispatched: true,
      outcomeUncertain: true,
    });

    const result = await getHandler()({
      event: saasEvent({ idempotencyKey: 'ws_a:tts_uncertain_1' }),
      step: mockStep,
    });

    expect(result.status).toBe('BLOCKED');
    expect(result.state).toBe('blocked');
    expect(result.reason).toBe('UNCERTAIN_OUTCOME');

    const row = await db
      .prepare(`SELECT id, state, reserved_cost_cents FROM affiliate_execution_runs WHERE tenant_id = 'ws_a' AND idempotency_key = 'ws_a:tts_uncertain_1'`)
      .first<{ id: string; state: string; reserved_cost_cents: number }>();
    expect(row?.state).toBe('blocked');
    expect(row?.reserved_cost_cents).toBe(250);
  });

  it('blocks with MIEU_TOAN_ROI_VETO before TTS when offer economics fail Miếu Toán gate (V_BE > 5000 or mock offer)', async () => {
    const lowRoi = await getHandler()({
      event: saasEvent({
        idempotencyKey: 'ws_a:mieu_toan_veto_1',
        commissionUsd: 0.3,
        estimatedVideoCostUsd: 2.5,
        channelIntent: 'FEED_COLD_FYP',
      }),
      step: mockStep,
    });
    expect(lowRoi.status).toBe('BLOCKED');
    expect(lowRoi.state).toBe('blocked');
    expect(lowRoi.reason).toBe('MIEU_TOAN_ROI_VETO');
    expect(generateNicheCampaignVoiceover).not.toHaveBeenCalled();

    const mockOffer = await getHandler()({
      event: saasEvent({
        idempotencyKey: 'ws_a:mieu_toan_mock_1',
        offerId: 'cb-mock-001',
        commissionUsd: 50,
        estimatedVideoCostUsd: 2.5,
        channelIntent: 'SEARCH_HIGH_INTENT',
      }),
      step: mockStep,
    });
    expect(mockOffer.status).toBe('BLOCKED');
    expect(mockOffer.reason).toBe('MIEU_TOAN_ROI_VETO');
    expect(generateNicheCampaignVoiceover).not.toHaveBeenCalled();
  });

  it('fails closed with MIEU_TOAN_PROBE_REQUIRED on TIER_2_HEYGEN when offer economics are missing', async () => {
    const missingEconomics = await getHandler()({
      event: saasEvent({
        idempotencyKey: 'ws_a:mieu_toan_missing_econ_1',
        commissionUsd: undefined,
        estimatedVideoCostUsd: undefined,
        maxRenderCostCents: undefined,
      }),
      step: mockStep,
    });
    expect(missingEconomics.status).toBe('BLOCKED');
    expect(missingEconomics.state).toBe('blocked');
    expect(missingEconomics.reason).toBe('MIEU_TOAN_PROBE_REQUIRED');
    expect(missingEconomics.mieuToan?.vetoReasons).toContain('MISSING_OFFER_ECONOMICS');
    expect(missingEconomics.mieuToan?.maxAllowedTier).toBe('TIER_1_FREE');
    expect(generateNicheCampaignVoiceover).not.toHaveBeenCalled();
  });

  it('allows TIER_1_FREE probe without offer economics while still vetoing mock offers', async () => {
    const tier1Probe = await getHandler()({
      event: saasEvent({
        idempotencyKey: 'ws_a:mieu_toan_tier1_no_econ_1',
        commissionUsd: undefined,
        estimatedVideoCostUsd: undefined,
        maxRenderCostCents: undefined,
        renderTier: 'TIER_1_FREE',
      }),
      step: mockStep,
    });
    expect(tier1Probe.status).toBe('RENDER_QUEUED');

    vi.mocked(generateNicheCampaignVoiceover).mockClear();
    const tier1Mock = await getHandler()({
      event: saasEvent({
        idempotencyKey: 'ws_a:mieu_toan_tier1_mock_1',
        offerId: 'cb-mock-001',
        commissionUsd: undefined,
        estimatedVideoCostUsd: undefined,
        maxRenderCostCents: undefined,
        renderTier: 'TIER_1_FREE',
      }),
      step: mockStep,
    });
    expect(tier1Mock.status).toBe('BLOCKED');
    expect(tier1Mock.reason).toBe('MIEU_TOAN_ROI_VETO');
    expect(tier1Mock.mieuToan?.vetoReasons).toContain('MOCK_OFFER_FORBIDDEN');
    expect(generateNicheCampaignVoiceover).not.toHaveBeenCalled();
  });

  it('allows render when Miếu Toán passes GREEN_GO and never allows untyped forceTier2Override bypass', async () => {
    const greenGo = await getHandler()({
      event: saasEvent({
        idempotencyKey: 'ws_a:mieu_toan_green_1',
        commissionUsd: 40,
        estimatedVideoCostUsd: 2.5,
        channelIntent: 'SEARCH_HIGH_INTENT',
      }),
      step: mockStep,
    });
    expect(greenGo.status).toBe('RENDER_QUEUED');

    vi.mocked(generateNicheCampaignVoiceover).mockClear();
    const injectedBypass = {
      ...saasEvent({
        idempotencyKey: 'ws_a:mieu_toan_no_bypass_1',
        commissionUsd: 0.3,
        estimatedVideoCostUsd: 2.5,
        channelIntent: 'FEED_COLD_FYP',
      }).data,
      forceTier2Override: true,
    } as EventData;
    const blocked = await getHandler()({
      event: { data: injectedBypass },
      step: mockStep,
    });
    expect(blocked.status).toBe('BLOCKED');
    expect(blocked.reason).toBe('MIEU_TOAN_ROI_VETO');
    expect(generateNicheCampaignVoiceover).not.toHaveBeenCalled();
  });

  it('computes hasByokCap from real budget cap instead of hardcoding true', async () => {
    const withoutCap = await getHandler()({
      event: saasEvent({
        idempotencyKey: 'ws_a:mieu_toan_no_cap_1',
        commissionUsd: 5,
        estimatedVideoCostUsd: 2.5,
        maxRenderCostCents: undefined,
        hasByokCap: undefined,
        channelIntent: 'PROBLEM_AWARE',
        funnelFriction: 'HIGH',
        renderTier: 'TIER_2_HEYGEN',
      }),
      step: mockStep,
    });
    expect(withoutCap.status).toBe('BLOCKED');
    expect(withoutCap.reason).toBe('MIEU_TOAN_PROBE_REQUIRED');
    expect(withoutCap.mieuToan?.breakdown.phap).toBe(0);

    const withCap = await getHandler()({
      event: saasEvent({
        idempotencyKey: 'ws_a:mieu_toan_with_cap_1',
        commissionUsd: 5,
        estimatedVideoCostUsd: 2.5,
        maxRenderCostCents: 250,
        channelIntent: 'PROBLEM_AWARE',
        funnelFriction: 'HIGH',
        renderTier: 'TIER_2_HEYGEN',
      }),
      step: mockStep,
    });
    expect(withCap.status).toBe('BLOCKED');
    expect(withCap.reason).toBe('MIEU_TOAN_PROBE_REQUIRED');
    expect(withCap.mieuToan?.breakdown.phap).toBe(10);
  });

  it('blocks YELLOW_PROBE_ONLY on TIER_2_HEYGEN with MIEU_TOAN_PROBE_REQUIRED and allows TIER_1_FREE', async () => {
    const blocked = await getHandler()({
      event: saasEvent({
        idempotencyKey: 'ws_a:mieu_toan_yellow_1',
        commissionUsd: 5,
        estimatedVideoCostUsd: 2.5,
        channelIntent: 'PROBLEM_AWARE',
        funnelFriction: 'HIGH',
        renderTier: 'TIER_2_HEYGEN',
      }),
      step: mockStep,
    });
    expect(blocked.status).toBe('BLOCKED');
    expect(blocked.reason).toBe('MIEU_TOAN_PROBE_REQUIRED');
    expect(generateNicheCampaignVoiceover).not.toHaveBeenCalled();

    const tier1Allowed = await getHandler()({
      event: saasEvent({
        idempotencyKey: 'ws_a:mieu_toan_yellow_tier1',
        commissionUsd: 5,
        estimatedVideoCostUsd: 2.5,
        channelIntent: 'PROBLEM_AWARE',
        funnelFriction: 'HIGH',
        renderTier: 'TIER_1_FREE',
      }),
      step: mockStep,
    });
    expect(tier1Allowed.status).toBe('RENDER_QUEUED');
  });

  it('emits structured warning log and telemetry counter when Cửu Biến stop-loss D1 lookup fails open', async () => {
    resetTelemetryMetrics();
    vi.mocked(logger.warn).mockClear();

    const baseDb = (await getD1())!;
    const wrappedDb = {
      prepare: vi.fn((sql: string) => {
        if (sql.includes('roi_records')) {
          return {
            bind: vi.fn(() => ({
              first: vi.fn().mockRejectedValue(new Error('D1 read timeout')),
            })),
          };
        }
        return baseDb.prepare(sql);
      }),
    };
    vi.mocked(getD1).mockResolvedValue(wrappedDb as unknown as D1Database);

    const res = await getHandler()({
      event: saasEvent({
        idempotencyKey: 'ws_a:stop_loss_d1_err_1',
        commissionUsd: 80,
        estimatedVideoCostUsd: 0.5,
        renderTier: 'TIER_2_HEYGEN',
      }),
      step: mockStep,
    });

    expect(res.status).toBe('RENDER_QUEUED');
    const stats = getRouteStats(STOP_LOSS_D1_FAIL_OPEN_METRIC);
    expect(stats?.count).toBeGreaterThanOrEqual(1);
    expect(stats?.errors).toBeGreaterThanOrEqual(1);
    expect(logger.warn).toHaveBeenCalledWith(
      'nicheVideoDispatcher: Cửu Biến stop-loss D1 fail-open triggered',
      expect.objectContaining({
        event: 'stop_loss_d1_fail_open',
        metric: STOP_LOSS_D1_FAIL_OPEN_METRIC,
        failOpen: true,
        phase: 'roi_lookup',
        error: 'D1 read timeout',
      }),
    );
  });

  it('splits contiguous hook-only A-Roll + B-Roll tracks with locked speakerGender and forceCloudAutoSubtitle in fal_3key_economy mode', async () => {
    vi.mocked(generateNicheCampaignVoiceover).mockClear();
    const baseEvent = saasEvent({
      idempotencyKey: 'ws_a:fal_3key_split_gender_lock',
      locale: 'vi',
      commissionUsd: 80,
      estimatedVideoCostUsd: 0.45,
      renderTier: 'TIER_2_HEYGEN',
    });
    const res = await getHandler()({
      event: {
        data: {
          ...baseEvent.data,
          renderMode: 'TIER_1_5_HYBRID_20_80',
          talkingHeadMode: 'fal_3key_economy',
        } as typeof baseEvent.data,
      },
      step: mockStep,
    });

    expect(res.status).toBe('RENDER_QUEUED');
    const calls = vi.mocked(generateNicheCampaignVoiceover).mock.calls;
    expect(calls).toHaveLength(2);
    expect(calls[0]?.[0]?.mabPreferredGender).toBe('female');
    expect(calls[1]?.[0]?.mabPreferredGender).toBe('female');
    expect(calls[0]?.[0]?.narrationText).not.toBe(calls[1]?.[0]?.narrationText);
  });
});
