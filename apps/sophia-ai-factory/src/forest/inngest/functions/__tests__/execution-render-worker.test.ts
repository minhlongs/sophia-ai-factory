/**
 * Execution Render Worker tests — durable render with verified media.
 *
 * Uses the labeled fixture adapter (never production code paths for bytes),
 * an in-memory R2 bucket, and a SQLite-backed D1 fake. Proves: happy-path
 * render_queued → rendered with checksum-from-bytes, kill-after-approve
 * blocking, missing-credential failure, provider-failure recording, submit
 * idempotency on replay, and convergence when already rendered.
 *
 * @module forest/inngest/functions/__tests__/execution-render-worker.test
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  estimateAdaptiveBrollDurationSec,
  shouldSkipCloudAutoSubtitle,
} from '../execution-render-subtitle-guard';

type StepRunFn = <T>(name: string, fn: () => Promise<T>) => Promise<T>;
type Handler = (ctx: {
  event: { data: { tenantId: string; runId: string } };
  step: { run: StepRunFn; sleep: (name: string, duration: string) => Promise<void> };
}) => Promise<Record<string, unknown>>;

vi.mock('@/seed/inngest/client', () => ({
  inngest: {
    createFunction: (_config: unknown, _trigger: unknown, handler: Handler) => ({
      id: 'execution-render-worker',
      _handler: handler,
    }),
  },
}));

vi.mock('@/seed/utils/logger-utility', () => {
  const mockLogger = {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
    debug: vi.fn(),
    withRequestId: () => mockLogger,
  };
  return {
    logger: mockLogger,
    createLogger: () => mockLogger,
  };
});

const mocks = vi.hoisted(() => ({
  mockGetD1: vi.fn(),
  mockGetKillState: vi.fn(async () => ({ active: false, known: true })),
  mockGetHeyGenKey: vi.fn(
    async (): Promise<{ key: string; source: string } | null> => ({
      key: 'key_byok_1',
      source: 'user',
    }),
  ),
  mockLookupUserApiKey: vi.fn(
    async (
      _owner?: string,
      _provider?: string,
      _tenantId?: string,
    ): Promise<{ status: 'FOUND'; key: string } | { status: 'NOT_CONFIGURED' }> => ({
      status: 'NOT_CONFIGURED',
    }),
  ),
  mockGetPersonaById: vi.fn(
    async (): Promise<{
      heygenAvatarLookId: string | null;
      elevenlabsVoiceId: string | null;
      productionMode: boolean;
    } | null> => null,
  ),
  mockPut: vi.fn(async (_key: string, _body: unknown, _opts?: unknown): Promise<void> => {}),
}));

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

vi.mock('@/land/personas', () => ({
  getPersonaById: mocks.mockGetPersonaById,
}));

vi.mock('@/land/video/storage/r2-binding', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/land/video/storage/r2-binding')>();
  return {
    ...actual,
    getVideoBucket: vi.fn(async () => ({
      bucket: { put: mocks.mockPut },
      publicBaseUrl: null,
    })),
  };
});

import { createFakeD1 } from '@/seed/testing/fake-d1-sqlite';
import { createCampaignApproval } from '@/tree/affiliate/approval/campaign-approval-repo';
import { beginExecutionRun, getExecutionRun } from '@/tree/affiliate/execution';
import type { CampaignApprovalPayload } from '@/seed/security/approval-payload-hash';
import {
  createExecutionRenderWorker,
  resolveExactBrollDurationSec,
  type ResolvedHybridContext,
} from '../execution-render-worker';
import {
  createFixtureRenderAdapter,
  type FixtureScenario,
} from '@/land/video/render/fixture-render-adapter';
import { sha256Hex } from '@/land/video/render/render-adapter';

const SCHEMA = [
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
  `CREATE TABLE roi_records (
    id TEXT PRIMARY KEY,
    workspace_id TEXT NOT NULL,
    entity_type TEXT NOT NULL,
    entity_id TEXT NOT NULL,
    revenue_cents INTEGER NOT NULL DEFAULT 0,
    cost_cents INTEGER NOT NULL DEFAULT 0,
    roi REAL NOT NULL DEFAULT 0,
    channel TEXT,
    recorded_at INTEGER NOT NULL
  );`,
];

const basePayload: CampaignApprovalPayload = {
  scriptBody: 'Honest review of Acme SaaS for agencies',
  affiliateTargetUrl: 'https://sophia.ai/r/acme',
  jurisdiction: 'US',
  disclosureText: '#ad — affiliate link',
  maxRenderCostCents: 50,
};

const mockStep = {
  run: (async <T>(_name: string, fn: () => Promise<T>): Promise<T> => fn()) as StepRunFn,
  sleep: async () => {},
};

function getHandler(scenario: FixtureScenario = 'success'): Handler {
  const fn = createExecutionRenderWorker(createFixtureRenderAdapter(scenario)) as unknown as {
    _handler: Handler;
  };
  return fn._handler;
}

describe('executionRenderWorker', () => {
  let db: D1Database;

  beforeEach(() => {
    vi.clearAllMocks();
    delete process.env.SOPHIA_ALLOW_OPERATOR_R2_FALLBACK;
    mocks.mockGetKillState.mockResolvedValue({ active: false, known: true });
    mocks.mockGetHeyGenKey.mockResolvedValue({ key: 'key_byok_1', source: 'user' });
    mocks.mockLookupUserApiKey.mockResolvedValue({ status: 'NOT_CONFIGURED' });
    mocks.mockGetPersonaById.mockResolvedValue(null);
    db = createFakeD1(SCHEMA) as unknown as D1Database;
    mocks.mockGetD1.mockResolvedValue(db);
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        new Response(null, {
          status: 200,
          headers: { 'content-type': 'video/mp4', 'content-length': '4096', etag: '"fixture-etag"' },
        }),
      ),
    );
  });

  async function seedQueuedRun(): Promise<{ approvalId: string; runId: string }> {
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
        productName: 'Acme',
        productUrl: 'https://acme.example/signup',
      },
      status: 'approved',
      approvedBy: 'ceo_1',
    });
    if (!created.ok) throw new Error(created.error.message);
    const begun = await beginExecutionRun(db, {
      tenantId: 'ws_1',
      campaignId: 'camp_1',
      offerId: 'offer_1',
      approvalId: created.value.id,
      idempotencyKey: 'ws_1:camp_1',
      reservedCostCents: 50,
    });
    if (!begun.ok) throw new Error(begun.error);
    await db
      .prepare(`UPDATE affiliate_execution_runs SET state = 'render_queued' WHERE id = ?`)
      .bind(begun.value.id)
      .run();
    return { approvalId: created.value.id, runId: begun.value.id };
  }

  it('renders a queued run: submit once, poll, store bytes, record checksum-from-bytes', async () => {
    const { runId } = await seedQueuedRun();
    const result = await getHandler()({
      event: { data: { tenantId: 'ws_1', runId } },
      step: mockStep,
    });

    expect(result.status).toBe('RENDERED');
    const run = await getExecutionRun(db, 'ws_1', runId);
    expect(run?.state).toBe('rendered');
    expect(run?.providerJobId).toBe('fixture_job_success');
    expect(run?.artifactId).toBe(`art_${runId}`);
    // Cost: reserved from the approval; actual unknown from the provider.
    expect(run?.reservedCostCents).toBe(50);
    expect(run?.actualCostCents).toBeNull();

    // Zero-COGS default: 0 bytes written to Sophia VIDEO_BUCKET; metadata URL stored in D1.
    expect(mocks.mockPut).toHaveBeenCalledTimes(0);

    const artifact = await db
      .prepare(`SELECT * FROM affiliate_media_artifacts WHERE run_id = ?`)
      .bind(runId)
      .first<Record<string, unknown>>();
    expect(artifact).not.toBeNull();
    expect(artifact?.storage_key).toBe('https://cdn.fixture.invalid/render.mp4');
    expect(artifact?.byte_size).toBe(4096);
    expect(String(artifact?.checksum_sha256)).toMatch(/^[0-9a-f]{64}$/);
    expect(artifact?.is_fixture).toBe(0);
    expect(result.checksumSha256).toBe(artifact?.checksum_sha256);
    expect(result.roiCostRecorded).toBe(true);

    // Settled render cost is recorded into roi_records idempotently under render_<runId>.
    const roiRow = await db
      .prepare(`SELECT id, workspace_id, entity_type, entity_id, revenue_cents, cost_cents FROM roi_records WHERE id = ?`)
      .bind(`roi_render_${runId}`)
      .first<Record<string, unknown>>();
    expect(roiRow).toEqual({
      id: `roi_render_${runId}`,
      workspace_id: 'ws_1',
      entity_type: 'campaign',
      entity_id: 'camp_1',
      revenue_cents: 0,
      cost_cents: 50,
    });
  });

  it('blocks (not fails) when the kill switch flips after queue', async () => {
    mocks.mockGetKillState.mockResolvedValue({ active: true, known: true });
    const { runId } = await seedQueuedRun();
    const result = await getHandler()({
      event: { data: { tenantId: 'ws_1', runId } },
      step: mockStep,
    });
    expect(result.status).toBe('BLOCKED');
    const run = await getExecutionRun(db, 'ws_1', runId);
    expect(run?.state).toBe('blocked');
    expect(mocks.mockPut).not.toHaveBeenCalled();
  });

  it('falls back to canonical user_api_keys store for heygen when legacy getHeyGenKey returns null', async () => {
    mocks.mockGetHeyGenKey.mockResolvedValue(null);
    mocks.mockLookupUserApiKey.mockImplementation(async (_owner, provider) =>
      provider === 'heygen'
        ? { status: 'FOUND' as const, key: 'heygen_from_user_api_keys' }
        : { status: 'NOT_CONFIGURED' as const },
    );
    const { runId } = await seedQueuedRun();
    const result = await getHandler()({
      event: { data: { tenantId: 'ws_1', runId } },
      step: mockStep,
    });
    expect(result.status).toBe('RENDERED');
    expect(mocks.mockLookupUserApiKey).toHaveBeenCalledWith('ceo_1', 'heygen', 'ws_1');
  });

  it('fails truthfully when no BYOK key is connected and retains incurred TTS cost (actual_cost_cents) while releasing unused render reserve', async () => {
    mocks.mockGetHeyGenKey.mockResolvedValue(null);
    const { runId } = await seedQueuedRun();
    const result = await getHandler()({
      event: { data: { tenantId: 'ws_1', runId } },
      step: mockStep,
    });
    expect(result.status).toBe('FAILED');
    expect(result.reason).toBe('CREDENTIALS_MISSING');
    const run = await getExecutionRun(db, 'ws_1', runId);
    expect(run?.state).toBe('failed');
    expect(run?.failureReason).toContain('CREDENTIALS_MISSING');
    // 50 cents TTS reserve remains committed; any unused render reserve is released
    expect(run?.actualCostCents).toBe(50);

    const roiRow = await db
      .prepare(`SELECT id, workspace_id, entity_type, entity_id, revenue_cents, cost_cents FROM roi_records WHERE id = ?`)
      .bind(`roi_render_${runId}`)
      .first<Record<string, unknown>>();
    expect(roiRow).toEqual({
      id: `roi_render_${runId}`,
      workspace_id: 'ws_1',
      entity_type: 'campaign',
      entity_id: 'camp_1',
      revenue_cents: 0,
      cost_cents: 50,
    });
  });

  it('records provider failure with the provider message', async () => {
    const { runId } = await seedQueuedRun();
    const result = await getHandler('provider-failure')({
      event: { data: { tenantId: 'ws_1', runId } },
      step: mockStep,
    });
    expect(result.status).toBe('FAILED');
    expect(result.reason).toBe('PROVIDER_FAILED');
    const run = await getExecutionRun(db, 'ws_1', runId);
    expect(run?.state).toBe('failed');
    expect(run?.failureReason).toContain('fixture provider failure');
    expect(mocks.mockPut).not.toHaveBeenCalled();
  });

  it('does not resubmit when the run already has a bound job (replay)', async () => {
    const { runId } = await seedQueuedRun();
    await db
      .prepare(
        `UPDATE affiliate_execution_runs SET provider_job_id = ?, render_attempts = 1 WHERE id = ?`,
      )
      .bind('fixture_job_success', runId)
      .run();
    const adapter = createFixtureRenderAdapter('success');
    const submitSpy = vi.spyOn(adapter, 'submit');
    const fn = createExecutionRenderWorker(adapter) as unknown as { _handler: Handler };
    const result = await fn._handler({
      event: { data: { tenantId: 'ws_1', runId } },
      step: mockStep,
    });
    expect(result.status).toBe('RENDERED');
    expect(submitSpy).not.toHaveBeenCalled();
  });

  it('converges without work when the run is already rendered', async () => {
    const { runId } = await seedQueuedRun();
    await db
      .prepare(`UPDATE affiliate_execution_runs SET state = 'rendered' WHERE id = ?`)
      .bind(runId)
      .run();
    const result = await getHandler()({
      event: { data: { tenantId: 'ws_1', runId } },
      step: mockStep,
    });
    expect(result.status).toBe('FAILED');
    expect(result.reason).toBe('RUN_NOT_RENDER_QUEUED');
    expect(mocks.mockPut).not.toHaveBeenCalled();
  });

  it('transitions to blocked with UNCERTAIN_OUTCOME (not failed) when polling times out after provider submit', async () => {
    const { runId } = await seedQueuedRun();
    const timeoutAdapter = {
      ...createFixtureRenderAdapter('success'),
      fetchStatus: vi.fn(async () => ({ status: 'processing' as const })),
    };
    const fn = createExecutionRenderWorker(timeoutAdapter) as unknown as { _handler: Handler };
    const result = await fn._handler({
      event: { data: { tenantId: 'ws_1', runId } },
      step: mockStep,
    });

    expect(result.status).toBe('BLOCKED');
    expect(result.reason).toBe('UNCERTAIN_OUTCOME');
    const run = await getExecutionRun(db, 'ws_1', runId);
    expect(run?.state).toBe('blocked');
    expect(run?.providerJobId).toBe('fixture_job_success');
    expect(run?.failureReason).toContain('UNCERTAIN_OUTCOME');
  });

  it('blocks as UNCERTAIN_OUTCOME without calling adapter.submit a second time if a prior attempt crashed after pre-submit claim (render_attempts > 0, provider_job_id IS NULL)', async () => {
    const { runId } = await seedQueuedRun();
    await db
      .prepare(
        `UPDATE affiliate_execution_runs SET render_attempts = 1, provider_job_id = NULL WHERE id = ?`,
      )
      .bind(runId)
      .run();

    const adapter = createFixtureRenderAdapter('success');
    const submitSpy = vi.spyOn(adapter, 'submit');
    const fn = createExecutionRenderWorker(adapter) as unknown as { _handler: Handler };
    const result = await fn._handler({
      event: { data: { tenantId: 'ws_1', runId } },
      step: mockStep,
    });

    expect(result.status).toBe('BLOCKED');
    expect(result.reason).toBe('UNCERTAIN_OUTCOME');
    expect(submitSpy).not.toHaveBeenCalled();

    const run = await getExecutionRun(db, 'ws_1', runId);
    expect(run?.state).toBe('blocked');
    expect(run?.renderAttempts).toBe(1);
    expect(run?.providerJobId).toBeNull();
    expect(run?.failureReason).toContain('UNCERTAIN_OUTCOME');
  });

  it('passes ElevenLabs voiceover audioUrl for HeyGen lip-sync and NEVER passes elevenlabsVoiceId into voiceId', async () => {
    mocks.mockGetPersonaById.mockResolvedValue({
      heygenAvatarLookId: 'custom_look_99',
      elevenlabsVoiceId: 'el_voice_should_never_be_heygen_voice_id',
      productionMode: true,
    });
    const created = await createCampaignApproval(db, {
      tenantId: 'ws_1',
      campaignId: 'camp_vo',
      niche: 'saas_global',
      jurisdiction: 'US',
      payload: basePayload,
      dispatch: {
        userId: 'ceo_1',
        offerId: 'offer_1',
        niche: 'saas_global',
        blueprintId: 'bp_1',
        productName: 'Acme',
        productUrl: 'https://acme.example/signup',
        personaId: 'persona_1',
      },
      status: 'approved',
      approvedBy: 'ceo_1',
    });
    if (!created.ok) throw new Error(created.error.message);
    const begun = await beginExecutionRun(db, {
      tenantId: 'ws_1',
      campaignId: 'camp_vo',
      offerId: 'offer_1',
      approvalId: created.value.id,
      idempotencyKey: 'ws_1:camp_vo',
      reservedCostCents: 50,
    });
    if (!begun.ok) throw new Error(begun.error);
    await db
      .prepare(
        `UPDATE affiliate_execution_runs
            SET state = 'render_queued',
                voiceover_audio_url = ?
          WHERE id = ?`,
      )
      .bind('https://cdn.sophia.example.com/tenants/ws_1/videos/vo.mp3', begun.value.id)
      .run();

    const adapter = createFixtureRenderAdapter('success');
    const submitSpy = vi.spyOn(adapter, 'submit');
    const fn = createExecutionRenderWorker(adapter) as unknown as { _handler: Handler };
    const result = await fn._handler({
      event: { data: { tenantId: 'ws_1', runId: begun.value.id } },
      step: mockStep,
    });

    expect(result.status).toBe('RENDERED');
    expect(submitSpy).toHaveBeenCalledTimes(1);
    const submitArg = submitSpy.mock.calls[0]?.[0];
    expect(submitArg?.audioUrl).toBe('https://cdn.sophia.example.com/tenants/ws_1/videos/vo.mp3');
    expect(submitArg?.voiceId).toBeUndefined();
    expect(submitArg?.avatarId).toBe('custom_look_99');
  });

  it('fails closed with HYBRID_COMPOSER_PREREQUISITE_MISSING under 45c when fal.ai BYOK key or B-Roll is missing (never calls HeyGen)', async () => {
    const created = await createCampaignApproval(db, {
      tenantId: 'ws_1',
      campaignId: 'camp_low_budget',
      niche: 'saas_global',
      jurisdiction: 'US',
      payload: { ...basePayload, maxRenderCostCents: 35 },
      dispatch: {
        userId: 'ceo_1',
        offerId: 'offer_1',
        niche: 'saas_global',
        blueprintId: 'bp_1',
        productName: 'Acme',
        productUrl: 'https://acme.example/signup',
      },
      status: 'approved',
      approvedBy: 'ceo_1',
    });
    if (!created.ok) throw new Error(created.error.message);
    const begun = await beginExecutionRun(db, {
      tenantId: 'ws_1',
      campaignId: 'camp_low_budget',
      offerId: 'offer_1',
      approvalId: created.value.id,
      idempotencyKey: 'ws_1:camp_low_budget',
      reservedCostCents: 35,
    });
    if (!begun.ok) throw new Error(begun.error);
    await db
      .prepare(`UPDATE affiliate_execution_runs SET state = 'render_queued' WHERE id = ?`)
      .bind(begun.value.id)
      .run();

    const adapter = createFixtureRenderAdapter('success');
    const submitSpy = vi.spyOn(adapter, 'submit');
    const fn = createExecutionRenderWorker(adapter) as unknown as { _handler: Handler };
    const result = await fn._handler({
      event: { data: { tenantId: 'ws_1', runId: begun.value.id } },
      step: mockStep,
    });

    expect(result.status).toBe('FAILED');
    expect(result.reason).toBe('HYBRID_COMPOSER_PREREQUISITE_MISSING');
    expect(submitSpy).not.toHaveBeenCalled();

    const run = await getExecutionRun(db, 'ws_1', begun.value.id);
    expect(run?.state).toBe('failed');
    expect(run?.failureReason).toContain('HYBRID_COMPOSER_PREREQUISITE_MISSING');
  });

  it('executes Hybrid 12s/48s happy path: extracts <=30w A-Roll, stages aroll-hook.mp4, composes via fal.ai, downloads via fal.media allowlist', async () => {
    const prevSecret = process.env.VIDEO_DOWNLOAD_SIGNING_SECRET;
    const prevOrigin = process.env.NEXT_PUBLIC_APP_URL;
    process.env.VIDEO_DOWNLOAD_SIGNING_SECRET = 'hybrid-worker-test-secret-0123456';
    process.env.NEXT_PUBLIC_APP_URL = 'https://aff.mekongmind.com';
    mocks.mockLookupUserApiKey.mockResolvedValue({ status: 'FOUND', key: 'fal_byok_test_key' });

    const longScript =
      'Stop paying ninety nine dollars per seat for slow legacy project tools that stall your team. ' +
      'Every week agencies waste hours clicking through bloated menus, broken filters, and sluggish dashboards while clients wait for updates. ' +
      'With Acme SaaS you press one shortcut to automate sprints, track revenue attribution in real time, and ship twice as fast. ' +
      'Click the link below to claim your extended trial today.';

    const created = await createCampaignApproval(db, {
      tenantId: 'ws_1',
      campaignId: 'camp_hybrid',
      niche: 'saas_global',
      jurisdiction: 'US',
      payload: { ...basePayload, scriptBody: longScript, maxRenderCostCents: 35 },
      dispatch: {
        userId: 'ceo_1',
        offerId: 'offer_1',
        niche: 'saas_global',
        blueprintId: 'bp_1',
        productName: 'Acme',
        productUrl: 'https://acme.example/signup',
      },
      status: 'approved',
      approvedBy: 'ceo_1',
    });
    if (!created.ok) throw new Error(created.error.message);

    // Attach renderMode + brollScreenR2Key in dispatch_json (matching Wave B/D dispatch payload)
    const dispatchObj = JSON.parse(created.value.dispatchJson ?? '{}') as Record<string, unknown>;
    dispatchObj.renderMode = 'TIER_1_5_HYBRID_20_80';
    dispatchObj.brollScreenR2Key = 'https://assets.example.com/broll/saas-dashboard-9-16.mp4';
    await db
      .prepare(`UPDATE agent_campaign_approvals SET dispatch_json = ? WHERE id = ?`)
      .bind(JSON.stringify(dispatchObj), created.value.id)
      .run();

    const begun = await beginExecutionRun(db, {
      tenantId: 'ws_1',
      campaignId: 'camp_hybrid',
      offerId: 'offer_1',
      approvalId: created.value.id,
      idempotencyKey: 'ws_1:camp_hybrid',
      reservedCostCents: 35,
    });
    if (!begun.ok) throw new Error(begun.error);
    const voiceoverR2Key = `tenants/ws_1/videos/${begun.value.id}/voiceover.mp3`;
    await db
      .prepare(
        `UPDATE affiliate_execution_runs
            SET state = 'render_queued',
                render_mode = 'TIER_1_5_HYBRID_20_80',
                voiceover_r2_key = ?
          WHERE id = ?`,
      )
      .bind(voiceoverR2Key, begun.value.id)
      .run();

    const composedMp4 = new Uint8Array([
      0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70, 0x69, 0x73, 0x6f, 0x6d,
      0xaa, 0xbb, 0xcc, 0xdd, 0xee, 0xff, 0x11, 0x22,
    ]);

    const fetchMock = vi
      .fn()
      // 1. fal.ai compose submit -> queued
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            status_url: 'https://queue.fal.run/fal-ai/ffmpeg-api/requests/req_hyb/status',
            response_url: 'https://queue.fal.run/fal-ai/ffmpeg-api/requests/req_hyb',
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      )
      // 2. fal.ai status poll -> COMPLETED
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ status: 'COMPLETED' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      )
      // 3. fal.ai response_url -> fal.media MP4 URL
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ video: { url: 'https://v3.fal.media/files/hybrid-composed.mp4' } }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      )
      // 4. fal.ai auto-subtitle burn-in -> completed karaoke MP4 URL
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ video: { url: 'https://v3.fal.media/files/hybrid-subtitled.mp4' } }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      )
      // 5. downloadVerifiedFalBytes from v3.fal.media
      .mockResolvedValueOnce(
        new Response(composedMp4 as BodyInit, {
          status: 200,
          headers: {
            'Content-Type': 'video/mp4',
            'Content-Length': String(composedMp4.byteLength),
          },
        }),
      );
    vi.stubGlobal('fetch', fetchMock);

    const sleepNames: string[] = [];
    const trackingStep = {
      run: (async <T>(_name: string, fn: () => Promise<T>): Promise<T> => fn()) as StepRunFn,
      sleep: async (name: string) => {
        sleepNames.push(name);
      },
    };

    const adapter = createFixtureRenderAdapter('success');
    const submitSpy = vi.spyOn(adapter, 'submit');
    const fn = createExecutionRenderWorker(adapter) as unknown as { _handler: Handler };

    try {
      const result = await fn._handler({
        event: { data: { tenantId: 'ws_1', runId: begun.value.id } },
        step: trackingStep,
      });

      expect(result.status).toBe('RENDERED');
      // 1. HeyGen received ONLY the <= 30-word 12s A-Roll script (NOT the full 60s voiceover.mp3 audioUrl)
      expect(submitSpy).toHaveBeenCalledTimes(1);
      const submitted = submitSpy.mock.calls[0]?.[0];
      const submittedWords = submitted?.scriptBody.trim().split(/\s+/).filter(Boolean) ?? [];
      expect(submittedWords.length).toBeLessThanOrEqual(30);
      expect(submitted?.audioUrl).toBeUndefined();

      // 2. Zero-COGS cloud-to-cloud: 0 bytes written to Sophia VIDEO_BUCKET
      expect(mocks.mockPut).toHaveBeenCalledTimes(0);

      // 3. fal.ai poll used step.sleep
      expect(sleepNames).toContain('await-fal-compose-1');

      // 4. Artifact recorded external fal.media URL with verified metadata checksum
      expect(String(result.checksumSha256)).toMatch(/^[0-9a-f]{64}$/);
      expect(Number(result.byteSize)).toBeGreaterThan(0);
    } finally {
      vi.unstubAllGlobals();
      if (prevSecret === undefined) delete process.env.VIDEO_DOWNLOAD_SIGNING_SECRET;
      else process.env.VIDEO_DOWNLOAD_SIGNING_SECRET = prevSecret;
      if (prevOrigin === undefined) delete process.env.NEXT_PUBLIC_APP_URL;
      else process.env.NEXT_PUBLIC_APP_URL = prevOrigin;
    }
  });

  it('auto-produces B-Roll screen MP4 via FalImageProvider + fal.ai slideshow when brollScreenR2Key is omitted, persists broll_r2_key, and passes arollDurationSec start_sec', async () => {
    const prevSecret = process.env.VIDEO_DOWNLOAD_SIGNING_SECRET;
    const prevOrigin = process.env.NEXT_PUBLIC_APP_URL;
    process.env.VIDEO_DOWNLOAD_SIGNING_SECRET = 'auto-broll-test-secret-012345678';
    process.env.NEXT_PUBLIC_APP_URL = 'https://aff.mekongmind.com';
    mocks.mockLookupUserApiKey.mockResolvedValue({ status: 'FOUND', key: 'fal_byok_auto_broll' });

    const longScript =
      'Stop paying ninety nine dollars per seat for slow legacy project tools that stall your team. ' +
      'Every week agencies waste hours clicking through bloated menus, broken filters, and sluggish dashboards while clients wait for updates. ' +
      'With Acme SaaS you press one shortcut to automate sprints, track revenue attribution in real time, and ship twice as fast. ' +
      'Click the link below to claim your extended trial today.';

    const created = await createCampaignApproval(db, {
      tenantId: 'ws_1',
      campaignId: 'camp_auto_broll',
      niche: 'saas_global',
      jurisdiction: 'US',
      payload: { ...basePayload, scriptBody: longScript, maxRenderCostCents: 35 },
      dispatch: {
        userId: 'ceo_1',
        offerId: 'offer_1',
        niche: 'saas_global',
        blueprintId: 'bp_1',
        productName: 'Acme',
        productUrl: 'https://acme.example/signup',
        brollMode: 'standard_4beat',
      },
      status: 'approved',
      approvedBy: 'ceo_1',
    });
    if (!created.ok) throw new Error(created.error.message);

    const begun = await beginExecutionRun(db, {
      tenantId: 'ws_1',
      campaignId: 'camp_auto_broll',
      offerId: 'offer_1',
      approvalId: created.value.id,
      idempotencyKey: 'ws_1:camp_auto_broll',
      reservedCostCents: 35,
    });
    if (!begun.ok) throw new Error(begun.error);

    const voiceoverR2Key = `tenants/ws_1/videos/${begun.value.id}/voiceover-broll.mp3`;
    const arollVoiceoverR2Key = `tenants/ws_1/videos/${begun.value.id}/aroll-voiceover.mp3`;
    await db
      .prepare(
        `UPDATE affiliate_execution_runs
            SET state = 'render_queued',
                render_mode = 'TIER_1_5_HYBRID_20_80',
                voiceover_r2_key = ?,
                aroll_voiceover_r2_key = ?
          WHERE id = ?`,
      )
      .bind(voiceoverR2Key, arollVoiceoverR2Key, begun.value.id)
      .run();

    const brollMp4 = new Uint8Array([
      0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70, 0x69, 0x73, 0x6f, 0x6d, 0x01, 0x02, 0x03, 0x04,
    ]);
    const composedMp4 = new Uint8Array([
      0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70, 0x69, 0x73, 0x6f, 0x6d, 0xaa, 0xbb, 0xcc, 0xdd,
    ]);

    let imageCount = 0;
    type SlidePayload = {
      tracks?: Array<{ id?: string; type?: string; keyframes?: Array<Record<string, unknown>> }>;
    };
    const capturedPayloads: {
      slideshow: SlidePayload | null;
      merge: Record<string, unknown> | null;
    } = { slideshow: null, merge: null };
    const fetchMock = vi.fn(async (input: string | URL, init?: RequestInit) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url === 'https://fal.run/fal-ai/flux/schnell') {
        imageCount += 1;
        return new Response(
          JSON.stringify({
            images: [
              {
                url: `https://v3.fal.media/files/broll-scene-${imageCount}.png`,
                width: 1080,
                height: 1920,
                content_type: 'image/png',
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (url === 'https://queue.fal.run/fal-ai/ffmpeg-api/compose') {
        capturedPayloads.slideshow = JSON.parse(String(init?.body)) as SlidePayload;
        return new Response(
          JSON.stringify({
            status_url: 'https://queue.fal.run/fal-ai/ffmpeg-api/requests/broll_slide/status',
            response_url: 'https://queue.fal.run/fal-ai/ffmpeg-api/requests/broll_slide',
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (url === 'https://queue.fal.run/fal-ai/ffmpeg-api/merge-videos') {
        capturedPayloads.merge = JSON.parse(String(init?.body)) as Record<string, unknown>;
        return new Response(
          JSON.stringify({
            status_url: 'https://queue.fal.run/fal-ai/ffmpeg-api/requests/final_hyb/status',
            response_url: 'https://queue.fal.run/fal-ai/ffmpeg-api/requests/final_hyb',
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (url.endsWith('/broll_slide/status') || url.endsWith('/final_hyb/status')) {
        return new Response(JSON.stringify({ status: 'COMPLETED' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (url.endsWith('/broll_slide')) {
        return new Response(
          JSON.stringify({ video: { url: 'https://v3.fal.media/files/auto-broll.mp4' } }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (url.endsWith('/final_hyb')) {
        return new Response(
          JSON.stringify({ video: { url: 'https://v3.fal.media/files/final-composed.mp4' } }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (url === 'https://v3.fal.media/files/auto-broll.mp4') {
        return new Response(brollMp4 as BodyInit, {
          status: 200,
          headers: { 'Content-Type': 'video/mp4', 'Content-Length': String(brollMp4.byteLength) },
        });
      }
      if (url === 'https://v3.fal.media/files/final-composed.mp4') {
        return new Response(composedMp4 as BodyInit, {
          status: 200,
          headers: { 'Content-Type': 'video/mp4', 'Content-Length': String(composedMp4.byteLength) },
        });
      }
      throw new Error(`Unexpected fetch URL: ${url}`);
    });
    vi.stubGlobal('fetch', fetchMock);

    const sleepNames: string[] = [];
    const trackingStep = {
      run: (async <T>(_name: string, fn: () => Promise<T>): Promise<T> => fn()) as StepRunFn,
      sleep: async (name: string) => {
        sleepNames.push(name);
      },
    };

    const adapter = createFixtureRenderAdapter('success');
    const submitSpy = vi.spyOn(adapter, 'submit');
    const fn = createExecutionRenderWorker(adapter) as unknown as { _handler: Handler };

    try {
      const result = await fn._handler({
        event: { data: { tenantId: 'ws_1', runId: begun.value.id } },
        step: trackingStep,
      });

      expect(result.status).toBe('RENDERED');
      // 4-Beat Sun Tzu Engine: 2 AI editorial visuals (Pain + Workflow) + 2 stateless signed /api/render/card PNGs (Proof + CTA)
      expect(imageCount).toBe(2);
      const slideUrls: string[] = Array.from(
        new Set(
          (capturedPayloads.slideshow?.tracks?.find((t) => t.id === 'broll_slideshow')?.keyframes ?? []).map(
            (k) => String(k.url),
          ),
        ),
      );
      expect(slideUrls).toHaveLength(4);
      expect(slideUrls.some((u) => u.includes('/api/render/card') && u.includes('type=proof'))).toBe(true);
      expect(slideUrls.some((u) => u.includes('/api/render/card') && u.includes('type=cta'))).toBe(true);

      // Persisted broll_r2_key in DB stores direct external fal.media URL (0 bytes in Sophia R2)
      const row = await db
        .prepare(`SELECT broll_r2_key FROM affiliate_execution_runs WHERE id = ?`)
        .bind(begun.value.id)
        .first<{ broll_r2_key: string | null }>();
      expect(row?.broll_r2_key).toMatch(/^https:\/\/v3\.fal\.media\//);

      // HeyGen received hookSegment + ElevenLabs A-Roll signed audioUrl
      expect(submitSpy).toHaveBeenCalledTimes(1);
      const submitArg = submitSpy.mock.calls[0]?.[0];
      expect(submitArg?.audioUrl).toMatch(
        /^https:\/\/aff\.mekongmind\.com\/api\/media\/render-asset\?token=/,
      );
      expect(submitArg?.scriptBody).toBe(
        'Stop paying ninety nine dollars per seat for slow legacy project tools that stall your team.',
      );

      // Zero-COGS strict mode: 0 bytes uploaded to Sophia VIDEO_BUCKET
      expect(mocks.mockPut).toHaveBeenCalledTimes(0);

      // B-Roll slideshow embedded voiceover audio + dense <=2000ms keyframes
      const slideTracks = capturedPayloads.slideshow?.tracks ?? [];
      expect(slideTracks.find((t) => t.id === 'broll_slideshow')?.type).toBe('image');
      expect(slideTracks.find((t) => t.id === 'voiceover')?.type).toBe('audio');

      // Final hybrid stitch used merge-videos with 30fps smartphone cadence + 1080x1920 HD normalization
      expect(capturedPayloads.merge).toMatchObject({
        target_fps: 30,
        resolution: { width: 1080, height: 1920 },
      });
      expect(Array.isArray(capturedPayloads.merge?.video_urls)).toBe(true);
      expect(capturedPayloads.merge?.video_urls as string[]).toHaveLength(2);

      // Both B-Roll slideshow and final hybrid compose used step.sleep
      expect(sleepNames).toContain('await-broll-compose-1');
      expect(sleepNames).toContain('await-fal-compose-1');
    } finally {
      vi.unstubAllGlobals();
      if (prevSecret === undefined) delete process.env.VIDEO_DOWNLOAD_SIGNING_SECRET;
      else process.env.VIDEO_DOWNLOAD_SIGNING_SECRET = prevSecret;
      if (prevOrigin === undefined) delete process.env.NEXT_PUBLIC_APP_URL;
      else process.env.NEXT_PUBLIC_APP_URL = prevOrigin;
    }
  });

  it('fails closed with HYBRID_COMPOSER_PREREQUISITE_MISSING when auto-B-Roll generation fails (never calls HeyGen)', async () => {
    mocks.mockLookupUserApiKey.mockResolvedValue({ status: 'FOUND', key: 'fal_byok_fail_broll' });
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('upstream error', { status: 500 })),
    );

    const created = await createCampaignApproval(db, {
      tenantId: 'ws_1',
      campaignId: 'camp_auto_broll_fail',
      niche: 'saas_global',
      jurisdiction: 'US',
      payload: { ...basePayload, maxRenderCostCents: 35 },
      dispatch: {
        userId: 'ceo_1',
        offerId: 'offer_1',
        niche: 'saas_global',
        blueprintId: 'bp_1',
        productName: 'Acme',
        productUrl: 'https://acme.example/signup',
      },
      status: 'approved',
      approvedBy: 'ceo_1',
    });
    if (!created.ok) throw new Error(created.error.message);

    const begun = await beginExecutionRun(db, {
      tenantId: 'ws_1',
      campaignId: 'camp_auto_broll_fail',
      offerId: 'offer_1',
      approvalId: created.value.id,
      idempotencyKey: 'ws_1:camp_auto_broll_fail',
      reservedCostCents: 35,
    });
    if (!begun.ok) throw new Error(begun.error);
    await db
      .prepare(`UPDATE affiliate_execution_runs SET state = 'render_queued' WHERE id = ?`)
      .bind(begun.value.id)
      .run();

    const adapter = createFixtureRenderAdapter('success');
    const submitSpy = vi.spyOn(adapter, 'submit');
    const fn = createExecutionRenderWorker(adapter) as unknown as { _handler: Handler };

    try {
      const result = await fn._handler({
        event: { data: { tenantId: 'ws_1', runId: begun.value.id } },
        step: mockStep,
      });

      expect(result.status).toBe('FAILED');
      expect(result.reason).toBe('HYBRID_COMPOSER_PREREQUISITE_MISSING');
      expect(submitSpy).not.toHaveBeenCalled();

      const run = await getExecutionRun(db, 'ws_1', begun.value.id);
      expect(run?.state).toBe('failed');
      expect(run?.failureReason).toContain('HYBRID_COMPOSER_PREREQUISITE_MISSING');
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('fails closed with HYBRID_AROLL_AUDIO_REQUIRED in Hybrid production mode when ElevenLabs A-Roll audio is missing (never falls back to HeyGen stock voice)', async () => {
    mocks.mockLookupUserApiKey.mockResolvedValue({ status: 'FOUND', key: 'fal_byok_strict' });
    mocks.mockGetPersonaById.mockResolvedValue({
      heygenAvatarLookId: 'custom_look_prod',
      elevenlabsVoiceId: 'el_cloned_voice_1',
      productionMode: true,
    });

    const created = await createCampaignApproval(db, {
      tenantId: 'ws_1',
      campaignId: 'camp_hybrid_strict_no_audio',
      niche: 'saas_global',
      jurisdiction: 'US',
      payload: { ...basePayload, maxRenderCostCents: 35 },
      dispatch: {
        userId: 'ceo_1',
        offerId: 'offer_1',
        niche: 'saas_global',
        blueprintId: 'bp_1',
        productName: 'Acme',
        productUrl: 'https://acme.example/signup',
        personaId: 'persona_prod',
      },
      status: 'approved',
      approvedBy: 'ceo_1',
    });
    if (!created.ok) throw new Error(created.error.message);

    const dispatchObj = JSON.parse(created.value.dispatchJson ?? '{}') as Record<string, unknown>;
    dispatchObj.brollScreenR2Key = 'https://assets.example.com/broll/saas-dashboard-9-16.mp4';
    await db
      .prepare(`UPDATE agent_campaign_approvals SET dispatch_json = ? WHERE id = ?`)
      .bind(JSON.stringify(dispatchObj), created.value.id)
      .run();

    const begun = await beginExecutionRun(db, {
      tenantId: 'ws_1',
      campaignId: 'camp_hybrid_strict_no_audio',
      offerId: 'offer_1',
      approvalId: created.value.id,
      idempotencyKey: 'ws_1:camp_hybrid_strict_no_audio',
      reservedCostCents: 35,
    });
    if (!begun.ok) throw new Error(begun.error);
    await db
      .prepare(
        `UPDATE affiliate_execution_runs
            SET state = 'render_queued',
                render_mode = 'TIER_1_5_HYBRID_20_80'
          WHERE id = ?`,
      )
      .bind(begun.value.id)
      .run();

    const adapter = createFixtureRenderAdapter('success');
    const submitSpy = vi.spyOn(adapter, 'submit');
    const fn = createExecutionRenderWorker(adapter) as unknown as { _handler: Handler };

    const result = await fn._handler({
      event: { data: { tenantId: 'ws_1', runId: begun.value.id } },
      step: mockStep,
    });

    expect(result.status).toBe('FAILED');
    expect(result.reason).toBe('HYBRID_AROLL_AUDIO_REQUIRED');
    expect(submitSpy).not.toHaveBeenCalled();

    const run = await getExecutionRun(db, 'ws_1', begun.value.id);
    expect(run?.state).toBe('failed');
    expect(run?.failureReason).toContain('HYBRID_AROLL_AUDIO_REQUIRED');
  });

  it('records PROVIDER_SUBMIT_REJECTED on deterministic HeyGen 4xx rejection instead of masking as UNCERTAIN_OUTCOME', async () => {
    const created = await createCampaignApproval(db, {
      tenantId: 'ws_1',
      campaignId: 'camp_heygen_4xx',
      niche: 'crypto_global',
      jurisdiction: 'US',
      payload: basePayload,
      dispatch: {
        userId: 'ceo_1',
        offerId: 'offer_1',
        niche: 'crypto_global',
        blueprintId: 'bp_1',
        productName: 'Acme',
        productUrl: 'https://acme.example/signup',
      },
      status: 'approved',
      approvedBy: 'ceo_1',
    });
    if (!created.ok) throw new Error(created.error.message);

    const begun = await beginExecutionRun(db, {
      tenantId: 'ws_1',
      campaignId: 'camp_heygen_4xx',
      offerId: 'offer_1',
      approvalId: created.value.id,
      idempotencyKey: 'ws_1:camp_heygen_4xx',
      reservedCostCents: 50,
    });
    if (!begun.ok) throw new Error(begun.error);
    await db
      .prepare(`UPDATE affiliate_execution_runs SET state = 'render_queued' WHERE id = ?`)
      .bind(begun.value.id)
      .run();

    const adapter = createFixtureRenderAdapter('success');
    vi.spyOn(adapter, 'submit').mockRejectedValueOnce(
      new Error('HeyGen createVideo 400: invalid avatar_id'),
    );
    const fn = createExecutionRenderWorker(adapter) as unknown as { _handler: Handler };

    await expect(
      fn._handler({
        event: { data: { tenantId: 'ws_1', runId: begun.value.id } },
        step: mockStep,
      }),
    ).rejects.toThrow('PROVIDER_SUBMIT_REJECTED: HeyGen createVideo 400: invalid avatar_id');

    const run = await getExecutionRun(db, 'ws_1', begun.value.id);
    expect(run?.state).toBe('failed');
    expect(run?.failureReason).toContain('HeyGen createVideo 400: invalid avatar_id');
  });

  it('rethrows non-deterministic submit errors so UNCERTAIN_OUTCOME anti-double-spend protection stays intact', async () => {
    const created = await createCampaignApproval(db, {
      tenantId: 'ws_1',
      campaignId: 'camp_heygen_net_err',
      niche: 'crypto_global',
      jurisdiction: 'US',
      payload: basePayload,
      dispatch: {
        userId: 'ceo_1',
        offerId: 'offer_1',
        niche: 'crypto_global',
        blueprintId: 'bp_1',
        productName: 'Acme',
        productUrl: 'https://acme.example/signup',
      },
      status: 'approved',
      approvedBy: 'ceo_1',
    });
    if (!created.ok) throw new Error(created.error.message);

    const begun = await beginExecutionRun(db, {
      tenantId: 'ws_1',
      campaignId: 'camp_heygen_net_err',
      offerId: 'offer_1',
      approvalId: created.value.id,
      idempotencyKey: 'ws_1:camp_heygen_net_err',
      reservedCostCents: 50,
    });
    if (!begun.ok) throw new Error(begun.error);
    await db
      .prepare(`UPDATE affiliate_execution_runs SET state = 'render_queued' WHERE id = ?`)
      .bind(begun.value.id)
      .run();

    const adapter = createFixtureRenderAdapter('success');
    vi.spyOn(adapter, 'submit').mockRejectedValueOnce(new Error('network timeout'));
    const fn = createExecutionRenderWorker(adapter) as unknown as { _handler: Handler };

    await expect(
      fn._handler({
        event: { data: { tenantId: 'ws_1', runId: begun.value.id } },
        step: mockStep,
      }),
    ).rejects.toThrow('network timeout');
  });

  it('skips paid fal.ai Whisper auto-subtitle only when dispatch_json explicitly marks subtitlesAlreadyBurned=true', async () => {
    const prevSecret = process.env.VIDEO_DOWNLOAD_SIGNING_SECRET;
    const prevOrigin = process.env.NEXT_PUBLIC_APP_URL;
    process.env.VIDEO_DOWNLOAD_SIGNING_SECRET = 'hybrid-wordtimings-secret-0123456';
    process.env.NEXT_PUBLIC_APP_URL = 'https://aff.mekongmind.com';
    mocks.mockLookupUserApiKey.mockResolvedValue({ status: 'FOUND', key: 'fal_byok_wt' });

    const created = await createCampaignApproval(db, {
      tenantId: 'ws_1',
      campaignId: 'camp_word_timings_skip_whisper',
      niche: 'saas_global',
      jurisdiction: 'US',
      payload: { ...basePayload, maxRenderCostCents: 35 },
      dispatch: {
        userId: 'ceo_1',
        offerId: 'offer_1',
        niche: 'saas_global',
        blueprintId: 'bp_1',
        productName: 'Acme',
        productUrl: 'https://acme.example/signup',
      },
      status: 'approved',
      approvedBy: 'ceo_1',
    });
    if (!created.ok) throw new Error(created.error.message);

    const dispatchObj = JSON.parse(created.value.dispatchJson ?? '{}') as Record<string, unknown>;
    dispatchObj.brollScreenR2Key = 'https://assets.example.com/broll/saas-dashboard-9-16.mp4';
    dispatchObj.voiceoverAudioUrl = 'https://assets.example.com/audio/voiceover.mp3';
    dispatchObj.brollDurationSec = 24;
    dispatchObj.subtitlesAlreadyBurned = true;
    dispatchObj.wordTimings = [
      { word: 'Use', startSec: 0.1, endSec: 0.3 },
      { word: 'SOPHIA30', startSec: 0.35, endSec: 0.9 },
    ];
    await db
      .prepare(`UPDATE agent_campaign_approvals SET dispatch_json = ? WHERE id = ?`)
      .bind(JSON.stringify(dispatchObj), created.value.id)
      .run();

    const begun = await beginExecutionRun(db, {
      tenantId: 'ws_1',
      campaignId: 'camp_word_timings_skip_whisper',
      offerId: 'offer_1',
      approvalId: created.value.id,
      idempotencyKey: 'ws_1:camp_word_timings_skip_whisper',
      reservedCostCents: 35,
    });
    if (!begun.ok) throw new Error(begun.error);
    await db
      .prepare(
        `UPDATE affiliate_execution_runs
            SET state = 'render_queued',
                render_mode = 'TIER_1_5_HYBRID_20_80'
          WHERE id = ?`,
      )
      .bind(begun.value.id)
      .run();

    const composedMp4 = new Uint8Array([
      0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70, 0x69, 0x73, 0x6f, 0x6d,
      0xaa, 0xbb, 0xcc, 0xdd, 0xee, 0xff, 0x11, 0x22,
    ]);

    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('voiceover.mp3')) {
        return new Response('unavailable', { status: 404 });
      }
      if (url.includes('ffmpeg-api/compose')) {
        return new Response(
          JSON.stringify({ video: { url: 'https://v3.fal.media/files/hybrid-crisp-1stgen.mp4' } }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      return new Response(composedMp4 as BodyInit, {
        status: 200,
        headers: {
          'Content-Type': 'video/mp4',
          'Content-Length': String(composedMp4.byteLength),
        },
      });
    });
    vi.stubGlobal('fetch', fetchMock);

    const adapter = createFixtureRenderAdapter('success');
    const fn = createExecutionRenderWorker(adapter) as unknown as { _handler: Handler };

    try {
      const result = await fn._handler({
        event: { data: { tenantId: 'ws_1', runId: begun.value.id } },
        step: mockStep,
      });

      expect(result.status).toBe('RENDERED');
      // Verify Whisper auto-subtitle endpoint was NEVER called
      const calledUrls = fetchMock.mock.calls.map((c) => String(c[0]));
      expect(calledUrls.some((u) => u.includes('auto-subtitle'))).toBe(false);
      expect(calledUrls).toContain('https://v3.fal.media/files/hybrid-crisp-1stgen.mp4');
    } finally {
      vi.unstubAllGlobals();
      if (prevSecret === undefined) delete process.env.VIDEO_DOWNLOAD_SIGNING_SECRET;
      else process.env.VIDEO_DOWNLOAD_SIGNING_SECRET = prevSecret;
      if (prevOrigin === undefined) delete process.env.NEXT_PUBLIC_APP_URL;
      else process.env.NEXT_PUBLIC_APP_URL = prevOrigin;
    }
  });

  it('evaluates subtitle burn guard and adaptive word-count B-Roll fallback duration bounds', () => {
    expect(shouldSkipCloudAutoSubtitle(null)).toBe(false);
    expect(shouldSkipCloudAutoSubtitle('{}')).toBe(false);
    expect(shouldSkipCloudAutoSubtitle('not-json')).toBe(false);
    expect(shouldSkipCloudAutoSubtitle('[]')).toBe(false);
    expect(shouldSkipCloudAutoSubtitle(JSON.stringify({ wordTimings: [] }))).toBe(false);
    // Persisted wordTimings metadata alone NEVER skips physical MP4 subtitle burning
    expect(
      shouldSkipCloudAutoSubtitle(
        JSON.stringify({ wordTimings: [{ word: 'Hi', startSec: 0, endSec: 0.3 }] }),
      ),
    ).toBe(false);
    // Only explicit subtitlesAlreadyBurned === true skips cloud auto-subtitle
    expect(
      shouldSkipCloudAutoSubtitle(
        JSON.stringify({ subtitlesAlreadyBurned: true }),
      ),
    ).toBe(true);
    expect(
      shouldSkipCloudAutoSubtitle(
        JSON.stringify({
          subtitlesAlreadyBurned: true,
          forceCloudAutoSubtitle: true,
        }),
      ),
    ).toBe(false);

    // Adaptive B-Roll fallback duration: clamps [16, 48], preserves 48s for empty or >=115 words
    expect(estimateAdaptiveBrollDurationSec(null, 48)).toBe(48);
    expect(estimateAdaptiveBrollDurationSec('   ', 48)).toBe(48);
    expect(estimateAdaptiveBrollDurationSec('short ten word hook script for quick affiliate demo clip', 48)).toBe(16);
    const seventyFiveWords = Array.from({ length: 75 }, (_, i) => `word${i}`).join(' ');
    expect(estimateAdaptiveBrollDurationSec(seventyFiveWords, 48)).toBe(30);
    const longWords = Array.from({ length: 120 }, (_, i) => `word${i}`).join(' ');
    expect(estimateAdaptiveBrollDurationSec(longWords, 48)).toBe(48);
  });

  it('probes real MP3 byte duration FIRST in resolveExactBrollDurationSec over inflated syllable estimate', async () => {
    // Build a valid MPEG-1 Layer 3 128kbps 44.1kHz stereo frame with a Xing header (710 frames = 18.55s)
    const buildXingMp3Bytes = (frameCount: number): Uint8Array => {
      const buf = new Uint8Array(417);
      buf[0] = 0xff;
      buf[1] = 0xfb;
      buf[2] = 0x90;
      buf[3] = 0x00;
      // Xing tag at offset 36 (4-byte header + 32-byte MPEG1 stereo side info)
      buf[36] = 0x58; // 'X'
      buf[37] = 0x69; // 'i'
      buf[38] = 0x6e; // 'n'
      buf[39] = 0x67; // 'g'
      buf[43] = 0x01; // frames flag
      new DataView(buf.buffer).setUint32(44, frameCount, false);
      return buf;
    };

    const mp3Bytes = buildXingMp3Bytes(710); // 710 * 1152 / 44100 = 18.55s
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(mp3Bytes as BodyInit, {
        status: 200,
        headers: { 'content-type': 'audio/mpeg' },
      }),
    );
    vi.stubGlobal('fetch', fetchMock);
    try {
      const baseCtx: ResolvedHybridContext = {
        isHybridMode: true,
        isExplicitHybrid: false,
        userId: 'user_1',
        brollScreenR2Key: null,
        voiceoverR2Key: null,
        voiceoverAudioUrl: 'https://v3b.fal.media/files/b/voiceover-broll.mp3',
        arollVoiceoverR2Key: null,
        arollVoiceoverAudioUrl: null,
        brollDurationSec: 23.27, // Inflated Vietnamese syllable estimate
        arollDurationSec: 7.2,
        scriptBody: 'Hook. Body copy for affiliate demo.',
      };

      // Real MP3 byte duration (18.55s) + 0.25s breath buffer = 18.80s wins over 23.27s estimate
      const probedSec = await resolveExactBrollDurationSec(baseCtx);
      expect(probedSec).toBe(18.8);
      expect(fetchMock).toHaveBeenCalledTimes(1);

      // Also probes HTTPS voiceoverR2Key when voiceoverAudioUrl is null
      fetchMock.mockResolvedValueOnce(
        new Response(mp3Bytes as BodyInit, { status: 200, headers: { 'content-type': 'audio/mpeg' } }),
      );
      const fromR2Https = await resolveExactBrollDurationSec({
        ...baseCtx,
        voiceoverAudioUrl: null,
        voiceoverR2Key: 'https://v3b.fal.media/files/b/r2-voiceover.mp3',
      });
      expect(fromR2Https).toBe(18.8);

      // Falls back to hybridCtx.brollDurationSec when byte probe fails (network/non-200)
      fetchMock.mockResolvedValueOnce(new Response('not found', { status: 404 }));
      const fallbackEstimate = await resolveExactBrollDurationSec(baseCtx);
      expect(fallbackEstimate).toBe(23.27);

      // Falls back to script-based estimate when neither audio URL nor brollDurationSec is available
      const scriptFallback = await resolveExactBrollDurationSec({
        ...baseCtx,
        voiceoverAudioUrl: null,
        voiceoverR2Key: 'r2/non-https-key.mp3',
        brollDurationSec: null,
      });
      expect(scriptFallback).toBeGreaterThanOrEqual(6);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
