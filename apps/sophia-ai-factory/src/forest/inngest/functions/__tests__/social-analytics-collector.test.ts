/**
 * Unit Tests for Social Analytics Collector Inngest Job & Real D1 Attribution Fetcher
 *
 * @module forest/inngest/functions/__tests__/social-analytics-collector.test
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createFakeD1 } from '@/seed/testing/fake-d1-sqlite';

const mockGetD1 = vi.fn<() => Promise<D1Database | null>>();

vi.mock('@/seed/db/client', () => ({
  getD1: () => mockGetD1(),
}));

vi.mock('@/seed/security/circuit-breaker', () => ({
  shouldAllowRequest: vi.fn().mockResolvedValue(true),
  recordSuccess: vi.fn().mockResolvedValue(undefined),
  recordFailure: vi.fn().mockResolvedValue(undefined),
}));

const mockUpsertSnapshot = vi.fn().mockResolvedValue({
  id: 'vas_mock_123',
  jobId: 'job_456',
  hookScore: 82,
  retentionScore: 78,
});

vi.mock('@/land/analytics/video-analytics-store', () => ({
  upsertAnalyticsSnapshot: (...args: unknown[]) => mockUpsertSnapshot(...args),
}));

const mockInngestSend = vi.fn().mockResolvedValue({ ids: ['evt_123'] });

vi.mock('@/seed/inngest/client', () => ({
  inngest: {
    send: (...args: unknown[]) => mockInngestSend(...args),
    createFunction: vi.fn(),
  },
}));

import {
  processSocialAnalyticsCollector,
  fetchMockPlatformMetrics,
  fetchRealAttributionMetrics,
} from '../social-analytics-collector';
import { buildRawMetricsFromAttribution } from '../social-analytics-metrics-fetcher';

const ATTRIBUTION_SCHEMA = `
CREATE TABLE IF NOT EXISTS affiliate_clicks (
  id TEXT PRIMARY KEY,
  click_id TEXT NOT NULL UNIQUE,
  campaign_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  offer_id TEXT NOT NULL,
  short_code TEXT NOT NULL,
  created_at TEXT DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS roi_records (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  revenue_cents INTEGER NOT NULL DEFAULT 0,
  cost_cents INTEGER NOT NULL DEFAULT 0,
  roi REAL NOT NULL DEFAULT 0,
  channel TEXT,
  recorded_at INTEGER NOT NULL
);
`;

describe('Social Analytics Collector Inngest Job', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetD1.mockResolvedValue(null);
    vi.stubEnv('NODE_ENV', 'test');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('fetches platform metrics under circuit breaker protection', async () => {
    const metrics = await fetchMockPlatformMetrics('YOUTUBE_SHORTS', 'post_123');
    expect(metrics.views).toBeGreaterThan(0);
    expect(metrics.watchTimeSeconds).toBeGreaterThan(0);
    expect(metrics.avgViewPercentage).toBeGreaterThan(0);
  });

  it('reads real D1 attribution clicks and ROI records via fetchRealAttributionMetrics', async () => {
    const db = createFakeD1([ATTRIBUTION_SCHEMA]) as unknown as D1Database;
    await db
      .prepare(
        `INSERT INTO affiliate_clicks (id, click_id, campaign_id, user_id, offer_id, short_code)
         VALUES ('c1', 'clk_1', 'job_real_1', 'usr_1', 'off_1', 'yt_post_1'),
                ('c2', 'clk_2', 'job_real_1', 'usr_1', 'off_1', 'yt_post_1')`,
      )
      .run();
    await db
      .prepare(
        `INSERT INTO roi_records (id, workspace_id, entity_type, entity_id, revenue_cents, cost_cents, roi, channel, recorded_at)
         VALUES ('r1', 'ws_1', 'content_project', 'job_real_1', 3500, 100, 35, 'youtube', 1700000000)`,
      )
      .run();

    const unscoped = await fetchRealAttributionMetrics(db, 'job_real_1', 'yt_post_1');
    expect(unscoped.hasObservedData).toBe(false);
    expect(unscoped.clicks).toBe(0);

    const result = await fetchRealAttributionMetrics(db, 'job_real_1', 'yt_post_1', {
      userId: 'usr_1',
      workspaceId: 'ws_1',
    });
    expect(result.hasObservedData).toBe(true);
    expect(result.source).toBe('d1_attribution');
    expect(result.clicks).toBe(2);
    expect(result.conversions).toBe(1);
    expect(result.revenueCents).toBe(3500);
    expect(result.costCents).toBe(100);
    expect(result.contributionCents).toBe(3400);
    expect(result.revenueUsd).toBe(35);
    expect(result.costUsd).toBe(1);
    expect(result.epcUsd).toBe(17.5);
  });

  it('enforces tenant/workspace isolation in fetchRealAttributionMetrics when scope is provided', async () => {
    const db = createFakeD1([ATTRIBUTION_SCHEMA]) as unknown as D1Database;
    await db
      .prepare(
        `INSERT INTO affiliate_clicks (id, click_id, campaign_id, user_id, offer_id, short_code)
         VALUES ('c_a', 'clk_a', 'shared_job', 'usr_a', 'off_1', 'vid_shared'),
                ('c_b', 'clk_b', 'shared_job', 'usr_b', 'off_1', 'vid_shared')`,
      )
      .run();
    await db
      .prepare(
        `INSERT INTO roi_records (id, workspace_id, entity_type, entity_id, revenue_cents, cost_cents, roi, channel, recorded_at)
         VALUES ('r_a', 'ws_a', 'content_project', 'shared_job', 2500, 100, 25, 'youtube', 1700000000),
                ('r_b', 'ws_b', 'content_project', 'shared_job', 9900, 100, 99, 'youtube', 1700000000)`,
      )
      .run();

    const scoped = await fetchRealAttributionMetrics(db, 'shared_job', 'vid_shared', {
      userId: 'usr_a',
      workspaceId: 'ws_a',
    });
    expect(scoped.clicks).toBe(1);
    expect(scoped.revenueCents).toBe(2500);
    expect(scoped.conversions).toBe(1);

    const otherTenant = await fetchRealAttributionMetrics(db, 'shared_job', 'vid_shared', {
      userId: 'usr_c',
      workspaceId: 'ws_c',
    });
    expect(otherTenant.clicks).toBe(0);
    expect(otherTenant.revenueCents).toBe(0);
    expect(otherTenant.hasObservedData).toBe(false);
  });

  it('uses real D1 attribution metrics (isFixture: false, source: d1_attribution) when available', async () => {
    const db = createFakeD1([ATTRIBUTION_SCHEMA]) as unknown as D1Database;
    await db
      .prepare(
        `INSERT INTO affiliate_clicks (id, click_id, campaign_id, user_id, offer_id, short_code)
         VALUES ('c10', 'clk_10', 'job_real_2', 'usr_2', 'off_2', 'vid_real_2')`,
      )
      .run();
    await db
      .prepare(
        `INSERT INTO roi_records (id, workspace_id, entity_type, entity_id, revenue_cents, cost_cents, roi, channel, recorded_at)
         VALUES ('r10', 'ws_2', 'content_project', 'job_real_2', 4000, 200, 20, 'youtube', 1700000000)`,
      )
      .run();
    mockGetD1.mockResolvedValue(db);

    const mockStep = {
      run: vi.fn().mockImplementation(async (_name: string, fn: () => Promise<unknown>) => fn()),
      sleep: vi.fn(),
    };

    const result = await processSocialAnalyticsCollector({
      event: {
        data: {
          userId: 'usr_2',
          tenantId: 'ws_2',
          jobId: 'job_real_2',
          channelId: 'chn_2',
          platform: 'YOUTUBE_SHORTS',
          platformPostId: 'vid_real_2',
          mcuCost: 10,
        },
      },
      step: mockStep,
    });

    expect(result.synced).toBe(true);
    expect(result.source).toBe('d1_attribution');
    expect(mockUpsertSnapshot).toHaveBeenCalledTimes(1);
    expect(mockInngestSend).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'social.analytics.feedback_evaluated',
        data: expect.objectContaining({
          isFixture: false,
          source: 'd1_attribution',
          clicks: 1,
          conversions: 1,
          revenueUsd: 40,
          epcUsd: 40,
        }),
      }),
    );
  });

  it('never persists mock_fixture rows when NODE_ENV === production', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    mockGetD1.mockResolvedValue(null);

    const mockStep = {
      run: vi.fn().mockImplementation(async (_name: string, fn: () => Promise<unknown>) => fn()),
      sleep: vi.fn(),
    };

    const result = await processSocialAnalyticsCollector({
      event: {
        data: {
          userId: 'usr_prod',
          jobId: 'job_prod_no_data',
          channelId: 'chn_prod',
          platform: 'YOUTUBE_SHORTS',
          platformPostId: 'yt_prod_1',
          mcuCost: 10,
        },
      },
      step: mockStep,
    });

    expect(result.synced).toBe(false);
    expect(result.source).toBe('mock_fixture');
    expect(result.skippedReason).toBe('PRODUCTION_MOCK_FIXTURE_BLOCKED');
    expect(mockUpsertSnapshot).not.toHaveBeenCalled();
    expect(mockInngestSend).not.toHaveBeenCalled();
  });

  it('executes multi-step collection, normalization, attribution, and feedback dispatch in non-production fallback', async () => {
    const mockStep = {
      run: vi.fn().mockImplementation(async (_name: string, fn: () => Promise<unknown>) => fn()),
      sleep: vi.fn(),
    };

    const result = await processSocialAnalyticsCollector({
      event: {
        data: {
          userId: 'usr_collector_test',
          jobId: 'job_collector_test',
          channelId: 'chn_1',
          platform: 'TIKTOK_V2',
          platformPostId: 'tt_post_999',
          title: 'High Converting Affiliate Video',
          mcuCost: 15,
          byokCostUsd: 0.03,
          revenueUsd: 2.5,
        },
      },
      step: mockStep,
    });

    expect(result.synced).toBe(true);
    expect(result.snapshotId).toBe('vas_mock_123');
    expect(result.hookScore).toBeGreaterThan(0);
    expect(result.source).toBe('mock_fixture');
    expect(mockStep.run).toHaveBeenCalledWith('fetch-platform-metrics', expect.any(Function));
    expect(mockStep.run).toHaveBeenCalledWith('normalize-metrics', expect.any(Function));
    expect(mockStep.run).toHaveBeenCalledWith('calculate-attribution', expect.any(Function));
    expect(mockStep.run).toHaveBeenCalledWith('persist-snapshot', expect.any(Function));
    expect(mockStep.run).toHaveBeenCalledWith('dispatch-flywheel-feedback', expect.any(Function));
  });

  it('never fabricates views from clicks or conversions in buildRawMetricsFromAttribution', () => {
    const raw = buildRawMetricsFromAttribution({
      clicks: 42,
      conversions: 7,
      revenueCents: 14000,
      costCents: 500,
      revenueUsd: 140,
      costUsd: 5,
      contributionCents: 13500,
      epcUsd: 3.3333,
      source: 'd1_attribution',
      hasObservedData: true,
    });

    expect(raw.views).toBe(0);
    expect(raw.watchTimeSeconds).toBe(0);
    expect(raw.likes).toBe(0);
    expect(raw.comments).toBe(0);
    expect(raw.shares).toBe(0);
    expect(raw.saves).toBe(0);
  });

  it('excludes draft_pending_manual and live_private TikTok jobs from reach diagnostics', async () => {
    const db = createFakeD1([
      `CREATE TABLE IF NOT EXISTS publishing_jobs (
        id TEXT PRIMARY KEY,
        tenant_id TEXT NOT NULL,
        status TEXT NOT NULL,
        external_post_id TEXT
      );`,
    ]) as unknown as D1Database;

    await db
      .prepare(
        `INSERT INTO publishing_jobs (id, tenant_id, status, external_post_id)
         VALUES ('job_draft_tt', 'ws_tt', 'draft_pending_manual', 'tt_inbox_1'),
                ('job_priv_tt', 'ws_tt', 'live_private', 'tt_priv_1')`,
      )
      .run();
    mockGetD1.mockResolvedValue(db);

    const mockStep = {
      run: vi.fn().mockImplementation(async (_name: string, fn: () => Promise<unknown>) => fn()),
      sleep: vi.fn(),
    };

    const draftRes = await processSocialAnalyticsCollector({
      event: {
        data: {
          userId: 'usr_tt',
          tenantId: 'ws_tt',
          jobId: 'job_draft_tt',
          channelId: 'chn_tt',
          platform: 'TIKTOK_V2',
          platformPostId: 'tt_inbox_1',
          mcuCost: 10,
        },
      },
      step: mockStep,
    });
    expect(draftRes.synced).toBe(false);
    expect(draftRes.skippedReason).toBe('EXCLUDED_DRAFT_PENDING_MANUAL');

    const privRes = await processSocialAnalyticsCollector({
      event: {
        data: {
          userId: 'usr_tt',
          tenantId: 'ws_tt',
          jobId: 'job_priv_tt',
          channelId: 'chn_tt',
          platform: 'TIKTOK_V2',
          platformPostId: 'tt_priv_1',
          mcuCost: 10,
        },
      },
      step: mockStep,
    });
    expect(privRes.synced).toBe(false);
    expect(privRes.skippedReason).toBe('EXCLUDED_LIVE_PRIVATE');
    expect(mockUpsertSnapshot).not.toHaveBeenCalled();
    expect(mockInngestSend).not.toHaveBeenCalled();
  });
});
