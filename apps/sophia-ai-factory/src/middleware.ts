import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { generateNonce } from '@/seed/security/nonce-utils';
import { CSP_NONCE_HEADER } from '@/seed/security/get-csp-nonce';
import { verifyCsrfToken, requiresCsrfCheck, csrfForbiddenResponse, CSRF_COOKIE_NAME } from '@/seed/security/csrf';
import { enforceVnGeoBlock } from '@/seed/security/geo-block-guard';
import { record as recordMetrics } from '@/seed/observability/telemetry/metrics';
import { shouldBypassStaticAsset } from './middleware/helpers';
import { handleCorsPrelight } from './middleware/cors';
import { handleApiPipeline } from './middleware/api-pipeline';
import { handleDashboardPipeline } from './middleware/dashboard-pipeline';
import { handlePublicPipeline } from './middleware/public-pipeline';
import { checkAuthRateLimit, checkAdminRateLimit } from '@/forest/middleware/rate-limiter';
import {
  resolveTenantFromHostname,
  injectTenantRoutingHeaders,
  extractHostname,
  isInternalOrCanonicalHostname,
} from '@/tree/custom-domains/hostname-resolver';
import {
  enforceAllowedRequestHost,
  isDynamicHostCacheFresh,
  resolvePublicRequestOrigin,
} from '@/seed/domain';
import { syncActiveBrandDomainsFromD1 } from '@/tree/brand-domains';
import { getD1 } from '@/seed/db/client';
import { createLogger } from '@/seed/utils/logger-utility';
import {
  enforcePilotFeatureDisabled,
  enforcePilotPageScopeRedirect,
  enforcePilotServerActionDisabled,
} from '@/seed/pilot/pilot-auth-guard';
import {
  applyErrorSecurityHeaders,
  handleLocaleRedirects,
  handleSignupTabRedirect,
  initializeWAEBinding,
} from './middleware/routing-helpers';

const logger = createLogger('middleware');

async function runPreRoutingGuards(
  request: NextRequest,
  pathname: string,
  pathLocale: string | undefined,
  origin: string | null,
): Promise<NextResponse | null> {
  // Fail-closed Host & X-Forwarded-Host allowlist check.
  // Refresh active brand domains from D1 whenever the TTL cache is stale or
  // the incoming host is not yet matched, so suspended/rolled-back domains
  // cannot remain accepted across stale cache windows.
  if (!isDynamicHostCacheFresh() || !resolvePublicRequestOrigin(request)) {
    await syncActiveBrandDomainsFromD1();
  }
  const hostBlocked = enforceAllowedRequestHost(request);
  if (hostBlocked) return hostBlocked;

  const geoBlocked = await enforceVnGeoBlock(request);
  if (geoBlocked) return geoBlocked;

  const pilotFeatureBlocked = enforcePilotFeatureDisabled(pathname);
  if (pilotFeatureBlocked) return pilotFeatureBlocked;

  const pilotServerActionBlocked = enforcePilotServerActionDisabled(
    pathname,
    request.headers.has('next-action'),
    process.env,
    request.method,
  );
  if (pilotServerActionBlocked) return pilotServerActionBlocked;

  if (shouldBypassStaticAsset(pathname, request.method, request.headers.has('next-action'))) {
    return NextResponse.next();
  }

  return (
    handleLocaleRedirects(request, pathname, pathLocale) ??
    handleSignupTabRedirect(request, pathname, pathLocale) ??
    enforcePilotPageScopeRedirect(request) ??
    (request.method === 'OPTIONS' ? handleCorsPrelight(origin) : null)
  );
}

async function resolveTenantHeaders(request: NextRequest, requestHeaders: Headers): Promise<void> {
  const host = extractHostname(request);
  let db: D1Database | null = null;
  if (!isInternalOrCanonicalHostname(host)) {
    try {
      db = await getD1();
    } catch {
      // Graceful fallback if DB binding unavailable at edge init
    }
  }
  const tenantContext = await resolveTenantFromHostname(db, host);
  injectTenantRoutingHeaders(requestHeaders, tenantContext);
}

async function proxyImpl(request: NextRequest): Promise<NextResponse> {
  const { pathname } = request.nextUrl;
  const origin = request.headers.get('origin');
  const startTime = Date.now();
  const pathLocale = pathname.split('/')[1];

  // Metrics wiring must never break request handling; failures are swallowed inside.
  await initializeWAEBinding();

  const guardResponse = await runPreRoutingGuards(request, pathname, pathLocale, origin);
  if (guardResponse) return guardResponse;

  const rateLimitResponse = (await checkAuthRateLimit(request)) ?? (await checkAdminRateLimit(request));
  if (rateLimitResponse) return rateLimitResponse;

  const nonce = generateNonce();
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set(CSP_NONCE_HEADER, nonce);
  // Authoritatively record the real HTTP method (overwriting any client-supplied value)
  requestHeaders.set('x-http-method', request.method.toUpperCase());

  await resolveTenantHeaders(request, requestHeaders);

  const isApiPath = pathname === '/api' || pathname.startsWith('/api/');
  const isServerAction = !isApiPath && request.headers.has('next-action');
  if (!isServerAction && requiresCsrfCheck(pathname, request.method) && !verifyCsrfToken(request)) {
    return csrfForbiddenResponse();
  }
  const needsCsrfSeed = request.method === 'GET' && !request.cookies.has(CSRF_COOKIE_NAME);

  const apiRes = await handleApiPipeline(request, pathname, pathLocale, startTime, requestHeaders, nonce, needsCsrfSeed);
  if (apiRes) return apiRes;

  const dashRes = await handleDashboardPipeline(request, pathLocale, requestHeaders, nonce, needsCsrfSeed);
  if (dashRes) return dashRes;

  if (pathname.startsWith('/auth/callback')) {
    return NextResponse.next({ request: { headers: requestHeaders } });
  }

  return handlePublicPipeline(request, origin, requestHeaders, nonce, needsCsrfSeed);
}

export async function proxy(request: NextRequest): Promise<NextResponse> {
  const startTime = Date.now();
  let isError = false;
  let status = 200;
  try {
    const response = await proxyImpl(request);
    status = response.status;
    isError = status >= 400;
    return response;
  } catch (err) {
    isError = true;
    logger.error('proxyImpl threw', err instanceof Error ? err : new Error(String(err)));
    return applyErrorSecurityHeaders(
      NextResponse.json({ error: 'Internal server error' }, { status: 500 })
    );
  } finally {
    const duration = Date.now() - startTime;
    recordMetrics(request.nextUrl.pathname, duration, isError, {
      method: request.method,
      status,
    });
  }
}

export const middleware = proxy;

export const config = {
  matcher: [
    '/api/((?!version$).*)',
    '/((?!_next/|auth/callback$|api/version$).*)',
  ],
  // This module contains a Node-only local D1 loader. It is guarded by a
  // Node runtime check and never invoked by the Edge middleware runtime.
  unstable_allowDynamic: ['/src/seed/db/client/loader.ts'],
};
