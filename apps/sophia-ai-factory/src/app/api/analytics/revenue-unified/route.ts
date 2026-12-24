/**
 * GET /api/analytics/revenue-unified
 *
 * Unified revenue by vertical (saas / crypto / product) aggregated by day.
 * Platform Admin only (returns platform-wide revenue across all tenants).
 *
 * Query params:
 *   period — '7d' | '30d' | '90d'  (default: '30d')
 *
 * Response: UnifiedRevenueSummary
 *
 * Cache-Control: private, max-age=300 (5 min)
 *
 * @module app/api/analytics/revenue-unified
 */

import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getCurrentUser } from '@/seed/auth/better-auth-session';
import { checkAdmin } from '@/land/analytics/rbac';
import { fetchUnifiedRevenue } from '@/land/analytics/queries/revenue-unified-query';
import { logger } from '@/seed/utils/logger-utility';


// ── Zod schema ────────────────────────────────────────────────────────────────

const querySchema = z.object({
  period: z.enum(['7d', '30d', '90d']).default('30d'),
});

const periodToDays: Record<'7d' | '30d' | '90d', 7 | 30 | 90> = {
  '7d': 7,
  '30d': 30,
  '90d': 90,
};

// ── Route handler ─────────────────────────────────────────────────────────────

export async function GET(request: NextRequest) {
  try {
    // Auth
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Validate query params
    const params = request.nextUrl.searchParams;
    const validation = querySchema.safeParse({
      period: params.get('period') ?? undefined,
    });

    if (!validation.success) {
      return NextResponse.json(
        { error: 'Invalid period', details: validation.error.flatten() },
        { status: 400 },
      );
    }

    // RBAC — platform-wide unified revenue across all tenants is admin-only
    const isAdmin = await checkAdmin(user.id);
    if (!isAdmin) {
      return NextResponse.json(
        { error: 'Forbidden — platform admin role required' },
        { status: 403 },
      );
    }

    const { period } = validation.data;
    const days = periodToDays[period];

    logger.info('[Revenue Unified] Fetching', { userId: user.id, period, days });

    const data = await fetchUnifiedRevenue(days);

    return NextResponse.json(data, {
      headers: { 'Cache-Control': 'private, max-age=300' },
    });
  } catch (err) {
    logger.error(
      '[Revenue Unified] Error',
      err instanceof Error ? err : new Error(String(err)),
    );
    return NextResponse.json({ error: 'Failed to fetch unified revenue' }, { status: 500 });
  }
}
