/**
 * Quota Status API request guard and license lookup helpers
 */

import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createServerClient } from '@/seed/db/client';
import { logger } from '@/seed/utils/logger-utility';
import { validateJwt } from '@/seed/security/jwt-validator';
import { requireOrgMembership } from '@/seed/db/org-membership';
import { checkRateLimit as checkApiRateLimit } from '@/seed/security/rate-limiter';
import type { Tier } from '@/seed/types';

const TenantIdSchema = z
  .string()
  .trim()
  .min(1)
  .max(128)
  .regex(/^[a-zA-Z0-9_-]+$/, 'Invalid tenantId format');

export interface AuthorizedQuotaContext {
  userId: string;
  tenantId: string;
  rateLimitRemaining: number;
  rateLimitResetAt: number;
}

export async function authorizeQuotaRequest(
  r: NextRequest,
  tenantId: string
): Promise<{ ok: true; context: AuthorizedQuotaContext } | { ok: false; response: NextResponse }> {
  const parsedTenantId = TenantIdSchema.safeParse(tenantId);
  if (!parsedTenantId.success) {
    return {
      ok: false,
      response: NextResponse.json({ message: 'Invalid tenantId' }, { status: 400 }),
    };
  }
  const safeTenantId = parsedTenantId.data;

  const authHeader = r.headers.get('authorization');
  const jwtResult = await validateJwt(authHeader);

  if (!jwtResult.valid) {
    logger.warn('[Quota API] JWT validation failed', {
      error: jwtResult.error,
      tenantId: safeTenantId,
    });
    return {
      ok: false,
      response: NextResponse.json({ message: 'Unauthorized' }, { status: 401 }),
    };
  }

  const userId = jwtResult.payload?.sub;
  if (!userId) {
    return {
      ok: false,
      response: NextResponse.json({ message: 'Invalid JWT payload' }, { status: 401 }),
    };
  }

  const membershipResult = await requireOrgMembership(userId);
  if (!membershipResult.authorized) {
    logger.warn('[Quota API] User not in any org', { userId, tenantId: safeTenantId });
    return {
      ok: false,
      response: NextResponse.json({ message: 'Forbidden' }, { status: 403 }),
    };
  }

  // Strict tenant isolation: caller's org membership must match requested tenantId.
  if (membershipResult.orgId !== safeTenantId) {
    logger.warn('[Quota API] Cross-tenant access attempt blocked (org mismatch)', {
      userId,
      requestedTenant: safeTenantId,
      callerOrgId: membershipResult.orgId,
    });
    return {
      ok: false,
      response: NextResponse.json({ message: 'Cross-tenant access denied' }, { status: 403 }),
    };
  }

  const agencyIdHeader = r.headers.get('x-raas-agency-id');
  if (agencyIdHeader && agencyIdHeader !== safeTenantId) {
    logger.warn('[Quota API] Cross-tenant access attempt blocked', {
      userId,
      requestedTenant: safeTenantId,
      agencyIdHeader,
    });
    return {
      ok: false,
      response: NextResponse.json({ message: 'Cross-tenant access denied' }, { status: 403 }),
    };
  }

  const rateLimitResult = await checkApiRateLimit(safeTenantId, 100);
  if (!rateLimitResult.allowed) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          message: 'Rate limit exceeded',
          retryAfter: rateLimitResult.retryAfter,
        },
        {
          status: 429,
          headers: {
            'X-RateLimit-Remaining': rateLimitResult.remaining.toString(),
            'X-RateLimit-Reset': new Date(rateLimitResult.resetAt).toISOString(),
          },
        }
      ),
    };
  }

  return {
    ok: true,
    context: {
      userId,
      tenantId: safeTenantId,
      rateLimitRemaining: rateLimitResult.remaining,
      rateLimitResetAt: rateLimitResult.resetAt,
    },
  };
}

export async function fetchActiveTenantLicense(
  tenantId: string
): Promise<{ nonce: string; tier: Tier; agency_id: string } | null> {
  const db = createServerClient();
  const { data: license, error: licenseError } = await db
    .from('raas_licenses')
    .select('nonce, tier, agency_id')
    .eq('agency_id', tenantId)
    .eq('status', 'active')
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (licenseError || !license) {
    return null;
  }

  return license as { nonce: string; tier: Tier; agency_id: string };
}
