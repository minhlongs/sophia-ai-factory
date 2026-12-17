import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createSchemaBoundD1 } from '@/__tests__/integration/d1-schema-boundary';
import {
  buildCanonicalTrackUrl,
  ensureCampaignTrackingLink,
} from '@/tree/affiliate/tracking/campaign-track-link';
import { isPreviewOrCrawlerBot, recordClick } from '../click-ops';

const mockDb = {
  from: vi.fn(),
};

vi.mock('@/seed/db/client', () => ({
  createServerClient: () => mockDb,
}));

describe('ensureCampaignTrackingLink', () => {
  let db: D1Database;

  beforeEach(() => {
    db = createSchemaBoundD1().d1 as unknown as D1Database;
  });

  it('mints an 8-char tracking_links row with canonical /api/track/{id} URL and reuses it idempotently', async () => {
    const first = await ensureCampaignTrackingLink(db, {
      tenantId: 'ws_1',
      campaignId: 'camp_suntzu_1',
      affiliateId: 'usr_1',
      origin: 'https://aff.mekongmind.com',
      buildDestinationUrl: (id) => `https://linear.app/?ps_partner_key=MY_CODE&sub_id=${id}`,
    });

    expect(first.reused).toBe(false);
    expect(first.linkId).toHaveLength(8);
    expect(first.trackedUrl).toBe(`https://aff.mekongmind.com/api/track/${first.linkId}`);
    expect(first.destinationUrl).toContain(`sub_id=${first.linkId}`);

    const second = await ensureCampaignTrackingLink(db, {
      tenantId: 'ws_1',
      campaignId: 'camp_suntzu_1',
      affiliateId: 'usr_1',
      origin: 'https://aff.mekongmind.com',
      buildDestinationUrl: (id) => `https://linear.app/?ps_partner_key=MY_CODE&sub_id=${id}`,
    });

    expect(second.reused).toBe(true);
    expect(second.linkId).toBe(first.linkId);
    expect(second.trackedUrl).toBe(first.trackedUrl);

    // Editing affiliate code / destination mints a fresh link instead of serving stale redirect.
    const edited = await ensureCampaignTrackingLink(db, {
      tenantId: 'ws_1',
      campaignId: 'camp_suntzu_1',
      affiliateId: 'usr_1',
      origin: 'https://aff.mekongmind.com',
      buildDestinationUrl: (id) => `https://linear.app/?ps_partner_key=NEW_CODE&sub_id=${id}`,
    });
    expect(edited.reused).toBe(false);
    expect(edited.linkId).not.toBe(first.linkId);
    expect(edited.destinationUrl).toContain('NEW_CODE');
  });

  it('falls back to configured canonical origin when explicit origin is invalid or not allowlisted', () => {
    const defaultUrl = buildCanonicalTrackUrl('abcd1234');
    expect(buildCanonicalTrackUrl('abcd1234', 'javascript:alert(1)')).toBe(defaultUrl);
    expect(buildCanonicalTrackUrl('abcd1234', 'https://evil.example')).toBe(defaultUrl);
    expect(buildCanonicalTrackUrl('abcd1234', 'https://evil.workers.dev')).toBe(defaultUrl);
    expect(buildCanonicalTrackUrl('abcd1234', 'https://sophia-ai-factory.minhlong-rice.workers.dev')).toBe(
      'https://sophia-ai-factory.minhlong-rice.workers.dev/api/track/abcd1234',
    );
    expect(defaultUrl.endsWith('/api/track/abcd1234')).toBe(true);
    expect(defaultUrl.startsWith('http://') || defaultUrl.startsWith('https://')).toBe(true);
  });

  it('rejects non-HTTP(S) destination URLs when minting a tracking link', async () => {
    await expect(
      ensureCampaignTrackingLink(db, {
        tenantId: 'ws_1',
        campaignId: 'camp_bad_proto',
        affiliateId: 'usr_1',
        origin: 'https://aff.mekongmind.com',
        buildDestinationUrl: () => 'javascript:alert(1)',
      }),
    ).rejects.toThrow('Tracking destination URL must use http or https protocol');
  });
});

describe('recordClick safety & bot filtering', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('identifies preview and crawler user-agents', () => {
    expect(isPreviewOrCrawlerBot('TelegramBot (like TwitterBot)')).toBe(true);
    expect(isPreviewOrCrawlerBot('Mozilla/5.0 (compatible; Googlebot/2.1)')).toBe(true);
    expect(isPreviewOrCrawlerBot('Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) Chrome/126.0')).toBe(false);
  });

  it('rejects non-HTTP(S) destination URLs to prevent open/javascript redirects', async () => {
    mockDb.from.mockImplementation((table: string) => {
      if (table === 'tracking_links') {
        return {
          select: () => ({
            eq: () => ({
              single: async () => ({
                data: { destination_url: 'javascript:alert(1)', tenant_id: 'ws_1', active: 1 },
                error: null,
              }),
            }),
          }),
        };
      }
      throw new Error(`Unexpected table ${table}`);
    });

    const req = new Request('https://aff.mekongmind.com/api/track/abcd1234', {
      headers: { 'user-agent': 'Mozilla/5.0 Chrome/126.0' },
    });
    await expect(recordClick('abcd1234', req)).rejects.toThrow('Invalid destination URL');
  });

  it('returns destination URL for preview bots without inserting a tracking_clicks row', async () => {
    const insertSpy = vi.fn();
    mockDb.from.mockImplementation((table: string) => {
      if (table === 'tracking_links') {
        return {
          select: () => ({
            eq: () => ({
              single: async () => ({
                data: {
                  destination_url: 'https://linear.app/?sub_id=abcd1234',
                  tenant_id: 'ws_1',
                  active: 1,
                },
                error: null,
              }),
            }),
          }),
        };
      }
      if (table === 'tracking_clicks') {
        return { insert: insertSpy };
      }
      throw new Error(`Unexpected table ${table}`);
    });

    const botReq = new Request('https://aff.mekongmind.com/api/track/abcd1234', {
      headers: { 'user-agent': 'TelegramBot (like TwitterBot)' },
    });
    const dest = await recordClick('abcd1234', botReq);
    expect(dest).toBe('https://linear.app/?sub_id=abcd1234');
    expect(insertSpy).not.toHaveBeenCalled();

    const humanReq = new Request('https://aff.mekongmind.com/api/track/abcd1234', {
      headers: {
        'user-agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) Chrome/126.0',
        'cf-connecting-ip': '203.0.113.10',
      },
    });
    const destHuman = await recordClick('abcd1234', humanReq);
    expect(destHuman).toMatch(/^https:\/\/linear\.app\/\?sub_id=abcd1234\.clk_[0-9A-Za-z]{12}$/);
    expect(insertSpy).toHaveBeenCalledTimes(1);
  });
});
