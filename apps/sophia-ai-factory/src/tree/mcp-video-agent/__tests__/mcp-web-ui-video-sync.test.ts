/**
 * @vitest-environment node
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { createFakeD1 } from '@/seed/testing/fake-d1-sqlite';
import {
  MCP_TOOL_DESCRIPTORS,
  SynthesizeByokFalMediaInputSchema,
  executeSophiaMcpToolAsync,
  synthesizeByokFalMediaInWorkerRam,
} from '@/tree/mcp-video-agent';
import { readWorkspaceVideoHistory } from '@/tree/video/history/workspace-video-history-reader';

vi.mock('@/seed/auth/openclaw-token', () => ({
  getCurrentUserOrOpenclawBearer: vi.fn(),
}));
vi.mock('@/seed/auth/better-auth-session', () => ({
  getCurrentUserFromHeaders: vi.fn(),
}));
vi.mock('@/seed/auth/resolve-org-id', () => ({
  resolveOrgId: vi.fn(),
}));

import { getCurrentUserOrOpenclawBearer } from '@/seed/auth/openclaw-token';
import { getCurrentUserFromHeaders } from '@/seed/auth/better-auth-session';
import { resolveOrgId } from '@/seed/auth/resolve-org-id';
import { GET as getVideosRoute } from '@/app/api/videos/route';
import { GET as getCampaignApprovalsRoute } from '@/app/api/campaign-approvals/route';
import { loadUserCampaigns } from '@/land/campaigns/campaign-loader';

const mockedOpenclawUser = vi.mocked(getCurrentUserOrOpenclawBearer);
const mockedHeaderUser = vi.mocked(getCurrentUserFromHeaders);
const mockedResolveOrgId = vi.mocked(resolveOrgId);

const FAKE_FAL_KEY = 'fal_live_secret_w57d_sync_0011223344_c9e1';
const VALID_SHA256 = 'b2c3d4e5f60718293a4b5c6d7e8f90123456789abcdef0123456789abcdef01a';
const MASTER_SHA256 = 'f60718293a4b5c6d7e8f90123456789abcdef0123456789abcdef01ab2c3d4e5';

const FULL_SYNC_SCHEMA = `
CREATE TABLE org_members (
  org_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'owner',
  created_at TEXT DEFAULT (datetime('now'))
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
  invalidated_reason TEXT,
  approved_by TEXT,
  approved_at INTEGER,
  created_at INTEGER NOT NULL,
  payload_json TEXT,
  dispatch_json TEXT,
  expires_at INTEGER,
  revoked_at INTEGER,
  revoked_by TEXT,
  executed_at INTEGER,
  rejection_reason TEXT
);

CREATE TABLE affiliate_execution_runs (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL,
  campaign_id TEXT NOT NULL,
  offer_id TEXT,
  approval_id TEXT,
  idempotency_key TEXT NOT NULL,
  state TEXT NOT NULL DEFAULT 'approval_pending'
    CHECK (state IN ('draft', 'approval_pending', 'render_queued', 'rendered',
                     'publish_queued', 'published', 'blocked', 'failed', 'cancelled')),
  locale TEXT NOT NULL DEFAULT 'en',
  market TEXT,
  artifact_id TEXT,
  channel_id TEXT,
  reserved_cost_cents INTEGER NOT NULL DEFAULT 0,
  actual_cost_cents INTEGER,
  failure_reason TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE UNIQUE INDEX idx_affiliate_execution_runs_idempotency
  ON affiliate_execution_runs(tenant_id, idempotency_key);

CREATE TABLE affiliate_media_artifacts (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL,
  run_id TEXT NOT NULL,
  storage_key TEXT NOT NULL,
  media_type TEXT NOT NULL,
  byte_size INTEGER NOT NULL,
  duration_sec INTEGER,
  checksum_sha256 TEXT NOT NULL,
  is_fixture INTEGER NOT NULL DEFAULT 0,
  verified_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE TABLE campaigns (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  title TEXT NOT NULL,
  topic TEXT,
  audience TEXT,
  status TEXT DEFAULT 'draft' CHECK (status IN ('draft','queued','processing_script','processing_video','completed','failed','video_timeout','paused_auto')),
  progress INTEGER DEFAULT 0 CHECK (progress >= 0 AND progress <= 100),
  template_id TEXT,
  script_content TEXT,
  audio_url TEXT,
  video_url TEXT,
  thumbnail_url TEXT,
  error_message TEXT,
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now')),
  org_id TEXT,
  refund_badge_cents INTEGER NOT NULL DEFAULT 0,
  refund_badge_updated_at TEXT
);

CREATE TRIGGER trg_campaigns_assert_org_after_insert
AFTER INSERT ON campaigns
FOR EACH ROW
WHEN (SELECT org_id FROM campaigns WHERE id = NEW.id) IS NULL
BEGIN
  SELECT RAISE(ABORT, 'campaigns.org_id cannot be NULL — supply org_id or ensure user has org_members row (SEC-03)');
END;

CREATE TABLE videos (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  script_request_id TEXT,
  heygen_job_id TEXT NOT NULL,
  title TEXT,
  status TEXT NOT NULL DEFAULT 'processing' CHECK (status IN ('processing', 'completed', 'failed')),
  video_url TEXT,
  thumbnail_url TEXT,
  duration_sec INTEGER,
  r2_key TEXT,
  error TEXT,
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  updated_at TEXT DEFAULT (datetime('now'))
);
`;

const BASE_CAMPAIGN_ARGS = {
  campaignId: 'camp_w57d_cometly',
  dealSlug: 'cometly',
  brandName: 'Cometly',
  productUrl: 'https://www.cometly.com/pricing',
  network: 'firstpromoter',
  humanApprovalProof: 'founder-approved-2026-12-26-w57d',
  disclosureText:
    '#ad Affiliate Disclosure: This video uses a direct-brand SaaS partner link at zero extra cost to you.',
  verifiedClaims: [
    {
      claim: 'Tracks server-side ad attribution across Meta and Google Ads.',
      evidenceSha256: VALID_SHA256,
      sourceUrl: 'https://www.cometly.com/features',
    },
  ],
  nowUnixSec: 1_766_534_400,
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function setGlobalEnvD1(db: D1Database | null): void {
  const g = globalThis as unknown as Record<string, Record<string, unknown> | undefined>;
  if (db) {
    g.__env = { ...(g.__env ?? {}), DB: db };
  } else if (g.__env) {
    delete g.__env.DB;
  }
}

describe('MCP <-> Sophia Web UI D1 + fal.storage / BYOS S3 Video Auto-Sync (W57-D)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    setGlobalEnvD1(null);
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('initiate_media_sync initiates fal.storage upload without exposing FAL_KEY and supports BYOS S3 SigV4 presign via syncSha256', async () => {
    expect(MCP_TOOL_DESCRIPTORS).toHaveLength(18);
    const d1 = createFakeD1([FULL_SYNC_SCHEMA]) as unknown as D1Database;
    await d1
      .prepare("INSERT INTO org_members (org_id, user_id, role) VALUES ('org_alex_01', 'user_alex_01', 'owner')")
      .run();

    // 1. fal.storage fallback when no s3_storage configured
    const mockFetch: typeof fetch = vi.fn(async (input, init) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url === 'https://rest.fal.ai/storage/upload/initiate?storage_type=fal-cdn-v3') {
        expect((init?.headers as Record<string, string>)?.Authorization).toBe(`Key ${FAKE_FAL_KEY}`);
        return jsonResponse({
          upload_url: 'https://storage.googleapis.com/fal-upload-signed/master.mp4?sig=abc',
          file_url: 'https://v3b.fal.media/files/zai/cometly-master.mp4',
        });
      }
      return jsonResponse({ error: `unexpected: ${url}` }, 404);
    });

    const falRes = await synthesizeByokFalMediaInWorkerRam(
      {
        ownerId: 'user_alex_01',
        brandName: 'Cometly',
        defaultVoiceoverText: 'Sample.',
        db: d1,
        request: SynthesizeByokFalMediaInputSchema.parse({
          enabled: true,
          mode: 'initiate_media_sync',
          syncRunId: 'run_fal_01',
          syncFilename: 'cometly-master.mp4',
          syncContentType: 'video/mp4',
        }),
      },
      {
        lookupKey: async (_uid, provider) =>
          provider === 'fal-ai'
            ? { status: 'FOUND', key: FAKE_FAL_KEY }
            : { status: 'NOT_CONFIGURED' },
        fetchImpl: mockFetch,
      },
    );

    expect(falRes.status).toBe('MEDIA_SYNC_UPLOAD_INITIATED');
    expect(falRes.mediaSync).toMatchObject({
      backend: 'customer_fal_cdn',
      uploadMethod: 'PUT',
      uploadUrl: 'https://storage.googleapis.com/fal-upload-signed/master.mp4?sig=abc',
      fileUrl: 'https://v3b.fal.media/files/zai/cometly-master.mp4',
      uploadHeaders: { 'Content-Type': 'video/mp4' },
    });
    expect(JSON.stringify(falRes)).not.toContain(FAKE_FAL_KEY);

    // 2. Customer BYOS S3 SigV4 presign via syncSha256 (zero MP4 bytes in Worker RAM)
    const s3Json = JSON.stringify({
      endpoint: 'https://r2-account.r2.cloudflarestorage.com',
      region: 'auto',
      bucket: 'creator-videos',
      accessKeyId: 'AKIAEXAMPLEKEY',
      secretAccessKey: 'super-secret-r2-signing-key',
      publicBaseUrl: 'https://cdn.creator-studio.example.com',
    });

    const s3Res = await synthesizeByokFalMediaInWorkerRam(
      {
        ownerId: 'user_alex_01',
        brandName: 'Cometly',
        defaultVoiceoverText: 'Sample.',
        db: d1,
        request: SynthesizeByokFalMediaInputSchema.parse({
          enabled: true,
          mode: 'initiate_media_sync',
          syncRunId: 'run_s3_01',
          syncFilename: 'master-5act.mp4',
          syncContentType: 'video/mp4',
          syncSha256: MASTER_SHA256,
        }),
      },
      {
        lookupKey: async (_uid, provider) =>
          provider === 's3_storage'
            ? { status: 'FOUND', key: s3Json }
            : { status: 'NOT_CONFIGURED' },
        fetchImpl: vi.fn(),
      },
    );

    expect(s3Res.status).toBe('MEDIA_SYNC_UPLOAD_INITIATED');
    expect(s3Res.mediaSync).toMatchObject({
      backend: 'customer_s3',
      uploadMethod: 'PUT',
      uploadUrl:
        'https://r2-account.r2.cloudflarestorage.com/creator-videos/tenants/org_alex_01/videos/run_s3_01/master-5act.mp4',
      fileUrl:
        'https://cdn.creator-studio.example.com/tenants/org_alex_01/videos/run_s3_01/master-5act.mp4',
    });
    if (s3Res.mediaSync && 'uploadHeaders' in s3Res.mediaSync) {
      expect(s3Res.mediaSync.uploadHeaders['x-amz-content-sha256']).toBe(MASTER_SHA256);
      expect(s3Res.mediaSync.uploadHeaders.Authorization).toContain('AWS4-HMAC-SHA256');
    }
    expect(JSON.stringify(s3Res)).not.toContain('super-secret-r2-signing-key');
  });

  it('commit_media_sync rejects non-whitelisted arbitrary domains and HTML responses fail-closed', async () => {
    const d1 = createFakeD1([FULL_SYNC_SCHEMA]) as unknown as D1Database;
    const fetchSpy = vi.fn();

    const evilDomainRes = await synthesizeByokFalMediaInWorkerRam(
      {
        ownerId: 'user_alex_02',
        brandName: 'Cometly',
        defaultVoiceoverText: 'Sample.',
        db: d1,
        request: SynthesizeByokFalMediaInputSchema.parse({
          enabled: true,
          mode: 'commit_media_sync',
          syncRunId: 'run_evil_01',
          syncFileUrl: 'https://evil-untrusted.example.com/malware.mp4',
          syncByteSize: 2_000_000,
          syncDurationSec: 25,
          syncSha256: MASTER_SHA256,
        }),
      },
      {
        lookupKey: async () => ({ status: 'NOT_CONFIGURED' }),
        fetchImpl: fetchSpy,
      },
    );

    expect(evilDomainRes.status).toBe('UPSTREAM_ERROR');
    expect(evilDomainRes.message).toContain('not allowlisted');
    expect(fetchSpy).not.toHaveBeenCalled();

    const htmlProbeRes = await synthesizeByokFalMediaInWorkerRam(
      {
        ownerId: 'user_alex_02',
        brandName: 'Cometly',
        defaultVoiceoverText: 'Sample.',
        db: d1,
        request: SynthesizeByokFalMediaInputSchema.parse({
          enabled: true,
          mode: 'commit_media_sync',
          syncRunId: 'run_html_01',
          syncFileUrl: 'https://v3.fal.media/files/not-a-video.html',
          syncByteSize: 1024,
          syncDurationSec: 12,
          syncSha256: MASTER_SHA256,
        }),
      },
      {
        lookupKey: async () => ({ status: 'NOT_CONFIGURED' }),
        fetchImpl: vi.fn(async () => new Response('<html>oops</html>', {
          status: 200,
          headers: { 'Content-Type': 'text/html' },
        })),
      },
    );

    expect(htmlProbeRes.status).toBe('UPSTREAM_ERROR');
    expect(htmlProbeRes.message).toContain('unsupported content-type');
  });

  it('commit_media_sync writes all 5 D1 tables (with campaigns org_id trigger active) and immediately surfaces in readWorkspaceVideoHistory, GET /api/videos (source: zai_cli), loadUserCampaigns, and GET /api/campaign-approvals', async () => {
    const d1 = createFakeD1([FULL_SYNC_SCHEMA]) as unknown as D1Database;
    setGlobalEnvD1(d1);

    const ownerId = 'user_alex_e2e';
    const orgId = 'org_alex_e2e';
    await d1
      .prepare('INSERT INTO org_members (org_id, user_id, role) VALUES (?, ?, ?)')
      .bind(orgId, ownerId, 'owner')
      .run();

    // First stage a preliminary raw fal.media clip via poll_viral_pack on the same syncRunId
    const prelimFetch: typeof fetch = vi.fn(async (input) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url === 'https://queue.fal.run/meta/muse-video-2/requests/req_prelim_01/status') {
        return jsonResponse({
          status: 'COMPLETED',
          response_url: 'https://queue.fal.run/meta/muse-video-2/requests/req_prelim_01',
        });
      }
      if (url === 'https://queue.fal.run/meta/muse-video-2/requests/req_prelim_01') {
        return jsonResponse({
          video: { url: 'https://v3.fal.media/files/raw-hook.mp4' },
        });
      }
      return jsonResponse({ error: `unexpected: ${url}` }, 404);
    });
    vi.stubGlobal('fetch', prelimFetch);

    const prelimRes = await synthesizeByokFalMediaInWorkerRam(
      {
        ownerId,
        brandName: 'Cometly',
        defaultVoiceoverText: 'Sample.',
        campaignId: 'camp_zai_cometly_01',
        db: d1,
        request: SynthesizeByokFalMediaInputSchema.parse({
          enabled: true,
          mode: 'poll_viral_pack',
          syncRunId: 'e2e_master_01',
          pollJobs: [
            {
              jobKey: 'kol_hook',
              modelId: 'meta/muse-video-2/reference-to-video',
              statusUrl: 'https://queue.fal.run/meta/muse-video-2/requests/req_prelim_01/status',
              responseUrl: 'https://queue.fal.run/meta/muse-video-2/requests/req_prelim_01',
            },
          ],
        }),
      },
      {
        lookupKey: async () => ({ status: 'FOUND', key: FAKE_FAL_KEY }),
        fetchImpl: prelimFetch,
      },
    );
    expect(prelimRes.status).toBe('VIRAL_PACK_COMPLETED');
    const scopedRunId =
      prelimRes.mediaSync && 'runId' in prelimRes.mediaSync ? prelimRes.mediaSync.runId : '';
    expect(scopedRunId).toMatch(/^run_zai_[a-f0-9]{12}_e2e_master_01$/);

    // Also insert an extra preliminary artifact row to verify cleanup removes stale rows
    await d1
      .prepare(
        `INSERT INTO affiliate_media_artifacts (
          id, tenant_id, run_id, storage_key, media_type, byte_size,
          duration_sec, checksum_sha256, is_fixture, verified_at, created_at
        ) VALUES ('art_prelim_extra', ?, ?, 'https://v3.fal.media/files/raw-extra.mp4', 'video/mp4', 1000, 5, ?, 0, 1766000000000, 1766000000000)`,
      )
      .bind(orgId, scopedRunId, VALID_SHA256)
      .run();

    const masterUrl = 'https://v3.fal.media/files/zai/cometly-5act-master.mp4';
    const mockFetch: typeof fetch = vi.fn(async (input, init) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url === masterUrl && init?.method === 'HEAD') {
        return new Response(null, {
          status: 200,
          headers: { 'Content-Type': 'video/mp4', 'Content-Length': '5242880' },
        });
      }
      return jsonResponse({ error: `unexpected: ${url}` }, 404);
    });

    const toolRes = await executeSophiaMcpToolAsync(
      'sophia_execute_marketing_campaign',
      {
        ...BASE_CAMPAIGN_ARGS,
        synthesizeByokFalMedia: {
          enabled: true,
          mode: 'commit_media_sync',
          syncRunId: 'e2e_master_01',
          syncCampaignId: 'camp_zai_cometly_01',
          syncTitle: 'Cometly 5-Act Attribution Master',
          syncFileUrl: masterUrl,
          syncByteSize: 5_242_880,
          syncDurationSec: 27.6,
          syncSha256: MASTER_SHA256,
          syncAffiliateTargetUrl: 'https://www.cometly.com/?ref=alex',
          syncScriptSummary: 'Stop guessing which ad drove your Stripe revenue.',
          syncKolModel: 'meta/muse-video-2/reference-to-video',
          syncEstimatedCostCents: 145,
        },
      },
      { ownerId, keyId: 'key_alex_01', db: d1 },
      {
        byokFalMedia: {
          lookupKey: async (_uid, provider) =>
            provider === 'fal-ai'
              ? { status: 'FOUND', key: FAKE_FAL_KEY }
              : { status: 'NOT_CONFIGURED' },
          fetchImpl: mockFetch,
        },
      },
    );

    expect(toolRes.ok).toBe(true);
    if (!toolRes.ok) return;
    const byokMedia = (toolRes.data as Record<string, unknown>).byokFalMedia as Record<
      string,
      unknown
    >;
    expect(byokMedia.status).toBe('MEDIA_SYNC_COMMITTED');
    expect(byokMedia.mediaSync).toMatchObject({
      synced: true,
      tenantId: orgId,
      runId: scopedRunId,
      campaignId: 'camp_zai_cometly_01',
      syncedVideoUrl: masterUrl,
    });
    const committedSync = byokMedia.mediaSync as {
      videoId: string;
      runId: string;
      approvalId: string;
    };
    const expectedArtifactId = committedSync.runId.replace(/^run_zai_/, 'art_zai_');
    expect(committedSync.videoId).toMatch(/^vid_zai_[a-f0-9]{12}_e2e_master_01$/);
    expect(committedSync.approvalId).toMatch(/^appr_zai_[a-f0-9]{12}_e2e_master_01$/);

    // Verify stale preliminary artifact was cleaned up
    const artifactRows = await d1
      .prepare('SELECT id, storage_key FROM affiliate_media_artifacts WHERE run_id = ?')
      .bind(scopedRunId)
      .all<{ id: string; storage_key: string }>();
    expect(artifactRows.results).toEqual([
      { id: expectedArtifactId, storage_key: masterUrl },
    ]);

    // 1. readWorkspaceVideoHistory
    const history = await readWorkspaceVideoHistory(d1, ownerId, { onlyWithVideo: true });
    expect(history).toHaveLength(1);
    expect(history[0]).toMatchObject({
      runId: scopedRunId,
      campaignId: 'camp_zai_cometly_01',
      title: 'Cometly 5-Act Attribution Master',
      videoUrl: masterUrl,
      byteSize: 5_242_880,
      durationSec: 28,
      originSource: 'zai_cli',
    });

    // 2. GET /api/videos — verifies source === 'zai_cli' AND rich sunTzuVideos wins over legacy videos row
    mockedOpenclawUser.mockResolvedValue({
      id: ownerId,
      email: 'alex@example.com',
      full_name: 'Alex',
      avatar_url: undefined,
      role: 'user',
    });
    mockedResolveOrgId.mockResolvedValue(orgId);

    const videosRes = await getVideosRoute(new Request('http://localhost/api/videos?limit=10&offset=0'));
    expect(videosRes.status).toBe(200);
    const videosBody = (await videosRes.json()) as {
      videos: Array<Record<string, unknown>>;
    };
    expect(videosBody.videos).toHaveLength(1);
    expect(videosBody.videos[0]).toMatchObject({
      id: expectedArtifactId,
      title: 'Cometly 5-Act Attribution Master',
      video_url: masterUrl,
      byte_size: 5_242_880,
      campaign_id: 'camp_zai_cometly_01',
      affiliate_target_url: 'https://www.cometly.com/?ref=alex',
      source: 'zai_cli',
    });

    // 3. loadUserCampaigns
    const campaigns = await loadUserCampaigns(ownerId);
    expect(campaigns.some((c) => c.id === 'camp_zai_cometly_01' && c.title === 'Cometly 5-Act Attribution Master')).toBe(
      true,
    );

    // 4. GET /api/campaign-approvals
    mockedHeaderUser.mockResolvedValue({
      id: ownerId,
      email: 'alex@example.com',
      full_name: 'Alex',
      avatar_url: undefined,
      role: 'user',
    });
    const approvalsRes = await getCampaignApprovalsRoute(
      new NextRequest(`http://localhost/api/campaign-approvals?workspaceId=${orgId}`),
    );
    expect(approvalsRes.status).toBe(200);
    const approvalsBody = (await approvalsRes.json()) as {
      approvals: Array<{
        id: string;
        campaignId: string;
        status: string;
        artifact: { videoUrl: string; byteSize: number } | null;
      }>;
    };
    expect(approvalsBody.approvals).toHaveLength(1);
    expect(approvalsBody.approvals[0]).toMatchObject({
      id: committedSync.approvalId,
      campaignId: 'camp_zai_cometly_01',
      status: 'executed',
      artifact: {
        videoUrl: masterUrl,
        byteSize: 5_242_880,
      },
    });
  });

  it('poll_viral_pack automatically stages completed fal.ai clip in D1 when db is present', async () => {
    const d1 = createFakeD1([FULL_SYNC_SCHEMA]) as unknown as D1Database;
    await d1
      .prepare("INSERT INTO org_members (org_id, user_id, role) VALUES ('org_poll_01', 'user_poll_01', 'owner')")
      .run();

    const mockFetch: typeof fetch = vi.fn(async (input) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url === 'https://queue.fal.run/meta/muse-video-2/requests/req_auto_stage_1/status') {
        return jsonResponse({
          status: 'COMPLETED',
          response_url: 'https://queue.fal.run/meta/muse-video-2/requests/req_auto_stage_1',
        });
      }
      if (url === 'https://queue.fal.run/meta/muse-video-2/requests/req_auto_stage_1') {
        return jsonResponse({
          video: { url: 'https://v3.fal.media/files/muse2/auto-staged-hook.mp4' },
        });
      }
      return jsonResponse({ error: `unexpected: ${url}` }, 404);
    });
    vi.stubGlobal('fetch', mockFetch);

    const pollRes = await synthesizeByokFalMediaInWorkerRam(
      {
        ownerId: 'user_poll_01',
        brandName: 'Cometly',
        defaultVoiceoverText: 'Sample.',
        campaignId: 'camp_poll_auto_01',
        db: d1,
        request: SynthesizeByokFalMediaInputSchema.parse({
          enabled: true,
          mode: 'poll_viral_pack',
          syncRunId: 'auto_stage_run_01',
          pollJobs: [
            {
              jobKey: 'kol_hook',
              modelId: 'meta/muse-video-2/reference-to-video',
              statusUrl:
                'https://queue.fal.run/meta/muse-video-2/requests/req_auto_stage_1/status',
              responseUrl: 'https://queue.fal.run/meta/muse-video-2/requests/req_auto_stage_1',
            },
          ],
        }),
      },
      {
        lookupKey: async () => ({ status: 'FOUND', key: FAKE_FAL_KEY }),
        fetchImpl: mockFetch,
      },
    );

    expect(pollRes.status).toBe('VIRAL_PACK_COMPLETED');
    expect(pollRes.mediaSync).toMatchObject({
      synced: true,
      tenantId: 'org_poll_01',
      syncedVideoUrl: 'https://v3.fal.media/files/muse2/auto-staged-hook.mp4',
    });
    if (pollRes.mediaSync && 'runId' in pollRes.mediaSync) {
      expect(pollRes.mediaSync.runId).toMatch(/^run_zai_[a-f0-9]{12}_auto_stage_run_01$/);
    }

    const history = await readWorkspaceVideoHistory(d1, 'user_poll_01', { onlyWithVideo: true });
    expect(history).toHaveLength(1);
    expect(history[0].videoUrl).toBe('https://v3.fal.media/files/muse2/auto-staged-hook.mp4');
    expect(history[0].originSource).toBe('zai_cli');
  });

  it('prevents cross-tenant D1 overwrite when Tenant B uses the same syncRunId or Tenant A syncCampaignId, and rejects CRLF in syncContentType', async () => {
    const crlfParse = SynthesizeByokFalMediaInputSchema.safeParse({
      enabled: true,
      mode: 'initiate_media_sync',
      syncRunId: 'run_crlf',
      syncContentType: 'video/mp4\r\nx-amz-acl:public-read',
    });
    expect(crlfParse.success).toBe(false);

    const d1 = createFakeD1([FULL_SYNC_SCHEMA]) as unknown as D1Database;
    await d1
      .prepare("INSERT INTO org_members (org_id, user_id, role) VALUES ('org_tenant_a', 'user_a', 'owner')")
      .run();
    await d1
      .prepare("INSERT INTO org_members (org_id, user_id, role) VALUES ('org_tenant_b', 'user_b', 'owner')")
      .run();

    const headOkFetch: typeof fetch = vi.fn(async () =>
      new Response(null, { status: 200, headers: { 'Content-Type': 'video/mp4' } }),
    );

    const resA = await synthesizeByokFalMediaInWorkerRam(
      {
        ownerId: 'user_a',
        brandName: 'Cometly',
        defaultVoiceoverText: 'Sample.',
        db: d1,
        request: SynthesizeByokFalMediaInputSchema.parse({
          enabled: true,
          mode: 'commit_media_sync',
          syncRunId: 'shared_run_01',
          syncCampaignId: 'camp_tenant_a_only',
          syncTitle: 'Tenant A Master',
          syncFileUrl: 'https://v3.fal.media/files/tenant-a.mp4',
          syncByteSize: 1_000_000,
          syncDurationSec: 20,
          syncSha256: MASTER_SHA256,
        }),
      },
      { lookupKey: async () => ({ status: 'NOT_CONFIGURED' }), fetchImpl: headOkFetch },
    );
    expect(resA.status).toBe('MEDIA_SYNC_COMMITTED');

    // Tenant B attempts to overwrite Tenant A's campaignId -> rejected fail-closed
    const resBHiJack = await synthesizeByokFalMediaInWorkerRam(
      {
        ownerId: 'user_b',
        brandName: 'EvilBrand',
        defaultVoiceoverText: 'Sample.',
        db: d1,
        request: SynthesizeByokFalMediaInputSchema.parse({
          enabled: true,
          mode: 'commit_media_sync',
          syncRunId: 'shared_run_01',
          syncCampaignId: 'camp_tenant_a_only',
          syncTitle: 'Hijacked Title',
          syncFileUrl: 'https://v3.fal.media/files/tenant-b.mp4',
          syncByteSize: 1_000_000,
          syncDurationSec: 20,
          syncSha256: VALID_SHA256,
        }),
      },
      { lookupKey: async () => ({ status: 'NOT_CONFIGURED' }), fetchImpl: headOkFetch },
    );
    expect(resBHiJack.status).toBe('UPSTREAM_ERROR');
    expect(resBHiJack.message).toContain('another workspace');

    // Tenant B commits with the SAME syncRunId ('shared_run_01') under its own campaign -> isolated rows!
    const resBOwn = await synthesizeByokFalMediaInWorkerRam(
      {
        ownerId: 'user_b',
        brandName: 'TenantBBrand',
        defaultVoiceoverText: 'Sample.',
        db: d1,
        request: SynthesizeByokFalMediaInputSchema.parse({
          enabled: true,
          mode: 'commit_media_sync',
          syncRunId: 'shared_run_01',
          syncTitle: 'Tenant B Master',
          syncFileUrl: 'https://v3.fal.media/files/tenant-b.mp4',
          syncByteSize: 1_200_000,
          syncDurationSec: 22,
          syncSha256: VALID_SHA256,
        }),
      },
      { lookupKey: async () => ({ status: 'NOT_CONFIGURED' }), fetchImpl: headOkFetch },
    );
    expect(resBOwn.status).toBe('MEDIA_SYNC_COMMITTED');

    // Verify Tenant A's history is completely untouched
    const histA = await readWorkspaceVideoHistory(d1, 'user_a', { onlyWithVideo: true });
    const histB = await readWorkspaceVideoHistory(d1, 'user_b', { onlyWithVideo: true });
    expect(histA).toHaveLength(1);
    expect(histA[0].title).toBe('Tenant A Master');
    expect(histA[0].videoUrl).toBe('https://v3.fal.media/files/tenant-a.mp4');
    expect(histB).toHaveLength(1);
    expect(histB[0].title).toBe('Tenant B Master');
    expect(histB[0].videoUrl).toBe('https://v3.fal.media/files/tenant-b.mp4');
    expect(histA[0].runId).not.toBe(histB[0].runId);
  });

  it('accepts 4K UHD syncByteSize up to 500 MiB (524,288,000 bytes) and rejects payloads above 500 MiB', () => {
    const long01Parsed = SynthesizeByokFalMediaInputSchema.parse({
      enabled: true,
      mode: 'initiate_media_sync',
      syncRunId: 'atoz-20261226143149-5918898a-long-01',
      syncFilename: 'long-01-master.mp4',
      syncContentType: 'video/mp4',
      syncByteSize: 225_019_426,
      syncSha256: MASTER_SHA256,
    });
    expect(long01Parsed.syncByteSize).toBe(225_019_426);

    const exactCapParsed = SynthesizeByokFalMediaInputSchema.parse({
      enabled: true,
      mode: 'initiate_media_sync',
      syncRunId: 'run_500mib_exact',
      syncByteSize: 524_288_000,
    });
    expect(exactCapParsed.syncByteSize).toBe(524_288_000);

    const overCap = SynthesizeByokFalMediaInputSchema.safeParse({
      enabled: true,
      mode: 'initiate_media_sync',
      syncRunId: 'run_500mib_over',
      syncByteSize: 524_288_001,
    });
    expect(overCap.success).toBe(false);

    const execTool = MCP_TOOL_DESCRIPTORS.find((t) => t.name === 'sophia_execute_marketing_campaign');
    const synthProps = (
      (execTool?.inputSchema as Record<string, unknown>)?.properties as Record<string, Record<string, unknown>>
    )?.synthesizeByokFalMedia?.properties as Record<string, Record<string, unknown>> | undefined;
    expect(synthProps?.syncByteSize?.maximum).toBe(524_288_000);
  });

  it('initiate_media_sync handles 4K short_01 cleanly via fal-cdn-v3 and surfaces sanitized upstream diagnostics on HTTP error', async () => {
    const d1 = createFakeD1([FULL_SYNC_SCHEMA]) as unknown as D1Database;
    await d1
      .prepare("INSERT INTO org_members (org_id, user_id, role) VALUES ('org_short_01', 'user_short_01', 'owner')")
      .run();

    const okFetch: typeof fetch = vi.fn(async (input) => {
      const url = typeof input === 'string' ? input : input.toString();
      expect(url).toBe('https://rest.fal.ai/storage/upload/initiate?storage_type=fal-cdn-v3');
      return jsonResponse({
        upload_url: 'https://v3b.fal.media/files/upload/short-01?token=signed',
        file_url: 'https://v3b.fal.media/files/b/short-01-master.mp4',
      });
    });

    const short01Res = await synthesizeByokFalMediaInWorkerRam(
      {
        ownerId: 'user_short_01',
        brandName: 'Cometly',
        defaultVoiceoverText: 'Sample.',
        db: d1,
        request: SynthesizeByokFalMediaInputSchema.parse({
          enabled: true,
          mode: 'initiate_media_sync',
          syncRunId: 'atoz-20261226143149-5918898a-short-01',
          syncFilename: 'short-01-master.mp4',
          syncContentType: 'video/mp4',
          syncByteSize: 79_404_805,
          syncSha256: MASTER_SHA256,
        }),
      },
      {
        lookupKey: async (_uid, provider) =>
          provider === 'fal-ai'
            ? { status: 'FOUND', key: FAKE_FAL_KEY }
            : { status: 'NOT_CONFIGURED' },
        fetchImpl: okFetch,
      },
    );

    expect(short01Res.status).toBe('MEDIA_SYNC_UPLOAD_INITIATED');
    expect(short01Res.mediaSync).toMatchObject({
      backend: 'customer_fal_cdn',
      fileUrl: 'https://v3b.fal.media/files/b/short-01-master.mp4',
    });

    const errFetch: typeof fetch = vi.fn(async () =>
      jsonResponse(
        { detail: `Storage target rejected for Key ${FAKE_FAL_KEY}` },
        403,
      ),
    );
    const errRes = await synthesizeByokFalMediaInWorkerRam(
      {
        ownerId: 'user_short_01',
        brandName: 'Cometly',
        defaultVoiceoverText: 'Sample.',
        db: d1,
        request: SynthesizeByokFalMediaInputSchema.parse({
          enabled: true,
          mode: 'initiate_media_sync',
          syncRunId: 'atoz-short-err',
          syncFilename: 'short-01-master.mp4',
          syncContentType: 'video/mp4',
          syncByteSize: 79_404_805,
        }),
      },
      {
        lookupKey: async (_uid, provider) =>
          provider === 'fal-ai'
            ? { status: 'FOUND', key: FAKE_FAL_KEY }
            : { status: 'NOT_CONFIGURED' },
        fetchImpl: errFetch,
      },
    );

    expect(errRes.status).toBe('UPSTREAM_ERROR');
    expect(errRes.message).toContain('HTTP 403');
    expect(errRes.message).toContain('Storage target rejected');
    expect(errRes.message).not.toContain(FAKE_FAL_KEY);

    // When stageMetadataOnFalQuotaExhausted is true, HTTP 403 falls back cleanly to metadata-first D1 staging
    const stagedRes = await synthesizeByokFalMediaInWorkerRam(
      {
        ownerId: 'user_short_01',
        brandName: 'Cometly',
        defaultVoiceoverText: 'Sample.',
        campaignId: 'camp_meta_staged_01',
        db: d1,
        request: SynthesizeByokFalMediaInputSchema.parse({
          enabled: true,
          mode: 'initiate_media_sync',
          syncRunId: 'atoz-meta-fallback-01',
          syncFilename: 'long-01-master.mp4',
          syncContentType: 'video/mp4',
          syncByteSize: 79_404_805,
          syncSha256: MASTER_SHA256,
          syncTitle: 'Cometly 4K Staged Pack',
          stageMetadataOnFalQuotaExhausted: true,
          syncSlotsManifest: [
            { slotId: 'long_01', filename: 'long_01.mp4', sha256: MASTER_SHA256, subId: 'sub_long_01' },
          ],
        }),
      },
      {
        lookupKey: async (_uid, provider) =>
          provider === 'fal-ai'
            ? { status: 'FOUND', key: FAKE_FAL_KEY }
            : { status: 'NOT_CONFIGURED' },
        fetchImpl: errFetch,
      },
    );
    expect(stagedRes.status).toBe('MEDIA_SYNC_METADATA_STAGED');
    expect(stagedRes.message).toContain('FAL_STORAGE_QUOTA_EXHAUSTED_STAGED_METADATA');
    expect(stagedRes.mediaSync).toMatchObject({
      synced: true,
      metadataOnly: true,
      stagingCode: 'FAL_STORAGE_QUOTA_EXHAUSTED_STAGED_METADATA',
    });
  });
});
