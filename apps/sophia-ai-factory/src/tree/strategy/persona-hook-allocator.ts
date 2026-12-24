/**
 * Per-Persona Hook Vault 80/20 Allocator (Chính Binh / Kỳ Binh)
 *
 * Pure domain allocator that maps a persona's active hooks into:
 * - CHINH_BINH (default 80%): `angleType === 'winning'` AND `(revenueCents - costCents) > 0`
 * - KY_BINH (default 20%): `angleType === 'contrarian'` OR `(revenueCents - costCents) <= 0`
 *
 * Delegates budget splitting to `allocateChinhKyBudget()` and derives integer
 * `slotCount` per hook summing to `totalSlots`.
 *
 * Layer: tree/strategy (Domain Logic — imports seed/ and ./chinh-ky-allocator only)
 * @module tree/strategy/persona-hook-allocator
 */

import type { PersonaHookVaultEntry } from '@/seed/types/persona-profile';
import {
  allocateChinhKyBudget,
  type ChinhKyBucket,
  type ChinhKyCampaignAllocation,
  type ChinhKyCampaignCandidate,
} from './chinh-ky-allocator';

export interface PersonaHookAllocationInput {
  readonly personaId: string;
  readonly totalSlots: number;
  readonly totalBudgetCents: number;
  readonly hooks: readonly PersonaHookVaultEntry[];
  readonly chinhBinhRatio?: number;
  readonly kyBinhRatio?: number;
}

export interface PersonaHookAllocationItem {
  readonly hookId: string;
  readonly personaId: string;
  readonly campaignId: string | null;
  readonly hookPattern: string;
  readonly zoomTemplate: string;
  readonly angleType: 'winning' | 'contrarian';
  readonly bucket: ChinhKyBucket;
  readonly allocatedCents: number;
  readonly slotCount: number;
  readonly shareOfBucket: number;
  readonly netContributionCents: number;
}

export interface PersonaHookAllocationResult {
  readonly personaId: string;
  readonly totalSlots: number;
  readonly allocatedSlots: number;
  readonly unallocatedSlots: number;
  readonly totalBudgetCents: number;
  readonly chinhBinhRatio: number;
  readonly kyBinhRatio: number;
  readonly chinhBinhBudgetCents: number;
  readonly kyBinhBudgetCents: number;
  readonly allocatedBudgetCents: number;
  readonly unallocatedBudgetCents: number;
  readonly chinhBinhHooks: PersonaHookAllocationItem[];
  readonly kyBinhHooks: PersonaHookAllocationItem[];
  readonly allocations: PersonaHookAllocationItem[];
}

function sanitizeSlots(rawSlots: number): number {
  if (!Number.isFinite(rawSlots) || rawSlots <= 0) return 0;
  return Math.floor(rawSlots);
}

function computeExplorationWeight(hook: PersonaHookVaultEntry): number {
  const clicks = Number.isFinite(hook.clicks) && hook.clicks > 0 ? hook.clicks : 0;
  const conversions =
    Number.isFinite(hook.conversions) && hook.conversions > 0 ? hook.conversions : 0;
  return Math.max(1, clicks + conversions * 5);
}

function distributeSlotsLargestRemainder(
  poolSlots: number,
  weights: readonly number[],
): number[] {
  if (weights.length === 0) return [];
  if (poolSlots <= 0) return weights.map(() => 0);

  const sanitized = weights.map((w) => (Number.isFinite(w) && w > 0 ? w : 1));
  const totalWeight = sanitized.reduce((acc, w) => acc + w, 0);

  const entries = sanitized.map((weight, idx) => {
    const exact = (poolSlots * weight) / totalWeight;
    const floorVal = Math.floor(exact);
    return { idx, floorVal, remainder: exact - floorVal };
  });

  const floorSum = entries.reduce((acc, e) => acc + e.floorVal, 0);
  let leftover = poolSlots - floorSum;

  const byRemainder = [...entries].sort((a, b) =>
    b.remainder !== a.remainder ? b.remainder - a.remainder : a.idx - b.idx,
  );
  const bonus = new Map<number, number>();
  for (const entry of byRemainder) {
    if (leftover <= 0) break;
    bonus.set(entry.idx, 1);
    leftover--;
  }

  return entries.map((e) => e.floorVal + (bonus.get(e.idx) ?? 0));
}

function resolveBucketSlots(
  totalSlots: number,
  chinhCount: number,
  kyCount: number,
  chinhRatio: number,
  kyRatio: number,
): { chinhSlots: number; kySlots: number } {
  if (totalSlots <= 0 || (chinhCount === 0 && kyCount === 0)) {
    return { chinhSlots: 0, kySlots: 0 };
  }
  if (chinhCount > 0 && kyCount === 0) {
    return { chinhSlots: totalSlots, kySlots: 0 };
  }
  if (chinhCount === 0 && kyCount > 0) {
    return { chinhSlots: 0, kySlots: totalSlots };
  }

  let chinhSlots = Math.round(totalSlots * chinhRatio);
  let kySlots = totalSlots - chinhSlots;

  if (totalSlots >= 2 && kyRatio > 0 && kySlots === 0) {
    chinhSlots = totalSlots - 1;
    kySlots = 1;
  } else if (totalSlots >= 2 && chinhRatio > 0 && chinhSlots === 0) {
    chinhSlots = 1;
    kySlots = totalSlots - 1;
  }

  return { chinhSlots, kySlots };
}

function buildBucketItems(
  allocations: readonly ChinhKyCampaignAllocation[],
  hookById: ReadonlyMap<string, PersonaHookVaultEntry>,
  poolSlots: number,
  bucket: ChinhKyBucket,
): PersonaHookAllocationItem[] {
  const weights = allocations.map((alloc) => {
    const hook = hookById.get(alloc.campaignId);
    if (!hook) return 1;
    if (bucket === 'CHINH_BINH') {
      return Math.max(1, hook.revenueCents - hook.costCents);
    }
    return computeExplorationWeight(hook);
  });

  const slots = distributeSlotsLargestRemainder(poolSlots, weights);

  return allocations.flatMap((alloc, idx) => {
    const hook = hookById.get(alloc.campaignId);
    if (!hook) return [];
    return [
      {
        hookId: hook.id,
        personaId: hook.personaId,
        campaignId: hook.campaignId,
        hookPattern: hook.hookPattern,
        zoomTemplate: hook.zoomTemplate,
        angleType: hook.angleType,
        bucket,
        allocatedCents: alloc.allocatedCents,
        slotCount: slots[idx] ?? 0,
        shareOfBucket: alloc.shareOfBucket,
        netContributionCents: hook.revenueCents - hook.costCents,
      },
    ];
  });
}

export function allocatePersonaHooks(
  params: PersonaHookAllocationInput,
): PersonaHookAllocationResult {
  const totalSlots = sanitizeSlots(params.totalSlots);
  const activeHooks = params.hooks.filter(
    (hook) => hook.personaId === params.personaId && hook.status === 'active',
  );

  const hookById = new Map<string, PersonaHookVaultEntry>();
  const candidates: ChinhKyCampaignCandidate[] = activeHooks.map((hook) => {
    hookById.set(hook.id, hook);
    const netContributionCents = hook.revenueCents - hook.costCents;
    const isExploration = hook.angleType === 'contrarian' || netContributionCents <= 0;

    return {
      campaignId: hook.id,
      contributionCents: netContributionCents,
      isExploration,
      explorationWeight: isExploration ? computeExplorationWeight(hook) : undefined,
    };
  });

  const budgetResult = allocateChinhKyBudget({
    totalBudgetCents: params.totalBudgetCents,
    campaigns: candidates,
    chinhBinhRatio: params.chinhBinhRatio,
    kyBinhRatio: params.kyBinhRatio,
  });

  const { chinhSlots, kySlots } = resolveBucketSlots(
    totalSlots,
    budgetResult.chinhBinh.length,
    budgetResult.kyBinh.length,
    budgetResult.chinhBinhRatio,
    budgetResult.kyBinhRatio,
  );

  const chinhBinhHooks = buildBucketItems(
    budgetResult.chinhBinh,
    hookById,
    chinhSlots,
    'CHINH_BINH',
  );
  const kyBinhHooks = buildBucketItems(
    budgetResult.kyBinh,
    hookById,
    kySlots,
    'KY_BINH',
  );
  const allocations = [...chinhBinhHooks, ...kyBinhHooks];
  const allocatedSlots = allocations.reduce((acc, item) => acc + item.slotCount, 0);

  return {
    personaId: params.personaId,
    totalSlots,
    allocatedSlots,
    unallocatedSlots: Math.max(0, totalSlots - allocatedSlots),
    totalBudgetCents: budgetResult.totalBudgetCents,
    chinhBinhRatio: budgetResult.chinhBinhRatio,
    kyBinhRatio: budgetResult.kyBinhRatio,
    chinhBinhBudgetCents: budgetResult.chinhBinhBudgetCents,
    kyBinhBudgetCents: budgetResult.kyBinhBudgetCents,
    allocatedBudgetCents: budgetResult.allocatedBudgetCents,
    unallocatedBudgetCents: budgetResult.unallocatedBudgetCents,
    chinhBinhHooks,
    kyBinhHooks,
    allocations,
  };
}
