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
});
