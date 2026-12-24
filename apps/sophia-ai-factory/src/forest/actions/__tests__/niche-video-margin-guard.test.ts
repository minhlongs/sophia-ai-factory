/**
 * ROI-1 Pre-Dispatch Margin Guard, AbortSignal Propagation & Auto-Tier Probe Tests
 *
 * Verifies:
 * 1) RED_NO_GO offers short-circuit at $0.00 before ProofCard fetch or BYOK LLM.
 * 2) Dispatch timeout immediately aborts the in-flight LLM AbortSignal.
 * 3) Auto-Tier Margin Guard pins cold hooks to `standard_4beat` Probe Tier,
 *    unlocks `motion_pro_i2v` for proven winning hooks with sufficient budget,
 *    and always respects explicit caller `brollMode`.
 *
 * @module forest/actions/__tests__/niche-video-margin-guard.test
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as authSession from '@/seed/auth/better-auth-session';
import { clearOrgIdCache } from '@/seed/auth/resolve-org-id';
import * as dbClient from '@/seed/db/client';
import { inngest } from '@/seed/inngest/client';
import { createFakeD1 } from '@/seed/testing/fake-d1-sqlite';
import { createNicheVideoCampaignPlan } from '@/tree/video/blueprints/niche-video-service';
import {
  computeDealCapitalLadderAdvice,
  evaluatePreDispatchMieuToanGuard,
  resolveAutoTierBrollMode,
} from '../niche-video-margin-guard';
import { createNicheVideoCampaignSchema } from '../niche-video-action-helpers';

const mockExtractProofCard = vi.fn();
const mockSynthesizeLlm = vi.fn();
const mockResolveHookDirective = vi.fn();

vi.mock('@/seed/auth/better-auth-session');
vi.mock('@/seed/db/client', () => ({
  getD1: vi.fn(),
  createServerClient: vi.fn(() => ({})),
}));
vi.mock('@/seed/inngest/client', () => ({
  inngest: {
    send: vi.fn().mockResolvedValue({ ids: ['evt_margin_guard_1'] }),
  },
}));
vi.mock('@/land/factory/url-to-revenue/saas-proof-card-cache', () => ({
  getCachedOrExtractSaasProofCard: (...args: unknown[]) => mockExtractProofCard(...args),
}));
vi.mock('@/tree/video/ugc-authenticity', () => ({
  synthesizeHumanUgcScriptWithByokLlm: (...args: unknown[]) => mockSynthesizeLlm(...args),
}));
vi.mock('@/tree/strategy/persona-hook-selector', () => ({
  resolvePersonaHookDirectiveForCampaign: (...args: unknown[]) =>
    mockResolveHookDirective(...args),
}));

import {
  dispatchNicheVideoCampaignCore,
  synthesizeLockedScriptBestEffort,
} from '../niche-video-dispatch-core';

describe('niche-video-margin-guard pure helpers', () => {
  it('skips pre-dispatch Miếu Toán when commission economics are not provided', () => {
    const res = evaluatePreDispatchMieuToanGuard({
      estimatedVideoCostUsd: 2.5,
      channelIntent: 'PROBLEM_AWARE',
      hasByokCap: true,
    });
    expect(res).toEqual({ ok: true, skipped: true });
  });

  it('blocks RED_NO_GO offers with MIEU_TOAN_RED_NO_GO when V_BE exceeds 5000 or offer is mock', () => {
    const lowRoi = evaluatePreDispatchMieuToanGuard({
      offerId: 'offer_low_roi',
      commissionUsd: 0.5,
      estimatedVideoCostUsd: 2.5,
      channelIntent: 'FEED_COLD_FYP',
      hasByokCap: true,
    });
    expect(lowRoi.ok).toBe(false);
    if (!lowRoi.ok) {
      expect(lowRoi.code).toBe('MIEU_TOAN_RED_NO_GO');
      expect(lowRoi.error).toContain('RENDER BLOCKED');
    }

    const mockOffer = evaluatePreDispatchMieuToanGuard({
      offerId: 'offer_mock_123',
      commissionUsd: 50,
      estimatedVideoCostUsd: 0.45,
      channelIntent: 'SEARCH_HIGH_INTENT',
      hasByokCap: true,
    });
    expect(mockOffer.ok).toBe(false);
    if (!mockOffer.ok) {
      expect(mockOffer.code).toBe('MIEU_TOAN_RED_NO_GO');
    }

    // Mock offer WITHOUT commission must still be blocked at $0.00
    const mockOfferNoCommission = evaluatePreDispatchMieuToanGuard({
      offerId: 'offer_mock_no_comm',
      estimatedVideoCostUsd: 2.5,
      channelIntent: 'SEARCH_HIGH_INTENT',
      hasByokCap: true,
    });
    expect(mockOfferNoCommission.ok).toBe(false);
    if (!mockOfferNoCommission.ok) {
      expect(mockOfferNoCommission.code).toBe('MIEU_TOAN_RED_NO_GO');
    }

    // Zero, negative, and NaN commission fail closed
    for (const invalidCommission of [0, -10, Number.NaN]) {
      const invalidRes = evaluatePreDispatchMieuToanGuard({
        offerId: 'offer_invalid_comm',
        commissionUsd: invalidCommission,
        estimatedVideoCostUsd: 0.45,
        channelIntent: 'SEARCH_HIGH_INTENT',
        hasByokCap: true,
      });
      expect(invalidRes.ok).toBe(false);
    }
  });

  it('allows profitable GREEN_GO SaaS offers', () => {
    const green = evaluatePreDispatchMieuToanGuard({
      offerId: 'offer_saas_pro',
      commissionUsd: 10,
      payback90dCommissionUsd: 25.32,
      estimatedVideoCostUsd: 0.45,
      renderMode: 'TIER_1_5_HYBRID_20_80',
      channelIntent: 'SEARCH_HIGH_INTENT',
      hasByokCap: true,
    });
    expect(green.ok).toBe(true);
    if (green.ok && !green.skipped) {
      expect(green.evaluation.verdict).toBe('GREEN_GO');
    }
  });

  it('defaults cold/new saas_global & crypto_global campaigns to motion_pro_i2v when budget >= 120c, pins low budget / RED_VETO to standard_4beat, and respects explicit overrides', () => {
    // Cold offer (no directive) + budget >= 120c -> motion_pro_i2v
    expect(
      resolveAutoTierBrollMode({
        niche: 'saas_global',
        hookDirective: null,
        maxRenderCostCents: 250,
        estimatedVideoCostUsd: 2.5,
      }),
    ).toBe('motion_pro_i2v');

    // Contrarian unproven hook + budget >= 120c -> motion_pro_i2v
    expect(
      resolveAutoTierBrollMode({
        niche: 'saas_global',
        hookDirective: { mode: 'contrarian', existingPatterns: [] },
        maxRenderCostCents: 250,
        estimatedVideoCostUsd: 0.45,
      }),
    ).toBe('motion_pro_i2v');

    // Proven winning hook + budget >= 120 cents -> motion_pro_i2v
    expect(
      resolveAutoTierBrollMode({
        niche: 'saas_global',
        hookDirective: {
          mode: 'winning',
          winningHook: 'Stop paying $99/seat for legacy boards',
          existingPatterns: ['Stop paying $99/seat for legacy boards'],
        },
        maxRenderCostCents: 250,
        estimatedVideoCostUsd: 0.45,
      }),
    ).toBe('motion_pro_i2v');

    // Low budget (< 120 cents) -> standard_4beat
    expect(
      resolveAutoTierBrollMode({
        niche: 'saas_global',
        hookDirective: {
          mode: 'winning',
          winningHook: 'Stop paying $99/seat for legacy boards',
          existingPatterns: [],
        },
        maxRenderCostCents: 100,
        estimatedVideoCostUsd: 0.45,
      }),
    ).toBe('standard_4beat');

    // YELLOW_PROBE_ONLY unlocks motion_pro_i2v when budget >= 120c
    expect(
      resolveAutoTierBrollMode({
        niche: 'saas_global',
        hookDirective: null,
        maxRenderCostCents: 250,
        estimatedVideoCostUsd: 0.45,
        mieuToanVerdict: 'YELLOW_PROBE_ONLY',
      }),
    ).toBe('motion_pro_i2v');

    // RED_VETO stays pinned to standard_4beat
    expect(
      resolveAutoTierBrollMode({
        niche: 'saas_global',
        hookDirective: null,
        maxRenderCostCents: 250,
        estimatedVideoCostUsd: 2.5,
        mieuToanVerdict: 'RED_VETO',
      }),
    ).toBe('standard_4beat');

    // Explicit caller choice always wins
    expect(
      resolveAutoTierBrollMode({
        explicitBrollMode: 'motion_pro_i2v',
        niche: 'saas_global',
        hookDirective: null,
        maxRenderCostCents: 100,
        estimatedVideoCostUsd: 0.45,
      }),
    ).toBe('motion_pro_i2v');

    expect(
      resolveAutoTierBrollMode({
        explicitBrollMode: 'standard_4beat',
        niche: 'saas_global',
        hookDirective: {
          mode: 'winning',
          winningHook: 'Proven hook',
          existingPatterns: [],
        },
        maxRenderCostCents: 250,
        estimatedVideoCostUsd: 2.5,
      }),
    ).toBe('standard_4beat');

    // crypto_global without explicit brollMode also defaults to motion_pro_i2v when budget >= 120c
    expect(
      resolveAutoTierBrollMode({
        niche: 'crypto_global',
        hookDirective: null,
        maxRenderCostCents: 250,
        estimatedVideoCostUsd: 2.5,
      }),
    ).toBe('motion_pro_i2v');
  });

  it('normalizes auto_roi_tier to undefined in createNicheVideoCampaignSchema while preserving explicit tiers', () => {
    const base = {
      niche: 'saas_global' as const,
      blueprintId: 'saas_problem_agitation_solution',
      productName: 'Linear App',
      productUrl: 'https://linear.app',
    };

    const autoParsed = createNicheVideoCampaignSchema.parse({
      ...base,
      brollMode: 'auto_roi_tier',
    });
    expect(autoParsed.brollMode).toBeUndefined();

    const standardParsed = createNicheVideoCampaignSchema.parse({
      ...base,
      brollMode: 'standard_4beat',
    });
    expect(standardParsed.brollMode).toBe('standard_4beat');

    const motionProParsed = createNicheVideoCampaignSchema.parse({
      ...base,
      brollMode: 'motion_pro_i2v',
    });
    expect(motionProParsed.brollMode).toBe('motion_pro_i2v');
  });

  it('computes 3-tier capital validation ladder advice and conservative break-even views across all branches', () => {
    // PRIORITY with strong EV -> floor 50 views, tier1_fal_4beat_auto
    expect(
      computeDealCapitalLadderAdvice({
        weightedScore: 92,
        decision: 'PRIORITY',
        evBaseUsd: 45,
      }),
    ).toEqual({
      breakEvenViews4Beat: 50,
      recommendedStage: 'tier1_fal_4beat_auto',
    });

    // TEST with moderate EV ($1 -> 0.30 / (1 * 0.008 * 0.025) = 1500 views) -> tier1_fal_4beat_auto
    expect(
      computeDealCapitalLadderAdvice({
        weightedScore: 76,
        decision: 'TEST',
        evBaseUsd: 1,
      }),
    ).toEqual({
      breakEvenViews4Beat: 1500,
      recommendedStage: 'tier1_fal_4beat_auto',
    });

    // PRIORITY with estimated terms -> tier0_flow_free ($0.00 Flow Probe)
    expect(
      computeDealCapitalLadderAdvice({
        weightedScore: 88,
        decision: 'PRIORITY',
        evBaseUsd: 25,
        termsEstimated: true,
      }),
    ).toEqual({
      breakEvenViews4Beat: 60,
      recommendedStage: 'tier0_flow_free',
    });

    // RESEARCH decision -> tier0_flow_free
    expect(
      computeDealCapitalLadderAdvice({
        weightedScore: 62,
        decision: 'RESEARCH',
        evBaseUsd: 20,
      }),
    ).toEqual({
      breakEvenViews4Beat: 75,
      recommendedStage: 'tier0_flow_free',
    });

    // Low EV causing V_BE > 2500 (0.5 -> 3000 views) -> tier0_flow_free
    expect(
      computeDealCapitalLadderAdvice({
        weightedScore: 86,
        decision: 'PRIORITY',
        evBaseUsd: 0.5,
      }),
    ).toEqual({
      breakEvenViews4Beat: 3000,
      recommendedStage: 'tier0_flow_free',
    });

    // Zero or invalid EV -> fallback 99999 views -> tier0_flow_free
    expect(
      computeDealCapitalLadderAdvice({
        weightedScore: 80,
        decision: 'TEST',
        evBaseUsd: 0,
      }),
    ).toEqual({
      breakEvenViews4Beat: 99999,
      recommendedStage: 'tier0_flow_free',
    });
    expect(
      computeDealCapitalLadderAdvice({
        weightedScore: 80,
        decision: 'TEST',
        evBaseUsd: Number.NaN,
      }),
    ).toEqual({
      breakEvenViews4Beat: 99999,
      recommendedStage: 'tier0_flow_free',
    });

    // REJECT decision -> pause_or_pivot
    expect(
      computeDealCapitalLadderAdvice({
        weightedScore: 40,
        decision: 'REJECT',
        evBaseUsd: 20,
      }),
    ).toEqual({
      breakEvenViews4Beat: 75,
      recommendedStage: 'pause_or_pivot',
    });

    // Empirical auto-pause trigger overrides PRIORITY -> pause_or_pivot
    expect(
      computeDealCapitalLadderAdvice({
        weightedScore: 95,
        decision: 'PRIORITY',
        evBaseUsd: 50,
        autoPauseRecommended: true,
      }),
    ).toEqual({
      breakEvenViews4Beat: 50,
      recommendedStage: 'pause_or_pivot',
    });
  });
});

describe('dispatchNicheVideoCampaignCore pre-gate, abort & auto-tier integration', () => {
  const mockUser = {
    id: 'usr_margin_guard_1',
    email: 'founder@agencyos.network',
    tier: 'PREMIUM' as const,
  };

  beforeEach(() => {
    vi.clearAllMocks();
    clearOrgIdCache();
    vi.mocked(dbClient.getD1).mockResolvedValue(null as unknown as D1Database);
    vi.mocked(authSession.getCurrentUser).mockResolvedValue(
      mockUser as unknown as Awaited<ReturnType<typeof authSession.getCurrentUser>>,
    );
    mockExtractProofCard.mockResolvedValue({ card: null });
    mockSynthesizeLlm.mockResolvedValue({
      planId: 'nvp_test',
      productName: 'Linear App',
      totalDurationSec: 26,
      scenes: [],
      fullNarration: 'Mocked LLM spoken script.',
    });
    mockResolveHookDirective.mockResolvedValue(null);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('short-circuits RED_NO_GO offers at $0.00 before ProofCard fetch, BYOK LLM synthesis, or Inngest dispatch', async () => {
    const result = await dispatchNicheVideoCampaignCore({
      niche: 'saas_global',
      blueprintId: 'saas_problem_agitation_solution',
      productName: 'Low Margin Tool',
      productUrl: 'https://lowmargin.example.com',
      affiliateCode: 'CREATOR_REAL_1',
      estimatedCommissionUsd: 0.5,
      maxRenderCostCents: 250,
      subId: 'tiktok_cold_01',
    });

    expect(result.success).toBe(false);
    expect(result.code).toBe('MIEU_TOAN_RED_NO_GO');
    expect(result.error).toContain('RENDER BLOCKED');
    expect(mockExtractProofCard).not.toHaveBeenCalled();
    expect(mockSynthesizeLlm).not.toHaveBeenCalled();
    expect(inngest.send).not.toHaveBeenCalled();
  });

  it('aborts in-flight LLM AbortSignal immediately when dispatch timeout fires', async () => {
    vi.useFakeTimers();
    let capturedSignal: AbortSignal | undefined;

    mockSynthesizeLlm.mockImplementationOnce(
      (params: { signal?: AbortSignal }) =>
        new Promise((_resolve, reject) => {
          capturedSignal = params.signal;
          params.signal?.addEventListener('abort', () => {
            reject(new DOMException('Aborted', 'AbortError'));
          });
        }),
    );

    const planRes = createNicheVideoCampaignPlan({
      niche: 'saas_global',
      blueprintId: 'saas_problem_agitation_solution',
      productName: 'Linear App',
      productUrl: 'https://linear.app',
      jurisdiction: 'GLOBAL',
      affiliateCode: 'CREATOR_REAL_1',
      locale: 'en',
    });
    if (!planRes.ok) throw new Error('Expected valid plan');

    const pending = synthesizeLockedScriptBestEffort({
      plan: planRes.value,
      productUrl: 'https://linear.app',
      userId: 'usr_margin_guard_1',
      tenantId: 'usr_margin_guard_1',
      locale: 'en',
      timeoutMs: 6_000,
    });

    expect(capturedSignal).toBeDefined();
    expect(capturedSignal?.aborted).toBe(false);

    await vi.advanceTimersByTimeAsync(6_000);
    const narration = await pending;

    expect(capturedSignal?.aborted).toBe(true);
    expect(narration.length).toBeGreaterThan(0);
  });

  it('defaults cold saas_global dispatches to motion_pro_i2v on both approval staging and Inngest payload while respecting explicit brollMode', async () => {
    const db = createFakeD1([
      `CREATE TABLE agent_campaign_approvals (
        id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, campaign_id TEXT NOT NULL,
        niche TEXT NOT NULL, jurisdiction TEXT NOT NULL, approval_payload_hash TEXT NOT NULL,
        estimated_render_cost_cents INTEGER NOT NULL DEFAULT 0, status TEXT NOT NULL DEFAULT 'pending_ceo',
        approved_by TEXT, approved_at INTEGER, invalidated_reason TEXT,
        payload_json TEXT, dispatch_json TEXT, expires_at INTEGER,
        revoked_by TEXT, revoked_at INTEGER, executed_at INTEGER, rejection_reason TEXT,
        created_at INTEGER NOT NULL
      );`,
    ]) as unknown as D1Database;
    vi.mocked(dbClient.getD1).mockResolvedValue(db);

    const coldRes = await dispatchNicheVideoCampaignCore({
      niche: 'saas_global',
      blueprintId: 'saas_problem_agitation_solution',
      productName: 'Linear App',
      productUrl: 'https://linear.app',
      affiliateCode: 'CREATOR_REAL_1',
      estimatedCommissionUsd: 35,
      maxRenderCostCents: 250,
    });

    expect(coldRes.success).toBe(true);
    const coldEvent = vi.mocked(inngest.send).mock.calls[0]?.[0] as {
      data?: { brollMode?: string };
    };
    expect(coldEvent?.data?.brollMode).toBe('motion_pro_i2v');

    const approvalRow = await db
      .prepare(`SELECT dispatch_json FROM agent_campaign_approvals WHERE tenant_id = ?`)
      .bind('usr_margin_guard_1')
      .first<{ dispatch_json: string }>();
    const stagedDispatch = JSON.parse(approvalRow?.dispatch_json ?? '{}') as { brollMode?: string };
    expect(stagedDispatch.brollMode).toBe('motion_pro_i2v');

    // Explicit caller override still honored
    const explicitRes = await dispatchNicheVideoCampaignCore({
      niche: 'saas_global',
      blueprintId: 'saas_problem_agitation_solution',
      productName: 'Linear App',
      productUrl: 'https://linear.app',
      affiliateCode: 'CREATOR_REAL_1',
      estimatedCommissionUsd: 35,
      maxRenderCostCents: 250,
      brollMode: 'standard_4beat',
    });

    expect(explicitRes.success).toBe(true);
    const explicitEvent = vi.mocked(inngest.send).mock.calls[1]?.[0] as {
      data?: { brollMode?: string };
    };
    expect(explicitEvent?.data?.brollMode).toBe('standard_4beat');
  });

  it('routes brollMode=auto_roi_tier through resolveAutoTierBrollMode to unlock motion_pro_i2v for cold offers with budget >= 120c', async () => {
    const autoRes = await dispatchNicheVideoCampaignCore({
      niche: 'saas_global',
      blueprintId: 'saas_problem_agitation_solution',
      productName: 'Linear App',
      productUrl: 'https://linear.app',
      affiliateCode: 'CREATOR_REAL_1',
      estimatedCommissionUsd: 35,
      maxRenderCostCents: 250,
      brollMode: 'auto_roi_tier',
    });

    expect(autoRes.success).toBe(true);
    const autoEvent = vi.mocked(inngest.send).mock.calls[0]?.[0] as {
      data?: { brollMode?: string };
    };
    expect(autoEvent?.data?.brollMode).toBe('motion_pro_i2v');
  });
});
