/**
 * D1-backed auth and admin endpoint rate limiters.
 * @module forest/middleware/rate-limiter/endpoint-rate-limiters
 */

import { NextRequest, NextResponse } from 'next/server';
import { checkD1RateLimit } from '@/seed/security/d1-rate-limiter';

const MAX_BLOCKED_IP_CACHE_SIZE = 2_048;
/** Isolate-local L1 cache mapping rate-limited clientId -> resetAt (epoch seconds). */
const blockedIpUntilMap = new Map<string, number>();

export function clearBlockedRateLimitCacheForTests(): void {
  blockedIpUntilMap.clear();
}

function getCachedBlockedResetAt(clientId: string, nowSec: number): number | null {
  const resetAt = blockedIpUntilMap.get(clientId);
  if (resetAt === undefined) return null;
  if (resetAt <= nowSec) {
    blockedIpUntilMap.delete(clientId);
    return null;
  }
  return resetAt;
}

function cacheBlockedClient(clientId: string, resetAt: number, nowSec: number): void {
  if (resetAt <= nowSec) return;
  if (blockedIpUntilMap.has(clientId)) {
    blockedIpUntilMap.delete(clientId);
  } else if (blockedIpUntilMap.size >= MAX_BLOCKED_IP_CACHE_SIZE) {
    const oldestKey = blockedIpUntilMap.keys().next().value;
    if (oldestKey !== undefined) {
      blockedIpUntilMap.delete(oldestKey);
    }
  }
  blockedIpUntilMap.set(clientId, resetAt);
}

export function getClientIpIdentifier(request: Request): string {
  const cfConnectingIp = request.headers.get('cf-connecting-ip')?.trim();
  if (cfConnectingIp) {
    return `ip:${cfConnectingIp}`;
  }

  const forwardedFor = request.headers.get('x-forwarded-for');
  if (forwardedFor) {
    const ip = forwardedFor.split(',')[0].trim();
    if (ip) {
      return `ip:${ip}`;
    }
  }

  return 'ip:anonymous';
}

/**
 * Derive a rate-limit client identifier.
 * Never trusts raw unverified request headers such as x-api-key; only uses an
 * API key bucket when the caller explicitly passes a verified key identifier.
 */
export function getClientIdentifier(request: Request, verifiedKeyId?: string): string {
  const trimmedKeyId = verifiedKeyId?.trim();
  if (trimmedKeyId) {
    return `apikey:${trimmedKeyId}`;
  }

  return getClientIpIdentifier(request);
}

const AUTH_ENDPOINT_PATTERNS = [
  '/api/auth/login',
  '/api/auth/mfa/challenge',
  '/api/auth/admin-challenge',
  '/api/auth/sign-up/email',
];

function isAuthEndpoint(pathname: string): boolean {
  return AUTH_ENDPOINT_PATTERNS.some(
    (pattern) => pathname.startsWith(pattern) || pathname === pattern,
  );
}

export async function checkAuthRateLimit(
  request: NextRequest,
): Promise<NextResponse | null> {
  const url = request.nextUrl?.pathname ?? '';
  const pathname = url || new URL(request.url).pathname;

  if (!isAuthEndpoint(pathname)) {
    return null;
  }

  const clientId = `auth:${getClientIpIdentifier(request)}`;
  const nowSec = Math.floor(Date.now() / 1000);
  const cachedResetAt = getCachedBlockedResetAt(clientId, nowSec);
  if (cachedResetAt !== null) {
    return NextResponse.json(
      {
        error: 'Too Many Requests',
        message: 'Rate limit exceeded. Please try again later.',
        retryAfter: Math.max(1, cachedResetAt - nowSec),
      },
      { status: 429 },
    );
  }

  const result = await checkD1RateLimit(clientId, {
    maxRequests: 10,
    windowSeconds: 60,
  });

  if (!result.allowed) {
    const blockedNowSec = Math.floor(Date.now() / 1000);
    cacheBlockedClient(clientId, result.resetAt, blockedNowSec);
    return NextResponse.json(
      {
        error: 'Too Many Requests',
        message: 'Rate limit exceeded. Please try again later.',
        retryAfter: result.resetAt - blockedNowSec,
      },
      { status: 429 },
    );
  }

  return null;
}

export const ADMIN_RATE_LIMIT_CONFIG = {
  maxRequests: 100,
  windowSeconds: 60,
} as const;

function isAdminEndpoint(pathname: string): boolean {
  return pathname.startsWith('/dashboard/admin') || pathname.startsWith('/api/admin');
}

function resolveLang(request: NextRequest): 'vi' | 'en' {
  const acceptLanguage = request.headers.get('accept-language') ?? '';
  return acceptLanguage.toLowerCase().startsWith('vi') ? 'vi' : 'en';
}

export async function checkAdminRateLimit(
  request: NextRequest,
): Promise<NextResponse | null> {
  const url = request.nextUrl?.pathname ?? '';
  const pathname = url || new URL(request.url).pathname;

  if (!isAdminEndpoint(pathname)) {
    return null;
  }

  const clientId = `admin:${getClientIpIdentifier(request)}`;
  const nowSec = Math.floor(Date.now() / 1000);
  const cachedResetAt = getCachedBlockedResetAt(clientId, nowSec);
  if (cachedResetAt !== null) {
    const retryAfter = Math.max(1, cachedResetAt - nowSec);
    const lang = resolveLang(request);
    const message =
      lang === 'vi'
        ? 'Bạn đã gửi quá nhiều yêu cầu. Vui lòng thử lại sau.'
        : 'Rate limit exceeded. Please try again later.';

    return NextResponse.json(
      {
        error: 'Too Many Requests',
        message,
        retryAfter,
      },
      {
        status: 429,
        headers: {
          'Retry-After': String(retryAfter),
          'X-RateLimit-Limit': String(ADMIN_RATE_LIMIT_CONFIG.maxRequests),
          'X-RateLimit-Remaining': '0',
          'X-RateLimit-Reset': String(cachedResetAt),
        },
      },
    );
  }

  const result = await checkD1RateLimit(clientId, {
    maxRequests: ADMIN_RATE_LIMIT_CONFIG.maxRequests,
    windowSeconds: ADMIN_RATE_LIMIT_CONFIG.windowSeconds,
  });

  if (!result.allowed) {
    const blockedNowSec = Math.floor(Date.now() / 1000);
    cacheBlockedClient(clientId, result.resetAt, blockedNowSec);
    const retryAfter = result.resetAt - blockedNowSec;
    const lang = resolveLang(request);

    const message =
      lang === 'vi'
        ? 'Bạn đã gửi quá nhiều yêu cầu. Vui lòng thử lại sau.'
        : 'Rate limit exceeded. Please try again later.';

    return NextResponse.json(
      {
        error: 'Too Many Requests',
        message,
        retryAfter,
      },
      {
        status: 429,
        headers: {
          'Retry-After': String(retryAfter),
          'X-RateLimit-Limit': String(ADMIN_RATE_LIMIT_CONFIG.maxRequests),
          'X-RateLimit-Remaining': '0',
          'X-RateLimit-Reset': String(result.resetAt),
        },
      },
    );
  }

  return null;
}
