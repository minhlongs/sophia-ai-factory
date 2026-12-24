import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';
import { createFakeD1 } from '@/seed/testing/fake-d1-sqlite';

const mocks = vi.hoisted(() => ({
  getCurrentUser: vi.fn(),
  single: vi.fn(),
  getD1: vi.fn<() => Promise<D1Database | null>>(),
  eqCalls: [] as Array<[string, string]>,
}));

vi.mock('@/seed/auth/better-auth-session', () => ({
  getCurrentUser: mocks.getCurrentUser,
}));

vi.mock('@/seed/db/client', () => ({
  createServerClient: vi.fn(() => {
    const builder = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn((col: string, val: string) => {
        mocks.eqCalls.push([col, val]);
        return builder;
      }),
      single: mocks.single,
    };
    return {
      from: vi.fn(() => builder),
    };
  }),
  getD1: () => mocks.getD1(),
}));

import { GET } from './route';

const sampleScript = {
  title: 'Private Option A Script',
  scenes: [
    {
      scene_number: 1,
      visual_description: 'Clean studio hook',
      narration: 'Hook narration line.',
      duration_estimate: 5,
    },
    {
      scene_number: 2,
      visual_description: 'Product demo walkthrough',
      narration: 'CTA narration line.',
      duration_estimate: 10,
    },
  ],
  total_duration: 15,
};

function makeRequest(url: string): NextRequest {
  return new NextRequest(url, { method: 'GET' });
}

describe('GET /api/campaigns/[id]/export', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.eqCalls.length = 0;
    mocks.getD1.mockResolvedValue(null);
  });

  it.each([
    ['Unauthorized', 'Bạn cần đăng nhập'],
    ['Invalid campaign ID', 'Mã chiến dịch không hợp lệ'],
    ['Campaign not found', 'Không tìm thấy chiến dịch'],
    ['Campaign is not completed and cannot be exported', 'Chiến dịch chưa hoàn tất nên chưa thể tải xuống'],
    ['Campaign script is not yet available for export', 'Kịch bản chiến dịch chưa sẵn sàng để tải xuống'],
    ['Failed to export campaign script', 'Không thể tải xuống kịch bản chiến dịch'],
  ])('preserves English and includes Vietnamese for %s', async (english, vietnamese) => {
    mocks.getCurrentUser.mockResolvedValue({ id: 'user-a' });
    mocks.single.mockResolvedValue({ data: {
      id: 'camp-1', user_id: 'user-a', title: 'Script', status: 'completed',
      script_content: null,
    }, error: null });
    let id = 'camp-1';
    if (english === 'Unauthorized') mocks.getCurrentUser.mockResolvedValue(null);
    if (english === 'Invalid campaign ID') id = ' ';
    if (english === 'Campaign not found') mocks.single.mockResolvedValue({ data: null, error: null });
    if (english === 'Campaign is not completed and cannot be exported') {
      mocks.single.mockResolvedValue({ data: { status: 'queued' }, error: null });
    }
    if (english === 'Failed to export campaign script') {
      mocks.single.mockRejectedValue(new Error('Export unavailable'));
    }
    const res = await GET(makeRequest('https://example.com/api/campaigns/camp-1/export'), {
      params: Promise.resolve({ id }),
    });
    expect(await res.json()).toEqual({ error: `${english} / ${vietnamese}` });
    expect(res.headers.get('cache-control')).toBe('private, no-store');
  });

  it('returns 401 when unauthenticated', async () => {
    mocks.getCurrentUser.mockResolvedValue(null);

    const res = await GET(
      makeRequest('https://sophia.example.com/api/campaigns/camp-1/export'),
      { params: Promise.resolve({ id: 'camp-1' }) },
    );

    expect(res.status).toBe(401);
    expect(res.headers.get('cache-control')).toBe('private, no-store');
  });

  it('enforces cross-tenant isolation (404 when User B requests User A campaign)', async () => {
    mocks.getCurrentUser.mockResolvedValue({ id: 'user-b', email: 'b@example.com' });
    mocks.single.mockResolvedValue({ data: null, error: { message: 'Not found' } });

    const res = await GET(
      makeRequest('https://sophia.example.com/api/campaigns/camp-user-a/export'),
      { params: Promise.resolve({ id: 'camp-user-a' }) },
    );

    expect(res.status).toBe(404);
    expect(res.headers.get('cache-control')).toBe('private, no-store');
    expect(mocks.eqCalls).toContainEqual(['id', 'camp-user-a']);
    expect(mocks.eqCalls).toContainEqual(['user_id', 'user-b']);
  });

  it('returns 409 when script_content is missing or not yet generated', async () => {
    mocks.getCurrentUser.mockResolvedValue({ id: 'user-a', email: 'a@example.com' });
    mocks.single.mockResolvedValue({
      data: {
        id: 'camp-pending',
        user_id: 'user-a',
        title: 'Pending Campaign',
        status: 'queued',
        script_content: null,
        video_url: null,
      },
      error: null,
    });

    const res = await GET(
      makeRequest('https://sophia.example.com/api/campaigns/camp-pending/export'),
      { params: Promise.resolve({ id: 'camp-pending' }) },
    );

    expect(res.status).toBe(409);
    expect(res.headers.get('cache-control')).toBe('private, no-store');
  });

  it('returns 200 JSON export for persisted text-only campaign', async () => {
    mocks.getCurrentUser.mockResolvedValue({ id: 'user-a', email: 'a@example.com' });
    mocks.single.mockResolvedValue({
      data: {
        id: 'camp-1',
        user_id: 'user-a',
        title: 'Option A Campaign',
        status: 'completed',
        script_content: JSON.stringify(sampleScript),
        video_url: null,
      },
      error: null,
    });

    const res = await GET(
      makeRequest('https://sophia.example.com/api/campaigns/camp-1/export'),
      { params: Promise.resolve({ id: 'camp-1' }) },
    );

    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('private, no-store');
    const body = await res.json();
    expect(body).toEqual({
      campaignId: 'camp-1',
      title: 'Option A Campaign',
      status: 'completed',
      deliveryMode: 'text_only',
      publicPublished: false,
      script: sampleScript,
    });
  });

  it('returns 200 Markdown attachment when ?format=markdown is requested', async () => {
    mocks.getCurrentUser.mockResolvedValue({ id: 'user-a', email: 'a@example.com' });
    mocks.single.mockResolvedValue({
      data: {
        id: 'camp-1',
        user_id: 'user-a',
        title: 'Option A Campaign',
        status: 'completed',
        script_content: JSON.stringify(sampleScript),
        video_url: null,
      },
      error: null,
    });

    const res = await GET(
      makeRequest('https://sophia.example.com/api/campaigns/camp-1/export?format=markdown'),
      { params: Promise.resolve({ id: 'camp-1' }) },
    );

    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toBe('text/markdown; charset=utf-8');
    expect(res.headers.get('content-disposition')).toBe(
      'attachment; filename="campaign-camp-1-script.md"',
    );
    expect(res.headers.get('cache-control')).toBe('private, no-store');

    const markdown = await res.text();
    expect(markdown).toContain('# Private Option A Script');
    expect(markdown).toContain('### Scene 1 (5s)');
    expect(markdown).toContain('Hook narration line.');
    expect(markdown).toContain('### Scene 2 (10s)');
    expect(markdown).toContain('CTA narration line.');
  });

  it('returns 409 when campaign status is not completed even if partial script_content exists', async () => {
    mocks.getCurrentUser.mockResolvedValue({ id: 'user-a', email: 'a@example.com' });
    mocks.single.mockResolvedValue({
      data: {
        id: 'camp-failed',
        user_id: 'user-a',
        title: 'Failed Campaign',
        status: 'failed',
        script_content: JSON.stringify(sampleScript),
        video_url: null,
      },
      error: null,
    });

    const res = await GET(
      makeRequest('http://localhost/api/campaigns/camp-failed/export'),
      { params: Promise.resolve({ id: 'camp-failed' }) },
    );
    expect(res.status).toBe(409);
    expect(res.headers.get('Cache-Control')).toBe('private, no-store');
  });
  it('skips malformed persisted scenes without crashing Markdown export', async () => {
    mocks.getCurrentUser.mockResolvedValue({ id: 'user-a' });
    mocks.single.mockResolvedValue({ data: {
      id: 'camp-1', user_id: 'user-a', title: 'Script', status: 'completed',
      script_content: JSON.stringify({ ...sampleScript, scenes: [null, 42, [], ...sampleScript.scenes] }),
      video_url: null,
    }, error: null });
    const res = await GET(makeRequest('https://example.com/api/campaigns/camp-1/export?format=markdown'),
      { params: Promise.resolve({ id: 'camp-1' }) });
    expect(res.status).toBe(200);
    expect(await res.text()).toContain('Hook narration line.');
  });

  it('does not claim full-video publication state in JSON or Markdown', async () => {
    mocks.getCurrentUser.mockResolvedValue({ id: 'user-a' });
    mocks.single.mockResolvedValue({ data: {
      id: 'camp-1', user_id: 'user-a', title: 'Script', status: 'completed',
      script_content: JSON.stringify(sampleScript), video_url: 'https://example.com/video.mp4',
    }, error: null });
    const context = { params: Promise.resolve({ id: 'camp-1' }) };
    const json = await GET(makeRequest('https://example.com/api/campaigns/camp-1/export'), context);
    expect(await json.json()).toMatchObject({ publicPublished: null });
    const markdown = await GET(makeRequest('https://example.com/api/campaigns/camp-1/export?format=markdown'), context);
    expect(await markdown.text()).toContain('**Public Auto-Publish:** unknown');
  });

  describe('Sun Tzu campaign fallback export', () => {
    function createSunTzuExportD1() {
      return createFakeD1([
        `CREATE TABLE IF NOT EXISTS org_members (
          org_id TEXT NOT NULL,
          user_id TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS agent_campaign_approvals (
          id TEXT PRIMARY KEY,
          tenant_id TEXT NOT NULL,
          campaign_id TEXT NOT NULL,
          niche TEXT NOT NULL,
          status TEXT NOT NULL,
          payload_json TEXT,
          dispatch_json TEXT,
          created_at INTEGER NOT NULL
        );
        CREATE TABLE IF NOT EXISTS affiliate_execution_runs (
          id TEXT PRIMARY KEY,
          tenant_id TEXT NOT NULL,
          campaign_id TEXT NOT NULL,
          approval_id TEXT,
          state TEXT NOT NULL,
          updated_at INTEGER NOT NULL DEFAULT 0
        );
        CREATE TABLE IF NOT EXISTS affiliate_media_artifacts (
          id TEXT PRIMARY KEY,
          tenant_id TEXT NOT NULL,
          run_id TEXT NOT NULL,
          storage_key TEXT NOT NULL,
          duration_sec INTEGER,
          verified_at INTEGER NOT NULL DEFAULT 0
        );`,
      ]) as unknown as D1Database;
    }

    it('exports completed Sun Tzu campaign as JSON and Markdown for authorized org member', async () => {
      const d1 = createSunTzuExportD1();
      await d1
        .prepare(`INSERT INTO org_members (org_id, user_id) VALUES ('org_alpha', 'user-a')`)
        .run();
      await d1
        .prepare(
          `INSERT INTO agent_campaign_approvals
             (id, tenant_id, campaign_id, niche, status, payload_json, dispatch_json, created_at)
           VALUES (
             'ap_1', 'org_alpha', 'nvp_done_1', 'saas_global', 'executed',
             '{"affiliateTargetUrl":"https://aff.mekongmind.com/api/track/Ab12Cd34","disclosureText":"#ad — Affiliate Partner","scriptBody":"Fallback script"}',
             '{"productName":"Linear AI","lockedScriptBody":"Locked narration script for Linear AI."}',
             1766400000000
           )`,
        )
        .run();
      await d1
        .prepare(
          `INSERT INTO affiliate_execution_runs (id, tenant_id, campaign_id, approval_id, state, updated_at)
           VALUES
             ('run_0_old_fail', 'org_alpha', 'nvp_done_1', 'ap_1', 'failed', 1766400001000),
             ('run_1', 'org_alpha', 'nvp_done_1', 'ap_1', 'rendered', 1766400009000)`,
        )
        .run();
      await d1
        .prepare(
          `INSERT INTO affiliate_media_artifacts (id, tenant_id, run_id, storage_key, duration_sec, verified_at)
           VALUES ('art_1', 'org_alpha', 'run_1', 'https://v3.fal.media/files/video.mp4', 28, 1766400010000)`,
        )
        .run();

      mocks.getCurrentUser.mockResolvedValue({ id: 'user-a' });
      mocks.single.mockResolvedValue({ data: null, error: null });
      mocks.getD1.mockResolvedValue(d1);

      const jsonRes = await GET(
        makeRequest('https://aff.mekongmind.com/api/campaigns/nvp_done_1/export'),
        { params: Promise.resolve({ id: 'nvp_done_1' }) },
      );
      expect(jsonRes.status).toBe(200);
      expect(jsonRes.headers.get('cache-control')).toBe('private, no-store');
      const body = await jsonRes.json();
      expect(body).toEqual({
        campaignId: 'nvp_done_1',
        title: 'Linear AI',
        status: 'completed',
        deliveryMode: 'full_video',
        publicPublished: null,
        script: {
          title: 'Linear AI',
          total_duration: 28,
          affiliate_target_url: 'https://aff.mekongmind.com/api/track/Ab12Cd34',
          disclosure_text: '#ad — Affiliate Partner',
          scenes: [
            {
              scene_number: 1,
              visual_description: 'Sun Tzu Affiliate Video (saas_global)',
              narration: 'Locked narration script for Linear AI.',
              duration_estimate: 28,
            },
          ],
        },
      });

      const mdRes = await GET(
        makeRequest('https://aff.mekongmind.com/api/campaigns/nvp_done_1/export?format=markdown'),
        { params: Promise.resolve({ id: 'nvp_done_1' }) },
      );
      expect(mdRes.status).toBe(200);
      expect(mdRes.headers.get('content-type')).toBe('text/markdown; charset=utf-8');
      const md = await mdRes.text();
      expect(md).toContain('# Linear AI');
      expect(md).toContain('Locked narration script for Linear AI.');
    });

    it('returns 404 for foreign tenant Sun Tzu campaign and 409 for pending or scriptless Sun Tzu campaigns', async () => {
      const d1 = createSunTzuExportD1();
      await d1
        .prepare(
          `INSERT INTO agent_campaign_approvals
             (id, tenant_id, campaign_id, niche, status, payload_json, dispatch_json, created_at)
           VALUES
             ('ap_foreign', 'user-a', 'nvp_secret', 'saas_global', 'executed',
              '{"scriptBody":"Secret"}', '{"productName":"Secret"}', 1766400000000),
             ('ap_pending', 'user-b', 'nvp_pending', 'saas_global', 'pending_ceo',
              '{"scriptBody":"Pending script"}', '{"productName":"Pending"}', 1766400000000),
             ('ap_noscript', 'user-b', 'nvp_noscript', 'saas_global', 'executed',
              '{}', '{"productName":"No Script"}', 1766400000000)`,
        )
        .run();

      mocks.getCurrentUser.mockResolvedValue({ id: 'user-b' });
      mocks.single.mockResolvedValue({ data: null, error: null });
      mocks.getD1.mockResolvedValue(d1);

      const foreignRes = await GET(
        makeRequest('https://aff.mekongmind.com/api/campaigns/nvp_secret/export'),
        { params: Promise.resolve({ id: 'nvp_secret' }) },
      );
      expect(foreignRes.status).toBe(404);

      const pendingRes = await GET(
        makeRequest('https://aff.mekongmind.com/api/campaigns/nvp_pending/export'),
        { params: Promise.resolve({ id: 'nvp_pending' }) },
      );
      expect(pendingRes.status).toBe(409);
      expect(await pendingRes.json()).toEqual({
        error: 'Campaign is not completed and cannot be exported / Chiến dịch chưa hoàn tất nên chưa thể tải xuống',
      });

      const noScriptRes = await GET(
        makeRequest('https://aff.mekongmind.com/api/campaigns/nvp_noscript/export'),
        { params: Promise.resolve({ id: 'nvp_noscript' }) },
      );
      expect(noScriptRes.status).toBe(409);
      expect(await noScriptRes.json()).toEqual({
        error: 'Campaign script is not yet available for export / Kịch bản chiến dịch chưa sẵn sàng để tải xuống',
      });

      await d1
        .prepare(
          `INSERT INTO agent_campaign_approvals
             (id, tenant_id, campaign_id, niche, status, payload_json, dispatch_json, created_at)
           VALUES
             ('ap_queued', 'user-b', 'nvp_queued', 'saas_global', 'executed',
              '{"scriptBody":"In flight"}', '{"productName":"Queued"}', 1766400000000)`,
        )
        .run();
      await d1
        .prepare(
          `INSERT INTO affiliate_execution_runs (id, tenant_id, campaign_id, approval_id, state, updated_at)
           VALUES ('run_queued', 'user-b', 'nvp_queued', 'ap_queued', 'render_queued', 1766400005000)`,
        )
        .run();

      const queuedRes = await GET(
        makeRequest('https://aff.mekongmind.com/api/campaigns/nvp_queued/export'),
        { params: Promise.resolve({ id: 'nvp_queued' }) },
      );
      expect(queuedRes.status).toBe(409);
      expect(await queuedRes.json()).toEqual({
        error: 'Campaign is not completed and cannot be exported / Chiến dịch chưa hoàn tất nên chưa thể tải xuống',
      });

      // Failed run on executed approval -> 409; executed approval with no run & payload script -> 200 text_only
      await d1
        .prepare(
          `INSERT INTO agent_campaign_approvals
             (id, tenant_id, campaign_id, niche, status, payload_json, dispatch_json, created_at)
           VALUES
             ('ap_failed_run', 'user-b', 'nvp_failed_run', 'saas_global', 'executed',
              '{"scriptBody":"Failed script"}', '{}', 1766400000000),
             ('ap_text_only', 'user-b', '', '', 'executed',
              '{"scriptBody":"Text-only narration"}', '{}', 1766400000000)`,
        )
        .run();
      await d1
        .prepare(
          `INSERT INTO affiliate_execution_runs (id, tenant_id, campaign_id, approval_id, state, updated_at)
           VALUES ('run_failed', 'user-b', 'nvp_failed_run', 'ap_failed_run', 'failed', 1766400005000)`,
        )
        .run();

      const failedRunRes = await GET(
        makeRequest('https://aff.mekongmind.com/api/campaigns/nvp_failed_run/export'),
        { params: Promise.resolve({ id: 'nvp_failed_run' }) },
      );
      expect(failedRunRes.status).toBe(409);

      const textOnlyRes = await GET(
        makeRequest('https://aff.mekongmind.com/api/campaigns/ap_text_only/export'),
        { params: Promise.resolve({ id: 'ap_text_only' }) },
      );
      expect(textOnlyRes.status).toBe(200);
      expect(await textOnlyRes.json()).toMatchObject({
        campaignId: 'ap_text_only',
        deliveryMode: 'text_only',
        publicPublished: false,
      });
    });
  });

});
