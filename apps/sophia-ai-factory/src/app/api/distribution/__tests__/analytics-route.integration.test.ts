/**
 * Integration tests for GET /api/distribution/analytics
 * Verifies fail-closed auth, strict tenant_id scoping, Zod validation,
 * short-form channel enforcement, per-channel views/retention/affiliate CTR,
 * and sanitized 500 error responses.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { GET } from '../analytics/route';

const { mockGetCurrentUser, mockListDistributionAssets, mockFirst } = vi.hoisted(() => ({
  mockGetCurrentUser: vi.fn(),
  mockListDistributionAssets: vi.fn(),
  mockFirst: vi.fn(),
}));

vi.mock('@/seed/auth/better-auth-session', () => ({
  getCurrentUser: mockGetCurrentUser,
}));

vi.mock('@/seed/utils/logger-utility', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));

vi.mock('@/seed/db/client', () => ({
  createServerClient: () => ({
    prepare: vi.fn().mockReturnValue({
      bind: vi.fn().mockReturnThis(),
      first: mockFirst,
    }),
  }),
}));

vi.mock('@/tree/distribution', () => ({
  listDistributionAssets: mockListDistributionAssets,
}));

beforeEach(() => {
  vi.clearAllMocks();
  mockFirst.mockResolvedValue(null);
});

describe('GET /api/distribution/analytics', () => {
  it('returns 401 when unauthenticated', async () => {
    mockGetCurrentUser.mockResolvedValueOnce(null);
    const res = await GET(new Request('http://localhost/api/distribution/analytics?workspaceId=ws_1'));
    expect(res.status).toBe(401);
  });

  it('returns 400 when workspaceId is missing', async () => {
    mockGetCurrentUser.mockResolvedValueOnce({ id: 'user_1' });
    const res = await GET(new Request('http://localhost/api/distribution/analytics'));
    expect(res.status).toBe(400);
  });

  it('returns 400 when channel is an off-mission platform', async () => {
    mockGetCurrentUser.mockResolvedValueOnce({ id: 'user_1' });
    const res = await GET(
      new Request('http://localhost/api/distribution/analytics?workspaceId=ws_1&channel=x'),
    );
    expect(res.status).toBe(400);
  });

  it('returns 400 when windowDays is out of range', async () => {
    mockGetCurrentUser.mockResolvedValueOnce({ id: 'user_1' });
    const res = await GET(
      new Request('http://localhost/api/distribution/analytics?workspaceId=ws_1&windowDays=365'),
    );
    expect(res.status).toBe(400);
  });

  it('returns 403 when user does not have workspace access (IDOR prevention)', async () => {
    mockGetCurrentUser.mockResolvedValueOnce({ id: 'user_1' });
    mockFirst.mockResolvedValueOnce(null);
    const res = await GET(
      new Request('http://localhost/api/distribution/analytics?workspaceId=ws_foreign'),
    );
    expect(res.status).toBe(403);
    expect(mockListDistributionAssets).not.toHaveBeenCalled();
  });

  it('returns per-channel short-form views, retention, and affiliate CTR scoped to workspace', async () => {
    mockGetCurrentUser.mockResolvedValueOnce({ id: 'user_1' });
    mockFirst.mockResolvedValueOnce({ role: 'OWNER' });

    const nowSec = Math.floor(Date.now() / 1000);
    mockListDistributionAssets.mockResolvedValueOnce([
      {
        id: 'dast_yt',
        workspaceId: 'ws_1',
        planId: 'plan_1',
        assetId: 'vid_1',
        channel: 'youtube',
        status: 'posted',
        scheduledAt: nowSec - 60,
        postedAt: nowSec - 50,
        analytics: { views: 5000, retentionRate: 0.72, affiliateClicks: 150, affiliateConversions: 5, affiliateRevenueUsd: 125 },
        createdAt: nowSec - 60,
      },
      {
        id: 'dast_ig',
        workspaceId: 'ws_1',
        planId: 'plan_1',
        assetId: 'vid_2',
        channel: 'instagram',
        status: 'posted',
        scheduledAt: nowSec - 60,
        postedAt: nowSec - 50,
        analytics: { views: 5000, retentionRate: 0.64, affiliateClicks: 100, affiliateConversions: 3, affiliateRevenueUsd: 75 },
        createdAt: nowSec - 60,
      },
      // Cross-tenant row must be excluded by aggregator
      {
        id: 'dast_leak',
        workspaceId: 'ws_other',
        planId: 'plan_x',
        assetId: 'vid_secret',
        channel: 'tiktok',
        status: 'posted',
        scheduledAt: nowSec - 60,
        postedAt: nowSec - 50,
        analytics: { views: 99_999, retentionRate: 0.99, affiliateClicks: 9999, affiliateRevenueUsd: 9999 },
        createdAt: nowSec - 60,
      },
    ]);

    const res = await GET(
      new Request('http://localhost/api/distribution/analytics?workspaceId=ws_1&windowDays=30'),
    );
    expect(res.status).toBe(200);

    const body = (await res.json()) as {
      analytics: {
        workspaceId: string;
        totals: {
          views: number;
          averageRetentionRate: number;
          affiliateClicks: number;
          affiliateClickThroughRate: number;
          affiliateRevenueUsd: number;
        };
        byChannel: Record<'youtube' | 'tiktok' | 'instagram', { views: number; affiliateClicks: number }>;
      };
    };

    expect(body.analytics.workspaceId).toBe('ws_1');
    expect(body.analytics.totals.views).toBe(10_000);
    expect(body.analytics.totals.affiliateClicks).toBe(250);
    expect(body.analytics.totals.affiliateClickThroughRate).toBeCloseTo(0.025, 6);
    expect(body.analytics.totals.averageRetentionRate).toBeCloseTo(0.68, 6);
    expect(body.analytics.totals.affiliateRevenueUsd).toBe(200);
    expect(body.analytics.byChannel.youtube.views).toBe(5000);
    expect(body.analytics.byChannel.instagram.views).toBe(5000);
    expect(body.analytics.byChannel.tiktok.views).toBe(0);
  });

  it('returns sanitized 500 error without leaking internal D1 details', async () => {
    mockGetCurrentUser.mockResolvedValueOnce({ id: 'user_1' });
    mockFirst.mockResolvedValueOnce({ role: 'OWNER' });
    mockListDistributionAssets.mockRejectedValueOnce(new Error('D1_ERROR: internal sqlite syntax'));

    const res = await GET(
      new Request('http://localhost/api/distribution/analytics?workspaceId=ws_1'),
    );
    expect(res.status).toBe(500);
    const body = (await res.json()) as { error: string };
    expect(body.error).toBe('Failed to load distribution analytics');
    expect(body.error).not.toContain('D1_ERROR');
  });
});
