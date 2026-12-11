/**
 * Public Request Origin Validation & Fail-Closed Host Guard
 * Layer: seed
 *
 * Strictly validates incoming Host and X-Forwarded-Host headers against the
 * exact allowlist (technical workers.dev + Env ALLOWED_HOSTS + Active D1
 * Brand Domains). Unknown or spoofed hosts fail closed with HTTP 421.
 *
 * @module seed/domain/public-request-origin
 */

import { NextResponse } from 'next/server';
import {
  getDefaultPublicOrigin,
  getTechnicalRuntimeIdentity,
  isExplicitLocalPreviewRuntime,
} from './technical-identity';
import {
  getDynamicActiveHosts,
  getStaticAllowedHosts,
  isValidExactHostname,
  normalizeExactHostname,
} from './host-allowlist';
import type {
  DomainEnvLike,
  OriginResolutionSource,
  PublicRequestOrigin,
} from './types';

function isLocalDevHost(hostname: string): boolean {
  return hostname === 'localhost' || hostname === '127.0.0.1';
}

function parseRawHostHeader(raw: string | null): { hostname: string; port: string } | null {
  if (!raw) return null;
  const trimmed = raw.trim().toLowerCase();
  if (!trimmed || /[\s\r\n*@/,]/.test(trimmed)) return null;

  let hostname = trimmed;
  let port = '';
  const colonIdx = trimmed.indexOf(':');
  if (colonIdx !== -1) {
    port = trimmed.slice(colonIdx + 1);
    const portNum = Number(port);
    if (!/^[1-9]\d{0,4}$/.test(port) || portNum < 1 || portNum > 65535) return null;
    hostname = trimmed.slice(0, colonIdx);
  }

  const normalized = normalizeExactHostname(hostname);
  if (!normalized || !isValidExactHostname(normalized)) return null;
  return { hostname: normalized, port };
}

function classifyAllowedHost(
  hostname: string,
  env: DomainEnvLike,
): OriginResolutionSource | null {
  const identity = getTechnicalRuntimeIdentity(env);
  if (hostname === identity.technicalHostname) return 'technical';

  if (env.NODE_ENV !== 'production' && isLocalDevHost(hostname)) {
    return 'local-dev';
  }

  const staticAllowed = getStaticAllowedHosts(env);
  if (staticAllowed.has(hostname)) return 'env-allowlist';

  if (getDynamicActiveHosts().has(hostname)) return 'brand-registry';

  return null;
}

function extractValidatedHost(request: Request): { hostname: string; port: string } | null {
  const rawForwarded = request.headers.get('x-forwarded-host');
  const rawHost = request.headers.get('host');

  const parsedForwarded = rawForwarded !== null ? parseRawHostHeader(rawForwarded) : null;
  if (rawForwarded !== null && !parsedForwarded) return null;

  const parsedHost = rawHost !== null ? parseRawHostHeader(rawHost) : null;
  if (rawHost !== null && !parsedHost) return null;

  // Fail closed on Host vs X-Forwarded-Host mismatch to prevent CDN cache
  // poisoning and cross-tenant header spoofing even across allowlisted hosts.
  if (parsedForwarded && parsedHost && parsedForwarded.hostname !== parsedHost.hostname) {
    return null;
  }

  const effective = parsedHost ?? parsedForwarded;
  if (effective) return effective;

  try {
    return parseRawHostHeader(new URL(request.url).host);
  } catch {
    return null;
  }
}

function resolveOriginProtocolAndHost(
  request: Request,
  effective: { hostname: string; port: string },
  allowLocalLoopbackHttp: boolean,
): { protocol: 'https:' | 'http:'; hostWithPort: string } {
  const rawProto = request.headers.get('x-forwarded-proto')?.split(',')[0]?.trim().toLowerCase();
  const protocol: 'https:' | 'http:' = allowLocalLoopbackHttp
    ? (rawProto === 'https' ? 'https:' : 'http:')
    : 'https:';

  const isDefaultPort =
    (protocol === 'https:' && effective.port === '443') ||
    (protocol === 'http:' && effective.port === '80');
  const includePort = allowLocalLoopbackHttp && Boolean(effective.port) && !isDefaultPort;
  const hostWithPort = includePort ? `${effective.hostname}:${effective.port}` : effective.hostname;
  return { protocol, hostWithPort };
}

/**
 * Resolves and strictly validates the public origin of an incoming request.
 *
 * Security invariants:
 * - Rejects malformed, multi-value, or wildcard Host / X-Forwarded-Host headers.
 * - If X-Forwarded-Host is present, it MUST be a single exact allowlisted host;
 *   an untrusted X-Forwarded-Host fails closed even if Host is valid.
 * - Production always requires https: protocol (no plaintext downgrade).
 * - Never returns an unvalidated client-supplied host.
 */
export function resolvePublicRequestOrigin(
  request: Request,
  env: DomainEnvLike = process.env,
): PublicRequestOrigin | null {
  const effective = extractValidatedHost(request);
  if (!effective) return null;

  const source = classifyAllowedHost(effective.hostname, env);
  if (!source) return null;

  const isLocal = isLocalDevHost(effective.hostname);
  const isProd = env.NODE_ENV === 'production';
  const allowLocalLoopbackHttp = isLocal && (!isProd || isExplicitLocalPreviewRuntime(env));

  // Reject non-standard ports in production to prevent Host header port injection
  // (except explicitly opted-in local Wrangler preview on loopback hosts).
  if (isProd && !allowLocalLoopbackHttp && effective.port && effective.port !== '443') {
    return null;
  }

  const { protocol, hostWithPort } = resolveOriginProtocolAndHost(
    request,
    effective,
    allowLocalLoopbackHttp,
  );

  return {
    origin: `${protocol}//${hostWithPort}`,
    hostname: effective.hostname,
    protocol,
    source,
  };
}

/**
 * Fail-closed guard for middleware & API entrypoints.
 * Returns HTTP 421 Misdirected Request if the request's Host or
 * X-Forwarded-Host is not in the exact allowlist.
 */
export function enforceAllowedRequestHost(
  request: Request,
  env: DomainEnvLike = process.env,
): NextResponse | null {
  const resolved = resolvePublicRequestOrigin(request, env);
  if (resolved) return null;

  return NextResponse.json(
    {
      error: 'Host not allowed',
      code: 'HOST_NOT_ALLOWED',
    },
    {
      status: 421,
      headers: {
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    },
  );
}

/**
 * Returns the validated public origin for the current request, or falls back
 * to the Worker's configured default public origin (never an untrusted header).
 */
export function getSafeOriginFromRequest(
  request: Request | null | undefined,
  env: DomainEnvLike = process.env,
): string {
  if (request) {
    const resolved = resolvePublicRequestOrigin(request, env);
    if (resolved) return resolved.origin;
  }
  return getDefaultPublicOrigin(env);
}
