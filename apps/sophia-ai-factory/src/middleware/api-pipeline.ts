import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { validateCronRequest } from '@/seed/security/csrf';
import { isSensitiveApiRoute } from './sensitive-routes';
import { requireAuth } from './auth';
import { enforceMfaGate } from './mfa';
import { withAuth, isPublicApiRoute } from '@/forest/middleware/auth-guard';
import { getSizeLimit, rejectOversizedRequest } from './request-size-limit';
import { handleApiRoute } from './api-handler';
import { emitUsageEvent } from '@/tree/usage-metering';
import { logger } from '@/seed/utils/logger-utility';
import { applySecurityHeaders } from './middleware-shared-config';

const IDENTITY_HEADERS = ['x-user-id', 'x-user-role', 'x-user-tier'] as const;
const TENANT_ISOLATION_HEADERS = ['x-agency-id', 'x-agency-slug', 'x-tenant-isolation-status'] as const;

function emitUsageEventSafe(
  request: NextRequest,
  response: NextResponse,
  tier: string,
  errorMessage: string,
): void {
  emitUsageEvent(request, { status: response.status, headers: response.headers }, { tier }).catch((err) => {
    logger.error(errorMessage, err);
  });
}

function propagateSessionAndTenantHeaders(
  request: NextRequest,
  requestHeaders: Headers,
): { userId: string | null; userTier: string } {
  const userId = request.headers.get('x-user-id');
  const userTier = request.headers.get('x-user-tier') || 'BASIC';
  if (userId) {
    requestHeaders.set('x-user-id', userId);
  } else {
    requestHeaders.delete('x-user-id');
  }

  const userRole = request.headers.get('x-user-role');
  if (userRole) {
    requestHeaders.set('x-user-role', userRole);
  } else {
    requestHeaders.delete('x-user-role');
  }

  requestHeaders.set('x-user-tier', userTier);

  for (const header of TENANT_ISOLATION_HEADERS) {
    const value = request.headers.get(header);
    if (value) requestHeaders.set(header, value);
  }

  return { userId, userTier };
}

async function enforceSensitiveMfaGate(
  request: NextRequest,
  pathname: string,
  pathLocale: string | undefined,
): Promise<NextResponse | null> {
  if (isPublicApiRoute(pathname) || !isSensitiveApiRoute(pathname)) return null;
  const authResult = await requireAuth(request, pathLocale ?? 'vi');
  if (authResult instanceof NextResponse) {
    emitUsageEventSafe(
      request,
      authResult,
      request.headers.get('x-user-tier') || 'BASIC',
      '[Proxy] Failed to emit MFA auth failure usage event',
    );
    return authResult;
  }
  const mfaResponse = await enforceMfaGate(authResult.session.session.id, pathname, request);
  if (mfaResponse) {
    emitUsageEventSafe(
      request,
      mfaResponse,
      request.headers.get('x-user-tier') || 'BASIC',
      '[Proxy] Failed to emit MFA gate failure usage event',
    );
    return mfaResponse;
  }
  return null;
}

export async function handleApiPipeline(
  request: NextRequest,
  pathname: string,
  pathLocale: string | undefined,
  startTime: number,
  requestHeaders: Headers,
  nonce: string,
  needsCsrfSeed: boolean,
): Promise<NextResponse | null> {
  if (!pathname.startsWith('/api')) return null;

  // Sanitize client-supplied session identity headers before any telemetry or auth check runs
  for (const header of IDENTITY_HEADERS) {
    request.headers.delete(header);
    requestHeaders.delete(header);
  }

  // Cron secret validation
  if (pathname.startsWith('/api/cron') && !validateCronRequest(request)) {
    return NextResponse.json(
      { error: 'Cron authentication failed', detail: 'Invalid or missing cron secret' },
      { status: 403 },
    );
  }

  // Request size limit
  const sizeRejected = rejectOversizedRequest(request, getSizeLimit(pathname));
  if (sizeRejected) {
    emitUsageEventSafe(
      request,
      sizeRejected,
      request.headers.get('x-user-tier') || 'BASIC',
      '[Proxy] Failed to emit size limit usage event',
    );
    return sizeRejected;
  }

  // Rate limiting, auth guard, tenant isolation, webhook pinning
  const blocked = await handleApiRoute(request, pathname, startTime);
  if (blocked) return blocked;

  // Propagate authenticated user session and tier to requestHeaders for downstream routes,
  // explicitly stripping spoofed inbound headers when unauthenticated or role-less.
  const { userId, userTier } = propagateSessionAndTenantHeaders(request, requestHeaders);

  // Auth guard for protected API routes: avoid redundant session lookup if already verified by handleApiRoute
  if (!isPublicApiRoute(pathname) && !userId) {
    const authResponse = await withAuth(request);
    if (authResponse) {
      emitUsageEventSafe(request, authResponse, userTier, '[Proxy] Failed to emit auth failure usage event');
      return authResponse;
    }
  }

  // MFA gate for sensitive API routes
  const mfaBlocked = await enforceSensitiveMfaGate(request, pathname, pathLocale);
  if (mfaBlocked) return mfaBlocked;

  // Build API response with usage headers
  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set('X-Response-Time-Ms', String(Date.now() - startTime));
  emitUsageEventSafe(request, response, userTier, '[Proxy] Failed to emit success usage event');

  applySecurityHeaders(response, nonce, needsCsrfSeed);
  return response;
}
