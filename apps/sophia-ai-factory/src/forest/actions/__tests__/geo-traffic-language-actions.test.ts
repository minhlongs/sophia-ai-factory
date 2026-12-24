/**
 * @vitest-environment node
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockGetCurrentUser = vi.fn();
const mockResolveOrgId = vi.fn();
const mockGetD1 = vi.fn();

vi.mock('@/seed/auth/better-auth-session', () => ({
  getCurrentUser: () => mockGetCurrentUser(),
}));

vi.mock('@/seed/auth/resolve-org-id', () => ({
  resolveOrgId: (...args: unknown[]) => mockResolveOrgId(...args),
}));

vi.mock('@/seed/db/client', () => ({
  getD1: () => mockGetD1(),
}));

import { getWorkspaceGeoTrafficLanguagesAction } from '../geo-traffic-language-actions';

function makeMockD1(options: {
  clickRows?: Array<Record<string, unknown>>;
  conversionRows?: Array<Record<string, unknown>>;
  failClickQuery?: boolean;
  failConvQuery?: boolean;
}) {
  return {
    prepare: vi.fn((sql: string) => ({
      bind: vi.fn(() => ({
        all: vi.fn(async () => {
          if (sql.includes('FROM tracking_clicks')) {
            if (options.failClickQuery) throw new Error('D1 click query failed');
            return { results: options.clickRows ?? [] };
          }
          if (sql.includes('FROM tracking_conversions')) {
            if (options.failConvQuery) throw new Error('D1 conversion query failed');
            return { results: options.conversionRows ?? [] };
          }
          return { results: [] };
        }),
      })),
    })),
  };
}

describe('getWorkspaceGeoTrafficLanguagesAction', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetCurrentUser.mockResolvedValue({ id: 'usr_geo_1', email: 'creator@example.com' });
    mockResolveOrgId.mockResolvedValue('org_geo_1');
  });

  it('rejects unauthenticated requests with UNAUTHORIZED', async () => {
    mockGetCurrentUser.mockResolvedValueOnce(null);
    const res = await getWorkspaceGeoTrafficLanguagesAction();
    expect(res).toEqual({ success: false, error: 'UNAUTHORIZED', code: 'UNAUTHORIZED' });
  });

  it('aggregates multi-country clicks, revenue, EPC, and picks highest-EPC country with >= 3 clicks', async () => {
    mockGetD1.mockResolvedValueOnce(
      makeMockD1({
        clickRows: [
          { country_code: 'US', link_id: 'lnk_1', clicks: 20 },
          { country_code: 'DE', link_id: 'lnk_2', clicks: 10 },
          { country_code: 'JP', link_id: 'lnk_3', clicks: 2 },
          { country_code: 'XX', link_id: 'lnk_1', clicks: 99 },
        ],
        conversionRows: [
          { link_id: 'lnk_1', conversions: 1, revenue_usd: 20 }, // US EPC = $1.00
          { link_id: 'lnk_2', conversions: 2, revenue_usd: 50 }, // DE EPC = $5.00 (highest eligible!)
          { link_id: 'lnk_3', conversions: 1, revenue_usd: 100 }, // JP has only 2 clicks (< 3 threshold)
        ],
      }),
    );

    const res = await getWorkspaceGeoTrafficLanguagesAction();
    expect(res.success).toBe(true);
    expect(res.data?.totalGeoClicks).toBe(32);
    expect(res.data?.topCountries).toHaveLength(3);
    expect(res.data?.topCountries[0]).toMatchObject({
      countryCode: 'US',
      clicks: 20,
      sharePct: 62.5,
      conversions: 1,
      revenueUsd: 20,
      epcUsd: 1,
      nativeLocale: 'en',
    });
    expect(res.data?.topCountries[1]).toMatchObject({
      countryCode: 'DE',
      clicks: 10,
      sharePct: 31.25,
      conversions: 2,
      revenueUsd: 50,
      epcUsd: 5,
      nativeLocale: 'de',
      languageLabelVi: 'Tiếng Đức',
      languageLabelEn: 'German',
      flagEmoji: '🇩🇪',
    });
    expect(res.data?.recommendedPivotLocale).toBe('de');
  });

  it('falls back to highest-click country when revenue is 0 and returns null when all countries have < 3 clicks', async () => {
    mockGetD1.mockResolvedValueOnce(
      makeMockD1({
        clickRows: [
          { country_code: 'BR', link_id: 'lnk_br', clicks: 14 },
          { country_code: 'KR', link_id: 'lnk_kr', clicks: 6 },
        ],
        conversionRows: [],
      }),
    );

    const resNoRev = await getWorkspaceGeoTrafficLanguagesAction();
    expect(resNoRev.success).toBe(true);
    expect(resNoRev.data?.recommendedPivotLocale).toBe('pt');

    mockGetD1.mockResolvedValueOnce(
      makeMockD1({
        clickRows: [
          { country_code: 'FR', link_id: 'lnk_fr', clicks: 2 },
          { country_code: 'ID', link_id: 'lnk_id', clicks: 1 },
        ],
        conversionRows: [],
      }),
    );

    const resLowClicks = await getWorkspaceGeoTrafficLanguagesAction();
    expect(resLowClicks.success).toBe(true);
    expect(resLowClicks.data?.recommendedPivotLocale).toBeNull();
  });

  it('caps results to top 8 countries and proportionally splits shared-link conversions', async () => {
    mockGetD1.mockResolvedValueOnce(
      makeMockD1({
        clickRows: [
          { country_code: 'DE', link_id: 'lnk_shared', clicks: 6 },
          { country_code: 'US', link_id: 'lnk_shared', clicks: 4 },
          { country_code: 'JP', link_id: 'lnk_a', clicks: 5 },
          { country_code: 'KR', link_id: 'lnk_b', clicks: 4 },
          { country_code: 'BR', link_id: 'lnk_c', clicks: 3 },
          { country_code: 'ES', link_id: 'lnk_d', clicks: 3 },
          { country_code: 'FR', link_id: 'lnk_e', clicks: 2 },
          { country_code: 'ID', link_id: 'lnk_f', clicks: 2 },
          { country_code: 'TH', link_id: 'lnk_g', clicks: 1 },
        ],
        conversionRows: [{ link_id: 'lnk_shared', conversions: 1, revenue_usd: 100 }],
      }),
    );

    const res = await getWorkspaceGeoTrafficLanguagesAction();
    expect(res.success).toBe(true);
    expect(res.data?.topCountries).toHaveLength(8);
    const deStat = res.data?.topCountries.find((c) => c.countryCode === 'DE');
    const usStat = res.data?.topCountries.find((c) => c.countryCode === 'US');
    expect(deStat?.revenueUsd).toBe(60);
    expect(usStat?.revenueUsd).toBe(40);
  });

  it('fails open cleanly when D1 is unavailable, resolveOrgId throws, or SQL queries error', async () => {
    mockGetD1.mockResolvedValueOnce(null);
    const resNullDb = await getWorkspaceGeoTrafficLanguagesAction();
    expect(resNullDb).toEqual({
      success: true,
      data: { topCountries: [], totalGeoClicks: 0, recommendedPivotLocale: null },
    });

    mockResolveOrgId.mockRejectedValueOnce(new Error('org lookup timeout'));
    const failClosedDb = makeMockD1({
      clickRows: [{ country_code: 'US', link_id: 'lnk_1', clicks: 10 }],
    });
    mockGetD1.mockResolvedValueOnce(failClosedDb);
    const resFailedOrg = await getWorkspaceGeoTrafficLanguagesAction();
    expect(resFailedOrg).toEqual({
      success: true,
      data: { topCountries: [], totalGeoClicks: 0, recommendedPivotLocale: null },
    });
    expect(failClosedDb.prepare).not.toHaveBeenCalled();

    mockGetD1.mockResolvedValueOnce(makeMockD1({ failClickQuery: true }));
    const resFailedClick = await getWorkspaceGeoTrafficLanguagesAction();
    expect(resFailedClick).toEqual({
      success: true,
      data: { topCountries: [], totalGeoClicks: 0, recommendedPivotLocale: null },
    });

    mockGetD1.mockResolvedValueOnce(
      makeMockD1({
        clickRows: [{ country_code: 'TH', link_id: 'lnk_th', clicks: 5 }],
        failConvQuery: true,
      }),
    );
    const resFailedConv = await getWorkspaceGeoTrafficLanguagesAction();
    expect(resFailedConv.success).toBe(true);
    expect(resFailedConv.data?.totalGeoClicks).toBe(5);
    expect(resFailedConv.data?.recommendedPivotLocale).toBe('th');
  });
});
