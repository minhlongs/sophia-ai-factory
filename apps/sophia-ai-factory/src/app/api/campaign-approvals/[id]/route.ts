/**
 * /api/campaign-approvals/[id] — CEO Campaign Approval Resolution API
 *
 * PATCH  — approve / reject / revoke / resume a campaign approval.
 *
 * Auth: session-based; only workspace owner/admin may resolve. The tenant is
 * the approval row's own tenant_id (verified against the caller's solo
 * workspace or organization ADMIN membership), never a client-supplied value.
 */

import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getCurrentUser } from '@/seed/auth/better-auth-session';
import { hasWorkspaceRole } from '@/seed/auth/workspace-access';
import { getD1 } from '@/seed/db/client';
import { getErrorMessage } from '@/seed/utils/to-error';
import { logger } from '@/seed/utils/logger-utility';
import {
  approveCampaignApprovalCAS,
  rejectCampaignApproval,
  revokeCampaignApproval,
} from '@/tree/affiliate/approval/campaign-approval-repo';
import { scheduleTenantDurableWorkflowTick } from '@/forest/inngest/native-runner';
import { sendApprovalContinuation } from '../continuation';
import {
  locateTenantApproval,
  resolveApprovalError,
  resumeContinuation,
} from './approval-resolution-helpers';

export const dynamic = 'force-dynamic';

const resolveSchema = z.object({
  action: z.enum(['approve', 'reject', 'revoke', 'resume']),
  reason: z.string().max(500).optional(),
});

type D1Handle = NonNullable<Awaited<ReturnType<typeof getD1>>>;
type ResolveAction = z.infer<typeof resolveSchema>['action'];

async function authorizeApprovalOperator(
  d1: D1Handle,
  userId: string,
  approvalId: string,
): Promise<{ ok: true; tenantId: string } | { ok: false; response: NextResponse }> {
  let located: { tenantId: string } | null;
  try {
    located = await locateTenantApproval(d1, userId, approvalId);
  } catch (err) {
    logger.error('[api/campaign-approvals] Tenant approval lookup failed', { userId, approvalId, error: getErrorMessage(err) });
    return { ok: false, response: NextResponse.json({ error: 'DATABASE_UNAVAILABLE', message: 'Workspace lookup failed' }, { status: 503 }) };
  }
  if (!located) {
    return { ok: false, response: NextResponse.json({ error: 'Approval not found' }, { status: 404 }) };
  }

  const { tenantId } = located;
  if (tenantId === userId) return { ok: true, tenantId };

  try {
    const isAdmin = await hasWorkspaceRole(tenantId, userId, 'ADMIN', d1);
    if (!isAdmin) {
      return { ok: false, response: NextResponse.json({ error: 'Only workspace owner or admin can resolve approvals' }, { status: 403 }) };
    }
    return { ok: true, tenantId };
  } catch (err) {
    logger.error('[api/campaign-approvals] Workspace role lookup failed', { userId, tenantId, approvalId, error: getErrorMessage(err) });
    return { ok: false, response: NextResponse.json({ error: 'DATABASE_UNAVAILABLE', message: 'Workspace role check failed' }, { status: 503 }) };
  }
}

async function executeApprovalAction(
  d1: D1Handle,
  params: { action: ResolveAction; tenantId: string; approvalId: string; operatorId: string; reason?: string },
): Promise<Response> {
  const { action, tenantId, approvalId, operatorId, reason } = params;

  if (action === 'reject') {
    const result = await rejectCampaignApproval(d1, { tenantId, approvalId, operatorId, reason });
    if (!result.ok) return resolveApprovalError(result.error.code, result.error.message);
    logger.info('[api/campaign-approvals] Approval rejected', { approvalId, tenantId });
    return NextResponse.json({ status: result.value.status, approvalId });
  }

  if (action === 'revoke') {
    const result = await revokeCampaignApproval(d1, { tenantId, approvalId, operatorId, reason });
    if (!result.ok) return resolveApprovalError(result.error.code, result.error.message);
    logger.info('[api/campaign-approvals] Approval revoked', { approvalId, tenantId });
    return NextResponse.json({ status: result.value.status, approvalId });
  }

  if (action === 'resume') {
    return resumeContinuation(d1, tenantId, approvalId);
  }

  const approved = await approveCampaignApprovalCAS(d1, { tenantId, approvalId, operatorId });
  if (!approved.ok) return resolveApprovalError(approved.error.code, approved.error.message);

  const sent = await sendApprovalContinuation(d1, tenantId, approved.value);
  if (!sent.ok) {
    logger.warn('[api/campaign-approvals] Approval granted but continuation not sent', { approvalId, tenantId, code: sent.code });
    return NextResponse.json(
      { status: approved.value.status, approvalId, continuation: 'not_sent', continuationCode: sent.code, details: sent.message },
      { status: 202 },
    );
  }

  scheduleTenantDurableWorkflowTick(d1, tenantId, { timeBudgetMs: 20_000 });
  logger.info('[api/campaign-approvals] Approval granted and continuation sent', { approvalId, tenantId });
  return NextResponse.json({ status: approved.value.status, approvalId, continuation: 'sent' });
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await request.json().catch(() => ({}));
    const parsed = resolveSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid request body', details: parsed.error.issues.map((e) => e.message) },
        { status: 400 },
      );
    }

    const d1 = await getD1();
    if (!d1) return NextResponse.json({ error: 'Database not available' }, { status: 503 });

    const { id } = await params;
    const auth = await authorizeApprovalOperator(d1, user.id, id);
    if (!auth.ok) return auth.response;

    return await executeApprovalAction(d1, {
      action: parsed.data.action,
      tenantId: auth.tenantId,
      approvalId: id,
      operatorId: user.id,
      reason: parsed.data.reason,
    });
  } catch (err) {
    return NextResponse.json({ error: 'internal_error', details: getErrorMessage(err) }, { status: 500 });
  }
}
