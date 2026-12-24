/**
 * Shared types, SSRF host-lock helpers, and per-user circuit-breaker keying
 * for the HeyGen v3 Video Agent (Hyperframes) domain module.
 *
 * Layer: tree/video/heygen-agent
 * @module tree/video/heygen-agent/heygen-agent-types
 */

import { fetchRejectRedirects } from '@/seed/security/fetch-reject-redirects';
import { assertSafePublicHttpsUrl } from '@/seed/security/public-url-ssrf-guard';

export const HEYGEN_API_ORIGIN = 'https://api.heygen.com';

export type HeyGenAgentErrorCode =
  | 'CIRCUIT_OPEN'
  | 'INVALID_API_KEY'
  | 'INVALID_ASSET_URL'
  | 'INVALID_PROMPT'
  | 'INVALID_VIDEO_ID'
  | 'VIDEO_AGENT_PLAN_UNSUPPORTED'
  | 'NO_PORTRAIT_LOOK'
  | 'HEYGEN_HTTP_ERROR'
  | 'HEYGEN_INVALID_RESPONSE'
  | 'HEYGEN_NETWORK_ERROR';

export interface HeyGenAgentError {
  readonly code: HeyGenAgentErrorCode;
  readonly message: string;
  readonly status?: number;
}

/**
 * Edge-safe FNV-1a 32-bit hash for deriving non-reversible circuit-breaker keys
 * when `userId` is omitted. Never exposes raw BYOK API keys in logs or memory keys.
 */
function fnv1aHex(input: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

/**
 * Builds an isolated per-user BYOK circuit-breaker keyRef: `byok:<userId|keyHash>`.
 */
export function resolveHeyGenBreakerKeyRef(apiKey: string, userId?: string): string {
  const normalizedUser = userId?.trim();
  if (normalizedUser) {
    return `byok:${normalizedUser}`;
  }
  return `byok:key_${fnv1aHex(apiKey.trim())}`;
}

/**
 * Enforces both public-HTTPS SSRF validation and strict `https://api.heygen.com` origin lock.
 */
export function assertHeyGenApiUrl(rawUrl: string): URL {
  const parsed = assertSafePublicHttpsUrl(rawUrl);
  if (parsed.origin !== HEYGEN_API_ORIGIN) {
    throw new Error(`SSRF_BLOCKED: HeyGen endpoint origin must be ${HEYGEN_API_ORIGIN}`);
  }
  return parsed;
}

/**
 * Only transient provider pressure (429) or server faults (5xx) may trip the circuit breaker.
 * Auth/plan/validation responses (401/402/403/404/422) never poison the breaker.
 */
export function shouldTripHeyGenBreaker(status: number): boolean {
  return status === 429 || status >= 500;
}

/**
 * Executes a redirect-rejecting fetch against a verified `https://api.heygen.com` URL.
 */
export async function fetchHeyGenApi(
  url: string,
  init: RequestInit,
  fetchImpl?: typeof fetch,
): Promise<Response> {
  const safeUrl = assertHeyGenApiUrl(url).toString();
  if (!fetchImpl) {
    return fetchRejectRedirects(safeUrl, init);
  }

  const response = await fetchImpl(safeUrl, {
    ...init,
    redirect: 'manual',
  });
  if (response.status >= 300 && response.status < 400) {
    await response.body?.cancel().catch(() => undefined);
    throw new Error(`HTTP redirect rejected: ${response.status}`);
  }
  return response;
}
