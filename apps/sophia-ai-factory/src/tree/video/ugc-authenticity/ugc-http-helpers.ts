/**
 * Shared HTTP & Key-Hash Helpers for UGC Authenticity Providers
 *
 * Layer: tree (imports seed only)
 * @module tree/video/ugc-authenticity/ugc-http-helpers
 */

import { fetchRejectRedirects } from '@/seed/security/fetch-reject-redirects';
import { FailureKind } from '@/seed/types/failure-kind';

/** Fast FNV-1a 32-bit hex digest so raw BYOK keys never appear in cache or breaker keys. */
export function shortByokKeyHash(apiKey: string): string {
  let hash = 2166136261;
  for (let i = 0; i < apiKey.length; i += 1) {
    hash ^= apiKey.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

export function classifyProviderHttpStatus(status: number): FailureKind {
  if (status === 401 || status === 403) return FailureKind.AUTH_FAILURE;
  if (status === 429) return FailureKind.RATE_LIMIT;
  if (status >= 500) return FailureKind.SERVER_ERROR;
  return FailureKind.UNKNOWN;
}

export function classifyProviderThrowError(message: string): FailureKind {
  return /timeout|abort/i.test(message) ? FailureKind.TIMEOUT : FailureKind.NETWORK;
}

export async function fetchStrictNoRedirect(
  url: string,
  init: RequestInit,
  fetchImpl?: typeof fetch,
): Promise<Response> {
  if (!fetchImpl) return fetchRejectRedirects(url, init);
  const res = await fetchImpl(url, { ...init, redirect: 'manual' });
  if (res.status >= 300 && res.status < 400) {
    throw new Error(`HTTP redirect rejected: ${res.status}`);
  }
  return res;
}
