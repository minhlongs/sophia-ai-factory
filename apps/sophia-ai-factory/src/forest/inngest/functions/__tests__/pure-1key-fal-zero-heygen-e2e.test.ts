/**
 * Pure 1-Key `FAL_KEY` Zero-HeyGen End-to-End D1-Native Durable Workflow Proof.
 *
 * Drives the REAL Cloudflare-native D1 durable runner (`advanceTenantDurableWorkflows`
 * over `opc_durable_workflows` + `opc_durable_step_cache`) through:
 *   Phase 1 draft (`niche-video-dispatcher`)
 *   -> CEO approval (`approveCampaignApprovalCAS`)
 *   -> Phase 2 (`niche-video-dispatcher` -> `execution-render-worker` -> `execution-publish-worker`)
 *
 * Proves all 3 production scenarios with ONLY `fal-ai` configured (`0` HeyGen,
 * `0` OpenRouter, `0` Anthropic, `0` Sophia R2, `0` Inngest Cloud):
 *   (a) `productionMode: true` persona with `elevenlabsVoiceId: null` + `talkingHeadMode: 'fal_3key_economy'`
 *       -> bypasses `PERSONA_VOICE_CLONE_REQUIRED`, completes `state === 'rendered'`, 0 calls to HeyGen/ElevenLabs/OpenRouter.
 *   (b) Brand-new workspace where `Capital Ladder` selects `TIER_1_PROBE_STATIC` + `talkingHeadMode: 'fal_3key_economy'`
 *       (and also without `talkingHeadMode` when only `fal-ai` is connected)
 *       -> 0 `HYBRID_AROLL_AUDIO_REQUIRED` or `CREDENTIALS_MISSING` crashes, `state === 'rendered'`, 0 HeyGen calls.
 *   (c) Legacy workspace with an expired/401 `elevenlabs` key + valid `fal-ai` key
 *       -> automatically fails over to 1-Key `fal-ai/elevenlabs/tts/eleven-v3` and completes `state === 'rendered'`, 0 HeyGen calls.
 *
 * @module forest/inngest/functions/__tests__/pure-1key-fal-zero-heygen-e2e.test
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createFakeD1 } from '@/seed/testing/fake-d1-sqlite';
import { reset as resetCircuitBreaker } from '@/seed/security/circuit-breaker';
import { clearUgcScriptSynthesisCache } from '@/tree/video/ugc-authenticity/llm-ugc-script-writer';

const mocks = vi.hoisted(() => ({
  mockGetD1: vi.fn<() => Promise<D1Database | null>>(),
  mockGetKillState: vi.fn(async () => ({ active: false, known: true })),
  mockGetHeyGenKey: vi.fn(async () => null),
  mockLookupUserApiKey: vi.fn(),
}));

vi.mock('@/seed/db/client', () => ({
  getD1: mocks.mockGetD1,
  createServerClient: vi.fn(() => ({})),
}));

vi.mock('@/tree/affiliate/kill-switch/kill-switch-store', () => ({
  getAffiliateKillSwitchState: mocks.mockGetKillState,
  isAffiliateKillSwitchActive: vi.fn(async () => false),
}));

vi.mock('@/tree/credentials/get-provider-key', () => ({
  getHeyGenKey: mocks.mockGetHeyGenKey,
}));

vi.mock('@/tree/byok/user-api-key-store', () => ({
  lookupUserApiKey: mocks.mockLookupUserApiKey,
}));

import { enqueueDurableWorkflow } from '@/seed/workflows/durable-workflow-queue';
import {
  approveCampaignApprovalCAS,
  getCampaignApprovalById,
} from '@/tree/affiliate/approval/campaign-approval-repo';
import { advanceTenantDurableWorkflows } from '@/forest/inngest/native-runner';

const MIGRATION_0542_SQL = readFileSync(
  resolve(process.cwd(), 'migrations/0542_opc_durable_workflows.sql'),
  'utf8',
);

const CORE_TABLES_DDL = [
  `CREATE TABLE agent_campaign_approvals (
    id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, campaign_id TEXT NOT NULL,
    niche TEXT NOT NULL, jurisdiction TEXT NOT NULL, approval_payload_hash TEXT NOT NULL,
    estimated_render_cost_cents INTEGER NOT NULL DEFAULT 0, status TEXT NOT NULL DEFAULT 'pending_ceo',
    approved_by TEXT, approved_at INTEGER, invalidated_reason TEXT,
    payload_json TEXT, dispatch_json TEXT, expires_at INTEGER,
    revoked_by TEXT, revoked_at INTEGER, executed_at INTEGER, rejection_reason TEXT,
    created_at INTEGER NOT NULL
  );`,
  `CREATE TABLE affiliate_execution_runs (
    id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, campaign_id TEXT NOT NULL,
    offer_id TEXT, approval_id TEXT, idempotency_key TEXT NOT NULL,
    state TEXT NOT NULL DEFAULT 'approval_pending', locale TEXT NOT NULL DEFAULT 'en',
    market TEXT, artifact_id TEXT, channel_id TEXT,
    reserved_cost_cents INTEGER NOT NULL DEFAULT 0, actual_cost_cents INTEGER,
    failure_reason TEXT, provider_job_id TEXT, render_attempts INTEGER NOT NULL DEFAULT 0,
    voiceover_r2_key TEXT, voiceover_audio_url TEXT,
    broll_r2_key TEXT, aroll_voiceover_r2_key TEXT, aroll_voiceover_audio_url TEXT,
    render_mode TEXT,
    created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL
  );`,
  `CREATE UNIQUE INDEX idx_runs_idem ON affiliate_execution_runs(tenant_id, idempotency_key);`,
  `CREATE TABLE affiliate_media_artifacts (
    id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, run_id TEXT NOT NULL,
    storage_key TEXT NOT NULL, media_type TEXT NOT NULL, byte_size INTEGER NOT NULL,
    duration_sec INTEGER, checksum_sha256 TEXT NOT NULL, is_fixture INTEGER NOT NULL DEFAULT 0,
    verified_at INTEGER NOT NULL, created_at INTEGER NOT NULL
  );`,
  `CREATE UNIQUE INDEX idx_artifacts_run_storage ON affiliate_media_artifacts(tenant_id, run_id, storage_key);`,
  `CREATE TABLE persona_profiles (
    id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, slug TEXT NOT NULL,
    display_name TEXT NOT NULL, niche TEXT NOT NULL,
    heygen_avatar_look_id TEXT, elevenlabs_voice_id TEXT,
    anchor_stack_json TEXT NOT NULL DEFAULT '[]',
    contrarian_thesis TEXT NOT NULL DEFAULT '',
    tone_rules_json TEXT NOT NULL DEFAULT '{}',
    production_mode INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL, updated_at TEXT NOT NULL
  );`,
  `CREATE TABLE persona_hook_vault (
    id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, persona_id TEXT NOT NULL,
    campaign_id TEXT, hook_pattern TEXT NOT NULL,
    zoom_template TEXT NOT NULL DEFAULT 'cursor_spring_1.6x',
    angle_type TEXT NOT NULL DEFAULT 'contrarian',
    clicks INTEGER NOT NULL DEFAULT 0, conversions INTEGER NOT NULL DEFAULT 0,
    revenue_cents INTEGER NOT NULL DEFAULT 0, cost_cents INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'active',
    created_at TEXT NOT NULL, updated_at TEXT NOT NULL
  );`,
  `CREATE TABLE roi_records (
    id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL, entity_type TEXT NOT NULL,
    entity_id TEXT NOT NULL, revenue_cents INTEGER NOT NULL DEFAULT 0,
    cost_cents INTEGER NOT NULL DEFAULT 0, roi REAL NOT NULL DEFAULT 0,
    channel TEXT, recorded_at INTEGER NOT NULL
  );`,
  `CREATE TABLE social_accounts (
    id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, platform TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'active'
  );`,
  `CREATE TABLE publishing_channels (
    id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, user_id TEXT NOT NULL,
    provider TEXT NOT NULL, external_account_id TEXT NOT NULL,
    display_name TEXT, access_token TEXT NOT NULL, refresh_token TEXT,
    expires_at INTEGER, status TEXT NOT NULL DEFAULT 'active',
    created_at INTEGER NOT NULL DEFAULT 0, updated_at INTEGER NOT NULL DEFAULT 0
  );`,
];

async function createFullPipelineD1(): Promise<D1Database> {
  const db = createFakeD1(CORE_TABLES_DDL);
  const stripped = MIGRATION_0542_SQL.replace(/^\s*--.*$/gm, '');
  for (const sql of stripped.split(';').map((s) => s.trim()).filter(Boolean)) {
    await db.prepare(sql).run();
  }
  return db as unknown as D1Database;
}

/** Valid minimal ISO BMFF ftyp+moov header bytes for MP4 magic-byte verification. */
const FAKE_MP4_BYTES = new Uint8Array([
  0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70, // ....ftyp
  0x69, 0x73, 0x6f, 0x6d, 0x00, 0x00, 0x02, 0x00, // isom....
  0x69, 0x73, 0x6f, 0x6d, 0x69, 0x73, 0x6f, 0x32, // isomiso2
  0x00, 0x00, 0x00, 0x08, 0x6d, 0x6f, 0x6f, 0x76, // ....moov
]);

function createPureFalNetworkStub(options: { elevenlabsHttpStatus?: number } = {}) {
  const calledUrls: string[] = [];
  const calledHosts = new Set<string>();

  const stubFetch: typeof fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const rawUrl = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
    const parsed = new URL(rawUrl);
    calledUrls.push(rawUrl);
    calledHosts.add(parsed.hostname.toLowerCase());

    if (parsed.hostname === 'api.elevenlabs.io') {
      const status = options.elevenlabsHttpStatus ?? 401;
      return new Response(JSON.stringify({ detail: { status: 'invalid_api_key' } }), {
        status,
        headers: { 'content-type': 'application/json' },
      });
    }

    if (parsed.hostname === 'fal.run' && parsed.pathname.includes('/openrouter/router/')) {
      return Response.json({
        choices: [
          {
            message: {
              content: JSON.stringify({
                scenes: [
                  {
                    sceneNumber: 1,
                    role: 'hook',
                    narration: 'Stop paying ninety-nine dollars a seat for bloated sprint tools.',
                    onScreenText: 'Stop paying $99/seat',
                  },
                  {
                    sceneNumber: 2,
                    role: 'agitation',
                    narration: 'Your engineers waste ten hours every week fighting slow tabs.',
                    onScreenText: '10 hrs/wk wasted',
                  },
                  {
                    sceneNumber: 3,
                    role: 'solution',
                    narration: 'Linear cuts triage time in half with fifty millisecond shortcuts.',
                    onScreenText: '50ms Linear workflow',
                  },
                  {
                    sceneNumber: 4,
                    role: 'cta',
                    narration: 'Grab the free trial via the pinned comment with code MINH20.',
                    onScreenText: 'Code MINH20 in bio',
                  },
                ],
              }),
            },
          },
        ],
      });
    }

    if (parsed.hostname === 'fal.run' && parsed.pathname.includes('/elevenlabs/tts/eleven-v3')) {
      return Response.json({
        audio: { url: 'https://v3.fal.media/files/1key-tts-audio.mp3', duration: 9.2 },
        timestamps: [
          { text: 'Stop', start: 0.0, end: 0.3 },
          { text: 'paying', start: 0.31, end: 0.65 },
        ],
      });
    }

    if (
      (parsed.hostname === 'fal.run' || parsed.hostname === 'queue.fal.run') &&
      (parsed.pathname.includes('/flux/') ||
        parsed.pathname.includes('/flux-pro/') ||
        parsed.pathname.includes('/flux-2-pro'))
    ) {
      return Response.json({
        request_id: 'flux_req_1',
        status: 'COMPLETED',
        images: [{ url: 'https://v3.fal.media/files/1key-kol-portrait-9x16.png' }],
      });
    }

    if (
      parsed.hostname === 'queue.fal.run' &&
      (parsed.pathname.includes('/kling-video/') ||
        parsed.pathname.includes('/veo3.1/') ||
        parsed.pathname.includes('/wan/') ||
        parsed.pathname.includes('/bytedance/') ||
        parsed.pathname.includes('/minimax/'))
    ) {
      return Response.json({
        request_id: 'fal_video_req_1',
        status: 'COMPLETED',
        video: { url: 'https://v3.fal.media/files/1key-kling-aroll.mp4' },
      });
    }

    if (
      parsed.hostname === 'queue.fal.run' &&
      (parsed.pathname.includes('/ffmpeg-api/') ||
        parsed.pathname.includes('/workflow-utilities/auto-subtitle'))
    ) {
      return Response.json({
        request_id: 'ffmpeg_req_1',
        status: 'COMPLETED',
        video_url: 'https://v3.fal.media/files/1key-final-composed-9x16.mp4',
      });
    }

    if (parsed.hostname === 'v3.fal.media') {
      const method = (init?.method ?? 'GET').toUpperCase();
      if (method === 'HEAD') {
        return new Response(null, {
          status: 200,
          headers: {
            'content-type': 'video/mp4',
            'content-length': String(FAKE_MP4_BYTES.byteLength),
          },
        });
      }
      return new Response(FAKE_MP4_BYTES, {
        status: 200,
        headers: {
          'content-type': 'video/mp4',
          'content-length': String(FAKE_MP4_BYTES.byteLength),
        },
      });
    }

    return new Response(`Unexpected URL in pure-FAL test: ${rawUrl}`, { status: 500 });
  });

  return { stubFetch, calledUrls, calledHosts };
}

async function runFullApprovedWorkflowToCompletion(params: {
  db: D1Database;
  tenantId: string;
  userId: string;
  dispatchData: Record<string, unknown>;
}) {
  let clock = 1_750_000_000_000;
  const { db, tenantId, userId, dispatchData } = params;

  // Phase 1: enqueue draft via real D1 durable workflow
  await enqueueDurableWorkflow(db, {
    id: `dispatch:draft_${String(dispatchData.idempotencyKey)}`,
    tenantId,
    workflowName: 'niche-video-dispatcher',
    eventData: dispatchData,
    nowMs: clock,
  });

  const phase1Tick = await advanceTenantDurableWorkflows(db, tenantId, {
    now: () => clock,
    timeBudgetMs: 25_000,
    childChainBudgetMs: 20_000,
  });
  expect(phase1Tick.failed).toBe(0);
  expect(phase1Tick.completed).toBe(1);

  const approvalRow = await db
    .prepare(`SELECT id, approval_payload_hash, dispatch_json FROM agent_campaign_approvals WHERE tenant_id = ? ORDER BY created_at DESC LIMIT 1`)
    .bind(tenantId)
    .first<{ id: string; approval_payload_hash: string; dispatch_json: string }>();
  expect(approvalRow?.id).toBeTruthy();

  // CEO approves draft
  const approved = await approveCampaignApprovalCAS(db, {
    tenantId,
    approvalId: approvalRow!.id,
    operatorId: userId,
  });
  expect(approved.ok).toBe(true);

  const freshApproval = await getCampaignApprovalById(db, tenantId, approvalRow!.id);
  const continuationDispatch = {
    ...dispatchData,
    ...(JSON.parse(freshApproval!.dispatchJson ?? '{}') as Record<string, unknown>),
    tenantId,
    approvalId: approvalRow!.id,
    approvalHash: approvalRow!.approval_payload_hash,
    termsVerified: true,
  };

  // Phase 2: enqueue approved continuation -> chains dispatcher -> render-worker -> publish-worker
  clock += 1_000;
  await enqueueDurableWorkflow(db, {
    id: `dispatch:${approvalRow!.id}`,
    tenantId,
    workflowName: 'niche-video-dispatcher',
    eventData: continuationDispatch,
    nowMs: clock,
  });

  for (let tick = 0; tick < 8; tick += 1) {
    const summary = await advanceTenantDurableWorkflows(db, tenantId, {
      now: () => clock,
      timeBudgetMs: 25_000,
      childChainBudgetMs: 20_000,
    });
    expect(summary.outcomes.filter((o) => o.status === 'failed')).toEqual([]);
    expect(summary.failed).toBe(0);
    const pendingRow = await db
      .prepare(
        `SELECT COUNT(*) AS cnt FROM opc_durable_workflows
          WHERE tenant_id = ? AND status IN ('pending', 'sleeping', 'running')`,
      )
      .bind(tenantId)
      .first<{ cnt: number }>();
    if ((pendingRow?.cnt ?? 0) === 0) break;
    clock += 20_000;
  }

  const runRow = await db
    .prepare(
      `SELECT id, state, artifact_id, failure_reason, voiceover_audio_url, aroll_voiceover_audio_url, broll_r2_key
         FROM affiliate_execution_runs
        WHERE tenant_id = ?
        ORDER BY created_at DESC LIMIT 1`,
    )
    .bind(tenantId)
    .first<{
      id: string;
      state: string;
      artifact_id: string | null;
      failure_reason: string | null;
      voiceover_audio_url: string | null;
      aroll_voiceover_audio_url: string | null;
      broll_r2_key: string | null;
    }>();

  const artifactRow = runRow?.artifact_id
    ? await db
        .prepare(`SELECT id, storage_key, media_type, byte_size, checksum_sha256 FROM affiliate_media_artifacts WHERE id = ?`)
        .bind(runRow.artifact_id)
        .first<{ id: string; storage_key: string; media_type: string; byte_size: number; checksum_sha256: string }>()
    : null;

  return { runRow, artifactRow };
}

describe('Pure 1-Key FAL_KEY Zero-HeyGen E2E (Real D1 Durable Workflow Runner)', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.clearAllMocks();
    clearUgcScriptSynthesisCache();
    resetCircuitBreaker('fal-tts');
    resetCircuitBreaker('fal-ai');
    resetCircuitBreaker('fal-compose');
    resetCircuitBreaker('ugc-script-fal-ai');
    mocks.mockGetHeyGenKey.mockResolvedValue(null);
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it('Scenario A: productionMode persona with null elevenlabsVoiceId + fal_3key_economy renders end-to-end with ONLY fal-ai key (0 HeyGen/ElevenLabs/OpenRouter calls)', async () => {
    const db = await createFullPipelineD1();
    mocks.mockGetD1.mockResolvedValue(db);
    mocks.mockLookupUserApiKey.mockImplementation(async (_owner: string, provider: string) =>
      provider === 'fal-ai'
        ? { status: 'FOUND' as const, key: 'fal_pure_1key_test_secret' }
        : { status: 'NOT_CONFIGURED' as const },
    );

    // Seed productionMode=1 persona with NO elevenlabs_voice_id (Bug #1 regression!)
    await db
      .prepare(
        `INSERT INTO persona_profiles
           (id, tenant_id, slug, display_name, niche, heygen_avatar_look_id, elevenlabs_voice_id, production_mode, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, NULL, NULL, 1, '2026-12-22T00:00:00Z', '2026-12-22T00:00:00Z')`,
      )
      .bind('persona_kol_1', 'ws_pure_a', 'minh-kol', 'Minh KOL', 'saas_global')
      .run();

    const { stubFetch, calledHosts } = createPureFalNetworkStub();
    globalThis.fetch = stubFetch;

    const { runRow, artifactRow } = await runFullApprovedWorkflowToCompletion({
      db,
      tenantId: 'ws_pure_a',
      userId: 'user_pure_a',
      dispatchData: {
        userId: 'user_pure_a',
        tenantId: 'ws_pure_a',
        offerId: 'offer_linear',
        termsVerified: true,
        idempotencyKey: 'ws_pure_a:camp_scen_a',
        campaignId: 'camp_scen_a',
        niche: 'saas_global',
        blueprintId: 'saas_problem_agitation_solution',
        productName: 'Linear',
        productUrl: 'https://linear.app',
        jurisdiction: 'GLOBAL',
        affiliateCode: 'MINH20',
        vanityCoupon: 'MINH20',
        locale: 'en',
        commissionUsd: 60,
        estimatedVideoCostUsd: 0.35,
        maxRenderCostCents: 250,
        channelIntent: 'SEARCH_HIGH_INTENT',
        renderMode: 'TIER_1_5_HYBRID_20_80',
        talkingHeadMode: 'fal_3key_economy',
        personaId: 'persona_kol_1',
      },
    });

    expect(runRow?.failure_reason).toBe('publish_skipped_no_channel');
    expect(runRow?.state).toBe('rendered');
    expect(runRow?.aroll_voiceover_audio_url).toBe('https://v3.fal.media/files/1key-tts-audio.mp3');
    expect(artifactRow?.storage_key).toBe('https://v3.fal.media/files/1key-final-composed-9x16.mp4');
    expect(artifactRow?.media_type).toBe('video/mp4');
    expect(artifactRow?.byte_size).toBeGreaterThan(0);

    // Zero calls to legacy 3rd-party hosts
    expect(calledHosts.has('api.heygen.com')).toBe(false);
    expect(calledHosts.has('api.elevenlabs.io')).toBe(false);
    expect(calledHosts.has('openrouter.ai')).toBe(false);
    expect(calledHosts.has('api.anthropic.com')).toBe(false);
    expect(calledHosts.has('fal.run')).toBe(true);
    expect(calledHosts.has('queue.fal.run')).toBe(true);
  });

  it('Scenario B: Capital Ladder TIER_1_PROBE_STATIC brand-new workspace renders end-to-end without HYBRID_AROLL_AUDIO_REQUIRED or HeyGen calls', async () => {
    const db = await createFullPipelineD1();
    mocks.mockGetD1.mockResolvedValue(db);
    mocks.mockLookupUserApiKey.mockImplementation(async (_owner: string, provider: string) =>
      provider === 'fal-ai'
        ? { status: 'FOUND' as const, key: 'fal_pure_1key_probe_secret' }
        : { status: 'NOT_CONFIGURED' as const },
    );

    const { stubFetch, calledHosts } = createPureFalNetworkStub();
    globalThis.fetch = stubFetch;

    const { runRow, artifactRow } = await runFullApprovedWorkflowToCompletion({
      db,
      tenantId: 'ws_pure_b',
      userId: 'user_pure_b',
      dispatchData: {
        userId: 'user_pure_b',
        tenantId: 'ws_pure_b',
        offerId: 'offer_notion',
        termsVerified: true,
        idempotencyKey: 'ws_pure_b:camp_scen_b',
        campaignId: 'camp_scen_b',
        niche: 'saas_global',
        blueprintId: 'saas_problem_agitation_solution',
        productName: 'Notion AI',
        productUrl: 'https://notion.so',
        jurisdiction: 'GLOBAL',
        affiliateCode: 'NOTION20',
        locale: 'en',
        commissionUsd: 50,
        estimatedVideoCostUsd: 0.35,
        maxRenderCostCents: 40,
        channelIntent: 'SEARCH_HIGH_INTENT',
        renderMode: 'TIER_1_PROBE_STATIC',
        // Explicitly test default talkingHeadMode (omitted) on a 100% FAL-only account!
      },
    });

    expect(runRow?.failure_reason).toBe('publish_skipped_no_channel');
    expect(runRow?.state).toBe('rendered');
    expect(artifactRow?.storage_key).toBe('https://v3.fal.media/files/1key-final-composed-9x16.mp4');
    expect(calledHosts.has('api.heygen.com')).toBe(false);
    expect(calledHosts.has('api.elevenlabs.io')).toBe(false);
    expect(calledHosts.has('openrouter.ai')).toBe(false);
  });

  it('Scenario C: Workspace with expired/401 legacy ElevenLabs key + funded FAL_KEY fails over to fal-tts and renders cleanly with 0 HeyGen calls', async () => {
    const db = await createFullPipelineD1();
    mocks.mockGetD1.mockResolvedValue(db);
    mocks.mockLookupUserApiKey.mockImplementation(async (_owner: string, provider: string) => {
      if (provider === 'fal-ai') return { status: 'FOUND' as const, key: 'fal_pure_1key_failover_secret' };
      if (provider === 'elevenlabs') return { status: 'FOUND' as const, key: 'el_expired_legacy_key_401' };
      return { status: 'NOT_CONFIGURED' as const };
    });

    const { stubFetch, calledHosts } = createPureFalNetworkStub({ elevenlabsHttpStatus: 401 });
    globalThis.fetch = stubFetch;

    const { runRow, artifactRow } = await runFullApprovedWorkflowToCompletion({
      db,
      tenantId: 'ws_pure_c',
      userId: 'user_pure_c',
      dispatchData: {
        userId: 'user_pure_c',
        tenantId: 'ws_pure_c',
        offerId: 'offer_figma',
        termsVerified: true,
        idempotencyKey: 'ws_pure_c:camp_scen_c',
        campaignId: 'camp_scen_c',
        niche: 'saas_global',
        blueprintId: 'saas_problem_agitation_solution',
        productName: 'Figma',
        productUrl: 'https://figma.com',
        jurisdiction: 'GLOBAL',
        affiliateCode: 'FIGMA10',
        locale: 'en',
        commissionUsd: 45,
        estimatedVideoCostUsd: 0.35,
        maxRenderCostCents: 40,
        channelIntent: 'SEARCH_HIGH_INTENT',
        renderMode: 'TIER_1_5_HYBRID_20_80',
      },
    });

    expect(runRow?.failure_reason).toBe('publish_skipped_no_channel');
    expect(runRow?.state).toBe('rendered');
    expect(runRow?.aroll_voiceover_audio_url).toBe('https://v3.fal.media/files/1key-tts-audio.mp3');
    expect(artifactRow?.storage_key).toBe('https://v3.fal.media/files/1key-final-composed-9x16.mp4');
    expect(calledHosts.has('api.heygen.com')).toBe(false);
    expect(calledHosts.has('openrouter.ai')).toBe(false);
    expect(calledHosts.has('fal.run')).toBe(true);
    expect(calledHosts.has('queue.fal.run')).toBe(true);
  });
});
