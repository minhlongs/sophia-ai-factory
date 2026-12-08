/**
 * Unit & cross-tenant isolation tests for land/publish/distribution.
 * Verifies short-form platform lock (YT Shorts, TikTok, IG Reels) and
 * workspace_id scoping on plan/post repository queries.
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';

const mockPrepare = vi.fn().mockReturnThis();
const mockBind = vi.fn().mockReturnThis();
const mockFirst = vi.fn();
const mockAll = vi.fn();

vi.mock('@/seed/db/client', () => ({
  createServerClient: () => ({
    prepare: mockPrepare,
    bind: mockBind,
    first: mockFirst,
    all: mockAll,
  }),
}));

import {
  ShortFormDistributionPlanSchema,
  SHORT_FORM_PLATFORMS,
} from '../types';
import {
  getDistributionPlan,
  getDistributionPosts,
  getDistributionPostsForWorkspace,
} from '../plan-repository';

beforeEach(() => {
  vi.clearAllMocks();
  mockPrepare.mockReturnThis();
  mockBind.mockReturnThis();
});

describe('ShortFormDistributionPlanSchema (short-form lock)', () => {
  it('accepts strictly YouTube Shorts, TikTok, and Instagram Reels', () => {
    expect(SHORT_FORM_PLATFORMS).toEqual(['youtube', 'tiktok', 'instagram']);
    const parsed = ShortFormDistributionPlanSchema.safeParse({
      workspaceId: 'ws-1',
      projectId: 'proj-1',
      assetId: 'asset-1',
      channels: ['youtube', 'tiktok', 'instagram'],
    });
    expect(parsed.success).toBe(true);
  });

  it('rejects off-mission text social platforms', () => {
    for (const offMission of ['x', 'facebook', 'whatsapp', 'blog']) {
      const parsed = ShortFormDistributionPlanSchema.safeParse({
        workspaceId: 'ws-1',
        projectId: 'proj-1',
        assetId: 'asset-1',
        channels: [offMission],
      });
      expect(parsed.success).toBe(false);
    }
  });
});

describe('plan-repository tenant scoping', () => {
  it('scopes getDistributionPlan by workspace_id when provided', async () => {
    mockFirst.mockResolvedValueOnce(null);
    await getDistributionPlan('plan-1', 'ws-tenant-a');
    expect(mockPrepare).toHaveBeenCalledWith(
      expect.stringContaining('WHERE id = ?1 AND workspace_id = ?2'),
    );
    expect(mockBind).toHaveBeenCalledWith('plan-1', 'ws-tenant-a');
  });

  it('scopes getDistributionPosts by workspace_id via distribution_plans join', async () => {
    mockAll.mockResolvedValueOnce({ results: [] });
    await getDistributionPosts('plan-1', 'ws-tenant-a');
    expect(mockPrepare).toHaveBeenCalledWith(
      expect.stringContaining('pl.workspace_id = ?2'),
    );
    expect(mockBind).toHaveBeenCalledWith('plan-1', 'ws-tenant-a');
  });

  it('fails closed (returns empty array) when workspaceId is blank in getDistributionPostsForWorkspace', async () => {
    const rows = await getDistributionPostsForWorkspace('   ', 1_700_000_000_000);
    expect(rows).toEqual([]);
    expect(mockPrepare).not.toHaveBeenCalled();
  });

  it('queries distribution_posts scoped strictly to workspace_id with seconds/ms normalization', async () => {
    mockAll.mockResolvedValueOnce({ results: [] });
    await getDistributionPostsForWorkspace('ws-tenant-a', 1_700_000_000_000);
    expect(mockPrepare).toHaveBeenCalledWith(
      expect.stringContaining('WHERE dp.workspace_id = ?1'),
    );
    expect(mockPrepare).toHaveBeenCalledWith(
      expect.stringContaining('CASE WHEN dpost.created_at < 1000000000000 THEN dpost.created_at * 1000 ELSE dpost.created_at END'),
    );
    expect(mockBind).toHaveBeenCalledWith('ws-tenant-a', 1_700_000_000_000);
  });
});
