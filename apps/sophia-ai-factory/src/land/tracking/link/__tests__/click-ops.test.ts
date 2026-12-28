import { describe, it, expect, vi, beforeEach } from 'vitest';
import { parseCompositeSubId } from '@/seed/affiliate/composite-sub-id';

const mockSingle = vi.fn();
const mockInsert = vi.fn();
const mockOwnershipCheck = vi.fn();

vi.mock('@/seed/db/client', () => ({
  createServerClient: () => ({
    prepare: (sql: string) => ({
      bind: (tenantId: string, campaignId: string) => ({
        first: () => mockOwnershipCheck(sql, tenantId, campaignId),
      }),
    }),
    from: (table: string) => {
      if (table === 'tracking_links') {
        return {
          select: () => ({
            eq: () => ({
              single: mockSingle,
            }),
          }),
        };
      }
      if (table === 'tracking_clicks') {
        return {
          insert: mockInsert,
        };
      }
      return {};
    },
  }),
}));

import { recordClick } from '../click-ops';

describe('recordClick — cross-tool source_campaign_id attribution & composite sub_id', () => {
  beforeEach(() => {
    mockSingle.mockReset();
    mockInsert.mockReset();
    mockOwnershipCheck.mockReset();
    mockSingle.mockResolvedValue({
      data: {
        destination_url: 'https://linear.app/signup?ref=kol&utm=yt',
        tenant_id: 'ws_1',
        active: 1,
      },
      error: null,
    });
    mockInsert.mockResolvedValue({ data: null, error: null });
    mockOwnershipCheck.mockImplementation(
      async (_sql: string, tenantId: string, campaignId: string) =>
        tenantId === 'ws_1' && campaignId === 'camp_video_12' ? { found: 1 } : null,
    );
  });

  it('persists tenant-verified ?cid= as source_campaign_id and injects composite sub_id on redirect', async () => {
    const req = new Request('https://aff.mekongmind.com/api/track/Ab12Cd34?cid=camp_video_12', {
      headers: { 'user-agent': 'Mozilla/5.0 Chrome/120' },
    });

    const dest = await recordClick('Ab12Cd34', req);
    const parsedUrl = new URL(dest);
    expect(parsedUrl.origin + parsedUrl.pathname).toBe('https://linear.app/signup');
    expect(parsedUrl.searchParams.get('ref')).toBe('kol');
    expect(parsedUrl.searchParams.get('utm')).toBe('yt');

    const subId = parsedUrl.searchParams.get('sub_id');
    const decoded = parseCompositeSubId(subId);
    expect(decoded.linkId).toBe('Ab12Cd34');
    expect(decoded.clickId).toMatch(/^clk_[0-9A-Za-z]{12}$/);

    expect(mockInsert).toHaveBeenCalledTimes(1);
    expect(mockInsert.mock.calls[0]?.[0]).toMatchObject({
      id: decoded.clickId,
      link_id: 'Ab12Cd34',
      source_campaign_id: 'camp_video_12',
    });
  });

  it('silently drops cross-tenant spoofed ?cid= without breaking the 302 redirect', async () => {
    const req = new Request('https://aff.mekongmind.com/api/track/Ab12Cd34?cid=camp_other_tenant', {
      headers: { 'user-agent': 'Mozilla/5.0 Chrome/120' },
    });

    const dest = await recordClick('Ab12Cd34', req);
    const parsedUrl = new URL(dest);
    expect(parsedUrl.origin + parsedUrl.pathname).toBe('https://linear.app/signup');
    expect(parseCompositeSubId(parsedUrl.searchParams.get('sub_id')).linkId).toBe('Ab12Cd34');

    expect(mockInsert).toHaveBeenCalledTimes(1);
    expect(mockInsert.mock.calls[0]?.[0]).not.toHaveProperty('source_campaign_id');
  });

  it('omits source_campaign_id when ?cid= is missing or malformed', async () => {
    const reqInvalid = new Request('https://aff.mekongmind.com/api/track/Ab12Cd34?cid=bad;drop', {
      headers: { 'user-agent': 'Mozilla/5.0 Chrome/120' },
    });
    await recordClick('Ab12Cd34', reqInvalid);
    expect(mockInsert).toHaveBeenCalledTimes(1);
    expect(mockInsert.mock.calls[0]?.[0]).not.toHaveProperty('source_campaign_id');

    mockInsert.mockClear();
    const reqBadUrl = {
      url: 'not-a-valid-url',
      headers: new Headers({ 'user-agent': 'Mozilla/5.0 Chrome/120' }),
    } as unknown as Request;
    await recordClick('Ab12Cd34', reqBadUrl);
    expect(mockInsert).toHaveBeenCalledTimes(1);
    expect(mockInsert.mock.calls[0]?.[0]).not.toHaveProperty('source_campaign_id');
  });

  it('falls back to base payload when tracking_clicks lacks source_campaign_id column (error or throw)', async () => {
    mockInsert
      .mockResolvedValueOnce({
        data: null,
        error: {
          message:
            'D1_ERROR: table tracking_clicks has no column named source_campaign_id: SQLITE_ERROR',
        },
      })
      .mockResolvedValueOnce({ data: null, error: null });

    const req = new Request('https://aff.mekongmind.com/api/track/Ab12Cd34?cid=camp_video_12', {
      headers: { 'user-agent': 'Mozilla/5.0 Chrome/120' },
    });
    await recordClick('Ab12Cd34', req);
    expect(mockInsert).toHaveBeenCalledTimes(2);
    expect(mockInsert.mock.calls[0]?.[0]).toHaveProperty('source_campaign_id', 'camp_video_12');
    expect(mockInsert.mock.calls[1]?.[0]).not.toHaveProperty('source_campaign_id');

    mockInsert.mockReset();
    mockInsert
      .mockRejectedValueOnce(new Error('D1_ERROR: no such column: source_campaign_id'))
      .mockResolvedValueOnce({ data: null, error: null });

    await recordClick('Ab12Cd34', req);
    expect(mockInsert).toHaveBeenCalledTimes(2);
    expect(mockInsert.mock.calls[1]?.[0]).not.toHaveProperty('source_campaign_id');
  });

  it('does not retry insert on non-missing-column D1 errors', async () => {
    mockInsert.mockRejectedValueOnce(new Error('D1_TIMEOUT: network timeout'));
    const req = new Request('https://aff.mekongmind.com/api/track/Ab12Cd34?cid=camp_video_12', {
      headers: { 'user-agent': 'Mozilla/5.0 Chrome/120' },
    });
    await expect(recordClick('Ab12Cd34', req)).rejects.toThrow('D1_TIMEOUT');
    expect(mockInsert).toHaveBeenCalledTimes(1);
  });

  it('injects network-aware sub-tracking params for PartnerStack, FirstPromoter, and Impact while keeping plain URLs clean', async () => {
    const req = new Request('https://aff.mekongmind.com/api/track/Ab12Cd34', {
      headers: { 'user-agent': 'Mozilla/5.0 Chrome/120' },
    });

    // PartnerStack via ps_partner_key param
    mockSingle.mockResolvedValueOnce({
      data: {
        destination_url: 'https://app.example.com/signup?ps_partner_key=pk_abc',
        tenant_id: 'ws_1',
        active: 1,
      },
      error: null,
    });
    const psParamUrl = new URL(await recordClick('Ab12Cd34', req));
    expect(psParamUrl.searchParams.get('ps_partner_key')).toBe('pk_abc');
    expect(psParamUrl.searchParams.get('subId')).toBe(psParamUrl.searchParams.get('sub_id'));
    expect(psParamUrl.searchParams.has('fp_sid')).toBe(false);
    expect(psParamUrl.searchParams.has('subId1')).toBe(false);

    // PartnerStack via grsm.io host
    mockSingle.mockResolvedValueOnce({
      data: { destination_url: 'https://go.grsm.io/offer', tenant_id: 'ws_1', active: 1 },
      error: null,
    });
    const psHostUrl = new URL(await recordClick('Ab12Cd34', req));
    expect(psHostUrl.searchParams.get('subId')).toBe(psHostUrl.searchParams.get('sub_id'));

    // FirstPromoter via fpr param (must preserve fpr)
    mockSingle.mockResolvedValueOnce({
      data: {
        destination_url: 'https://saas.example.com/start?fpr=alex99',
        tenant_id: 'ws_1',
        active: 1,
      },
      error: null,
    });
    const fpUrl = new URL(await recordClick('Ab12Cd34', req));
    expect(fpUrl.searchParams.get('fpr')).toBe('alex99');
    expect(fpUrl.searchParams.get('fp_sid')).toBe(fpUrl.searchParams.get('sub_id'));
    expect(fpUrl.searchParams.has('subId')).toBe(false);
    expect(fpUrl.searchParams.has('subId1')).toBe(false);

    // Impact via sjv.io host and irclickid param
    mockSingle.mockResolvedValueOnce({
      data: {
        destination_url: 'https://brand.sjv.io/c/12345/67890?irclickid=ir_1',
        tenant_id: 'ws_1',
        active: 1,
      },
      error: null,
    });
    const impactUrl = new URL(await recordClick('Ab12Cd34', req));
    expect(impactUrl.searchParams.get('irclickid')).toBe('ir_1');
    expect(impactUrl.searchParams.get('subId1')).toBe(impactUrl.searchParams.get('sub_id'));
    expect(impactUrl.searchParams.has('subId')).toBe(false);
    expect(impactUrl.searchParams.has('fp_sid')).toBe(false);

    // Plain URL & Rewardful/Tolt partner params must receive ONLY sub_id
    mockSingle.mockResolvedValueOnce({
      data: {
        destination_url: 'https://tool.example.com/?via=alex&tolt_referral=ref1',
        tenant_id: 'ws_1',
        active: 1,
      },
      error: null,
    });
    const plainUrl = new URL(await recordClick('Ab12Cd34', req));
    expect(plainUrl.searchParams.get('via')).toBe('alex');
    expect(plainUrl.searchParams.get('tolt_referral')).toBe('ref1');
    expect(Array.from(plainUrl.searchParams.keys())).toEqual(['via', 'tolt_referral', 'sub_id']);
  });

  it('forwards validated vlt_* lifecycle sub_id via sub_id2 (and subId2 on PartnerStack/Impact) while preserving composite sub_id', async () => {
    const vaultReq = new Request(
      'https://aff.mekongmind.com/api/track/Ab12Cd34?sub_id=vlt_s2_Ab12Cd34_zenrows',
      { headers: { 'user-agent': 'Mozilla/5.0 Chrome/120' } },
    );
    const plainDest = new URL(await recordClick('Ab12Cd34', vaultReq));
    expect(parseCompositeSubId(plainDest.searchParams.get('sub_id')).linkId).toBe('Ab12Cd34');
    expect(plainDest.searchParams.get('sub_id2')).toBe('vlt_s2_Ab12Cd34_zenrows');
    expect(plainDest.searchParams.has('subId2')).toBe(false);

    mockSingle.mockResolvedValueOnce({
      data: { destination_url: 'https://go.grsm.io/offer', tenant_id: 'ws_1', active: 1 },
      error: null,
    });
    const psDest = new URL(await recordClick('Ab12Cd34', vaultReq));
    expect(psDest.searchParams.get('subId')).toBe(psDest.searchParams.get('sub_id'));
    expect(psDest.searchParams.get('sub_id2')).toBe('vlt_s2_Ab12Cd34_zenrows');
    expect(psDest.searchParams.get('subId2')).toBe('vlt_s2_Ab12Cd34_zenrows');

    const badTokenReq = new Request(
      'https://aff.mekongmind.com/api/track/Ab12Cd34?sub_id=evil_payload;drop',
      { headers: { 'user-agent': 'Mozilla/5.0 Chrome/120' } },
    );
    const cleanDest = new URL(await recordClick('Ab12Cd34', badTokenReq));
    expect(cleanDest.searchParams.has('sub_id2')).toBe(false);
  });
});
