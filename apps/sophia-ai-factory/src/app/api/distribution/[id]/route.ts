/**
 * GET   /api/distribution/[id] — fetch single distribution plan
 * PATCH /api/distribution/[id] — update plan status
 */
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getCurrentUser } from '@/seed/auth/better-auth-session';
import { verifyWorkspaceAccess } from '@/seed/auth/workspace-access';
import { createServerClient } from '@/seed/db/client';
import { logger } from '@/seed/utils/logger-utility';
import { toError } from '@/seed/utils/to-error';
import {
  getDistributionPlan,
  updateDistributionPlanStatus,
  isValidPlanTransition,
} from '@/tree/distribution';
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

const PlanIdSchema = z.string().trim().min(1).max(128);

const PatchBody = z.object({
  status: z.enum(VALID_PLAN_STATUSES),
});

// ─── Helpers ────────────────────────────────────────────────────────────────

async function lookupWorkspaceId(planId: string): Promise<string | null> {
  const d1 = createServerClient();
  const row = await d1
    .prepare('SELECT workspace_id FROM distribution_plans WHERE id = ?')
    .bind(planId)
    .first<{ workspace_id: string }>();
  return row?.workspace_id ?? null;
}

// ─── GET ────────────────────────────────────────────────────────────────────

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const rawParams = await params;
  const idParsed = PlanIdSchema.safeParse(rawParams.id);
  if (!idParsed.success) {
    return NextResponse.json({ error: 'Invalid plan id' }, { status: 400 });
  }
  const id = idParsed.data;

  try {
    const workspaceId = await lookupWorkspaceId(id);
    if (!workspaceId) {
      return NextResponse.json({ error: 'Plan not found' }, { status: 404 });
    }
    if (!(await verifyWorkspaceAccess(workspaceId, user.id))) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const plan = await getDistributionPlan(id, workspaceId);
    return NextResponse.json({ plan });
  } catch (err) {
    const error = toError(err);
    if (error.message.includes('not found')) {
      return NextResponse.json({ error: 'Plan not found' }, { status: 404 });
    }
    logger.error('[api/distribution/[id]] GET failed', error, { planId: id });
    return NextResponse.json({ error: 'Failed to load distribution plan' }, { status: 500 });
  }
}

// ─── PATCH ──────────────────────────────────────────────────────────────────

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const raw = await request.json().catch(() => null);
  if (!raw) {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const parsed = PatchBody.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Validation failed', details: parsed.error.flatten().fieldErrors },
      { status: 400 },
    );
  }

  const rawParams = await params;
  const idParsed = PlanIdSchema.safeParse(rawParams.id);
  if (!idParsed.success) {
    return NextResponse.json({ error: 'Invalid plan id' }, { status: 400 });
  }
  const id = idParsed.data;

  try {
    const workspaceId = await lookupWorkspaceId(id);
    if (!workspaceId) {
      return NextResponse.json({ error: 'Plan not found' }, { status: 404 });
    }
    if (!(await verifyWorkspaceAccess(workspaceId, user.id))) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const existing = await getDistributionPlan(id, workspaceId);
    const newStatus = parsed.data.status;

    if (!isValidPlanTransition(existing.status, newStatus)) {
      return NextResponse.json(
        { error: `Invalid transition from ${existing.status} to ${newStatus}` },
        { status: 400 },
      );
    }

    const updated = await updateDistributionPlanStatus(id, newStatus, workspaceId);
    return NextResponse.json({ plan: updated });
  } catch (err) {
    logger.error('[api/distribution/[id]] PATCH failed', toError(err), { planId: id });
    return NextResponse.json(
      { error: 'Failed to update distribution plan' },
      { status: 500 },
    );
  }
}
