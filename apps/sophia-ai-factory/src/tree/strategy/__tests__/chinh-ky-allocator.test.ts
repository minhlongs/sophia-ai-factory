import { describe, it, expect } from 'vitest';
import {
  allocateChinhKyBudget,
  DEFAULT_CHINH_BINH_RATIO,
  DEFAULT_KY_BINH_RATIO,
} from '../chinh-ky-allocator';

describe('allocateChinhKyBudget (Thế Thiên 80/20 Allocator)', () => {
  it('allocates 80% to CHINH_BINH positive-ROI campaigns and 20% to KY_BINH exploration', () => {
    const result = allocateChinhKyBudget({
      totalBudgetCents: 100_000,
      campaigns: [
        { campaignId: 'camp_a', contributionCents: 30_000 },
        { campaignId: 'camp_b', contributionCents: 10_000 },
        { campaignId: 'camp_exp_1', contributionCents: 0, explorationWeight: 3 },
        { campaignId: 'camp_exp_2', contributionCents: -500, explorationWeight: 1 },
      ],
    });

    expect(result.chinhBinhRatio).toBe(DEFAULT_CHINH_BINH_RATIO);
    expect(result.kyBinhRatio).toBe(DEFAULT_KY_BINH_RATIO);
    expect(result.chinhBinhBudgetCents).toBe(80_000);
    expect(result.kyBinhBudgetCents).toBe(20_000);
    expect(result.allocatedBudgetCents).toBe(100_000);
    expect(result.unallocatedBudgetCents).toBe(0);

    expect(result.chinhBinh).toEqual([
      { campaignId: 'camp_a', bucket: 'CHINH_BINH', allocatedCents: 60_000, shareOfBucket: 0.75 },
      { campaignId: 'camp_b', bucket: 'CHINH_BINH', allocatedCents: 20_000, shareOfBucket: 0.25 },
    ]);
    expect(result.kyBinh).toEqual([
      { campaignId: 'camp_exp_1', bucket: 'KY_BINH', allocatedCents: 15_000, shareOfBucket: 0.75 },
      { campaignId: 'camp_exp_2', bucket: 'KY_BINH', allocatedCents: 5_000, shareOfBucket: 0.25 },
    ]);
  });

  it('supports custom configurable ratios and normalizes them', () => {
    const result = allocateChinhKyBudget({
      totalBudgetCents: 10_000,
      chinhBinhRatio: 7,
      kyBinhRatio: 3,
      campaigns: [
        { campaignId: 'win_1', contributionCents: 5_000 },
        { campaignId: 'test_1', contributionCents: 0 },
      ],
    });

    expect(result.chinhBinhRatio).toBe(0.7);
    expect(result.kyBinhRatio).toBe(0.3);
    expect(result.chinhBinhBudgetCents).toBe(7_000);
    expect(result.kyBinhBudgetCents).toBe(3_000);
  });

  it('derives the complement ratio when only one of chinhBinhRatio or kyBinhRatio is provided', () => {
    const onlyChinh = allocateChinhKyBudget({
      totalBudgetCents: 10_000,
      chinhBinhRatio: 0.7,
      campaigns: [
        { campaignId: 'win_1', contributionCents: 5_000 },
        { campaignId: 'test_1', contributionCents: 0 },
      ],
    });
    expect(onlyChinh.chinhBinhRatio).toBe(0.7);
    expect(onlyChinh.kyBinhRatio).toBe(0.3);
    expect(onlyChinh.chinhBinhBudgetCents).toBe(7_000);
    expect(onlyChinh.kyBinhBudgetCents).toBe(3_000);

    const onlyKy = allocateChinhKyBudget({
      totalBudgetCents: 10_000,
      kyBinhRatio: 0.1,
      campaigns: [
        { campaignId: 'win_1', contributionCents: 5_000 },
        { campaignId: 'test_1', contributionCents: 0 },
      ],
    });
    expect(onlyKy.chinhBinhRatio).toBe(0.9);
    expect(onlyKy.kyBinhRatio).toBe(0.1);
    expect(onlyKy.chinhBinhBudgetCents).toBe(9_000);
    expect(onlyKy.kyBinhBudgetCents).toBe(1_000);
  });

  it('routes campaigns with isExploration=true to KY_BINH even when contribution is positive', () => {
    const result = allocateChinhKyBudget({
      totalBudgetCents: 10_000,
      campaigns: [
        { campaignId: 'evergreen', contributionCents: 2_000 },
        { campaignId: 'probe', contributionCents: 500, isExploration: true },
      ],
    });

    expect(result.chinhBinh.map((c) => c.campaignId)).toEqual(['evergreen']);
    expect(result.kyBinh.map((c) => c.campaignId)).toEqual(['probe']);
    expect(result.chinhBinh[0]?.allocatedCents).toBe(8_000);
    expect(result.kyBinh[0]?.allocatedCents).toBe(2_000);
  });

  it('safely handles zero campaigns without throwing or over-allocating', () => {
    const result = allocateChinhKyBudget({
      totalBudgetCents: 50_000,
      campaigns: [],
    });

    expect(result.allocatedBudgetCents).toBe(0);
    expect(result.unallocatedBudgetCents).toBe(50_000);
    expect(result.allocations).toEqual([]);
  });

  it('safely handles zero, negative, and NaN budgets', () => {
    for (const totalBudgetCents of [0, -1000, Number.NaN]) {
      const result = allocateChinhKyBudget({
        totalBudgetCents,
        campaigns: [{ campaignId: 'c1', contributionCents: 100 }],
      });
      expect(result.totalBudgetCents).toBe(0);
      expect(result.allocatedBudgetCents).toBe(0);
      expect(result.unallocatedBudgetCents).toBe(0);
    }
  });

  it('preserves exact integer cent totals under odd division remainders', () => {
    const result = allocateChinhKyBudget({
      totalBudgetCents: 1_000,
      campaigns: [
        { campaignId: 'c1', contributionCents: 100 },
        { campaignId: 'c2', contributionCents: 100 },
        { campaignId: 'c3', contributionCents: 100 },
      ],
    });

    expect(result.chinhBinhBudgetCents).toBe(800);
    expect(result.kyBinhBudgetCents).toBe(0);
    expect(result.unallocatedBudgetCents).toBe(200);
    const sum = result.chinhBinh.reduce((acc, item) => acc + item.allocatedCents, 0);
    expect(sum).toBe(800);
  });

  it('keeps CHINH_BINH pool unallocated when only exploration campaigns exist', () => {
    const result = allocateChinhKyBudget({
      totalBudgetCents: 10_000,
      campaigns: [
        { campaignId: 'exp_1', contributionCents: 0 },
        { campaignId: 'exp_2', contributionCents: -200 },
      ],
    });

    expect(result.chinhBinhBudgetCents).toBe(0);
    expect(result.kyBinhBudgetCents).toBe(2_000);
    expect(result.allocatedBudgetCents).toBe(2_000);
    expect(result.unallocatedBudgetCents).toBe(8_000);
  });
});
