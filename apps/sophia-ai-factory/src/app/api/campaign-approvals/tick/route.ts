/**
 * POST /api/campaign-approvals/tick
 *
 * Authenticated pure-customer durable workflow tick endpoint.
 * Advances due Cloudflare-Native D1 workflows (`opc_durable_workflows`) for a
 * workspace the authenticated caller owns or belongs to.
 *
 * Auth: `getCurrentUser()` + `verifyWorkspaceAccess(workspaceId, user.id)`.
 * NEVER requires `user.role === 'admin'`, so any standalone `role = 'user'`
 * customer drives their own render pipeline with zero platform Inngest Cloud quota.
 */

import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getCurrentUser } from '@/seed/auth/better-auth-session';
import { verifyWorkspaceAccess } from '@/seed/auth/workspace';
import { getD1 } from '@/seed/db/client';
import { logger } from '@/seed/utils/logger-utility';
import { getErrorMessage } from '@/seed/utils/to-error';
import { advanceTenantDurableWorkflows } from '@/forest/inngest/native-runner';

export const dynamic = 'force-dynamic';

const TickBodySchema = z.object({
  workspaceId: z.string().trim().min(1).max(128).optional(),
  limit: z.number().int().min(1).max(10).optional(),
});

export async function POST(request: NextRequest): Promise<Response> {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const rawBody = await request.json().catch(() => ({}));
    const parsed = TickBodySchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid request body', details: parsed.error.issues.map((i) => i.message) },
        { status: 400 },
      );
    }

    const workspaceId = parsed.data.workspaceId || user.id;
    const hasAccess =
      workspaceId === user.id || (await verifyWorkspaceAccess(workspaceId, user.id));
    if (!hasAccess) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const d1 = await getD1();
    if (!d1) {
      return NextResponse.json({ error: 'Database not available' }, { status: 503 });
    }

    const summary = await advanceTenantDurableWorkflows(d1, workspaceId, {
      limit: parsed.data.limit ?? 5,
      timeBudgetMs: 20_000,
    });

    logger.info('[api/campaign-approvals/tick] Advanced tenant durable workflows', {
      userId: user.id,
      workspaceId,
      processed: summary.processed,
      completed: summary.completed,
      sleeping: summary.sleeping,
      failed: summary.failed,
    });

    return NextResponse.json({
      ok: true,
      workspaceId,
      ...summary,
    });
  } catch (err) {
    logger.error('[api/campaign-approvals/tick] Tick failed', {
      error: getErrorMessage(err),
    });
    return NextResponse.json(
      { error: 'tick_failed', details: getErrorMessage(err) },
      { status: 500 },
    );
  }
}
