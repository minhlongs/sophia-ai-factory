'use server';

/**
 * MRR Dashboard Server Actions
 *
 * Implements:
 * - Unified 4-channel MRR overview and Gate 8 progress
 * - Historical MRR trend snapshots for executive reporting
 * - Triangular cohort retention matrix calculation and queries
 * - Manual and automated revenue snapshot persistence
 *
 * Layer: land/revenue (Server Actions - imports only from @/seed and @/tree)
 *
 * @module land/revenue/mrr-dashboard-actions
 */

import { z } from 'zod';
import { logger } from '@/seed/utils/logger-utility';
import type {
  ActionResult,
  CohortTriangularMatrix,
  ConsolidateChannelsInput,
  MrrMilestoneProgress,
  UnifiedRevenueSnapshot,
} from '@/seed/types/unified-revenue';
import {
  getUnifiedRevenueSnapshotsHistory,
  saveUnifiedRevenueSnapshot,
} from '@/tree/revenue/mrr-consolidation-engine';
import { queryCohortMatrix } from '@/tree/revenue/cohort-retention-calculator';
import {
  requireAuthenticatedD1,
  resolveUnifiedMrrOverview,
} from './mrr-dashboard-helpers';

const BoundedMonthsSchema = z.number().int().min(1).max(60);

const ConsolidateChannelsInputSchema = z.object({
  periodMonth: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'periodMonth must be YYYY-MM'),
  directSalesCents: z.number().int().min(0),
  affiliateSalesCents: z.number().int().min(0),
  contentSeoCents: z.number().int().min(0),
  enterpriseDealsCents: z.number().int().min(0),
  activeCustomersCount: z.number().int().min(0),
  channelCustomerCounts: z
    .object({
      direct_sales: z.number().int().min(0).optional(),
      affiliate: z.number().int().min(0).optional(),
      content_seo: z.number().int().min(0).optional(),
      enterprise_deals: z.number().int().min(0).optional(),
    })
    .optional(),
  status: z.enum(['draft', 'active', 'archived', 'reconciled']).optional(),
  currency: z.string().min(3).max(8).optional(),
});

/**
 * Fetches the unified MRR overview and Gate 8 progress tracking.
 */
export async function getUnifiedMrrOverviewAction(): Promise<
  ActionResult<{
    snapshot: UnifiedRevenueSnapshot;
    progress: MrrMilestoneProgress;
  }>
> {
  try {
    const ctx = await requireAuthenticatedD1();
    if (!ctx.ok) return { success: false, error: ctx.error };

    const data = await resolveUnifiedMrrOverview(ctx.db);
    return { success: true, data };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    logger.error('[mrr-dashboard-actions] getUnifiedMrrOverviewAction error', { error: message });
    return { success: false, error: 'INTERNAL_ERROR' };
  }
}

/**
 * Fetches historical monthly MRR snapshots for executive trend charts.
 */
export async function getMrrTrendSnapshotsAction(
  limit = 12,
): Promise<ActionResult<UnifiedRevenueSnapshot[]>> {
  try {
    const ctx = await requireAuthenticatedD1();
    if (!ctx.ok) return { success: false, error: ctx.error };

    const parsedLimit = BoundedMonthsSchema.safeParse(limit);
    if (!parsedLimit.success) {
      return { success: false, error: 'INVALID_INPUT: limit must be an integer between 1 and 60' };
    }

    const snapshots = await getUnifiedRevenueSnapshotsHistory(ctx.db, parsedLimit.data);
    return { success: true, data: snapshots };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    logger.error('[mrr-dashboard-actions] getMrrTrendSnapshotsAction error', { error: message });
    return { success: false, error: 'INTERNAL_ERROR' };
  }
}

/**
 * Retrieves the triangular cohort retention matrix with GRR and NRR.
 */
export async function getCohortRetentionMatrixAction(
  months = 12,
): Promise<ActionResult<CohortTriangularMatrix>> {
  try {
    const ctx = await requireAuthenticatedD1();
    if (!ctx.ok) return { success: false, error: ctx.error };

    const parsedMonths = BoundedMonthsSchema.safeParse(months);
    if (!parsedMonths.success) {
      return { success: false, error: 'INVALID_INPUT: months must be an integer between 1 and 60' };
    }

    const matrix = await queryCohortMatrix(ctx.db, { limitMonths: parsedMonths.data });
    return { success: true, data: matrix };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    logger.error('[mrr-dashboard-actions] getCohortRetentionMatrixAction error', { error: message });
    return { success: false, error: 'INTERNAL_ERROR' };
  }
}

/**
 * Records or manually reconciles a unified revenue snapshot into D1.
 */
export async function recordUnifiedRevenueSnapshotAction(
  input: ConsolidateChannelsInput,
): Promise<ActionResult<UnifiedRevenueSnapshot>> {
  try {
    const ctx = await requireAuthenticatedD1();
    if (!ctx.ok) return { success: false, error: ctx.error };

    const parsedInput = ConsolidateChannelsInputSchema.safeParse(input);
    if (!parsedInput.success) {
      return { success: false, error: 'INVALID_INPUT: invalid revenue snapshot payload' };
    }

    const snapshot = await saveUnifiedRevenueSnapshot(ctx.db, parsedInput.data);
    return { success: true, data: snapshot };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    logger.error('[mrr-dashboard-actions] recordUnifiedRevenueSnapshotAction error', { error: message });
    return { success: false, error: 'INTERNAL_ERROR' };
  }
}
