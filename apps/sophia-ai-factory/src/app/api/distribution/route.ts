/**
 * POST /api/distribution — create distribution plan
 * GET  /api/distribution?workspaceId=X&status=Y — list plans
 *
 * Assets are served from /api/distribution/asset.
 * Analytics are served from /api/distribution/analytics.
 */
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getCurrentUser } from '@/seed/auth/better-auth-session';
import { verifyWorkspaceAccess } from '@/seed/auth/workspace-access';
import { logger } from '@/seed/utils/logger-utility';
import { toError } from '@/seed/utils/to-error';
import {
  createDistributionPlan,
  listDistributionPlans,
} from '@/tree/distribution';
import { SHORT_FORM_VIDEO_CHANNELS } from '@/tree/distribution/pipeline-monitor';
import type { DistributionPlan } from '@/tree/distribution/types';

export const dynamic = 'force-dynamic';

// ─── Validation ─────────────────────────────────────────────────────────────

const VALID_PLAN_STATUSES = [
  'draft',
  'scheduled',
  'publishing',
  'published',
  'failed',
] as const satisfies readonly DistributionPlan['status'][];

const CreatePlanBody = z.object({
  workspaceId: z.string().trim().min(1).max(128),
  contentProjectId: z.string().trim().min(1).max(128),
  title: z.string().trim().min(1).max(200).optional(),
  platforms: z.array(z.enum(SHORT_FORM_VIDEO_CHANNELS)).max(3).optional(),
  scheduledAt: z.number().int().positive().optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
});

const ListPlansQuery = z.object({
  workspaceId: z.string().trim().min(1, 'workspaceId is required').max(128),
  status: z.enum(VALID_PLAN_STATUSES).optional(),
});

// ─── POST ───────────────────────────────────────────────────────────────────

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const raw = await request.json().catch(() => null);
  if (!raw) {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const parsed = CreatePlanBody.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Validation failed', details: parsed.error.flatten().fieldErrors },
      { status: 400 },
    );
  }

  const { workspaceId, contentProjectId, platforms, scheduledAt, metadata } = parsed.data;

  if (!(await verifyWorkspaceAccess(workspaceId, user.id))) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  try {
    const channels = (platforms ?? []).map((p) => ({
      channel: p,
      assetId: '',
      settings: metadata ?? {},
    }));

    const plan = await createDistributionPlan({
      workspaceId,
      projectId: contentProjectId,
      channels,
      scheduleAt: scheduledAt,
      status: 'draft',
    });

    return NextResponse.json({ plan }, { status: 201 });
  } catch (err) {
    logger.error('[api/distribution] POST failed', toError(err), { workspaceId });
    return NextResponse.json(
      { error: 'Failed to create distribution plan' },
      { status: 500 },
    );
  }
}

// ─── GET ────────────────────────────────────────────────────────────────────

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const queryParsed = ListPlansQuery.safeParse({
    workspaceId: searchParams.get('workspaceId') ?? '',
    status: searchParams.get('status') ?? undefined,
  });

  if (!queryParsed.success) {
    return NextResponse.json(
      { error: 'Invalid query parameters', details: queryParsed.error.flatten().fieldErrors },
      { status: 400 },
    );
  }

  const { workspaceId, status } = queryParsed.data;

  if (!(await verifyWorkspaceAccess(workspaceId, user.id))) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  try {
    const plans = await listDistributionPlans(workspaceId, status);
    return NextResponse.json({ plans });
  } catch (err) {
    logger.error('[api/distribution] GET failed', toError(err), { workspaceId });
    return NextResponse.json(
      { error: 'Failed to list distribution plans' },
      { status: 500 },
    );
  }
}
