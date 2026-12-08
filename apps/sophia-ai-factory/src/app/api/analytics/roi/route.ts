/**
 * GET /api/analytics/roi
 *
 * Calculate ROI metrics for a specific license
 *
 * Query Params:
 * - licenseNonce - License nonce to calculate ROI for (required)
 * - valuePerCredit - Value per credit in USD (optional, default: 0.01)
 *
 * RBAC:
 * - User can only view ROI for licenses they own
 * - Admin can view any license ROI
 */

import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/seed/auth/better-auth-session';
import { resolveUserTier } from '@/seed/db/resolve-user-tier';
import { logger } from '@/seed/utils/logger-utility';
import { calculateRoiMetrics } from '@/land/analytics/roi-calculator';
import { verifyLicenseAccess, checkAdmin } from '@/land/analytics/rbac';
import { analyticsRoiQuerySchema } from '@/land/validation/services';

export const dynamic = 'force-dynamic';

const MAX_VALUE_PER_CREDIT_USD = 1000;

export async function GET(request: NextRequest) {
  try {
    // Step 1: Get authenticated user
    const user = await getCurrentUser();

    if (!user || !user.id?.trim()) {
      return NextResponse.json(
        { error: 'Unauthorized - authentication required' },
        { status: 401 }
      );
    }

    // Step 2: Parse query params with Zod schema
    const searchParams = request.nextUrl.searchParams;
    const rawNonce = searchParams.get('licenseNonce')?.trim() ?? '';
    const rawValuePerCredit = searchParams.get('valuePerCredit') ?? undefined;

    if (!rawNonce || rawNonce.length > 128) {
      return NextResponse.json(
        { error: 'Invalid query params' },
        { status: 400 }
      );
    }

    if (rawValuePerCredit !== undefined && !/^\d+(\.\d+)?$/.test(rawValuePerCredit.trim())) {
      return NextResponse.json(
        { error: 'Invalid valuePerCredit - must be a finite positive number' },
        { status: 400 }
      );
    }

    const validation = analyticsRoiQuerySchema.safeParse({
      licenseNonce: rawNonce,
      valuePerCredit: rawValuePerCredit,
    });

    if (!validation.success) {
      return NextResponse.json(
        { error: 'Invalid query params', details: validation.error.flatten() },
        { status: 400 }
      );
    }

    const { licenseNonce, valuePerCredit } = validation.data;

    // Validate valuePerCredit is finite and within safe bounds
    if (
      !Number.isFinite(valuePerCredit) ||
      valuePerCredit <= 0 ||
      valuePerCredit > MAX_VALUE_PER_CREDIT_USD
    ) {
      return NextResponse.json(
        { error: 'Invalid valuePerCredit - must be a finite positive number' },
        { status: 400 }
      );
    }

    // Step 3: RBAC - Verify user has access to this license
    const isAdmin = await checkAdmin(user.id);
    const access = await verifyLicenseAccess(user.id, licenseNonce, isAdmin);

    if (!access.allowed) {
      // Uniform 403 error prevents cross-tenant license nonce enumeration
      return NextResponse.json(
        { error: 'Access denied' },
        { status: 403 }
      );
    }

    const userTier = await resolveUserTier(user.id);

    logger.info('[Analytics ROI] Calculating ROI metrics', {
      userId: user.id,
      userTier,
      isAdmin,
      licenseNonce,
      valuePerCredit,
    });

    // Step 4: Calculate ROI metrics
    const metrics = await calculateRoiMetrics(licenseNonce, valuePerCredit);

    logger.info('[Analytics ROI] Calculation complete', {
      licenseNonce,
      roiPercent: metrics.roiPercent,
      paybackMonths: metrics.paybackMonths,
      projectedAnnual: metrics.projectedAnnual,
    });

    return NextResponse.json({
      licenseNonce,
      metrics,
      metadata: {
        valuePerCredit,
        calculatedAt: new Date().toISOString(),
      },
    });

  } catch (error) {
    logger.error('[Analytics ROI] Critical error', error instanceof Error ? error : new Error(String(error)));

    if (error instanceof Error && error.message === 'License not found') {
      return NextResponse.json(
        { error: 'License not found' },
        { status: 404 }
      );
    }

    return NextResponse.json(
      { error: 'Failed to calculate ROI metrics' },
      { status: 500 }
    );
  }
}
