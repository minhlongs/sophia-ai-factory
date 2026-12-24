/**
 * Niche Video Approval Handoff & SaaS Proof Card Integration Tests
 *
 * Verifies:
 * 1. Phase 1 dispatch extracts cached/live SaaS Proof Card, stages draft with
 *    economic fields (`renderMode`, `payback90dCommissionUsd`, `estimatedVideoCostUsd`,
 *    `channelIntent`, `lockedWinningHook`, `proofCard`), and survives
 *    `persona_hook_vault` mutation before CEO approval -> Phase 2 reproduces
 *    bit-for-bit identical narration & SHA-256 hash, passes Miếu Toán for
 *    $19/mo 30% recurring SaaS, and reserves 45 cents (`reservedCostCents === 45`).
 * 2. Phase 1 with a locked winning hook stays locked even when a higher-revenue
 *    hook is inserted into `persona_hook_vault` before Phase 2.
 * 3. Legacy approval rows lacking the new dispatch fields fall back safely in
 *    `sendApprovalContinuation` using payback-90d & render-mode cost math.
 * 4. Slow/failing Proof Card landing page extraction never blocks Phase 1 dispatch.
 * 5. `synthesizeNicheScript` accepts `proofCard` (`title`, `pricingTier`, `proofBullets`).
 *
 * @module forest/inngest/functions/__tests__/niche-video-approval-handoff-and-proof-card.test
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createFakeD1 } from '@/seed/testing/fake-d1-sqlite';
import type { D1Database } from '@/seed/db/client';
import * as authSession from '@/seed/auth/better-auth-session';
import { clearOrgIdCache } from '@/seed/auth/resolve-org-id';
import * as dbClient from '@/seed/db/client';
import { inngest } from '@/seed/inngest/client';
import * as killSwitchStore from '@/tree/affiliate/kill-switch/kill-switch-store';
import * as renderBarrel from '@/tree/video/render';
import * as proofCardCache from '@/land/factory/url-to-revenue/saas-proof-card-cache';
import {
  approveCampaignApprovalCAS,
  getCampaignApprovalById,
} from '@/tree/affiliate/approval/campaign-approval-repo';
import { sendApprovalContinuation } from '@/tree/affiliate/approval/approval-continuation';
import { createNicheVideoCampaignPlan } from '@/tree/video/blueprints/niche-video-service';
import { synthesizeNicheScript } from '@/tree/video/render/niche-script-synthesizer';
import { dispatchNicheVideoCampaignCore } from '@/forest/actions/niche-video-dispatch-core';

type StepCtx = {
  run: <T>(name: string, fn: () => Promise<T>) => Promise<T>;
  sendEvent: (id: string, payload: unknown) => Promise<void>;
};
type DispatcherHandler = (ctx: {
  event: { data: Record<string, unknown> };
  step: StepCtx;
}) => Promise<{
  status?: string;
  state?: string;
  reason?: string;
  runId?: string;
  script?: { fullNarration: string };
}>;

vi.mock('@/seed/auth/better-auth-session');
vi.mock('@/seed/db/client', () => ({
  getD1: vi.fn(),
  createServerClient: vi.fn(() => ({})),
}));
vi.mock('@/seed/inngest/client', () => ({
  inngest: {
    send: vi.fn().mockResolvedValue({ ids: ['evt_handoff_1'] }),
    createFunction: (_cfg: unknown, _trigger: unknown, handler: DispatcherHandler) => ({
      id: 'niche-video-dispatcher',
      _handler: handler,
    }),
  },
}));
vi.mock('@/tree/affiliate/kill-switch/kill-switch-store', () => ({
  getAffiliateKillSwitchState: vi.fn(async () => ({ active: false, known: true })),
}));
vi.mock('@/tree/video/render', async () => {
  const actual = await vi.importActual<typeof import('@/tree/video/render')>('@/tree/video/render');
  return {
    ...actual,
    generateNicheCampaignVoiceover: vi.fn(async () => ({
      success: true,
      provider: 'elevenlabs',
      audioUrl: 'https://r2.example.com/audio/test.mp3',
      durationSec: 45,
      format: 'mp3',
    })),
  };
});
vi.mock('@/land/factory/url-to-revenue/saas-proof-card-cache', async () => {
  const actual = await vi.importActual<typeof import('@/land/factory/url-to-revenue/saas-proof-card-cache')>(
    '@/land/factory/url-to-revenue/saas-proof-card-cache',
  );
  return {
    ...actual,
    getCachedOrExtractSaasProofCard: vi.fn(),
  };
});

const HANDOFF_DDL = `
CREATE TABLE affiliate_offers (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL DEFAULT 'system',
  network_id TEXT NOT NULL DEFAULT 'direct',
  external_id TEXT,
  program_name TEXT,
  title TEXT,
  category TEXT,
  product_url TEXT,
  destination_url TEXT,
  status TEXT NOT NULL DEFAULT 'active',
  commission_terms TEXT,
  commission_fixed_usd REAL,
  niche TEXT,
  region TEXT,
  language TEXT,
  created_at INTEGER NOT NULL DEFAULT 1000,
  updated_at INTEGER NOT NULL DEFAULT 1000
);
CREATE TABLE agent_campaign_approvals (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL,
  campaign_id TEXT NOT NULL,
  niche TEXT NOT NULL,
  jurisdiction TEXT NOT NULL,
  approval_payload_hash TEXT NOT NULL,
  estimated_render_cost_cents INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'pending_ceo',
  approved_by TEXT,
  approved_at INTEGER,
  invalidated_reason TEXT,
  payload_json TEXT,
  dispatch_json TEXT,
  expires_at INTEGER,
  revoked_by TEXT,
  revoked_at INTEGER,
  executed_at INTEGER,
  rejection_reason TEXT,
  created_at INTEGER NOT NULL
);
CREATE TABLE persona_profiles (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL,
  slug TEXT NOT NULL,
  display_name TEXT NOT NULL,
  niche TEXT NOT NULL,
  heygen_avatar_look_id TEXT,
  elevenlabs_voice_id TEXT,
  anchor_stack_json TEXT NOT NULL DEFAULT '[]',
  contrarian_thesis TEXT NOT NULL DEFAULT '',
  tone_rules_json TEXT NOT NULL DEFAULT '{}',
  production_mode INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE TABLE persona_hook_vault (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL,
  persona_id TEXT NOT NULL,
  campaign_id TEXT,
  hook_pattern TEXT NOT NULL,
  zoom_template TEXT NOT NULL DEFAULT 'cursor_spring_1.6x',
  angle_type TEXT NOT NULL DEFAULT 'contrarian',
  clicks INTEGER NOT NULL DEFAULT 0,
  conversions INTEGER NOT NULL DEFAULT 0,
  revenue_cents INTEGER NOT NULL DEFAULT 0,
  cost_cents INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'active',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE TABLE tracking_links (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL,
  campaign_id TEXT,
  affiliate_id TEXT,
  destination_url TEXT NOT NULL,
  active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE affiliate_execution_runs (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL,
  campaign_id TEXT NOT NULL,
  offer_id TEXT,
  approval_id TEXT,
  idempotency_key TEXT NOT NULL,
  state TEXT NOT NULL,
  locale TEXT,
  market TEXT,
  artifact_id TEXT,
  channel_id TEXT,
  reserved_cost_cents INTEGER NOT NULL DEFAULT 0,
  actual_cost_cents INTEGER,
  failure_reason TEXT,
  provider_job_id TEXT,
  render_attempts INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  UNIQUE(tenant_id, idempotency_key)
);
CREATE TABLE roi_records (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  revenue_cents INTEGER NOT NULL DEFAULT 0,
  cost_cents INTEGER NOT NULL DEFAULT 0,
  roi REAL NOT NULL DEFAULT 0,
  channel TEXT,
  recorded_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE conversion_events (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL,
  campaign_id TEXT NOT NULL,
  status TEXT NOT NULL
);
CREATE TABLE workspace_external_commissions (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL,
  campaign_id TEXT NOT NULL,
  status TEXT NOT NULL
);
`;

async function getDispatcherHandler(): Promise<DispatcherHandler> {
  const mod = await import('../niche-video-dispatcher');
  return (mod.nicheVideoDispatcher as unknown as { _handler: DispatcherHandler })._handler;
}

describe('Phase 1 -> Phase 2 Approval Handoff & SaaS Proof Card', () => {
  const userId = 'usr_saas_ceo_1';
  const personaId = 'pers_saas_kol_1';

  beforeEach(() => {
    vi.clearAllMocks();
    clearOrgIdCache();
    vi.mocked(authSession.getCurrentUser).mockResolvedValue({
      id: userId,
      email: 'ceo@saasfactory.io',
      tier: 'PREMIUM',
    } as unknown as Awaited<ReturnType<typeof authSession.getCurrentUser>>);
    vi.mocked(killSwitchStore.getAffiliateKillSwitchState).mockResolvedValue({
      active: false,
      known: true,
    });
    vi.mocked(renderBarrel.generateNicheCampaignVoiceover).mockResolvedValue({
      success: true,
      provider: 'elevenlabs',
      audioUrl: 'https://r2.example.com/audio/test.mp3',
      durationSec: 45,
      format: 'mp3',
    } as unknown as Awaited<ReturnType<typeof renderBarrel.generateNicheCampaignVoiceover>>);
  });

  it('preserves economics, lockedWinningHook, and proofCard across persona_hook_vault mutation and reserves 45 cents for $19/mo 30% recurring SaaS', async () => {
    const fake = createFakeD1([HANDOFF_DDL]);
    const db = fake as unknown as D1Database;
    vi.mocked(dbClient.getD1).mockResolvedValue(db);

    fake._db
      .prepare(
        `INSERT INTO persona_profiles
           (id, tenant_id, slug, display_name, niche, contrarian_thesis, production_mode, created_at, updated_at)
         VALUES (?, ?, 'minh-saas', 'Minh SaaS', 'b2b_saas', 'Stop overpaying for bloated CRM suites.', 0, '2026-12-01T00:00:00Z', '2026-12-01T00:00:00Z')`,
      )
      .run(personaId, userId);

    vi.mocked(proofCardCache.getCachedOrExtractSaasProofCard).mockResolvedValue({
      cacheHit: true,
      card: {
        url: 'https://flowcrm.example.com',
        title: 'FlowCRM — Lightweight Pipeline',
        pricingSignals: ['$19/mo Starter', '14-day free trial'],
        demoActionSteps: [
          'Import leads from CSV in 10 seconds.',
          'Automate follow-up sequences with one click.',
          'Track recurring MRR inside the deal board.',
        ],
        markdownSnippet: '# FlowCRM',
        extractedAtIso: '2026-12-17T00:00:00Z',
      },
    });

    // Phase 1: Dispatch $19/mo 30% recurring SaaS offer (persona_hook_vault is empty at Phase 1)
    const phase1Res = await dispatchNicheVideoCampaignCore({
      niche: 'saas_global',
      blueprintId: 'saas_problem_agitation_solution',
      productName: 'FlowCRM',
      productUrl: 'https://flowcrm.example.com',
      commissionTerms: '30% recurring 12 months',
      productPriceUsd: 19,
      jurisdiction: 'US',
      affiliateCode: 'AFF_FLOW_19',
      targetAccount: 'yt_shorts_saas_1',
      personaId,
      brollMode: 'standard_4beat',
      locale: 'en',
    });

    expect(phase1Res.success).toBe(true);
    const approvalId = phase1Res.success ? phase1Res.data?.approvalId : undefined;
    expect(approvalId).toBeDefined();

    const stagedApproval = await getCampaignApprovalById(db, userId, approvalId!);
    expect(stagedApproval).not.toBeNull();
    const stagedDispatch = JSON.parse(stagedApproval!.dispatchJson!) as Record<string, unknown>;
    const stagedPayload = JSON.parse(stagedApproval!.payloadJson!) as { scriptBody: string };

    expect(stagedDispatch.renderMode).toBe('TIER_1_5_HYBRID_20_80');
    expect(stagedDispatch.payback90dCommissionUsd).toBeCloseTo(16.59, 2);
    expect(stagedDispatch.estimatedVideoCostUsd).toBe(0.45);
    expect(stagedDispatch.channelIntent).toBe('SEARCH_HIGH_INTENT');
    expect(stagedDispatch.lockedWinningHook).toBeNull();
    expect(stagedDispatch.proofCard).toEqual({
      title: 'FlowCRM — Lightweight Pipeline',
      pricingTier: '$19/mo Starter',
      proofBullets: [
        'Import leads from CSV in 10 seconds.',
        'Automate follow-up sequences with one click.',
        'Track recurring MRR inside the deal board.',
      ],
    });
    expect(stagedPayload.scriptBody).toContain('Import leads from CSV in 10 seconds.');
    expect(stagedPayload.scriptBody).toContain('($19/mo Starter)');

    // Mutate persona_hook_vault AFTER Phase 1 staged the draft, inserting a winning hook
    // that would change the opening narration if Phase 2 re-queried the vault dynamically.
    fake._db
      .prepare(
        `INSERT INTO persona_hook_vault
           (id, tenant_id, persona_id, campaign_id, hook_pattern, angle_type, clicks, conversions, revenue_cents, cost_cents, status, created_at, updated_at)
         VALUES ('hook_mutated_1', ?, ?, 'camp_other', 'BRAND NEW MUTATED WINNING HOOK!', 'winning', 50, 5, 25000, 45, 'active', '2026-12-17T01:00:00Z', '2026-12-17T01:00:00Z')`,
      )
      .run(userId, personaId);

    // CEO approves & continuation sends Phase 2 Inngest event
    const approved = await approveCampaignApprovalCAS(db, {
      tenantId: userId,
      approvalId: approvalId!,
      operatorId: userId,
    });
    expect(approved.ok).toBe(true);

    vi.mocked(inngest.send).mockClear();
    const continuation = await sendApprovalContinuation(db, userId, approved.ok ? approved.value : stagedApproval!);
    expect(continuation).toEqual({ ok: true });
    expect(inngest.send).toHaveBeenCalledTimes(1);

    const phase2Event = vi.mocked(inngest.send).mock.calls[0]?.[0] as unknown as {
      name: string;
      data: Record<string, unknown>;
    };
    expect(phase2Event.name).toBe('niche.video.campaign.requested');
    expect(phase2Event.data.renderMode).toBe('TIER_1_5_HYBRID_20_80');
    expect(phase2Event.data.payback90dCommissionUsd).toBeCloseTo(16.59, 2);
    expect(phase2Event.data.estimatedVideoCostUsd).toBe(0.45);
    expect(phase2Event.data.channelIntent).toBe('SEARCH_HIGH_INTENT');
    expect(phase2Event.data.lockedWinningHook).toBeNull();
    expect(phase2Event.data.proofCard).toEqual(stagedDispatch.proofCard);

    // Phase 2: Execute nicheVideoDispatcher with the continuation event
    const handler = await getDispatcherHandler();
    const sendEventSpy = vi.fn(async () => undefined);
    const phase2Result = await handler({
      event: { data: phase2Event.data },
      step: {
        run: async <T>(_name: string, fn: () => Promise<T>) => fn(),
        sendEvent: sendEventSpy,
      },
    });

    expect({ status: phase2Result.status, reason: phase2Result.reason }).toEqual({
      status: 'RENDER_QUEUED',
      reason: undefined,
    });
    expect(phase2Result.script?.fullNarration).toBe(stagedPayload.scriptBody);
    expect(phase2Result.script?.fullNarration).not.toContain('BRAND NEW MUTATED WINNING HOOK!');

    // Verify D1 budget reservation is 45 cents (NOT 250 cents)
    const runRow = fake._db
      .prepare(`SELECT reserved_cost_cents, state FROM affiliate_execution_runs WHERE id = ?`)
      .get(phase2Result.runId) as { reserved_cost_cents: number; state: string } | undefined;
    expect(runRow?.reserved_cost_cents).toBe(45);
    expect(runRow?.state).toBe('render_queued');
  });

  it('keeps an initially locked winning hook when persona_hook_vault mutates to a different top winner before Phase 2', async () => {
    const fake = createFakeD1([HANDOFF_DDL]);
    const db = fake as unknown as D1Database;
    vi.mocked(dbClient.getD1).mockResolvedValue(db);

    fake._db
      .prepare(
        `INSERT INTO persona_profiles
           (id, tenant_id, slug, display_name, niche, contrarian_thesis, production_mode, created_at, updated_at)
         VALUES (?, ?, 'minh-saas', 'Minh SaaS', 'b2b_saas', 'Default contrarian thesis.', 0, '2026-12-01T00:00:00Z', '2026-12-01T00:00:00Z')`,
      )
      .run(personaId, userId);

    // Seed initial winning hook
    fake._db
      .prepare(
        `INSERT INTO persona_hook_vault
           (id, tenant_id, persona_id, campaign_id, hook_pattern, angle_type, clicks, conversions, revenue_cents, cost_cents, status, created_at, updated_at)
         VALUES ('hook_initial', ?, ?, 'camp_v1', 'Initial locked winning hook for SaaS.', 'winning', 20, 2, 5000, 45, 'active', '2026-12-10T00:00:00Z', '2026-12-10T00:00:00Z')`,
      )
      .run(userId, personaId);

    vi.mocked(proofCardCache.getCachedOrExtractSaasProofCard).mockResolvedValue({
      cacheHit: false,
      card: null,
    });

    // Use a campaignId whose deterministic roll lands in the 80% winning bucket
    const phase1Res = await dispatchNicheVideoCampaignCore({
      niche: 'saas_global',
      blueprintId: 'saas_problem_agitation_solution',
      productName: 'FlowCRM',
      productUrl: 'https://flowcrm.example.com',
      commissionTerms: '30% recurring 12 months',
      productPriceUsd: 19,
      jurisdiction: 'US',
      affiliateCode: 'AFF_FLOW_19',
      targetAccount: 'yt_shorts_saas_1',
      personaId,
      campaignId: 'camp_roll_winner_1',
      locale: 'en',
    });
    expect(phase1Res.success).toBe(true);
    const approvalId = phase1Res.success ? phase1Res.data?.approvalId : undefined;
    const stagedApproval = await getCampaignApprovalById(db, userId, approvalId!);
    const stagedPayload = JSON.parse(stagedApproval!.payloadJson!) as { scriptBody: string };
    const stagedDispatch = JSON.parse(stagedApproval!.dispatchJson!) as { lockedWinningHook?: string | null };

    // Insert a much higher revenue hook that overtakes #1 in persona_hook_vault
    fake._db
      .prepare(
        `INSERT INTO persona_hook_vault
           (id, tenant_id, persona_id, campaign_id, hook_pattern, angle_type, clicks, conversions, revenue_cents, cost_cents, status, created_at, updated_at)
         VALUES ('hook_overtake', ?, ?, 'camp_v2', 'OVERTAKING HOOK THAT WOULD BREAK HASH!', 'winning', 500, 50, 999999, 45, 'active', '2026-12-17T02:00:00Z', '2026-12-17T02:00:00Z')`,
      )
      .run(userId, personaId);

    const approved = await approveCampaignApprovalCAS(db, {
      tenantId: userId,
      approvalId: approvalId!,
      operatorId: userId,
    });
    expect(approved.ok).toBe(true);

    vi.mocked(inngest.send).mockClear();
    const cont = await sendApprovalContinuation(db, userId, approved.ok ? approved.value : stagedApproval!);
    expect(cont).toEqual({ ok: true });
    const phase2Event = vi.mocked(inngest.send).mock.calls[0]?.[0] as unknown as {
      data: Record<string, unknown>;
    };
    expect(phase2Event.data.lockedWinningHook).toBe(stagedDispatch.lockedWinningHook);

    const handler = await getDispatcherHandler();
    const phase2Result = await handler({
      event: { data: phase2Event.data },
      step: {
        run: async <T>(_name: string, fn: () => Promise<T>) => fn(),
        sendEvent: vi.fn(async () => undefined),
      },
    });

    expect(phase2Result.status).toBe('RENDER_QUEUED');
    expect(phase2Result.script?.fullNarration).toBe(stagedPayload.scriptBody);
    expect(phase2Result.script?.fullNarration).not.toContain('OVERTAKING HOOK THAT WOULD BREAK HASH!');
  });

  it('restores payback90d and hybrid cost fallbacks cleanly for legacy approval rows in sendApprovalContinuation', async () => {
    const fake = createFakeD1([HANDOFF_DDL]);
    const db = fake as unknown as D1Database;

    fake._db
      .prepare(
        `INSERT INTO affiliate_offers
           (id, tenant_id, network_id, external_id, program_name, product_url, destination_url, status, commission_terms, niche, region)
         VALUES ('off_legacy_1', ?, 'partnerstack', 'ps_flowcrm_19', 'FlowCRM', 'https://flowcrm.example.com', 'https://flowcrm.example.com', 'active', '30% recurring 12 months', 'saas_global', 'US')`,
      )
      .run(userId);

    // Legacy dispatch_json without renderMode, payback90dCommissionUsd, estimatedVideoCostUsd, channelIntent, lockedWinningHook, proofCard
    const legacyDispatchJson = JSON.stringify({
      userId,
      offerId: 'off_legacy_1',
      maxRenderCostCents: 250,
      niche: 'saas_global',
      blueprintId: 'saas_problem_agitation_solution',
      productName: 'FlowCRM',
      productUrl: 'https://flowcrm.example.com',
      jurisdiction: 'US',
      productPriceUsd: 19,
      personaId,
      targetAccount: 'yt_shorts_legacy',
      locale: 'en',
    });

    vi.mocked(inngest.send).mockClear();
    const res = await sendApprovalContinuation(db, userId, {
      id: 'app_legacy_1',
      tenantId: userId,
      campaignId: 'camp_legacy_1',
      niche: 'saas_global',
      jurisdiction: 'US',
      status: 'approved',
      approvalPayloadHash: 'abc123',
      approvedBy: userId,
      approvedAtMs: Date.now(),
      payloadJson: null,
      dispatchJson: legacyDispatchJson,
      expiresAtMs: Date.now() + 60_000,
      revokedBy: null,
      revokedAtMs: null,
      executedAtMs: null,
      rejectionReason: null,
      createdAtMs: Date.now() - 1000,
    });

    expect(res).toEqual({ ok: true });
    const sent = vi.mocked(inngest.send).mock.calls[0]?.[0] as unknown as {
      data: Record<string, unknown>;
    };
    expect(sent.data.renderMode).toBe('TIER_1_5_HYBRID_20_80');
    expect(sent.data.commissionUsd).toBe(5.7);
    expect(sent.data.payback90dCommissionUsd).toBeCloseTo(16.59, 2);
    expect(sent.data.estimatedVideoCostUsd).toBe(0.45);
    expect(sent.data.channelIntent).toBe('SEARCH_HIGH_INTENT');
  });

  it('never blocks Phase 1 dispatch when getCachedOrExtractSaasProofCard fails', async () => {
    const fake = createFakeD1([HANDOFF_DDL]);
    const db = fake as unknown as D1Database;
    vi.mocked(dbClient.getD1).mockResolvedValue(db);

    vi.mocked(proofCardCache.getCachedOrExtractSaasProofCard).mockRejectedValue(
      new Error('PROOF_CARD_FETCH_FAILED: HTTP 503'),
    );

    const res = await dispatchNicheVideoCampaignCore({
      niche: 'saas_global',
      blueprintId: 'saas_problem_agitation_solution',
      productName: 'FlowCRM',
      productUrl: 'https://flowcrm.example.com',
      commissionTerms: '30% recurring 12 months',
      productPriceUsd: 19,
      jurisdiction: 'US',
      affiliateCode: 'AFF_FLOW_19',
      locale: 'en',
    });

    expect(res.success).toBe(true);
    const approvalId = res.success ? res.data?.approvalId : undefined;
    expect(approvalId).toBeDefined();
    const staged = await getCampaignApprovalById(db, userId, approvalId!);
    const stagedDispatch = JSON.parse(staged!.dispatchJson!) as { proofCard?: unknown };
    expect(stagedDispatch.proofCard).toBeNull();
  });

  it('injects proofCard bullets and pricingTier deterministically in synthesizeNicheScript', () => {
    const planRes = createNicheVideoCampaignPlan({
      niche: 'saas_global',
      blueprintId: 'saas_problem_agitation_solution',
      productName: 'FlowCRM',
      productUrl: 'https://flowcrm.example.com',
      jurisdiction: 'US',
      affiliateCode: 'AFF_FLOW_19',
      locale: 'en',
    });
    expect(planRes.ok).toBe(true);
    if (!planRes.ok) return;

    const script = synthesizeNicheScript(planRes.value, 'en', {
      proofCard: {
        title: 'FlowCRM',
        pricingTier: '$19/mo Starter',
        proofBullets: ['Sync deals automatically.', 'Export reports in one click.'],
      },
    });

    const solutionScene = script.scenes.find((s) => s.role === 'solution');
    expect(solutionScene?.narrationText).toContain('Sync deals automatically.');
    expect(solutionScene?.narrationText).toContain('($19/mo Starter)');
  });
});
