/**
 * Weekly Per-Persona Hook Vault Optimizer (Sun Tzu Closed-Loop Learning)
 *
 * Coordinates:
 * 1. Syncing `persona_hook_vault` financials & angle types from `roi_records`
 * 2. Loading active hooks scoped to `(tenantId, personaId)`
 * 3. Computing the 80/20 Chính Binh / Kỳ Binh weekly budget and video slot plan
 *
 * Layer: land/strategy (Business Workflow — imports seed/ & tree/ only)
 * @module land/strategy/persona-hook-optimizer
 */

import type { D1Database } from '@/seed/db/client';
import {
  allocatePersonaHooks,
  type PersonaHookAllocationItem,
  type PersonaHookAllocationResult,
} from '@/tree/strategy/persona-hook-allocator';
import {
  listActivePersonaHooks,
  syncPersonaHooksFromRoi,
  type SyncPersonaHooksRoiResult,
} from './persona-hook-vault-service';

export interface PersonaHookOptimizationParams {
  readonly tenantId: string;
  readonly personaId: string;
  readonly weeklyBudgetCents: number;
  readonly weeklyVideoSlots: number;
  readonly chinhBinhRatio?: number;
  readonly kyBinhRatio?: number;
}

export interface WeeklyPersonaHookPlan {
  readonly tenantId: string;
  readonly personaId: string;
  readonly chinhBinhHooks: PersonaHookAllocationItem[];
  readonly kyBinhHooks: PersonaHookAllocationItem[];
  readonly totalBudgetCents: number;
  readonly allocatedBudgetCents: number;
  readonly unallocatedBudgetCents: number;
  readonly totalSlots: number;
  readonly allocatedSlots: number;
  readonly unallocatedSlots: number;
  readonly chinhBinhBudgetCents: number;
  readonly kyBinhBudgetCents: number;
  readonly roiSync: SyncPersonaHooksRoiResult;
  readonly allocation: PersonaHookAllocationResult;
}

export async function runPersonaHookOptimization(
  db: D1Database,
  params: PersonaHookOptimizationParams,
): Promise<WeeklyPersonaHookPlan> {
  const roiSync = await syncPersonaHooksFromRoi(db, params.tenantId, params.personaId);
  const activeHooks = await listActivePersonaHooks(db, params.tenantId, params.personaId);

  const allocation = allocatePersonaHooks({
    personaId: params.personaId,
    totalSlots: params.weeklyVideoSlots,
    totalBudgetCents: params.weeklyBudgetCents,
    hooks: activeHooks,
    chinhBinhRatio: params.chinhBinhRatio,
    kyBinhRatio: params.kyBinhRatio,
  });

  return {
    tenantId: roiSync.tenantId,
    personaId: roiSync.personaId,
    chinhBinhHooks: allocation.chinhBinhHooks,
    kyBinhHooks: allocation.kyBinhHooks,
    totalBudgetCents: allocation.totalBudgetCents,
    allocatedBudgetCents: allocation.allocatedBudgetCents,
    unallocatedBudgetCents: allocation.unallocatedBudgetCents,
    totalSlots: allocation.totalSlots,
    allocatedSlots: allocation.allocatedSlots,
    unallocatedSlots: allocation.unallocatedSlots,
    chinhBinhBudgetCents: allocation.chinhBinhBudgetCents,
    kyBinhBudgetCents: allocation.kyBinhBudgetCents,
    roiSync,
    allocation,
  };
}
