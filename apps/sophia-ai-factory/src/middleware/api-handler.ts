import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import {
  checkRateLimit,
  getClientIdentifier,
  RATE_LIMITS,
  type RateLimitConfig,
} from '@/seed/security/rate-limiting-middleware';
import { getCurrentUserFromHeaders, AuthSystemError } from '@/seed/auth/better-auth-session';
import { resolveUserTier } from '@/seed/db/resolve-user-tier';
import { isPublicApiRoute } from '@/forest/middleware/auth-guard';
import { emitUsageEvent } from '@/tree/usage-metering';
import { logger } from '@/seed/utils/logger-utility';
import { track } from '@/tree/signals/track';
import { D1Events } from '@/forest/telemetry/d1-event-types';
import { tenantIsolationMiddleware } from '@/forest/middleware/tenant-isolation';
import { agyTenantIsolationMiddleware } from '@/forest/middleware/agy-tenant-isolation';

function authUnavailableResponse(
  request: NextRequest,
  startTime: number,
  usageErrorMessage: string,
): NextResponse {
  const response = NextResponse.json(
    {
      error: 'Service unavailable',
      detail: 'Authentication service temporarily unavailable. Please retry.',
      retryAfter: 30,
    },
    { status: 503 },
  );
  response.headers.set('X-Response-Time-Ms', String(Date.now() - startTime));
  emitUsageEvent(
    request,
    { status: 503, headers: response.headers },
    { tier: 'BASIC' },
  ).catch((error) => {
    logger.error(usageErrorMessage, error);
  });
  return response;
}

const PINNED_WEBHOOK_PREFIXES = [
  '/api/webhooks/nowpayments',
  '/api/webhooks/payos',
  '/api/webhooks/telegram',
] as const;

const PINNED_WEBHOOK_EXACT = new Set(['/api/payos/ipn', '/api/inngest']);

function isPinnedWebhookRoute(pathname: string): boolean {
  return PINNED_WEBHOOK_EXACT.has(pathname) || PINNED_WEBHOOK_PREFIXES.some((prefix) => pathname.startsWith(prefix));
}

function checkWebhookVersionPinning(request: NextRequest, pathname: string): NextResponse | null {
  if (!isPinnedWebhookRoute(pathname)) return null;
  const versionKey = request.headers.get('Cloudflare-Workers-Version-Key');
  if (versionKey && versionKey !== 'stable') {
    return new Response(
      JSON.stringify({ error: 'canary_window', message: 'Webhook pinned to stable version — retry shortly' }),
      { status: 503, headers: { 'Content-Type': 'application/json', 'Retry-After': '30' } },
    ) as unknown as NextResponse;
  }
  return null;
}

function isPublicWebhookPath(pathname: string): boolean {
  return (
    pathname.startsWith('/api/webhooks/') ||
    pathname.startsWith('/api/postback/') ||
    pathname === '/api/payos/ipn' ||
    pathname === '/api/inngest'
  );
}

function resolveRateLimitConfig(pathname: string): (typeof RATE_LIMITS)[keyof typeof RATE_LIMITS] {
  if (pathname.startsWith('/api/auth')) return RATE_LIMITS.auth;
  if (
    pathname.startsWith('/api/user/byok') ||
    pathname.startsWith('/api/setup-wizard') ||
    pathname.startsWith('/api/setup/')
  ) {
    // Dedicated BYOK & Setup Wizard bucket: isolated from /api/auth/* (10/min)
    // and /api/admin/* (50/min) so onboarding refreshes never starve login or
    // admin consoles, while capping IP-level provider probing below /api/* (100/min).
    return RATE_LIMITS.byok;
  }
  if (pathname.startsWith('/api/admin')) return RATE_LIMITS.admin;
  if (pathname.startsWith('/api/discovery')) return RATE_LIMITS.discovery;
  if (isPublicApiRoute(pathname) && isPublicWebhookPath(pathname)) return RATE_LIMITS.webhook;
  return RATE_LIMITS.api;
}

const MCP_BEARER_RATE_LIMIT: RateLimitConfig = {
  maxRequests: 1200,
  windowSeconds: 60,
  identifier: 'mcp_bearer',
};

const MCP_BEARER_IP_CEILING: RateLimitConfig = {
  maxRequests: 3000,
  windowSeconds: 60,
  identifier: 'mcp_bearer',
};

async function deriveMcpBearerRateLimitKey(token: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
  const hex = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
  return `mcp_key:${hex.slice(0, 16)}`;
}

function buildRateLimitResponse(
  request: NextRequest,
  pathname: string,
  identifier: string,
  rateLimitConfig: RateLimitConfig,
  reset: number,
  startTime: number,
): NextResponse {
  const retryAfter = Math.max(0, Math.ceil((reset - Date.now()) / 1000));
  const rateLimitResponse = new NextResponse(
    JSON.stringify({ error: 'Too many requests', retryAfter }),
    {
      status: 429,
      headers: {
        'Content-Type': 'application/json',
        'Retry-After': String(retryAfter),
        'X-RateLimit-Limit': String(rateLimitConfig.maxRequests),
        'X-RateLimit-Remaining': '0',
        'X-RateLimit-Reset': String(reset),
        'X-Response-Time-Ms': String(Date.now() - startTime),
      },
    },
  );
  track(D1Events.API_RATE_LIMIT_HIT, identifier, {
    path: pathname,
    identifier,
    limit_type: rateLimitConfig.identifier,
  });
  emitUsageEvent(request, { status: 429, headers: rateLimitResponse.headers }).catch((err) => {
    logger.error('[Proxy] Failed to emit 429 usage event', err);
  });
  return rateLimitResponse;
}

async function authenticateApiRequest(request: NextRequest, startTime: number): Promise<NextResponse | null> {
  try {
    const user = await getCurrentUserFromHeaders(request.headers);
    if (!user) {
      const unauthorizedResponse = NextResponse.json(
        { error: 'Unauthorized', detail: 'Authentication required' },
        { status: 401 },
      );
      unauthorizedResponse.headers.set('X-Response-Time-Ms', String(Date.now() - startTime));
      emitUsageEvent(request, { status: 401, headers: unauthorizedResponse.headers }, { tier: 'BASIC' }).catch((err) => {
        logger.error('[Proxy] Failed to emit auth failure usage event', err);
      });
      return unauthorizedResponse;
    }
    // Populate user id and role on request headers for downstream consumption
    request.headers.set('x-user-id', user.id);
    if (user.role) {
      request.headers.set('x-user-role', user.role);
    }
    const tier = await resolveUserTier(user.id);
    request.headers.set('x-user-tier', tier);
    return null;
  } catch (err) {
    if (err instanceof AuthSystemError) {
      return authUnavailableResponse(
        request,
        startTime,
        '[Proxy] Failed to emit auth system error usage event',
      );
    }
    logger.error('[Proxy] Auth guard unexpected error', err instanceof Error ? err : new Error(String(err)));
    return authUnavailableResponse(
      request,
      startTime,
      '[Proxy] Failed to emit unexpected auth error usage event',
    );
  }
}

async function enforceApiRateLimit(
  request: NextRequest,
  pathname: string,
  startTime: number,
): Promise<NextResponse | null> {
  if (pathname === '/api/mcp' && (request.method === 'GET' || request.method === 'DELETE')) {
    return null;
  }

  const clientIpIdentifier = getClientIdentifier(request);
  const isMcpOrZaiPath = pathname === '/api/mcp' || pathname.startsWith('/api/zai/');
  const authHeader = request.headers.get('authorization')?.trim() ?? '';
  const bearerToken = isMcpOrZaiPath ? /^Bearer\s+(\S+)$/i.exec(authHeader)?.[1] : undefined;

  if (bearerToken) {
    // Enforce a generous per-IP ceiling before allocating per-key buckets so forged
    // random Bearer tokens from a single IP cannot bypass rate limiting or flood D1.
    const ipCeilingResult = await checkRateLimit(clientIpIdentifier, MCP_BEARER_IP_CEILING);
    if (!ipCeilingResult.success) {
      return buildRateLimitResponse(request, pathname, clientIpIdentifier, MCP_BEARER_IP_CEILING, ipCeilingResult.reset, startTime);
    }
    const keyIdentifier = await deriveMcpBearerRateLimitKey(bearerToken);
    const keyResult = await checkRateLimit(keyIdentifier, MCP_BEARER_RATE_LIMIT);
    if (!keyResult.success) {
      return buildRateLimitResponse(request, pathname, keyIdentifier, MCP_BEARER_RATE_LIMIT, keyResult.reset, startTime);
    }
    return null;
  }

  const rateLimitConfig = resolveRateLimitConfig(pathname);
  const rateLimitResult = await checkRateLimit(clientIpIdentifier, rateLimitConfig);
  if (!rateLimitResult.success) {
    return buildRateLimitResponse(request, pathname, clientIpIdentifier, rateLimitConfig, rateLimitResult.reset, startTime);
  }
  return null;
}

// Returns a blocking response, or null to continue
export async function handleApiRoute(request: NextRequest, pathname: string, startTime: number): Promise<NextResponse | null> {
  // Strip any client-supplied session identity headers before authentication runs
  request.headers.delete('x-user-id');
  request.headers.delete('x-user-role');
  request.headers.delete('x-user-tier');

  const isolationResult =
    (await tenantIsolationMiddleware(request)) ??
    (await agyTenantIsolationMiddleware(request)) ??
    checkWebhookVersionPinning(request, pathname);
  if (isolationResult) return isolationResult;

  // Tier-aware tighter limits live inside individual routes via @/forest/middleware/rate-limit-wrapper.
  // The base IP-bucket here is the first line of defense for all `/api/*`; routes that incur LLM/video
  // cost (agent-chat, missions POST, campaigns/create, factory/url-to-revenue) layer additional
  // `withRateLimit` above this baseline to cap per-tenant per-tier abuse.
  const rateLimitBlocked = await enforceApiRateLimit(request, pathname, startTime);
  if (rateLimitBlocked) return rateLimitBlocked;

  // Better Auth guard — skip public API routes (health, webhooks, auth, etc.)
  if (!isPublicApiRoute(pathname)) {
    return authenticateApiRequest(request, startTime);
  }

  // Public route — still propagate tier for usage metering
  request.headers.set('x-user-tier', 'BASIC');
  return null;
}
