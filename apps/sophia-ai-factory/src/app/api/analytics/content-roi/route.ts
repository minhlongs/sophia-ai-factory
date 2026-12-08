/**
 * GET /api/analytics/content-roi
 *
 * Content-Unit ROI — joins content_projects + roi_records + performance_events.
 * Returns per-project ROI breakdown with channel detail.
 * Handles zero-data gracefully (hasData: false when roi_records is empty).
 *
 * Query params:
 *   org_id  — workspace ID (admin only, defaults to user's workspace)
 *
 * RBAC:
 *   Admin / MASTER — any workspace
 *   ENTERPRISE+    — own workspace only
 *
 * Layer: app/api (orchestrator — calls forest resolvers, does NOT contain business logic)
 */

import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getCurrentUser } from '@/seed/auth/better-auth-session';
import { resolveUserTier } from '@/seed/db/resolve-user-tier';
import { checkAdmin } from '@/land/analytics/rbac';
import {
  resolveContentRoi,
  type WorkspaceContentRoi,
} from '@/forest/analytics/queries/content-roi-resolver';
import { logger } from '@/seed/utils/logger-utility';

export const dynamic = 'force-dynamic';

const querySchema = z.object({
  org_id: z.string().trim().min(1, 'org_id must not be empty').max(128).optional(),
});

function roundFinite(value: number, factor = 1): number {
  if (!Number.isFinite(value)) return 0;
  const rounded = Math.round(value * factor) / factor;
  return Object.is(rounded, -0) ? 0 : rounded;
}

function sanitizeWorkspaceContentRoi(result: WorkspaceContentRoi): WorkspaceContentRoi {
  return {
    ...result,
    totalRevenueCents: roundFinite(result.totalRevenueCents),
    totalCostCents: Math.max(0, roundFinite(result.totalCostCents)),
    roi: roundFinite(result.roi, 100),
    projects: result.projects.map((p) => ({
      ...p,
      budgetCents: Math.max(0, roundFinite(p.budgetCents)),
      totalRevenueCents: roundFinite(p.totalRevenueCents),
      totalCostCents: Math.max(0, roundFinite(p.totalCostCents)),
      roi: roundFinite(p.roi, 100),
      events: Math.max(0, Math.trunc(roundFinite(p.events))),
      channels: p.channels.map((ch) => ({
        ...ch,
        revenueCents: roundFinite(ch.revenueCents),
        costCents: Math.max(0, roundFinite(ch.costCents)),
        roi: roundFinite(ch.roi, 100),
        events: Math.max(0, Math.trunc(roundFinite(ch.events))),
      })),
    })),
  };
}

export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user || !user.id?.trim()) {
      return NextResponse.json(
        { error: 'Unauthorized - authentication required' },
        { status: 401 },
      );
    }

    const validation = querySchema.safeParse(
      Object.fromEntries(request.nextUrl.searchParams),
    );
    if (!validation.success) {
      return NextResponse.json(
        { error: 'Invalid query params', details: validation.error.flatten() },
        { status: 400 },
      );
    }

    const isAdmin = await checkAdmin(user.id);
    const { org_id } = validation.data;

    let workspaceId: string;
    if (org_id && isAdmin) {
      workspaceId = org_id;
    } else if (org_id && !isAdmin) {
      return NextResponse.json(
        { error: 'Access denied - org_id filter is admin only' },
        { status: 403 },
      );
    } else {
      workspaceId = user.id;
    }

    const tier = await resolveUserTier(user.id);
    // Fail-closed allowlist: only verified admins or ENTERPRISE/MASTER tiers may query content ROI
    if (!isAdmin && tier !== 'ENTERPRISE' && tier !== 'MASTER') {
      return NextResponse.json(
        { error: 'Access denied - content ROI requires ENTERPRISE tier or admin' },
        { status: 403 },
      );
    }

    const rawResult = await resolveContentRoi(workspaceId);
    const result = sanitizeWorkspaceContentRoi(rawResult);

    logger.info('[Content ROI] Dashboard query', {
      userId: user.id,
      workspaceId,
      projectCount: result.projects.length,
      hasData: result.hasData,
    });

    return NextResponse.json({
      ...result,
      queriedAt: new Date().toISOString(),
    });
  } catch (error) {
    logger.error(
      '[Content ROI] Critical error',
      error instanceof Error ? error : new Error(String(error)),
    );
    return NextResponse.json(
      { error: 'Failed to query content ROI data' },
      { status: 500 },
    );
  }
}
