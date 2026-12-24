import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createFakeD1 } from '@/seed/testing/fake-d1-sqlite';

const mockFrom = vi.fn();
const mockGetD1 = vi.fn<() => Promise<D1Database | null>>().mockResolvedValue(null);

vi.mock('@/seed/db/client', () => ({
  createServerClient: () => ({
    from: mockFrom,
  }),
  getD1: () => mockGetD1(),
}));

import { loadUserCampaigns, deleteUserCampaign } from '../campaign-loader';
import { loadProductsWithSubscriberCounts } from '@/land/billing/product-catalog-loader';
import { requireMfaIfEnabled } from '@/seed/auth/mfa/login-challenge';

describe('BE-FE 2027 Sync — Domain Loaders & MFA Bridge', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('loadUserCampaigns maps D1 rows across all statuses and fallbacks', async () => {
    mockFrom.mockReturnValueOnce({
      select: () => ({
        eq: () => ({
          order: () => ({
            limit: vi.fn().mockResolvedValue({
              data: [
                { id: 'c1', title: 'Done Camp', topic: 'Tech', status: 'completed', progress: 100, created_at: '2026-10-26T00:00:00Z' },
                { id: 'c2', title: '', topic: 'Paused Camp', status: 'paused', progress: null, created_at: null },
                { id: 'c3', title: null, topic: null, status: 'running', progress: 50, created_at: '2026-10-26T00:00:00Z' },
                { id: 'c4', title: 'Draft Camp', topic: 'Finance', status: 'queued', progress: null, created_at: null },
                { id: 'c5', title: 'Auto Paused Camp', topic: 'SaaS', status: 'paused_auto', progress: 30, created_at: null },
              ],
            }),
          }),
        }),
      }),
    });

    const campaigns = await loadUserCampaigns('user_1');
    expect(campaigns).toHaveLength(5);
    expect(campaigns[0]?.status).toBe('done');
    expect(campaigns[1]?.status).toBe('paused');
    expect(campaigns[1]?.title).toBe('Paused Camp');
    expect(campaigns[2]?.status).toBe('live');
    expect(campaigns[2]?.title).toBe('Untitled Campaign');
    expect(campaigns[3]?.status).toBe('draft');
    expect(campaigns[3]?.action).toBe('Continue Draft');
    expect(campaigns[4]?.status).toBe('paused');

    mockFrom.mockImplementationOnce(() => {
      throw new Error('DB offline');
    });
    expect(await loadUserCampaigns('user_1')).toEqual([]);
  });

  it('loadUserCampaigns populates real D1 revenue and click metrics scoped to userId and keeps dash when unobserved', async () => {
    const d1 = createFakeD1([
      `CREATE TABLE IF NOT EXISTS roi_records (
        id TEXT PRIMARY KEY,
        workspace_id TEXT NOT NULL,
        entity_type TEXT NOT NULL,
        entity_id TEXT NOT NULL,
        revenue_cents INTEGER NOT NULL DEFAULT 0,
        cost_cents INTEGER NOT NULL DEFAULT 0,
        roi REAL NOT NULL DEFAULT 0,
        recorded_at INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS affiliate_clicks (
        id TEXT PRIMARY KEY,
        click_id TEXT NOT NULL UNIQUE,
        campaign_id TEXT NOT NULL,
        user_id TEXT NOT NULL,
        offer_id TEXT NOT NULL,
        short_code TEXT NOT NULL
      );`,
    ]) as unknown as D1Database;

    await d1
      .prepare(
        `INSERT INTO roi_records (id, workspace_id, entity_type, entity_id, revenue_cents, cost_cents, roi, recorded_at)
         VALUES ('r1', 'user_1', 'campaign', 'c1', 7000, 100, 70, 1700000000),
                ('r2', 'user_1', 'campaign', 'c1', 5000, 100, 50, 1700000100),
                ('r_other', 'user_other', 'campaign', 'c2', 99000, 100, 990, 1700000200)`,
      )
      .run();

    for (let i = 1; i <= 45; i += 1) {
      await d1
        .prepare(
          `INSERT INTO affiliate_clicks (id, click_id, campaign_id, user_id, offer_id, short_code)
           VALUES (?, ?, 'c1', 'user_1', 'off_1', 'sc_1')`,
        )
        .bind(`clk_${i}`, `cid_${i}`)
        .run();
    }

    mockGetD1.mockResolvedValueOnce(d1);
    mockFrom.mockReturnValueOnce({
      select: () => ({
        eq: () => ({
          order: () => ({
            limit: vi.fn().mockResolvedValue({
              data: [
                { id: 'c1', title: 'Observed Camp', topic: 'YouTube', status: 'running', progress: 80, created_at: '2026-10-26T00:00:00Z' },
                { id: 'c2', title: 'Unobserved Camp', topic: 'TikTok', status: 'draft', progress: 10, created_at: null },
              ],
            }),
          }),
        }),
      }),
    });

    const campaigns = await loadUserCampaigns('user_1');
    expect(campaigns).toHaveLength(2);
    expect(campaigns[0]?.metrics).toEqual({
      clicks: '45',
      revenue: '$120',
      cvr: '4.4%',
      clicksCount: 45,
      conversions: 2,
    });
    expect(campaigns[1]?.metrics).toEqual({
      clicks: '-',
      revenue: '-',
      cvr: '-',
    });
  });

  it('loadUserCampaigns resolves org workspace ROI revenue via org_members and campaign org_id', async () => {
    const d1 = createFakeD1([
      `CREATE TABLE IF NOT EXISTS org_members (
        org_id TEXT NOT NULL,
        user_id TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'owner'
      );
      CREATE TABLE IF NOT EXISTS roi_records (
        id TEXT PRIMARY KEY,
        workspace_id TEXT NOT NULL,
        entity_type TEXT NOT NULL,
        entity_id TEXT NOT NULL,
        revenue_cents INTEGER NOT NULL DEFAULT 0,
        cost_cents INTEGER NOT NULL DEFAULT 0,
        roi REAL NOT NULL DEFAULT 0,
        recorded_at INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS affiliate_clicks (
        id TEXT PRIMARY KEY,
        click_id TEXT NOT NULL UNIQUE,
        campaign_id TEXT NOT NULL,
        user_id TEXT NOT NULL,
        offer_id TEXT NOT NULL,
        short_code TEXT NOT NULL
      );`,
    ]) as unknown as D1Database;

    await d1
      .prepare(`INSERT INTO org_members (org_id, user_id, role) VALUES ('org_alpha', 'user_1', 'owner')`)
      .run();
    await d1
      .prepare(
        `INSERT INTO roi_records (id, workspace_id, entity_type, entity_id, revenue_cents, cost_cents, roi, recorded_at)
         VALUES ('r_org', 'org_alpha', 'campaign', 'c_org', 25000, 200, 124, 1700000000)`,
      )
      .run();
    await d1
      .prepare(
        `INSERT INTO affiliate_clicks (id, click_id, campaign_id, user_id, offer_id, short_code)
         VALUES ('clk_org_1', 'cid_org_1', 'c_org', 'user_1', 'off_1', 'sc_1'),
                ('clk_org_2', 'cid_org_2', 'c_org', 'org_alpha', 'off_1', 'sc_1')`,
      )
      .run();

    mockGetD1.mockResolvedValueOnce(d1);
    mockFrom.mockReturnValueOnce({
      select: () => ({
        eq: () => ({
          order: () => ({
            limit: vi.fn().mockResolvedValue({
              data: [
                { id: 'c_org', org_id: 'org_alpha', title: 'Org Camp', topic: 'YouTube', status: 'running', progress: 70, created_at: '2026-10-26T00:00:00Z' },
              ],
            }),
          }),
        }),
      }),
    });

    const campaigns = await loadUserCampaigns('user_1');
    expect(campaigns).toHaveLength(1);
    expect(campaigns[0]?.metrics).toEqual({
      clicks: '2',
      revenue: '$250',
      cvr: '50%',
      clicksCount: 2,
      conversions: 1,
    });
  });

  it('loadUserCampaigns sums both affiliate_clicks and tracking_clicks scoped to workspace', async () => {
    const d1 = createFakeD1([
      `CREATE TABLE IF NOT EXISTS roi_records (
        id TEXT PRIMARY KEY,
        workspace_id TEXT NOT NULL,
        entity_type TEXT NOT NULL,
        entity_id TEXT NOT NULL,
        revenue_cents INTEGER NOT NULL DEFAULT 0,
        cost_cents INTEGER NOT NULL DEFAULT 0,
        roi REAL NOT NULL DEFAULT 0,
        recorded_at INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS affiliate_clicks (
        id TEXT PRIMARY KEY,
        click_id TEXT NOT NULL UNIQUE,
        campaign_id TEXT NOT NULL,
        user_id TEXT NOT NULL,
        offer_id TEXT NOT NULL,
        short_code TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS tracking_links (
        id TEXT PRIMARY KEY,
        tenant_id TEXT NOT NULL,
        destination_url TEXT NOT NULL,
        campaign_id TEXT
      );
      CREATE TABLE IF NOT EXISTS tracking_clicks (
        id TEXT PRIMARY KEY,
        link_id TEXT NOT NULL,
        ts TEXT NOT NULL
      );`,
    ]) as unknown as D1Database;

    await d1
      .prepare(
        `INSERT INTO roi_records (id, workspace_id, entity_type, entity_id, revenue_cents, cost_cents, roi, recorded_at)
         VALUES ('r1', 'user_1', 'campaign', 'c_sum', 10000, 500, 1900, 1700000000)`,
      )
      .run();

    await d1
      .prepare(
        `INSERT INTO affiliate_clicks (id, click_id, campaign_id, user_id, offer_id, short_code)
         VALUES
           ('ac1', 'cid1', 'c_sum', 'user_1', 'off_1', 'sc_1'),
           ('ac2', 'cid2', 'c_sum', 'user_1', 'off_1', 'sc_1')`,
      )
      .run();

    await d1
      .prepare(
        `INSERT INTO tracking_links (id, tenant_id, destination_url, campaign_id)
         VALUES
           ('Ab12Cd34', 'user_1', 'https://example.com/1', 'c_sum'),
           ('Ef56Gh78', 'user_other', 'https://example.com/2', 'c_sum')`,
      )
      .run();

    await d1
      .prepare(
        `INSERT INTO tracking_clicks (id, link_id, ts)
         VALUES
           ('tc1', 'Ab12Cd34', '2026-12-16T01:00:00.000Z'),
           ('tc2', 'Ab12Cd34', '2026-12-16T02:00:00.000Z'),
           ('tc3', 'Ab12Cd34', '2026-12-16T03:00:00.000Z'),
           ('tc_other', 'Ef56Gh78', '2026-12-16T03:00:00.000Z')`,
      )
      .run();

    mockGetD1.mockResolvedValueOnce(d1);
    mockFrom.mockReturnValueOnce({
      select: () => ({
        eq: () => ({
          order: () => ({
            limit: vi.fn().mockResolvedValue({
              data: [
                { id: 'c_sum', title: 'Combined Clicks Camp', topic: 'YouTube', status: 'running', progress: 90, created_at: '2026-12-16T00:00:00Z' },
              ],
            }),
          }),
        }),
      }),
    });

    const campaigns = await loadUserCampaigns('user_1');
    expect(campaigns).toHaveLength(1);
    expect(campaigns[0]?.metrics).toEqual({
      clicks: '5',
      revenue: '$100',
      cvr: '20%',
      clicksCount: 5,
      conversions: 1,
    });
  });

  it('loadUserCampaigns surfaces staged Sun Tzu approvals immediately with metrics and tenant isolation', async () => {
    const d1 = createFakeD1([
      `CREATE TABLE IF NOT EXISTS org_members (
        org_id TEXT NOT NULL,
        user_id TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'owner'
      );
      CREATE TABLE IF NOT EXISTS agent_campaign_approvals (
        id TEXT PRIMARY KEY,
        tenant_id TEXT NOT NULL,
        campaign_id TEXT NOT NULL,
        niche TEXT NOT NULL,
        jurisdiction TEXT NOT NULL DEFAULT 'US',
        approval_payload_hash TEXT NOT NULL DEFAULT 'h',
        status TEXT NOT NULL DEFAULT 'pending_ceo',
        payload_json TEXT,
        dispatch_json TEXT,
        created_at INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS tracking_links (
        id TEXT PRIMARY KEY,
        tenant_id TEXT NOT NULL,
        destination_url TEXT NOT NULL,
        campaign_id TEXT
      );
      CREATE TABLE IF NOT EXISTS tracking_clicks (
        id TEXT PRIMARY KEY,
        link_id TEXT NOT NULL,
        ts TEXT NOT NULL
      );`,
    ]) as unknown as D1Database;

    await d1
      .prepare(`INSERT INTO org_members (org_id, user_id, role) VALUES ('org_suntzu', 'user_1', 'owner')`)
      .run();

    await d1
      .prepare(
        `INSERT INTO agent_campaign_approvals
           (id, tenant_id, campaign_id, niche, status, payload_json, dispatch_json, created_at)
         VALUES
           ('ap_1', 'org_suntzu', 'nvp_staged_1', 'saas_global', 'pending_ceo',
            '{"scriptBody":"Hook line"}', '{"productName":"Linear AI Workflow"}', 1766400000000),
           ('ap_2', 'user_1', 'nvp_rejected_1', 'tech_gadgets', 'rejected',
            '{"scriptBody":"Rejected hook"}', '{"productName":"Rejected Gadget"}', 1766399000000),
           ('ap_3', 'user_1', 'nvp_done_1', 'ai_tools', 'executed',
            '{"scriptBody":"Done hook"}', '{"productName":"Done Tool"}', 1766398000000),
           ('ap_foreign', 'tenant_other', 'nvp_foreign_1', 'saas_global', 'pending_ceo',
            '{"scriptBody":"Foreign"}', '{"productName":"Foreign Secret"}', 1766400001000)`,
      )
      .run();

    await d1
      .prepare(
        `INSERT INTO tracking_links (id, tenant_id, destination_url, campaign_id)
         VALUES ('TkStg001', 'org_suntzu', 'https://linear.app/?ref=s', 'nvp_staged_1')`,
      )
      .run();

    await d1
      .prepare(
        `INSERT INTO tracking_clicks (id, link_id, ts)
         VALUES ('c1', 'TkStg001', '2026-12-22T01:00:00.000Z'),
                ('c2', 'TkStg001', '2026-12-22T02:00:00.000Z')`,
      )
      .run();

    mockGetD1.mockResolvedValueOnce(d1);
    mockFrom.mockReturnValueOnce({
      select: () => ({
        eq: () => ({
          order: () => ({
            limit: vi.fn().mockResolvedValue({ data: [] }),
          }),
        }),
      }),
    });

    const campaigns = await loadUserCampaigns('user_1');
    expect(campaigns.map((c) => c.id)).toEqual([
      'nvp_staged_1',
      'nvp_rejected_1',
      'nvp_done_1',
    ]);
    expect(campaigns.find((c) => c.id === 'nvp_foreign_1')).toBeUndefined();

    const staged = campaigns.find((c) => c.id === 'nvp_staged_1');
    expect(staged).toMatchObject({
      id: 'nvp_staged_1',
      title: 'Linear AI Workflow',
      status: 'draft',
      channel: 'saas_global',
      actionLabel: 'continueDraft',
    });
    expect(staged?.metrics.clicks).toBe('2');

    expect(campaigns.find((c) => c.id === 'nvp_rejected_1')?.status).toBe('paused');
    expect(campaigns.find((c) => c.id === 'nvp_done_1')?.status).toBe('done');
  });

  it('deleteUserCampaign deletes scoped by id and user_id and handles errors', async () => {
    const eqUser = vi.fn().mockResolvedValue({ data: null });
    const eqId = vi.fn().mockReturnValue({ eq: eqUser });
    mockFrom.mockReturnValueOnce({
      delete: () => ({ eq: eqId }),
    });

    const res = await deleteUserCampaign('user_1', 'camp_123');
    expect(res.success).toBe(true);
    expect(eqId).toHaveBeenCalledWith('id', 'camp_123');
    expect(eqUser).toHaveBeenCalledWith('user_id', 'user_1');

    mockFrom.mockImplementationOnce(() => {
      throw new Error('Delete fail');
    });
    const failRes = await deleteUserCampaign('user_1', 'camp_123');
    expect(failRes.success).toBe(false);
  });

  it('loadProductsWithSubscriberCounts aggregates active subscriptions and handles errors', async () => {
    mockFrom.mockReturnValueOnce({
      select: () => ({
        eq: vi.fn().mockResolvedValue({
          data: [
            { tier: 'BASIC', status: 'active' },
            { tier: 'BASIC', status: 'active' },
            { tier: 'PREMIUM', status: 'active' },
            { tier: 'MASTER', status: 'active' },
            { tier: null, status: 'active' },
          ],
        }),
      }),
    });

    const products = await loadProductsWithSubscriberCounts();
    expect(products.find((p) => p.id === 'starter')?.subscribers).toBe(2);
    expect(products.find((p) => p.id === 'growth')?.subscribers).toBe(1);
    expect(products.find((p) => p.id === 'master')?.subscribers).toBe(1);

    mockFrom.mockImplementationOnce(() => {
      throw new Error('DB fail');
    });
    const fallback = await loadProductsWithSubscriberCounts();
    expect(fallback.length).toBeGreaterThan(0);
  });

  it('requireMfaIfEnabled returns true when Better Auth user.twoFactorEnabled is 1', async () => {
    mockFrom.mockImplementation((table: string) => ({
      select: () => ({
        eq: () => ({
          single: vi.fn().mockResolvedValue({
            data: table === 'user' ? { twoFactorEnabled: 1 } : { totp_enabled: 0 },
          }),
        }),
      }),
    }));

    const check = await requireMfaIfEnabled('user_2fa');
    expect(check.required).toBe(true);
  });
});
