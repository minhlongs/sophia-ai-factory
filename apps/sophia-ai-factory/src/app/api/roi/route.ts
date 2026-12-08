/**
 * GET /api/roi — Workspace ROI overview
 * POST /api/roi — Record a new ROI entry
 *
 * Phase 4: Creative Learning Loop
 */

import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getCurrentUser } from '@/seed/auth/better-auth-session';
import { verifyWorkspaceAccess, verifyWorkspaceRole } from '@/seed/auth/workspace-access';
import { logger } from '@/seed/utils/logger-utility';
import { getWorkspaceROI, getTopROIChannels, recordROI } from '@/tree/roi';

export const dynamic = 'force-dynamic';

const MAX_CENTS = 1_000_000_000;

const getQuerySchema = z.object({
  workspaceId: z.string().trim().min(1, 'workspaceId is required').max(128),
  channel: z.string().trim().min(1).max(64).optional(),
  since: z
    .string()
    .refine((val) => /^\d+$/.test(val), 'since must be a non-negative integer timestamp')
    .transform((val) => Number(val))
    .refine((val) => Number.isSafeInteger(val) && val >= 0, 'since must be a valid timestamp')
    .optional(),
  limit: z
    .string()
    .refine((val) => /^\d+$/.test(val), 'limit must be a positive integer')
    .transform((val) => Number(val))
    .refine((val) => Number.isSafeInteger(val) && val >= 1 && val <= 100, 'limit must be between 1 and 100')
    .optional(),
});

const recordSchema = z.object({
  workspaceId: z.string().trim().min(1).max(128),
  entityType: z.enum(['mission', 'asset', 'campaign']),
  entityId: z.string().trim().min(1).max(128),
  revenueCents: z.number().int().min(0).max(MAX_CENTS),
  costCents: z.number().int().min(0).max(MAX_CENTS).default(0),
  clawbackCents: z.number().int().min(0).max(MAX_CENTS).default(0),
  channel: z.string().trim().min(1).max(64).optional(),
});

export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user || !user.id?.trim()) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const searchParams = new URL(request.url).searchParams;
    const rawWorkspaceId = searchParams.get('workspaceId');
    if (!rawWorkspaceId || !rawWorkspaceId.trim()) {
      return NextResponse.json({ error: 'workspaceId is required' }, { status: 400 });
    }

    const parsed = getQuerySchema.safeParse({
      workspaceId: rawWorkspaceId,
      channel: searchParams.get('channel') ?? undefined,
      since: searchParams.get('since') ?? undefined,
      limit: searchParams.get('limit') ?? undefined,
    });
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid query parameters', details: parsed.error.issues.map((e) => e.message) },
        { status: 400 },
      );
    }

    const { workspaceId, channel, since, limit } = parsed.data;

    const hasAccess = await verifyWorkspaceAccess(workspaceId, user.id);
    if (!hasAccess) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const [aggregate, topChannels] = await Promise.all([
      getWorkspaceROI(workspaceId, { channel, since }),
      getTopROIChannels(workspaceId, limit ?? 10, since),
    ]);

    return NextResponse.json({
      aggregate: aggregate ?? {
        workspaceId,
        totalRevenueCents: 0,
        totalCostCents: 0,
        roi: 0,
        unitCount: 0,
        avgRevenuePerUnit: 0,
        avgCostPerUnit: 0,
      },
      topChannels,
    });
  } catch (err) {
    logger.error(
      '[API /api/roi GET] Failed to query ROI',
      err instanceof Error ? err : new Error(String(err)),
    );
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user || !user.id?.trim()) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
    }

    const parsed = recordSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid request body', details: parsed.error.issues.map((e) => e.message) },
        { status: 400 },
      );
    }

    const hasOperatorAccess = await verifyWorkspaceRole(
      parsed.data.workspaceId,
      user.id,
      'OPERATOR',
    );
    if (!hasOperatorAccess) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const result = await recordROI({
      workspaceId: parsed.data.workspaceId,
      entityType: parsed.data.entityType,
      entityId: parsed.data.entityId,
      revenueCents: parsed.data.revenueCents,
      costCents: parsed.data.costCents,
      clawbackCents: parsed.data.clawbackCents,
      channel: parsed.data.channel,
      recordedAt: Date.now(),
    });

    return NextResponse.json(
      {
        id: result.id ?? `roi_${result.entityId}`,
        roi: result.roi,
        revenueCents: result.revenueCents,
      },
      { status: 201 },
    );
  } catch (err) {
    logger.error(
      '[API /api/roi POST] Failed to record ROI',
      err instanceof Error ? err : new Error(String(err)),
    );
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}