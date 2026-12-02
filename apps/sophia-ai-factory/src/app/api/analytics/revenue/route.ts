/**
 * GET /api/analytics/revenue
 *
 * Revenue snapshot — NOWPayments IPN + raas_licenses source.
 * Returns ARR, MRR, MRR growth %, per-tier breakdown, 30d trend.
 *
 * Query params:
 *   period  — '30d' | '90d' | '12m'  (default: '30d')
 *   org_id  — cross-tenant filter    (admin only)
 *
 * RBAC:
 *   Platform Admin — full platform-wide snapshot, optional org_id filter allowed
 *   Non-admin      — 403 (snapshot includes platform-wide prior-period & payment trend data)
 */

import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getCurrentUser } from '@/seed/auth/better-auth-session';
import { checkAdmin } from '@/land/analytics/rbac';
import { fetchRevenueSnapshot } from '@/land/analytics/queries/revenue-nowpayments';
import { logger } from '@/seed/utils/logger-utility';


// ── Zod schema ──────────────────────────────────────────────────────────────

const revenueQuerySchema = z.object({
  period: z.enum(['30d', '90d', '12m']).default('30d'),
  org_id: z.string().optional(),
});

// ── Route handler ───────────────────────────────────────────────────────────

export async function GET(request: NextRequest) {
  try {
    // Auth
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: 'Unauthorized - authentication required' },
        { status: 401 },
      );
    }

    // Validate query params
    const searchParams = request.nextUrl.searchParams;
    const validation = revenueQuerySchema.safeParse({
      period: searchParams.get('period') ?? undefined,
      org_id: searchParams.get('org_id') ?? undefined,
    });

    if (!validation.success) {
      return NextResponse.json(
        { error: 'Invalid query params', details: validation.error.flatten() },
        { status: 400 },
      );
    }

    const { period, org_id } = validation.data;

    // RBAC — platform-wide revenue snapshot (prior-period licenses & payment events) is admin-only
    const isAdmin = await checkAdmin(user.id);
    if (!isAdmin) {
      return NextResponse.json(
        { error: 'Access denied - platform admin role required for revenue analytics' },
        { status: 403 },
      );
    }

    logger.info('[Analytics Revenue] Querying snapshot', {
      userId: user.id,
      isAdmin,
      period,
      org_id,
    });

    // Fetch snapshot
    const snapshot = await fetchRevenueSnapshot(period, org_id);

    return NextResponse.json({
      ...snapshot,
      metadata: {
        queriedAt: new Date().toISOString(),
        period,
        isAdmin,
      },
    });

  } catch (error) {
    logger.error(
      '[Analytics Revenue] Critical error',
      error instanceof Error ? error : new Error(String(error)),
    );
    return NextResponse.json(
      { error: 'Failed to query revenue data' },
      { status: 500 },
    );
  }
}
