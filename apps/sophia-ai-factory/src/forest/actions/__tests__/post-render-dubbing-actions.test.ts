import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockGetCurrentUser = vi.fn();
const mockDispatchNicheVideoCampaignCore = vi.fn();

vi.mock('@/seed/auth/better-auth-session', () => ({
  getCurrentUser: (...args: unknown[]) => mockGetCurrentUser(...args),
}));

vi.mock('../niche-video-dispatch-core', () => ({
  dispatchNicheVideoCampaignCore: (...args: unknown[]) =>
    mockDispatchNicheVideoCampaignCore(...args),
}));

import { dispatchLocalizedVideoDubBatchAction } from '../post-render-dubbing-actions';

describe('dispatchLocalizedVideoDubBatchAction', () => {
  const validInput = {
    basePlanId: 'nvp_cursor_01',
    productName: 'Cursor IDE',
    productUrl: 'https://cursor.com',
    niche: 'saas_global' as const,
    affiliateCode: 'alex_aff_99',
    vanityCoupon: 'CURSOR20',
    sourceLocale: 'vi' as const,
    targetLocales: ['en', 'ja'] as const,
    speakerGender: 'male' as const,
    personaId: 'persona_alex',
    brollMode: 'standard_4beat' as const,
    uiLocale: 'vi' as const,
  };

  beforeEach(() => {
    vi.clearAllMocks();
    mockGetCurrentUser.mockResolvedValue({ id: 'user_1', email: 'creator@example.com' });
    mockDispatchNicheVideoCampaignCore.mockImplementation(
      async (input: { videoLanguage?: string; subId?: string }) => ({
        success: true,
        data: {
          planId: `plan_${input.videoLanguage}`,
          approvalId: `appr_${input.videoLanguage}`,
          trackingLinkId: `trk_${input.videoLanguage}`,
          trackedUrl: `https://aff.mekongmind.com/api/track/trk_${input.videoLanguage}`,
          dispatched: true,
        },
      }),
    );
  });

  it('fails closed with UNAUTHORIZED when caller is unauthenticated', async () => {
    mockGetCurrentUser.mockResolvedValueOnce(null);

    const res = await dispatchLocalizedVideoDubBatchAction(validInput);
    expect(res).toEqual({
      success: false,
      code: 'UNAUTHORIZED',
      error: 'Unauthorized: authentication required',
    });
    expect(mockDispatchNicheVideoCampaignCore).not.toHaveBeenCalled();
  });

  it('rejects invalid input (> 4 target locales or blank fields) with INVALID_INPUT', async () => {
    const res = await dispatchLocalizedVideoDubBatchAction({
      ...validInput,
      targetLocales: ['en', 'ja', 'ko', 'de', 'es'],
    });

    expect(res.success).toBe(false);
    if (!res.success) {
      expect(res.code).toBe('INVALID_INPUT');
    }
    expect(mockDispatchNicheVideoCampaignCore).not.toHaveBeenCalled();
  });

  it('returns planner error code when productUrl fails SSRF validation', async () => {
    const res = await dispatchLocalizedVideoDubBatchAction({
      ...validInput,
      productUrl: 'http://127.0.0.1/secret',
    });

    expect(res.success).toBe(false);
    if (!res.success) {
      expect(res.code).toBe('UNSAFE_PRODUCT_URL');
    }
    expect(mockDispatchNicheVideoCampaignCore).not.toHaveBeenCalled();
  });

  it('sequentially dispatches each target market with isolated subId, videoLanguage, personaId, and returns tracking links', async () => {
    const res = await dispatchLocalizedVideoDubBatchAction(validInput);

    expect(res.success).toBe(true);
    if (!res.success) return;

    expect(res.dispatchedCount).toBe(2);
    expect(res.failedCount).toBe(0);
    expect(res.totalEstimatedByokCostUsd).toBe(0.76);
    expect(res.results).toEqual([
      {
        targetLocale: 'en',
        subId: 'nvp_cursor_01_dub_en',
        success: true,
        planId: 'plan_en',
        approvalId: 'appr_en',
        trackingLinkId: 'trk_en',
        trackedUrl: 'https://aff.mekongmind.com/api/track/trk_en',
      },
      {
        targetLocale: 'ja',
        subId: 'nvp_cursor_01_dub_ja',
        success: true,
        planId: 'plan_ja',
        approvalId: 'appr_ja',
        trackingLinkId: 'trk_ja',
        trackedUrl: 'https://aff.mekongmind.com/api/track/trk_ja',
      },
    ]);

    expect(mockDispatchNicheVideoCampaignCore).toHaveBeenCalledTimes(2);
    expect(mockDispatchNicheVideoCampaignCore).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        videoLanguage: 'en',
        locale: 'en',
        subId: 'nvp_cursor_01_dub_en',
        personaId: 'persona_alex',
        brollMode: 'standard_4beat',
      }),
    );
    expect(mockDispatchNicheVideoCampaignCore).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        videoLanguage: 'ja',
        locale: 'en',
        subId: 'nvp_cursor_01_dub_ja',
        personaId: 'persona_alex',
        brollMode: 'standard_4beat',
      }),
    );
  });

  it('supports partial success when one market fails and returns DUB_BATCH_FAILED when all markets fail', async () => {
    mockDispatchNicheVideoCampaignCore
      .mockResolvedValueOnce({
        success: true,
        data: {
          planId: 'plan_en',
          trackedUrl: 'https://aff.mekongmind.com/api/track/trk_en',
          dispatched: true,
        },
      })
      .mockResolvedValueOnce({
        success: false,
        code: 'BUDGET_CAP_EXCEEDED',
        error: 'Budget cap reached',
      });

    const partial = await dispatchLocalizedVideoDubBatchAction(validInput);
    expect(partial.success).toBe(true);
    if (partial.success) {
      expect(partial.dispatchedCount).toBe(1);
      expect(partial.failedCount).toBe(1);
      expect(partial.results[1]?.success).toBe(false);
      expect(partial.results[1]?.code).toBe('BUDGET_CAP_EXCEEDED');
    }

    mockDispatchNicheVideoCampaignCore.mockRejectedValue(new Error('Inngest unreachable'));
    const allFailed = await dispatchLocalizedVideoDubBatchAction({
      ...validInput,
      targetLocales: ['de'],
    });
    expect(allFailed.success).toBe(false);
    if (!allFailed.success) {
      expect(allFailed.code).toBe('DUB_BATCH_FAILED');
      expect(allFailed.error).toContain('Inngest unreachable');
    }

    mockDispatchNicheVideoCampaignCore.mockResolvedValueOnce({
      success: false,
    });
    const fallbackErr = await dispatchLocalizedVideoDubBatchAction({
      basePlanId: 'nvp_minimal',
      productName: 'Minimal SaaS',
      productUrl: 'https://minimal.example.com',
      niche: 'saas_global',
      affiliateCode: 'aff_min',
      sourceLocale: 'en',
      targetLocales: ['fr'],
      uiLocale: 'en',
    });
    expect(fallbackErr.success).toBe(false);
    if (!fallbackErr.success) {
      expect(fallbackErr.code).toBe('DUB_BATCH_FAILED');
      expect(fallbackErr.error).toContain('Failed to dispatch');
    }
  });
});
