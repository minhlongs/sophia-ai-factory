/**
 * Unit Tests for Land Analytics ROI Calculator & User Aggregate ROI
 *
 * Covers calculateRoiMetrics, calculateAggregateRoi, and computeUserAggregateRoi
 * including YTD annualization, empty nonce guards, and invalid valuePerCredit fallback.
 *
 * @module land/analytics/__tests__/roi-calculator.test
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

const { mockFrom } = vi.hoisted(() => ({
  mockFrom: vi.fn(),
}));

vi.mock('@/seed/db/client', () => ({
  createServerClient: vi.fn(() => ({ from: mockFrom })),
}));

import { calculateRoiMetrics, calculateAggregateRoi } from '../roi-calculator';
import { computeUserAggregateRoi } from '../roi-aggregate-calculator';

interface MockChainResult {
  data: unknown;
}

function createQueryChain(result: MockChainResult) {
  const chain = {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    in: vi.fn().mockReturnThis(),
    gte: vi.fn().mockResolvedValue(result),
    single: vi.fn().mockResolvedValue(result),
  };
  return chain;
}

describe('calculateRoiMetrics', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('throws License not found when licenseNonce is blank or whitespace', async () => {
    await expect(calculateRoiMetrics('   ')).rejects.toThrow('License not found');
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it('throws License not found when D1 returns null license', async () => {
    mockFrom.mockReturnValueOnce(createQueryChain({ data: null }));
    await expect(calculateRoiMetrics('lic_missing')).rejects.toThrow('License not found');
  });

  it('calculates YTD annualization using activeMonthsYtd for a multi-year license', async () => {
    const nowSec = Math.floor(Date.now() / 1000);
    const twoYearsAgo = nowSec - 730 * 86400;
    const yearStart = Math.floor(new Date(new Date().getFullYear(), 0, 1).getTime() / 1000);
    const expectedMonthsYtd = Math.max(1, Math.ceil((nowSec - yearStart) / (30 * 86400)));

    // 1. raas_licenses lookup
    mockFrom.mockReturnValueOnce(
      createQueryChain({
        data: {
          tier: 'PRO',
          created_at: twoYearsAgo,
          metadata: { amount_usd: { amount: 120 } },
        },
      }),
    );
    // 2. 30-day usage_events
    mockFrom.mockReturnValueOnce(
      createQueryChain({
        data: [{ credits_used: 1000 }, { credits_used: 500 }],
      }),
    );
    // 3. YTD usage_events
    mockFrom.mockReturnValueOnce(
      createQueryChain({
        data: [{ credits_used: 2000 }],
      }),
    );

    const metrics = await calculateRoiMetrics('lic_multiyear', 0.05);

    const expectedYtd = 2000 * 0.05; // $100
    const expectedAnnual = Math.round(((expectedYtd / expectedMonthsYtd) * 12) * 100) / 100;

    expect(metrics.actualYTD).toBe(expectedYtd);
    expect(metrics.projectedAnnual).toBe(expectedAnnual);
    expect(metrics.licenseCost).toBe(120);
    expect(metrics.totalCredits).toBe(1500);
    expect(metrics.paybackMonths).toBeGreaterThanOrEqual(1);
  });

  it('falls back to 0.01 valuePerCredit on invalid input and handles non-finite created_at', async () => {
    mockFrom.mockReturnValueOnce(
      createQueryChain({
        data: {
          tier: 'BASIC',
          created_at: Number.NaN,
          metadata: { price: 50 },
        },
      }),
    );
    mockFrom.mockReturnValueOnce(createQueryChain({ data: [{ credits_used: 200 }] }));
    mockFrom.mockReturnValueOnce(createQueryChain({ data: [{ credits_used: 200 }] }));

    const metrics = await calculateRoiMetrics('lic_fallback', -5);
    expect(metrics.actualYTD).toBe(2); // 200 * 0.01
    expect(metrics.projectedAnnual).toBe(24); // 1 active month -> * 12
    expect(metrics.licenseCost).toBe(50);
  });
});

describe('computeUserAggregateRoi & calculateAggregateRoi', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns zeroed ROIMetrics when userId is blank', async () => {
    const result = await computeUserAggregateRoi('  ', 0.01, vi.fn());
    expect(result).toEqual({
      projectedAnnual: 0,
      actualYTD: 0,
      paybackMonths: 0,
      costPerUsage: 0,
      roiPercent: 0,
      licenseCost: 0,
      totalCredits: 0,
    });
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it('returns zeroed ROIMetrics when user has no active licenses', async () => {
    const chain = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
    };
    chain.eq.mockReturnValueOnce(chain).mockResolvedValueOnce({ data: [] });
    mockFrom.mockReturnValueOnce(chain);

    const result = await computeUserAggregateRoi('user_empty', 0.01, vi.fn());
    expect(result.licenseCost).toBe(0);
    expect(result.totalCredits).toBe(0);
  });

  it('guards against empty nonces without calling .in() with an empty array', async () => {
    const chain = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
    };
    chain.eq.mockReturnValueOnce(chain).mockResolvedValueOnce({
      data: [{ tier: 'BASIC', created_at: 1000, metadata: null, nonce: '  ' }],
    });
    mockFrom.mockReturnValueOnce(chain);

    const singleSpy = vi.fn();
    const result = await computeUserAggregateRoi('user_bad_nonce', Number.NaN, singleSpy);
    expect(result.licenseCost).toBe(0);
    expect(singleSpy).not.toHaveBeenCalled();
    expect(mockFrom).toHaveBeenCalledTimes(1);
  });

  it('aggregates multiple valid licenses in parallel and sanitizes non-finite metrics', async () => {
    const licensesChain = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
    };
    licensesChain.eq.mockReturnValueOnce(licensesChain).mockResolvedValueOnce({
      data: [
        { tier: 'PRO', created_at: 1000, metadata: { price: 100 }, nonce: 'lic_1' },
        { tier: 'PRO', created_at: 1000, metadata: { price: 200 }, nonce: 'lic_2' },
      ],
    });
    mockFrom.mockReturnValueOnce(licensesChain);
    mockFrom.mockReturnValueOnce(
      createQueryChain({ data: [{ credits_used: 300 }, { credits_used: 200 }] }),
    );

    const singleCalc = vi
      .fn()
      .mockResolvedValueOnce({
        projectedAnnual: 600,
        actualYTD: 150,
        paybackMonths: 2,
        costPerUsage: 0.5,
        roiPercent: 500,
        licenseCost: 100,
        totalCredits: 300,
      })
      .mockResolvedValueOnce({
        projectedAnnual: Number.NaN,
        actualYTD: Number.POSITIVE_INFINITY,
        paybackMonths: 0,
        costPerUsage: 0,
        roiPercent: 0,
        licenseCost: 200,
        totalCredits: 200,
      });

    const agg = await computeUserAggregateRoi('user_1', 0.02, singleCalc);
    expect(singleCalc).toHaveBeenCalledTimes(2);
    expect(singleCalc).toHaveBeenCalledWith('lic_1', 0.02);
    expect(singleCalc).toHaveBeenCalledWith('lic_2', 0.02);
    expect(agg.projectedAnnual).toBe(600);
    expect(agg.actualYTD).toBe(150);
    expect(agg.licenseCost).toBe(300);
    expect(agg.totalCredits).toBe(500);
    expect(agg.roiPercent).toBe(100);
  });

  it('delegates calculateAggregateRoi to computeUserAggregateRoi', async () => {
    const result = await calculateAggregateRoi('');
    expect(result.totalCredits).toBe(0);
  });
});
