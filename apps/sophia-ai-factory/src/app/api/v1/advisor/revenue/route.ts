/**
 * GET /api/v1/advisor/revenue — Revenue Advisor aggregated data.
 * Auth: Better Auth session + ENTERPRISE+ tier gate.
 * Isolation: Platform-wide revenue is restricted to verified Platform Super Admins
 * (`user_profiles.role === 'admin'`). Non-admin callers receive only their
 * server-verified tenant's commission summary.
 */

import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/seed/auth/better-auth-session';
import { isUserAdminWithRole } from '@/seed/auth/is-user-admin';
import { resolveRequestWorkspace } from '@/seed/auth/workspace-access';
import { resolveUserTier } from '@/seed/db/resolve-user-tier';
import { canAccessRevenue } from '@/land/analytics/rbac';
import { fetchRevenueSnapshot } from '@/land/analytics/queries/revenue-nowpayments';
import { fetchUnifiedRevenue } from '@/land/analytics/queries/revenue-unified-query';
import { getD1 } from '@/seed/db/client';
import { logger } from '@/seed/utils/logger-utility';
import { getErrorMessage } from '@/seed/utils/to-error';
import type { Tier } from '@/seed/types';

export const dynamic = 'force-dynamic';

interface CommissionSummary {
  pending_usd: number;
  payable_usd: number;
  paid_usd: number;
  total_entries: number;
}

interface CommissionAggregateRow {
  status: string;
  net_cents: number;
  cnt: number;
}

async function getCommissionAggregate(tenantId?: string): Promise<CommissionSummary> {
  const db = await getD1();
  if (!db) throw new Error('D1 binding not available');

  const result = tenantId
    ? await db
        .prepare(
          `SELECT status,
                  SUM(commission_cents - withheld_cents) AS net_cents,
                  COUNT(*) AS cnt
           FROM commission_ledger
           WHERE tenant_id = ?
           GROUP BY status`,
        )
        .bind(tenantId)
        .all<CommissionAggregateRow>()
    : await db
        .prepare(
          `SELECT status,
                  SUM(commission_cents - withheld_cents) AS net_cents,
                  COUNT(*) AS cnt
           FROM commission_ledger
           GROUP BY status`,
        )
        .all<CommissionAggregateRow>();

  const rows = result.results ?? [];
  let pending = 0;
  let payable = 0;
  let paid = 0;
  let total = 0;
  for (const r of rows) {
    const usd = (r.net_cents ?? 0) / 100;
    total += r.cnt ?? 0;
    switch (r.status) {
      case 'pending': pending += usd; break;
      case 'payable': payable += usd; break;
      case 'paid': paid += usd; break;
    }
  }
  return { pending_usd: pending, payable_usd: payable, paid_usd: paid, total_entries: total };
}

export async function GET(request?: NextRequest): Promise<NextResponse> {
  let user: Awaited<ReturnType<typeof getCurrentUser>> | null = null;
  try {
    user = await getCurrentUser();
  } catch { /* unauth */ }
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  let tier: Tier = 'BASIC';
  let isPlatformAdmin = false;
  try {
    const [resolvedTier, adminCheck] = await Promise.all([
      resolveUserTier(user.id),
      isUserAdminWithRole(user),
    ]);
    tier = resolvedTier;
    isPlatformAdmin = adminCheck.isAdmin;
  } catch (err) {
    logger.error('[API] Failed to resolve tier/admin', { error: getErrorMessage(err) });
  }

  if (!canAccessRevenue(tier, isPlatformAdmin)) {
    return NextResponse.json({ error: 'Upgrade to ENTERPRISE to access Revenue Advisor' }, { status: 403 });
  }

  try {
    if (isPlatformAdmin) {
      const [snapshot, unified, commissions] = await Promise.all([
        fetchRevenueSnapshot('30d'),
        fetchUnifiedRevenue(30),
        getCommissionAggregate(),
      ]);

      const totalCustomers = snapshot.byTier.reduce((s, r) => s + r.customers, 0);

      return NextResponse.json({
        scope: 'platform',
        snapshot,
        unified,
        commissions,
        totalCustomers,
      });
    }

    const workspace = await resolveRequestWorkspace({
      userId: user.id,
      headers: request?.headers,
      cookies: request?.cookies,
      isMutation: true,
    });

    if (!workspace.ok) {
      return NextResponse.json(
        { error: workspace.error, code: workspace.code },
        { status: workspace.status },
      );
    }

    const ALLOWED_FINANCIAL_ROLES = new Set(['owner', 'admin', 'billing_manager']);
    if (!workspace.isSolo && !ALLOWED_FINANCIAL_ROLES.has(workspace.role.trim().toLowerCase())) {
      return NextResponse.json(
        { error: 'Financial analytics require owner, admin, or billing_manager workspace role' },
        { status: 403 },
      );
    }

    const commissions = await getCommissionAggregate(workspace.workspaceId);

    return NextResponse.json({
      scope: 'tenant',
      tenantId: workspace.workspaceId,
      snapshot: null,
      unified: null,
      commissions,
      totalCustomers: 0,
    });
  } catch (err) {
    logger.error('[API] GET /advisor/revenue failed', { error: getErrorMessage(err) });
    return NextResponse.json({ error: 'Internal error' }, { status: 500 });
  }
}
