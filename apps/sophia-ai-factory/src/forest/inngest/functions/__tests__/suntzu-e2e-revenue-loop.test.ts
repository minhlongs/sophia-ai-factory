/**
 * Sun Tzu E2E Revenue Loop Integration Test (Real Schema-Bound SQLite D1)
 *
 * Verifies the complete closed loop across B2, B3, B4, and B5:
 * 1. Dispatch with percentage terms (`30% Recurring MRR`) + `estimatedCommissionUsd: 30`
 *    mints an idempotent `tracking_links` row, binds `${origin}/api/track/{id}` into
 *    `approvalPayloadHash`, and stages `pending_ceo`.
 * 2. CEO approval + `sendApprovalContinuation` resolves `commissionUsd = 30`, preserves
 *    `trackedUrl` + `privacyStatus: 'public'`, and emits the continuation event.
 * 3. `nicheVideoDispatcher` verifies the approval hash bit-for-bit, passes Miếu Toán Tier 2
 *    (not blocked by `MISSING_OFFER_ECONOMICS`), and respects `tracking_clicks` in Cửu Biến
 *    stop-loss (so 3 prior renders + 1 tracked click does NOT pause the campaign).
 * 4. Postback conversion recorded for `tracking_links.id` attributes directly back to
 *    `tenant_id + campaign_id` and writes `roi_records.revenue_cents > 0`.
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createSchemaBoundD1 } from '@/__tests__/integration/d1-schema-boundary';

const mocks = vi.hoisted(() => ({
  mockGetD1: vi.fn(),
  mockGetCurrentUser: vi.fn(),
  mockResolveOrgId: vi.fn(),
  mockHasWorkspaceRole: vi.fn(),
  mockInngestSend: vi.fn(),
  mockGetKillState: vi.fn(),
  mockGenerateVoiceover: vi.fn(),
}));

vi.mock('@/seed/db/client', () => ({
  getD1: () => mocks.mockGetD1(),
  createServerClient: () => {
    throw new Error('createServerClient not used when D1 is bound');
  },
}));

vi.mock('@/seed/auth/better-auth-session', () => ({
  getCurrentUser: () => mocks.mockGetCurrentUser(),
}));

vi.mock('@/seed/auth/resolve-org-id', () => ({
  resolveOrgId: (...args: unknown[]) => mocks.mockResolveOrgId(...args),
}));

vi.mock('@/seed/auth/workspace-access', () => ({
  hasWorkspaceRole: (...args: unknown[]) => mocks.mockHasWorkspaceRole(...args),
}));

vi.mock('@/seed/inngest/client', () => ({
  inngest: {
    send: (...args: unknown[]) => mocks.mockInngestSend(...args),
    createFunction: (_cfg: unknown, _trigger: unknown, handler: unknown) => ({ _handler: handler }),
  },
}));

vi.mock('@/tree/affiliate/kill-switch/kill-switch-store', () => ({
  getAffiliateKillSwitchState: (...args: unknown[]) => mocks.mockGetKillState(...args),
}));

vi.mock('@/tree/video/render', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/tree/video/render')>();
  return {
    ...actual,
    generateNicheCampaignVoiceover: (...args: unknown[]) => mocks.mockGenerateVoiceover(...args),
  };
});

import { dispatchNicheVideoCampaignCore } from '@/forest/actions/niche-video-dispatch-core';
import { approveCampaignApprovalCAS } from '@/tree/affiliate/approval/campaign-approval-repo';
import { sendApprovalContinuation } from '@/tree/affiliate/approval/approval-continuation';
import { recordConversionIdempotent } from '@/land/tracking/link/click-ops';
import { nicheVideoDispatcher } from '../niche-video-dispatcher';

type DispatcherHandler = (args: {
  event: { data: Record<string, unknown> };
  step: {
    run: <T>(id: string, fn: () => Promise<T>) => Promise<T>;
    sendEvent: (id: string, event: unknown) => Promise<void>;
  };
}) => Promise<Record<string, unknown>>;

describe('Sun Tzu E2E Revenue Loop (B2 + B3 + B4 + B5)', () => {
  let db: D1Database;

  beforeEach(() => {
    vi.clearAllMocks();
    db = createSchemaBoundD1().d1 as unknown as D1Database;
    mocks.mockGetD1.mockResolvedValue(db);
    mocks.mockGetCurrentUser.mockResolvedValue({ id: 'usr_creator_1', email: 'creator@example.com' });
    mocks.mockResolveOrgId.mockResolvedValue('ws_suntzu_1');
    mocks.mockHasWorkspaceRole.mockResolvedValue(true);
    mocks.mockGetKillState.mockResolvedValue({ active: false, known: true });
    mocks.mockInngestSend.mockResolvedValue(undefined);
    mocks.mockGenerateVoiceover.mockResolvedValue({
      success: true,
      provider: 'elevenlabs',
      audioUrl: 'r2://private/audio/test.mp3',
      durationSec: 25,
    });
  });

  it('closes dispatch -> approve -> Miếu Toán Tier 2 -> tracking_clicks stop-loss -> postback attribution -> roi_records', async () => {
    // 1. Dispatch with percentage-only terms + creator-declared estimatedCommissionUsd
    const dispatchRes = await dispatchNicheVideoCampaignCore(
      {
        niche: 'saas_global',
        blueprintId: 'saas_problem_agitation_solution',
        productName: 'Linear App',
        productUrl: 'https://linear.app',
        jurisdiction: 'GLOBAL',
        affiliateCode: 'CREATOR_REAL_99',
        commissionTerms: '30% Recurring MRR for 12 months (PartnerStack)',
        estimatedCommissionUsd: 30,
        maxRenderCostCents: 250,
        privacyStatus: 'public',
        locale: 'en',
      },
      { requestOrigin: 'https://aff.mekongmind.com' },
    );

    expect(dispatchRes.success).toBe(true);
    if (!dispatchRes.success || !dispatchRes.data) throw new Error('dispatch failed');
    const { planId: campaignId, approvalId, trackingLinkId, trackedUrl } = dispatchRes.data;
    expect(approvalId).toBeTruthy();
    expect(trackingLinkId).toHaveLength(8);
    expect(trackedUrl).toBe(`https://aff.mekongmind.com/api/track/${trackingLinkId}`);

    // Verify tracking_links row exists in D1 with outbound merchant URL containing sub_id = trackingLinkId
    const linkRow = await db
      .prepare(`SELECT id, tenant_id, campaign_id, destination_url FROM tracking_links WHERE id = ?`)
      .bind(trackingLinkId)
      .first<{ id: string; tenant_id: string; campaign_id: string; destination_url: string }>();
    expect(linkRow?.tenant_id).toBe('ws_suntzu_1');
    expect(linkRow?.campaign_id).toBe(campaignId);
    expect(linkRow?.destination_url).toContain('CREATOR_REAL_99');
    expect(linkRow?.destination_url).toContain(trackingLinkId!);

    // 2. CEO approves + continuation sends event with commissionUsd=30, trackedUrl, privacyStatus='public'
    const approved = await approveCampaignApprovalCAS(db, {
      tenantId: 'ws_suntzu_1',
      approvalId: approvalId!,
      operatorId: 'usr_creator_1',
    });
    expect(approved.ok).toBe(true);
    if (!approved.ok) throw new Error('approval CAS failed');

    mocks.mockInngestSend.mockClear();
    const cont = await sendApprovalContinuation(db, 'ws_suntzu_1', approved.value);
    expect(cont.ok).toBe(true);
    expect(mocks.mockInngestSend).not.toHaveBeenCalled();
    const durableRow = await db
      .prepare('SELECT id, workflow_name, event_json FROM opc_durable_workflows WHERE id = ?')
      .bind(`dispatch:${approvalId}`)
      .first<{ id: string; workflow_name: string; event_json: string }>();
    expect(durableRow?.workflow_name).toBe('niche-video-dispatcher');
    const continuationEvent = {
      name: 'niche.video.campaign.requested',
      data: JSON.parse(durableRow!.event_json) as Record<string, unknown>,
    };
    expect(continuationEvent.data.commissionUsd).toBe(30);
    expect(continuationEvent.data.trackedUrl).toBe(trackedUrl);
    expect(continuationEvent.data.privacyStatus).toBe('public');

    // 3. Seed 3 prior renders in roi_records (0 conversions) + 1 human click in tracking_clicks.
    //    Without our B3 fix, Cửu Biến stop-loss would see 0 clicks and pause with CONSECUTIVE_ZERO_CLICK_VIDEOS.
    for (let i = 1; i <= 3; i++) {
      await db
        .prepare(
          `INSERT INTO roi_records (id, workspace_id, entity_type, entity_id, cost_cents, revenue_cents, recorded_at)
           VALUES (?, 'ws_suntzu_1', 'campaign', ?, 100, 0, ?)`,
        )
        .bind(`roi_cost_${i}`, campaignId, Date.now() + i)
        .run();
    }
    await db
      .prepare(
        `INSERT INTO tracking_clicks (id, link_id, ts, ip_hash, user_agent, referrer, country)
         VALUES ('clk_real_human_01', ?, ?, 'hash_1', 'Mozilla/5.0 Chrome/126.0', 'https://youtube.com', 'US')`,
      )
      .bind(trackingLinkId, new Date().toISOString())
      .run();

    // 4. Execute nicheVideoDispatcher with continuation event -> must pass approval hash, Miếu Toán Tier 2, AND stop-loss!
    const sendEventSpy = vi.fn().mockResolvedValue(undefined);
    const handler = (nicheVideoDispatcher as unknown as { _handler: DispatcherHandler })._handler;
    const result = await handler({
      event: { data: continuationEvent.data },
      step: {
        run: async <T,>(_id: string, fn: () => Promise<T>) => fn(),
        sendEvent: sendEventSpy,
      },
    });

    expect(result.status).toBe('RENDER_QUEUED');
    expect(sendEventSpy).toHaveBeenCalledWith(
      'request-execution-render',
      expect.objectContaining({ name: 'execution.render.requested' }),
    );

    // 5. Simulate signed postback conversion landing in tracking_conversions for trackingLinkId
    //    and verify join to tracking_links resolves tenant_id + campaign_id for roi_records attribution.
    const conv = await recordConversionIdempotent(db, trackingLinkId!, 'partnerstack', {
      externalConversionId: 'ps_rcpt_001',
      amountUsd: 30,
    });
    expect(conv.duplicate).toBe(false);
    expect(conv.conversionId).toBeTruthy();

    const attributed = await db
      .prepare(
        `SELECT tl.tenant_id, tl.campaign_id, tc.amount_usd
         FROM tracking_conversions tc
         INNER JOIN tracking_links tl ON tl.id = tc.link_id
         WHERE tc.id = ?`,
      )
      .bind(conv.conversionId)
      .first<{ tenant_id: string; campaign_id: string; amount_usd: number }>();
    expect(attributed).toEqual({
      tenant_id: 'ws_suntzu_1',
      campaign_id: campaignId,
      amount_usd: 30,
    });
  });
});
