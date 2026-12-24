import { beforeEach, describe, expect, it, vi } from 'vitest';
import { dispatchNicheWaterfallPackAction } from '../niche-waterfall-pack-actions';
import { getCurrentUser } from '@/seed/auth/better-auth-session';
import { dispatchNicheVideoCampaignCore } from '../niche-video-dispatch-core';
import type { CreateNicheVideoCampaignActionInput } from '../niche-video-action-helpers';

vi.mock('@/seed/auth/better-auth-session', () => ({
  getCurrentUser: vi.fn(),
}));

vi.mock('../niche-video-dispatch-core', () => ({
  dispatchNicheVideoCampaignCore: vi.fn(),
}));

const BASE_INPUT: CreateNicheVideoCampaignActionInput = {
  niche: 'saas_global',
  blueprintId: 'saas_problem_agitation_solution',
  productName: 'Linear App',
  productUrl: 'https://linear.app',
  affiliateCode: 'LIN20',
  subId: 'launch_q4',
  vanityCoupon: 'SAVE20',
  jurisdiction: 'GLOBAL',
  locale: 'vi',
  campaignId: 'should_be_cleared_per_slot',
};

describe('dispatchNicheWaterfallPackAction', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('fails closed with UNAUTHORIZED when user is not authenticated', async () => {
    vi.mocked(getCurrentUser).mockResolvedValueOnce(null);

    const res = await dispatchNicheWaterfallPackAction(BASE_INPUT);

    expect(res).toEqual({
      success: false,
      error: 'Unauthorized: authentication required',
      code: 'UNAUTHORIZED',
    });
    expect(dispatchNicheVideoCampaignCore).not.toHaveBeenCalled();
  });

  it('fails closed with VALIDATION_ERROR when niche is invalid', async () => {
    vi.mocked(getCurrentUser).mockResolvedValueOnce({ id: 'user_1' } as never);

    const res = await dispatchNicheWaterfallPackAction({
      ...BASE_INPUT,
      niche: 'unknown_niche' as unknown as 'saas_global',
    });

    expect(res.success).toBe(false);
    expect(res.code).toBe('VALIDATION_ERROR');
    expect(dispatchNicheVideoCampaignCore).not.toHaveBeenCalled();
  });

  it('dispatches all 4 slots sequentially with 16:9 pillar + 3x 9:16 shorts and distinct subIds', async () => {
    vi.mocked(getCurrentUser).mockResolvedValueOnce({ id: 'user_1' } as never);

    const callOrder: string[] = [];
    vi.mocked(dispatchNicheVideoCampaignCore).mockImplementation(async (input) => {
      const idx = callOrder.length;
      callOrder.push(`${input.aspectRatio}:${input.blueprintId}:${input.subId}`);
      return {
        success: true,
        data: {
          planId: `plan_slot_${idx}`,
          workspaceId: 'ws_1',
          approvalId: `appr_slot_${idx}`,
          trackingLinkId: `trk_slot_${idx}`,
          trackedUrl: `https://aff.mekongmind.com/api/track/trk_slot_${idx}`,
          dispatched: true,
        },
      };
    });

    const res = await dispatchNicheWaterfallPackAction(BASE_INPUT);

    expect(res.success).toBe(true);
    expect(dispatchNicheVideoCampaignCore).toHaveBeenCalledTimes(4);
    expect(callOrder).toEqual([
      '16:9:saas_problem_agitation_solution:launch_q4_long_16x9',
      '9:16:saas_problem_agitation_solution:launch_q4_s1_pain',
      '9:16:saas_tool_battle_vs:launch_q4_s2_vs',
      '9:16:saas_fast_listicle_top_tools:launch_q4_s3_proof',
    ]);

    // Ensure campaignId is cleared so each slot gets its own planId/approvalId
    for (const call of vi.mocked(dispatchNicheVideoCampaignCore).mock.calls) {
      expect(call[0].campaignId).toBeUndefined();
    }

    expect(res.data?.primary.slotId).toBe('pillar_16x9');
    expect(res.data?.primary.planId).toBe('plan_slot_0');
    expect(res.data?.items).toHaveLength(4);
    expect(res.data?.items.map((item) => item.approvalId)).toEqual([
      'appr_slot_0',
      'appr_slot_1',
      'appr_slot_2',
      'appr_slot_3',
    ]);
    expect(res.data?.waterfallPlan.NO_FAKE_REVENUE).toBe(true);
  });

  it('fails fast on slot 0 error without dispatching slots 1-3', async () => {
    vi.mocked(getCurrentUser).mockResolvedValueOnce({ id: 'user_1' } as never);
    vi.mocked(dispatchNicheVideoCampaignCore).mockResolvedValueOnce({
      success: false,
      error: 'Missing affiliateCode',
      code: 'VALIDATION_ERROR',
    });

    const res = await dispatchNicheWaterfallPackAction(BASE_INPUT);

    expect(res).toEqual({
      success: false,
      error: 'Missing affiliateCode',
      code: 'VALIDATION_ERROR',
    });
    expect(dispatchNicheVideoCampaignCore).toHaveBeenCalledTimes(1);
  });

  it('stops and returns structured error when a later slot fails', async () => {
    vi.mocked(getCurrentUser).mockResolvedValueOnce({ id: 'user_1' } as never);
    vi.mocked(dispatchNicheVideoCampaignCore)
      .mockResolvedValueOnce({
        success: true,
        data: {
          planId: 'plan_0',
          approvalId: 'appr_0',
          trackedUrl: 'https://aff.mekongmind.com/api/track/trk_0',
          dispatched: true,
        },
      })
      .mockResolvedValueOnce({
        success: false,
        error: 'Budget cap exceeded',
        code: 'BUDGET_CAP_EXCEEDED',
      });

    const res = await dispatchNicheWaterfallPackAction({ ...BASE_INPUT, locale: 'en' });

    expect(res.success).toBe(false);
    expect(res.code).toBe('BUDGET_CAP_EXCEEDED');
    expect(res.error).toContain('Budget cap exceeded');
    expect(res.error).toContain('1/4 slots already staged');
    expect(dispatchNicheVideoCampaignCore).toHaveBeenCalledTimes(2);
  });

  it('catches unexpected exceptions and returns INTERNAL_ERROR', async () => {
    vi.mocked(getCurrentUser).mockRejectedValueOnce(new Error('auth service down'));

    const res = await dispatchNicheWaterfallPackAction(BASE_INPUT);

    expect(res).toEqual({
      success: false,
      error: 'auth service down',
      code: 'INTERNAL_ERROR',
    });
  });
});
