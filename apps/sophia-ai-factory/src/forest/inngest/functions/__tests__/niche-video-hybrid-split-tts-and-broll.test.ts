/**
 * Hybrid `bRollScript` Extraction, `brollScreenR2Key` Phase 1/2 Handoff,
 * and Split ElevenLabs A-Roll/B-Roll TTS Tests
 *
 * @module forest/inngest/functions/__tests__/niche-video-hybrid-split-tts-and-broll.test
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
import * as byokMediaStaging from '@/land/video/storage/byok-media-staging';
import * as proofCardCache from '@/land/factory/url-to-revenue/saas-proof-card-cache';
import {
  approveCampaignApprovalCAS,
  getCampaignApprovalById,
} from '@/tree/affiliate/approval/campaign-approval-repo';
import { sendApprovalContinuation } from '@/tree/affiliate/approval/approval-continuation';
import { extractHybridARollScript } from '@/tree/video/render/hybrid-aroll-extractor';
import { createNicheVideoCampaignSchema } from '@/forest/actions/niche-video-action-helpers';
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
    send: vi.fn().mockResolvedValue({ ids: ['evt_hybrid_split_1'] }),
    createFunction: (_cfg: unknown, _trigger: unknown, handler: DispatcherHandler) => ({
      id: 'niche-video-dispatcher',
      _handler: handler,
    }),
  },
}));
vi.mock('@/tree/affiliate/kill-switch/kill-switch-store', () => ({
  getAffiliateKillSwitchState: vi.fn(async () => ({ active: false, known: true })),
}));
vi.mock('@/land/video/storage/byok-media-staging', () => ({
  stageCustomerMediaBytes: vi.fn(
    async (params: { tenantId: string; runId: string; filename: string }) => ({
      storageKey: `tenants/${params.tenantId}/videos/${params.runId}/${params.filename}`,
      url: `https://v3.fal.media/files/${params.tenantId}/${params.runId}/${params.filename}`,
      backend: 'customer_fal_cdn' as const,
    }),
  ),
}));
vi.mock('@/tree/video/render', async () => {
  const actual = await vi.importActual<typeof import('@/tree/video/render')>('@/tree/video/render');
  return {
    ...actual,
    generateNicheCampaignVoiceover: vi.fn(
      async (
        _input: unknown,
        opts?: { uploadToR2?: (audioBytes: ArrayBuffer, mime: string, key: string) => Promise<string> },
      ) => {
        const audioUrl = opts?.uploadToR2
          ? await opts.uploadToR2(new Uint8Array([1, 2, 3, 4]).buffer, 'audio/mpeg', 'voiceover.mp3')
          : 'https://r2.example.com/audio/fallback.mp3';
        return {
          success: true,
          provider: 'elevenlabs',
          audioUrl,
          durationSec: 25,
          format: 'mp3',
        };
      },
    ),
  };
});
vi.mock('@/land/factory/url-to-revenue/saas-proof-card-cache', async () => {
  const actual = await vi.importActual<
    typeof import('@/land/factory/url-to-revenue/saas-proof-card-cache')
  >('@/land/factory/url-to-revenue/saas-proof-card-cache');
  return {
    ...actual,
    getCachedOrExtractSaasProofCard: vi.fn(async () => ({ cacheHit: false, card: null })),
  };
});

const HYBRID_DDL = `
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
  voiceover_r2_key TEXT,
  voiceover_audio_url TEXT,
  aroll_voiceover_r2_key TEXT,
  aroll_voiceover_audio_url TEXT,
  broll_r2_key TEXT,
  render_mode TEXT,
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

describe('extractHybridARollScript bRollScript', () => {
  it('returns body + CTA sentences after hookSegment without duplicating hookSegment', () => {
    const script = [
      'Stop paying ninety-nine dollars per seat for slow legacy project tools that waste your team hours.',
      'Every morning your engineers open twelve bloated tabs just to update one sprint ticket and wait five seconds per page load.',
      'Watch what happens when you switch to Linear with fifty millisecond shortcuts and live GitHub PR syncing.',
      'Grab the fourteen-day free trial via the toolkit link in my bio and use code MINH20 today.',
    ].join(' ');

    const extracted = extractHybridARollScript(script);
    expect(extracted.hookSegment).toContain('Stop paying ninety-nine dollars');
    expect(extracted.ctaSegment).toContain('Grab the fourteen-day free trial');
    expect(extracted.bRollScript).toBe(
      [
        'Every morning your engineers open twelve bloated tabs just to update one sprint ticket and wait five seconds per page load.',
        'Watch what happens when you switch to Linear with fifty millisecond shortcuts and live GitHub PR syncing.',
        'Grab the fourteen-day free trial via the toolkit link in my bio and use code MINH20 today.',
      ].join(' '),
    );
    expect(extracted.bRollScript).not.toContain('Stop paying ninety-nine dollars');
  });

  it('returns empty bRollScript for empty, short, and single-sentence scripts', () => {
    expect(extractHybridARollScript('').bRollScript).toBe('');
    expect(extractHybridARollScript('Short hook and CTA.').bRollScript).toBe('');
    const singleLongSentence =
      'This is one single long run-on narration sentence with more than thirty words and zero intermediate sentence boundaries so there are no subsequent sentences after the opening hook segment at all';
    expect(extractHybridARollScript(singleLongSentence).bRollScript).toBe('');
  });
});

describe('createNicheVideoCampaignSchema brollScreenR2Key & brollAssetUrl validation', () => {
  const validBase = {
    niche: 'saas_global' as const,
    blueprintId: 'saas_problem_agitation_solution',
    productName: 'FlowCRM',
    productUrl: 'https://flowcrm.example.com',
  };

  it('accepts safe R2 keys and https:// URLs and normalizes brollAssetUrl into brollScreenR2Key', () => {
    const withR2 = createNicheVideoCampaignSchema.safeParse({
      ...validBase,
      brollScreenR2Key: 'tenants/tenant_1/videos/run_1/broll-screen.mp4',
    });
    expect(withR2.success).toBe(true);
    if (withR2.success) {
      expect(withR2.data.brollScreenR2Key).toBe('tenants/tenant_1/videos/run_1/broll-screen.mp4');
    }

    const withAlias = createNicheVideoCampaignSchema.safeParse({
      ...validBase,
      brollAssetUrl: 'https://cdn.example.com/tenants/tenant_1/broll-ui.mp4',
    });
    expect(withAlias.success).toBe(true);
    if (withAlias.success) {
      expect(withAlias.data.brollScreenR2Key).toBe(
        'https://cdn.example.com/tenants/tenant_1/broll-ui.mp4',
      );
      expect('brollAssetUrl' in withAlias.data).toBe(false);
    }
  });

  it.each([
    'data:video/mp4;base64,AAAA',
    'javascript:alert(1)',
    'http://insecure.example.com/broll.mp4',
    '../etc/passwd',
    'tenants/t1/../t2/videos/broll.mp4',
    'https://cdn.example.com/tenants/t1/%2e%2e/secret.mp4',
    '/absolute/path/broll.mp4',
  ])('rejects unsafe broll asset value: %s', (badValue) => {
    expect(
      createNicheVideoCampaignSchema.safeParse({ ...validBase, brollScreenR2Key: badValue }).success,
    ).toBe(false);
    expect(
      createNicheVideoCampaignSchema.safeParse({ ...validBase, brollAssetUrl: badValue }).success,
    ).toBe(false);
  });
});

describe('Phase 1 -> Phase 2 brollScreenR2Key plumbing & Split Hybrid ElevenLabs TTS', () => {
  const userId = 'usr_hybrid_ceo_1';
  const personaId = 'pers_hybrid_kol_1';

  beforeEach(() => {
    vi.clearAllMocks();
    clearOrgIdCache();
    vi.mocked(authSession.getCurrentUser).mockResolvedValue({
      id: userId,
      email: 'ceo@hybrid.io',
      tier: 'PREMIUM',
    } as unknown as Awaited<ReturnType<typeof authSession.getCurrentUser>>);
    vi.mocked(killSwitchStore.getAffiliateKillSwitchState).mockResolvedValue({
      active: false,
      known: true,
    });
    vi.mocked(proofCardCache.getCachedOrExtractSaasProofCard).mockResolvedValue({
      cacheHit: false,
      card: null,
    });
    vi.mocked(byokMediaStaging.stageCustomerMediaBytes).mockImplementation(
      async (params) => ({
        storageKey: `tenants/${params.tenantId}/videos/${params.runId}/${params.filename}`,
        url: `https://r2.example.com/tenants/${params.tenantId}/videos/${params.runId}/${params.filename}`,
        backend: 'customer_fal_cdn',
      }),
    );
    vi.mocked(renderBarrel.generateNicheCampaignVoiceover).mockImplementation(
      async (_input, opts) => {
        const audioUrl = opts?.uploadToR2
          ? await opts.uploadToR2(new Uint8Array([1, 2, 3, 4]).buffer, 'audio/mpeg', 'voiceover.mp3')
          : 'https://r2.example.com/audio/fallback.mp3';
        return {
          success: true,
          provider: 'elevenlabs',
          audioUrl,
          durationSec: 25,
          format: 'mp3',
        } as unknown as Awaited<ReturnType<typeof renderBarrel.generateNicheCampaignVoiceover>>;
      },
    );
  });

  it('plumbs brollAssetUrl -> brollScreenR2Key through Phase 1 -> Phase 2 and splits ElevenLabs TTS into A-Roll and B-Roll tracks in Hybrid mode', async () => {
    const fake = createFakeD1([HYBRID_DDL]);
    const db = fake as unknown as D1Database;
    vi.mocked(dbClient.getD1).mockResolvedValue(db);

    fake._db
      .prepare(
        `INSERT INTO persona_profiles
           (id, tenant_id, slug, display_name, niche, contrarian_thesis, production_mode, created_at, updated_at)
         VALUES (?, ?, 'minh-hybrid', 'Minh Hybrid', 'b2b_saas', 'Stop overpaying for bloated CRM tools that slow down your team.', 0, '2026-12-01T00:00:00Z', '2026-12-01T00:00:00Z')`,
      )
      .run(personaId, userId);

    const brollKey = `tenants/${userId}/videos/custom_capture/broll-screen.mp4`;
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
      brollAssetUrl: brollKey,
      locale: 'en',
    });

    expect(phase1Res.success).toBe(true);
    const approvalId = phase1Res.success ? phase1Res.data?.approvalId : undefined;
    expect(approvalId).toBeDefined();

    const stagedApproval = await getCampaignApprovalById(db, userId, approvalId!);
    const stagedDispatch = JSON.parse(stagedApproval!.dispatchJson!) as Record<string, unknown>;
    expect(stagedDispatch.brollScreenR2Key).toBe(brollKey);

    const approved = await approveCampaignApprovalCAS(db, {
      tenantId: userId,
      approvalId: approvalId!,
      operatorId: userId,
    });
    expect(approved.ok).toBe(true);

    vi.mocked(inngest.send).mockClear();
    const cont = await sendApprovalContinuation(
      db,
      userId,
      approved.ok ? approved.value : stagedApproval!,
    );
    expect(cont).toEqual({ ok: true });

    const phase2Event = vi.mocked(inngest.send).mock.calls[0]?.[0] as unknown as {
      data: Record<string, unknown>;
    };
    expect(phase2Event.data.brollScreenR2Key).toBe(brollKey);

    const handler = await getDispatcherHandler();
    const phase2Result = await handler({
      event: { data: phase2Event.data },
      step: {
        run: async <T>(_name: string, fn: () => Promise<T>) => fn(),
        sendEvent: vi.fn(async () => undefined),
      },
    });

    expect(phase2Result.status).toBe('RENDER_QUEUED');
    expect(renderBarrel.generateNicheCampaignVoiceover).toHaveBeenCalledTimes(2);

    const extracted = extractHybridARollScript(phase2Result.script!.fullNarration);
    const ttsCalls = vi.mocked(renderBarrel.generateNicheCampaignVoiceover).mock.calls;
    expect(ttsCalls[0]?.[0].narrationText).toBe(extracted.hookSegment);
    const brollTtsText = ttsCalls[1]?.[0].narrationText ?? '';
    expect(brollTtsText).toContain('FlowCRM');
    expect(brollTtsText.length).toBeGreaterThan(20);
    expect(brollTtsText.toLowerCase()).not.toContain('commission possible');
    expect(brollTtsText.toLowerCase()).not.toContain('#ad');

    const uploadCalls = vi.mocked(byokMediaStaging.stageCustomerMediaBytes).mock.calls;
    expect(uploadCalls).toHaveLength(2);
    expect(uploadCalls[0]?.[0].filename).toBe('voiceover-aroll.mp3');
    expect(uploadCalls[1]?.[0].filename).toBe('voiceover-broll.mp3');

    const runId = phase2Result.runId!;
    const runRow = fake._db
      .prepare(
        `SELECT voiceover_r2_key, voiceover_audio_url, aroll_voiceover_r2_key, aroll_voiceover_audio_url, broll_r2_key, render_mode
         FROM affiliate_execution_runs WHERE id = ?`,
      )
      .get(runId) as {
      voiceover_r2_key: string | null;
      voiceover_audio_url: string | null;
      aroll_voiceover_r2_key: string | null;
      aroll_voiceover_audio_url: string | null;
      broll_r2_key: string | null;
      render_mode: string | null;
    };

    expect(runRow).toEqual({
      voiceover_r2_key: `tenants/${userId}/videos/${runId}/voiceover-broll.mp3`,
      voiceover_audio_url: `https://r2.example.com/tenants/${userId}/videos/${runId}/voiceover-broll.mp3`,
      aroll_voiceover_r2_key: `tenants/${userId}/videos/${runId}/voiceover-aroll.mp3`,
      aroll_voiceover_audio_url: `https://r2.example.com/tenants/${userId}/videos/${runId}/voiceover-aroll.mp3`,
      broll_r2_key: brollKey,
      render_mode: 'TIER_1_5_HYBRID_20_80',
    });
  });

  it('keeps single full voiceover upload and null A-Roll columns in non-Hybrid mode', async () => {
    const fake = createFakeD1([HYBRID_DDL]);
    const db = fake as unknown as D1Database;
    vi.mocked(dbClient.getD1).mockResolvedValue(db);

    const phase1Res = await dispatchNicheVideoCampaignCore({
      niche: 'saas_global',
      blueprintId: 'saas_problem_agitation_solution',
      productName: 'FlowCRM',
      productUrl: 'https://flowcrm.example.com',
      commissionTerms: '$150 flat per sale',
      jurisdiction: 'US',
      affiliateCode: 'AFF_FLOW_150',
      targetAccount: 'yt_shorts_nonhybrid',
      locale: 'en',
    });
    expect(phase1Res.success).toBe(true);
    const approvalId = phase1Res.success ? phase1Res.data?.approvalId : undefined;
    const stagedApproval = await getCampaignApprovalById(db, userId, approvalId!);

    const approved = await approveCampaignApprovalCAS(db, {
      tenantId: userId,
      approvalId: approvalId!,
      operatorId: userId,
    });
    expect(approved.ok).toBe(true);

    vi.mocked(inngest.send).mockClear();
    const cont = await sendApprovalContinuation(
      db,
      userId,
      approved.ok ? approved.value : stagedApproval!,
    );
    expect(cont).toEqual({ ok: true });
    const phase2Event = vi.mocked(inngest.send).mock.calls[0]?.[0] as unknown as {
      data: Record<string, unknown>;
    };

    const handler = await getDispatcherHandler();
    const phase2Result = await handler({
      event: { data: phase2Event.data },
      step: {
        run: async <T>(_name: string, fn: () => Promise<T>) => fn(),
        sendEvent: vi.fn(async () => undefined),
      },
    });

    expect(phase2Result.status).toBe('RENDER_QUEUED');
    expect(renderBarrel.generateNicheCampaignVoiceover).toHaveBeenCalledTimes(1);
    expect(
      vi.mocked(byokMediaStaging.stageCustomerMediaBytes).mock.calls[0]?.[0].filename,
    ).toBe('voiceover.mp3');

    const runId = phase2Result.runId!;
    const runRow = fake._db
      .prepare(
        `SELECT voiceover_r2_key, aroll_voiceover_r2_key, aroll_voiceover_audio_url, broll_r2_key, render_mode
         FROM affiliate_execution_runs WHERE id = ?`,
      )
      .get(runId) as {
      voiceover_r2_key: string | null;
      aroll_voiceover_r2_key: string | null;
      aroll_voiceover_audio_url: string | null;
      broll_r2_key: string | null;
      render_mode: string | null;
    };

    expect(runRow).toEqual({
      voiceover_r2_key: `tenants/${userId}/videos/${runId}/voiceover.mp3`,
      aroll_voiceover_r2_key: null,
      aroll_voiceover_audio_url: null,
      broll_r2_key: null,
      render_mode: null,
    });
  });

  it('aborts before B-Roll TTS and releases run when A-Roll TTS fails in Hybrid mode', async () => {
    const fake = createFakeD1([HYBRID_DDL]);
    const db = fake as unknown as D1Database;
    vi.mocked(dbClient.getD1).mockResolvedValue(db);

    fake._db
      .prepare(
        `INSERT INTO persona_profiles
           (id, tenant_id, slug, display_name, niche, contrarian_thesis, production_mode, created_at, updated_at)
         VALUES (?, ?, 'minh-fail', 'Minh Fail', 'b2b_saas', 'Stop paying for bloated tools.', 0, '2026-12-01T00:00:00Z', '2026-12-01T00:00:00Z')`,
      )
      .run(personaId, userId);

    const phase1Res = await dispatchNicheVideoCampaignCore({
      niche: 'saas_global',
      blueprintId: 'saas_problem_agitation_solution',
      productName: 'FlowCRM',
      productUrl: 'https://flowcrm.example.com',
      commissionTerms: '30% recurring 12 months',
      productPriceUsd: 19,
      jurisdiction: 'US',
      affiliateCode: 'AFF_FLOW_19',
      targetAccount: 'yt_shorts_fail',
      personaId,
      locale: 'en',
    });
    const approvalId = phase1Res.success ? phase1Res.data?.approvalId : undefined;
    const stagedApproval = await getCampaignApprovalById(db, userId, approvalId!);
    const approved = await approveCampaignApprovalCAS(db, {
      tenantId: userId,
      approvalId: approvalId!,
      operatorId: userId,
    });
    vi.mocked(inngest.send).mockClear();
    await sendApprovalContinuation(db, userId, approved.ok ? approved.value : stagedApproval!);
    const phase2Event = vi.mocked(inngest.send).mock.calls[0]?.[0] as unknown as {
      data: Record<string, unknown>;
    };

    vi.mocked(renderBarrel.generateNicheCampaignVoiceover).mockResolvedValueOnce({
      success: false,
      provider: 'elevenlabs',
      errorCode: 'ELEVENLABS_QUOTA',
      error: 'Quota exceeded',
    } as unknown as Awaited<ReturnType<typeof renderBarrel.generateNicheCampaignVoiceover>>);

    const handler = await getDispatcherHandler();
    const res = await handler({
      event: { data: phase2Event.data },
      step: {
        run: async <T>(_name: string, fn: () => Promise<T>) => fn(),
        sendEvent: vi.fn(async () => undefined),
      },
    });

    expect(res.status).toBe('FAILED');
    expect(renderBarrel.generateNicheCampaignVoiceover).toHaveBeenCalledTimes(1);
  });
});
