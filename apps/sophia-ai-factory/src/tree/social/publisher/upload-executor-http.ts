/**
 * Shared HTTP primitives, failure classification, and bounded retry helpers
 * for the social platform upload executor.
 * Layer: tree (domain reusable logic — imports seed only)
 * @module tree/social/publisher/upload-executor-http
 */

import type { SocialPlatform } from '@/seed/types/social-publisher-types';
import type { ProvenanceInput } from '@/seed/types/provenance';
import { classifyHttpStatus, FailureKind } from '@/seed/types/failure-kind';

export interface TransientRetryPolicy {
  /** Bounded retry count for transient 5xx responses (default: 2, capped at 3). */
  readonly maxTransientRetries?: number;
  /** Bounded retry count for 429 responses carrying an honor-able Retry-After (default: 1, capped at 2). */
  readonly maxRateLimitRetries?: number;
  /** Base backoff delay in ms for 5xx exponential backoff (default: 100). */
  readonly baseDelayMs?: number;
  /** Maximum Retry-After duration in ms we will sleep inline before failing closed (default: 5000). */
  readonly maxRetryAfterMs?: number;
  /** Injectable sleep implementation for deterministic tests. */
  readonly sleepImpl?: (ms: number) => Promise<void>;
}

export interface UploadExecutionInput {
  platform: SocialPlatform;
  accessToken: string;
  videoUrl: string;
  jobId: string;
  channelId: string;
  /** Optional tenant scope for cross-tenant circuit-breaker isolation and deduplication. */
  tenantId?: string;
  title: string;
  description: string;
  tags?: string[];
  totalSizeBytes?: number;
  durationSeconds?: number;
  containsSyntheticMedia?: boolean;
  tiktokPrivacyLevel?: 'PUBLIC_TO_EVERYONE' | 'MUTUAL_FOLLOW_FRIENDS' | 'SELF_ONLY';
  brandOrganicToggle?: boolean;
  brandContentToggle?: boolean;
  publishMode?: 'direct' | 'inbox_draft';
  grantedScopes?: readonly string[];
  provenance?: ProvenanceInput;
  retryPolicy?: TransientRetryPolicy;
  /** Injectable for tests; production uses the global fetch. */
  fetchImpl?: typeof fetch;
}

export interface UploadExecutionResult {
  platformPostId: string;
  publishedUrl: string;
}

/**
 * Thrown when a provider accepts a request but the response cannot yield a
 * real post id.
 */
export class ProviderResultUnverifiableError extends Error {
  constructor(
    public readonly platform: SocialPlatform,
    public readonly reason: string,
  ) {
    super(`PROVIDER_RESULT_UNVERIFIABLE: ${platform} upload could not yield a real post id (${reason}).`);
    this.name = 'ProviderResultUnverifiableError';
  }
}

/**
 * Thrown when tenant credentials or channel identifiers are missing/empty.
 * Fails closed BEFORE any network call or shared circuit-breaker mutation.
 */
export class MissingCredentialsError extends Error {
  public readonly failureKind = FailureKind.PROVIDER_AUTH_FAILURE;

  constructor(
    public readonly platform: SocialPlatform,
    public readonly reason: string,
  ) {
    super(`MISSING_CREDENTIALS:${platform}: ${reason}`);
    this.name = 'MissingCredentialsError';
  }
}

/**
 * Typed HTTP failure carrying classified FailureKind and parsed Retry-After.
 * Preserves the `HTTP_<status>` message contract.
 */
export class PlatformHttpError extends Error {
  public readonly failureKind: FailureKind;

  constructor(
    public readonly status: number,
    public readonly retryAfterMs?: number,
  ) {
    super(`HTTP_${status}`);
    this.name = 'PlatformHttpError';
    this.failureKind = classifyHttpStatus(status);
  }
}

/** Parses an HTTP Retry-After header (delta-seconds or HTTP-date) into ms. */
export function parseRetryAfterMs(headerValue: string | null, nowMs: number = Date.now()): number | undefined {
  if (!headerValue) return undefined;
  const trimmed = headerValue.trim();
  if (!trimmed) return undefined;

  if (/^\d+$/.test(trimmed)) {
    const seconds = Number.parseInt(trimmed, 10);
    return Number.isFinite(seconds) && seconds >= 0 ? seconds * 1000 : undefined;
  }

  const parsedDateMs = Date.parse(trimmed);
  if (Number.isNaN(parsedDateMs)) return undefined;
  return Math.max(0, parsedDateMs - nowMs);
}

function readRetryAfterHeader(res: Response): string | null {
  if (!res.headers || typeof res.headers.get !== 'function') return null;
  return res.headers.get('Retry-After') ?? res.headers.get('retry-after');
}

export function assertOkResponse(res: Response): void {
  if (res.ok) return;
  const retryAfterMs = parseRetryAfterMs(readRetryAfterHeader(res));
  throw new PlatformHttpError(res.status, retryAfterMs);
}

const defaultSleep = (ms: number): Promise<void> =>
  ms <= 0 ? Promise.resolve() : new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Executes an HTTP request with bounded retry semantics aligned to FailureKind:
 * - 401/403 (AUTH_FAILURE): 0 retries, immediate throw
 * - 429 (RATE_LIMIT): honors Retry-After up to maxRetryAfterMs (bounded)
 * - 5xx (SERVER_ERROR): bounded exponential backoff retry
 */
export async function fetchWithTransientRetry(
  requestFn: () => Promise<Response>,
  policy?: TransientRetryPolicy,
): Promise<Response> {
  const maxTransient = Math.min(3, Math.max(0, policy?.maxTransientRetries ?? 2));
  const maxRateLimit = Math.min(2, Math.max(0, policy?.maxRateLimitRetries ?? 1));
  const baseDelayMs = Math.max(0, policy?.baseDelayMs ?? 100);
  const maxRetryAfterMs = Math.max(0, policy?.maxRetryAfterMs ?? 5_000);
  const sleep = policy?.sleepImpl ?? defaultSleep;

  let transientAttempts = 0;
  let rateLimitAttempts = 0;

  while (true) {
    const res = await requestFn();
    if (res.ok) return res;

    const retryAfterMs = parseRetryAfterMs(readRetryAfterHeader(res));
    const httpErr = new PlatformHttpError(res.status, retryAfterMs);

    if (httpErr.failureKind === FailureKind.AUTH_FAILURE) {
      throw httpErr;
    }

    if (
      httpErr.failureKind === FailureKind.RATE_LIMIT &&
      rateLimitAttempts < maxRateLimit &&
      retryAfterMs !== undefined &&
      retryAfterMs <= maxRetryAfterMs
    ) {
      await res.body?.cancel?.().catch(() => {});
      rateLimitAttempts++;
      await sleep(retryAfterMs);
      continue;
    }

    if (httpErr.failureKind === FailureKind.SERVER_ERROR && transientAttempts < maxTransient) {
      await res.body?.cancel?.().catch(() => {});
      const backoffMs = baseDelayMs * Math.pow(2, transientAttempts);
      transientAttempts++;
      await sleep(backoffMs);
      continue;
    }

    throw httpErr;
  }
}

export async function postJson(
  url: string,
  body: unknown,
  headers: Record<string, string>,
  fetchImpl: typeof fetch,
  retryPolicy?: TransientRetryPolicy,
): Promise<unknown> {
  const res = await fetchWithTransientRetry(
    () =>
      fetchImpl(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json; charset=UTF-8', ...headers },
        body: JSON.stringify(body),
      }),
    retryPolicy,
  );
  return (await res.json()) as unknown;
}

export function readString(source: unknown, path: readonly string[]): string {
  let cursor: unknown = source;
  for (const key of path) {
    if (typeof cursor !== 'object' || cursor === null) return '';
    cursor = (cursor as Record<string, unknown>)[key];
  }
  return typeof cursor === 'string' && cursor.length > 0 ? cursor : '';
}

export async function postInstagramStep(
  endpoint: string,
  body: unknown,
  accessToken: string,
  fetchImpl: typeof fetch,
  missingError: string,
  retryPolicy?: TransientRetryPolicy,
): Promise<string> {
  const payload = await postJson(
    endpoint,
    body,
    { Authorization: `Bearer ${accessToken}` },
    fetchImpl,
    retryPolicy,
  );
  const id = readString(payload, ['id']);
  if (!id) throw new ProviderResultUnverifiableError('INSTAGRAM_REELS', missingError);
  return id;
}
