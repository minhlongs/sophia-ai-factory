import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const mockDispatchCore = vi.fn();

vi.mock('@/forest/actions/niche-video-dispatch-core', () => ({
  dispatchNicheVideoCampaignCore: (...args: unknown[]) => mockDispatchCore(...args),
}));

import { POST } from '../route';

describe('POST /api/niche-campaigns/dispatch', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns 400 on invalid JSON body', async () => {
    const req = new NextRequest('https://aff.mekongmind.com/api/niche-campaigns/dispatch', {
      method: 'POST',
      body: '{invalid-json',
      headers: { 'content-type': 'application/json' },
    });
    const res = await POST(req);
    expect(res.status).toBe(400);
    const json = (await res.json()) as { code?: string };
    expect(json.code).toBe('VALIDATION_ERROR');
  });

  it('maps UNAUTHORIZED to 401 and MISSING_CREATOR_AFFILIATE_CODE to 400', async () => {
    mockDispatchCore.mockResolvedValueOnce({
      success: false,
      code: 'UNAUTHORIZED',
      error: 'Unauthorized',
    });
    const req1 = new NextRequest('https://aff.mekongmind.com/api/niche-campaigns/dispatch', {
      method: 'POST',
      body: JSON.stringify({ niche: 'saas_global' }),
    });
    expect((await POST(req1)).status).toBe(401);

    mockDispatchCore.mockResolvedValueOnce({
      success: false,
      code: 'MISSING_CREATOR_AFFILIATE_CODE',
      error: 'affiliateCode required',
    });
    const req2 = new NextRequest('https://aff.mekongmind.com/api/niche-campaigns/dispatch', {
      method: 'POST',
      body: JSON.stringify({ niche: 'saas_global' }),
    });
    expect((await POST(req2)).status).toBe(400);
  });

  it('returns 200 with planId, approvalId, trackingLinkId, and trackedUrl on success', async () => {
    mockDispatchCore.mockResolvedValueOnce({
      success: true,
      data: {
        planId: 'nvp_abc123',
        approvalId: 'appr_1',
        trackingLinkId: 'trk12345',
        trackedUrl: 'https://aff.mekongmind.com/api/track/trk12345',
        dispatched: true,
      },
    });

    const req = new NextRequest('https://aff.mekongmind.com/api/niche-campaigns/dispatch', {
      method: 'POST',
      body: JSON.stringify({
        niche: 'saas_global',
        blueprintId: 'saas_problem_agitation_solution',
        productName: 'Linear App',
        productUrl: 'https://linear.app',
        affiliateCode: 'CREATOR_REAL_1',
        commissionTerms: '30% Recurring MRR',
        estimatedCommissionUsd: 30,
      }),
    });
    const res = await POST(req);
    expect(res.status).toBe(200);
    const json = (await res.json()) as {
      success: boolean;
      data: { trackingLinkId: string; trackedUrl: string };
    };
    expect(json.success).toBe(true);
    expect(json.data.trackingLinkId).toBe('trk12345');
    expect(json.data.trackedUrl).toBe('https://aff.mekongmind.com/api/track/trk12345');
    expect(mockDispatchCore).toHaveBeenCalledWith(
      expect.objectContaining({ affiliateCode: 'CREATOR_REAL_1', estimatedCommissionUsd: 30 }),
      { requestOrigin: 'https://aff.mekongmind.com' },
    );
  });
});
