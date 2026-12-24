/**
 * targetAffiliateAudience server action tests — auth, Zod validation,
 * cross-tenant IDOR prevention, multi-market scoring, and sanitized errors.
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';

vi.mock('@/seed/auth/better-auth-session', () => ({
  getCurrentUser: vi.fn(),
}));

vi.mock('@/seed/utils/logger-utility', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));

const mockPrepare = vi.fn().mockReturnThis();
const mockBind = vi.fn().mockReturnThis();
const mockFirst = vi.fn();

vi.mock('@/seed/db/client', () => ({
  createServerClient: () => ({
    prepare: mockPrepare,
    bind: mockBind,
    first: mockFirst,
  }),
}));

const mockListSegments = vi.fn();
const mockGetLatestMetrics = vi.fn();

vi.mock('@/tree/audience/audience-segments', () => ({
  listSegments: (...args: unknown[]) => mockListSegments(...args),
}));

vi.mock('@/tree/audience/metrics-store', () => ({
  getLatestMetrics: (...args: unknown[]) => mockGetLatestMetrics(...args),
}));

import { targetAffiliateAudience } from '../target-affiliate-audience';
import { getCurrentUser } from '@/seed/auth/better-auth-session';

const mockUser = { id: 'user-001', email: 'ceo@test.com' };

beforeEach(() => {
  vi.clearAllMocks();
  mockPrepare.mockReturnThis();
  mockBind.mockReturnThis();
});

describe('targetAffiliateAudience', () => {
  it('rejects invalid input with VALIDATION_ERROR before DB access', async () => {
    const result = await targetAffiliateAudience({
      workspaceId: '',
      channel: 'youtube',
      market: 'US',
      hookDurationSec: 2,
      expectedRetentionRate: 0.7,
      ctaStyle: 'pinned_comment',
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe('VALIDATION_ERROR');
    expect(getCurrentUser).not.toHaveBeenCalled();
  });

  it('fails closed with NOT_AUTHENTICATED when unauthenticated', async () => {
    vi.mocked(getCurrentUser).mockResolvedValueOnce(null);
    const result = await targetAffiliateAudience({
      workspaceId: 'ws-1',
      channel: 'tiktok',
      market: 'VN',
      hookDurationSec: 2,
      expectedRetentionRate: 0.7,
      ctaStyle: 'shop_tag',
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe('NOT_AUTHENTICATED');
  });

  it('blocks cross-tenant access with FORBIDDEN', async () => {
    vi.mocked(getCurrentUser).mockResolvedValueOnce(mockUser);
    mockFirst.mockResolvedValueOnce(null);
    const result = await targetAffiliateAudience({
      workspaceId: 'ws-other-tenant',
      channel: 'instagram',
      market: 'GB',
      hookDurationSec: 2,
      expectedRetentionRate: 0.65,
      ctaStyle: 'bio_link',
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe('FORBIDDEN');
    expect(mockListSegments).not.toHaveBeenCalled();
  });

  it('ranks tenant segments and filters out any foreign-tenant leakage', async () => {
    vi.mocked(getCurrentUser).mockResolvedValueOnce(mockUser);
    mockFirst.mockResolvedValueOnce({ role: 'OWNER' });
    mockListSegments.mockResolvedValueOnce({
      ok: true,
      value: [
        {
          id: 'seg_own',
          workspaceId: 'ws-1',
          name: 'VN TikTok Buyers',
          platforms: ['tiktok'],
          contentTypes: ['short_video'],
          ageBuckets: ['18-24'],
          countries: ['VN'],
          createdAt: 1,
          updatedAt: 1,
        },
        {
          id: 'seg_foreign',
          workspaceId: 'ws-2',
          name: 'Leaked Segment',
          platforms: ['tiktok'],
          contentTypes: ['short_video'],
          ageBuckets: ['18-24'],
          countries: ['VN'],
          createdAt: 1,
          updatedAt: 1,
        },
      ],
    });
    mockGetLatestMetrics.mockResolvedValueOnce({
      ok: true,
      value: [
        {
          id: 'am_1',
          workspaceId: 'ws-1',
          platform: 'tiktok',
          followers: 30_000,
          engagementRate: 0.08,
          demographics: { countries: { VN: 0.8 } },
          windowStartMs: 1,
          windowEndMs: 2,
          createdAt: 2,
        },
      ],
    });

    const result = await targetAffiliateAudience({
      workspaceId: 'ws-1',
      channel: 'tiktok',
      market: 'VN',
      hookDurationSec: 2.0,
      expectedRetentionRate: 0.72,
      ctaStyle: 'shop_tag',
    });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.market.code).toBe('VN');
      expect(result.value.evaluatedSegmentCount).toBe(1);
      expect(result.value.rankedSegments[0].segment.id).toBe('seg_own');
    }
  });

  it('sanitizes internal DB error messages', async () => {
    vi.mocked(getCurrentUser).mockResolvedValueOnce(mockUser);
    mockFirst.mockResolvedValueOnce({ role: 'MEMBER' });
    mockListSegments.mockResolvedValueOnce({
      ok: false,
      error: { code: 'QUERY_FAILED', message: 'SQLITE_CORRUPT: secret internal table info' },
    });
    mockGetLatestMetrics.mockResolvedValueOnce({ ok: true, value: [] });

    const result = await targetAffiliateAudience({
      workspaceId: 'ws-1',
      channel: 'youtube',
      market: 'US',
      hookDurationSec: 2.0,
      expectedRetentionRate: 0.68,
      ctaStyle: 'pinned_comment',
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('INTERNAL');
      expect(result.error.message).not.toContain('SQLITE_CORRUPT');
    }
  });
});
