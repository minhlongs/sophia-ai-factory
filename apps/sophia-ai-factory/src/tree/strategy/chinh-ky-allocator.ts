/**
 * Thế Thiên 80/20 Budget Allocator (Chính Binh / Kỳ Binh)
 *
 * Pure domain allocator that splits campaign budget into:
 * - CHINH_BINH (default 80%): Evergreen positive-ROI campaigns (contributionCents > 0)
 * - KY_BINH (default 20%): Exploration / Thompson Sampling test campaigns
 *
 * Layer: tree/strategy (Domain Logic)
 * @module tree/strategy/chinh-ky-allocator
 */

export const DEFAULT_CHINH_BINH_RATIO = 0.8;
export const DEFAULT_KY_BINH_RATIO = 0.2;

export type ChinhKyBucket = 'CHINH_BINH' | 'KY_BINH';

export interface ChinhKyCampaignCandidate {
  readonly campaignId: string;
  /** Net contribution in cents (earnings - cost). Positive values qualify for CHINH_BINH. */
  readonly contributionCents: number;
  /** Optional relative weight for KY_BINH exploration (e.g. Thompson Sampling score). Defaults to 1. */
  readonly explorationWeight?: number;
  /** Force campaign into KY_BINH exploration bucket even if contribution is positive. */
  readonly isExploration?: boolean;
}

export interface ChinhKyAllocatorInput {
  readonly totalBudgetCents: number;
  readonly campaigns: readonly ChinhKyCampaignCandidate[];
  /** Target ratio for CHINH_BINH evergreen pool (default 0.8). */
  readonly chinhBinhRatio?: number;
  /** Target ratio for KY_BINH exploration pool (default 0.2). */
  readonly kyBinhRatio?: number;
}

export interface ChinhKyCampaignAllocation {
  readonly campaignId: string;
  readonly bucket: ChinhKyBucket;
  readonly allocatedCents: number;
  readonly shareOfBucket: number;
}

export interface ChinhKyAllocationResult {
  readonly totalBudgetCents: number;
  readonly chinhBinhRatio: number;
  readonly kyBinhRatio: number;
  readonly chinhBinhBudgetCents: number;
  readonly kyBinhBudgetCents: number;
  readonly allocatedBudgetCents: number;
  readonly unallocatedBudgetCents: number;
  readonly chinhBinh: ChinhKyCampaignAllocation[];
  readonly kyBinh: ChinhKyCampaignAllocation[];
  readonly allocations: ChinhKyCampaignAllocation[];
}

function normalizeRatios(
  chinhInput?: number,
  kyInput?: number,
): { chinhRatio: number; kyRatio: number } {
  if (chinhInput !== undefined && kyInput === undefined) {
    if (Number.isFinite(chinhInput) && chinhInput >= 0 && chinhInput <= 1) {
      return { chinhRatio: chinhInput, kyRatio: 1 - chinhInput };
    }
    return { chinhRatio: DEFAULT_CHINH_BINH_RATIO, kyRatio: DEFAULT_KY_BINH_RATIO };
  }

  if (kyInput !== undefined && chinhInput === undefined) {
    if (Number.isFinite(kyInput) && kyInput >= 0 && kyInput <= 1) {
      return { chinhRatio: 1 - kyInput, kyRatio: kyInput };
    }
    return { chinhRatio: DEFAULT_CHINH_BINH_RATIO, kyRatio: DEFAULT_KY_BINH_RATIO };
  }

  const rawChinh = chinhInput ?? DEFAULT_CHINH_BINH_RATIO;
  const rawKy = kyInput ?? DEFAULT_KY_BINH_RATIO;

  const chinhValid = Number.isFinite(rawChinh) && rawChinh >= 0;
  const kyValid = Number.isFinite(rawKy) && rawKy >= 0;
  if (!chinhValid || !kyValid || rawChinh + rawKy <= 0) {
    return { chinhRatio: DEFAULT_CHINH_BINH_RATIO, kyRatio: DEFAULT_KY_BINH_RATIO };
  }

  const sum = rawChinh + rawKy;
  return { chinhRatio: rawChinh / sum, kyRatio: rawKy / sum };
}

function sanitizeBudgetCents(rawBudget: number): number {
  if (!Number.isFinite(rawBudget) || rawBudget <= 0) return 0;
  return Math.floor(rawBudget);
}

interface WeightedItem {
  readonly campaignId: string;
  readonly weight: number;
}

function distributePool(
  poolCents: number,
  items: readonly WeightedItem[],
  bucket: ChinhKyBucket,
): ChinhKyCampaignAllocation[] {
  if (items.length === 0 || poolCents <= 0) {
    return items.map((item) => ({
      campaignId: item.campaignId,
      bucket,
      allocatedCents: 0,
      shareOfBucket: 0,
    }));
  }

  const sanitizedWeights = items.map((item) =>
    Number.isFinite(item.weight) && item.weight > 0 ? item.weight : 1,
  );
  const totalWeight = sanitizedWeights.reduce((acc, w) => acc + w, 0);

  const rawAllocations = items.map((item, idx) => {
    const share = sanitizedWeights[idx] / totalWeight;
    const exact = poolCents * share;
    const floorVal = Math.floor(exact);
    return {
      campaignId: item.campaignId,
      share,
      floorVal,
      remainder: exact - floorVal,
      idx,
    };
  });

  const allocatedFloor = rawAllocations.reduce((acc, r) => acc + r.floorVal, 0);
  let leftover = poolCents - allocatedFloor;

  const byRemainder = [...rawAllocations].sort((a, b) =>
    b.remainder !== a.remainder ? b.remainder - a.remainder : a.idx - b.idx,
  );
  const bonusByIdx = new Map<number, number>();
  for (const entry of byRemainder) {
    if (leftover <= 0) break;
    bonusByIdx.set(entry.idx, 1);
    leftover--;
  }

  return rawAllocations.map((entry) => ({
    campaignId: entry.campaignId,
    bucket,
    allocatedCents: entry.floorVal + (bonusByIdx.get(entry.idx) ?? 0),
    shareOfBucket: Number(entry.share.toFixed(4)),
  }));
}

export function allocateChinhKyBudget(input: ChinhKyAllocatorInput): ChinhKyAllocationResult {
  const totalBudgetCents = sanitizeBudgetCents(input.totalBudgetCents);
  const { chinhRatio, kyRatio } = normalizeRatios(input.chinhBinhRatio, input.kyBinhRatio);

  const targetChinhPool = Math.floor(totalBudgetCents * chinhRatio);
  const targetKyPool = totalBudgetCents - targetChinhPool;

  const chinhCandidates: WeightedItem[] = [];
  const kyCandidates: WeightedItem[] = [];

  for (const campaign of input.campaigns) {
    const contribution = Number.isFinite(campaign.contributionCents)
      ? campaign.contributionCents
      : 0;
    if (!campaign.isExploration && contribution > 0) {
      chinhCandidates.push({ campaignId: campaign.campaignId, weight: contribution });
    } else {
      const weight =
        typeof campaign.explorationWeight === 'number' &&
        Number.isFinite(campaign.explorationWeight) &&
        campaign.explorationWeight > 0
          ? campaign.explorationWeight
          : 1;
      kyCandidates.push({ campaignId: campaign.campaignId, weight });
    }
  }

  const chinhBinhBudgetCents = chinhCandidates.length > 0 ? targetChinhPool : 0;
  const kyBinhBudgetCents = kyCandidates.length > 0 ? targetKyPool : 0;

  const chinhBinh = distributePool(chinhBinhBudgetCents, chinhCandidates, 'CHINH_BINH');
  const kyBinh = distributePool(kyBinhBudgetCents, kyCandidates, 'KY_BINH');
  const allocations = [...chinhBinh, ...kyBinh];

  const allocatedBudgetCents = allocations.reduce((acc, a) => acc + a.allocatedCents, 0);
  const unallocatedBudgetCents = Math.max(0, totalBudgetCents - allocatedBudgetCents);

  return {
    totalBudgetCents,
    chinhBinhRatio: Number(chinhRatio.toFixed(4)),
    kyBinhRatio: Number(kyRatio.toFixed(4)),
    chinhBinhBudgetCents,
    kyBinhBudgetCents,
    allocatedBudgetCents,
    unallocatedBudgetCents,
    chinhBinh,
    kyBinh,
    allocations,
  };
}
