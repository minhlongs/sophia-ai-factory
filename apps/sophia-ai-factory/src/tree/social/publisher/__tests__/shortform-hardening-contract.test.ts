/**
 * Phase 2 Short-Form Video Distribution Hardening — Contract & Regression Tests
 *
 * Exercises REAL circuit-breaker state transitions (CLOSED -> OPEN -> HALF_OPEN),
 * AUTH_FAILURE immediate open, cross-tenant isolation, 429 Retry-After backoff,
 * 5xx bounded retry, fail-closed credentials, concurrent in-flight deduplication,
 * pacing duplicate guard, and adapter input validation across:
 *   - YouTube Shorts
 *   - TikTok v2
 *   - Instagram Reels
 *
 * @module tree/social/publisher/__tests__/shortform-hardening-contract
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  executePlatformUpload,
  MissingCredentialsError,
  PlatformHttpError,
  type UploadExecutionInput,
} from '../upload-executor';
import { parseRetryAfterMs } from '../upload-executor-http';
import {
  buildInstagramContainerInit,
  buildInstagramPublishRequest,
  buildTikTokStatusPollingRequest,
  buildYouTubeInitRequest,
} from '../platform-adapters';
import { buildPublishIdempotencyKey } from '../publish-idempotency';
import { evaluateChannelPacing } from '../pacing-engine';
import { fetchTikTokCreatorInfo, CreatorInfoUnavailableError } from '../tiktok-creator-info';
import {
  getState,
  reset,
  shouldAllowRequest,
  __testSetEntry,
} from '@/seed/security/circuit-breaker';
import { CircuitState, FailureKind } from '@/seed/types/failure-kind';

vi.mock('@/seed/db/client', () => ({ getD1: vi.fn().mockResolvedValue(null) }));
vi.mock('@/seed/utils/logger-utility', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));

function makeResponse(
  body: unknown,
  opts: { ok?: boolean; status?: number; headers?: Record<string, string> } = {},
): Response {
  const headers = new Headers(opts.headers);
  return {
    ok: opts.ok ?? true,
    status: opts.status ?? 200,
    headers,
    json: async () => body,
    text: async () => JSON.stringify(body),
  } as unknown as Response;
}

const zeroSleep = vi.fn(async (_ms: number) => {});

const baseInput: UploadExecutionInput = {
  platform: 'YOUTUBE_SHORTS',
  accessToken: 'tok_valid_123',
  videoUrl: 'https://cdn.example.test/shorts/video-1.mp4',
  jobId: 'job_contract_1',
  channelId: 'chan_yt_1',
  tenantId: 'tenant_alpha',
  title: 'Affiliate Short #Shorts',
  description: 'Contract test description',
  totalSizeBytes: 5 * 1024 * 1024,
  retryPolicy: { sleepImpl: zeroSleep, baseDelayMs: 100, maxTransientRetries: 2, maxRateLimitRetries: 1 },
};

describe('Short-Form Adapter Circuit-Breaker & Failure Taxonomy Hardening', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    reset('social_upload:YOUTUBE_SHORTS');
    reset('social_upload:YOUTUBE_SHORTS', 'tenant_alpha');
    reset('social_upload:YOUTUBE_SHORTS', 'tenant_beta');
    reset('social_upload:TIKTOK_V2');
    reset('social_upload:TIKTOK_V2', 'tenant_alpha');
    reset('social_upload:TIKTOK_V2', 'tenant_beta');
    reset('social_upload:INSTAGRAM_REELS');
    reset('social_upload:INSTAGRAM_REELS', 'tenant_alpha');
    reset('social_upload:INSTAGRAM_REELS', 'tenant_beta');
    reset('tiktok');
    reset('tiktok', 'tenant_alpha');
    reset('tiktok', 'tenant_beta');
  });

  describe('AUTH_FAILURE immediate open & cross-tenant isolation', () => {
    it('immediately opens tenant breaker on YouTube 401 with 0 retries while keeping other tenants open', async () => {
      const fetchAlpha = vi.fn().mockResolvedValue(makeResponse({}, { ok: false, status: 401 }));

      await expect(
        executePlatformUpload({ ...baseInput, tenantId: 'tenant_alpha', fetchImpl: fetchAlpha as unknown as typeof fetch }),
      ).rejects.toSatisfy((err: unknown) => err instanceof PlatformHttpError && err.failureKind === FailureKind.AUTH_FAILURE);

      // 0 retries on 401
      expect(fetchAlpha).toHaveBeenCalledTimes(1);
      expect(getState('social_upload:YOUTUBE_SHORTS', 'tenant_alpha').state).toBe(CircuitState.OPEN);
      expect(shouldAllowRequest('social_upload:YOUTUBE_SHORTS', 'tenant_alpha')).toBe(false);

      // Second call for tenant_alpha is blocked before touching network
      await expect(
        executePlatformUpload({ ...baseInput, tenantId: 'tenant_alpha', fetchImpl: fetchAlpha as unknown as typeof fetch }),
      ).rejects.toThrow('CIRCUIT_OPEN:YOUTUBE_SHORTS:tenant_alpha');
      expect(fetchAlpha).toHaveBeenCalledTimes(1);

      // Tenant Beta on the exact same platform is unaffected!
      const fetchBeta = vi
        .fn()
        .mockResolvedValueOnce(makeResponse({}, { headers: { Location: 'https://upload.googleapis.test/sess-beta' } }))
        .mockResolvedValueOnce(makeResponse({ id: 'yt_beta_ok' }));

      const betaResult = await executePlatformUpload({
        ...baseInput,
        tenantId: 'tenant_beta',
        channelId: 'chan_yt_beta',
        fetchImpl: fetchBeta as unknown as typeof fetch,
      });
      expect(betaResult.platformPostId).toBe('yt_beta_ok');
      expect(getState('social_upload:YOUTUBE_SHORTS').state).toBe(CircuitState.CLOSED);
    });

    it('immediately opens tenant breaker on Instagram Reels 403 without affecting other tenants', async () => {
      const fetchAlpha = vi.fn().mockResolvedValue(makeResponse({}, { ok: false, status: 403 }));

      await expect(
        executePlatformUpload({
          ...baseInput,
          platform: 'INSTAGRAM_REELS',
          channelId: 'ig_alpha',
          tenantId: 'tenant_alpha',
          fetchImpl: fetchAlpha as unknown as typeof fetch,
        }),
      ).rejects.toSatisfy((err: unknown) => err instanceof PlatformHttpError && err.failureKind === FailureKind.AUTH_FAILURE);

      expect(fetchAlpha).toHaveBeenCalledTimes(1);
      expect(getState('social_upload:INSTAGRAM_REELS', 'tenant_alpha').state).toBe(CircuitState.OPEN);
      expect(shouldAllowRequest('social_upload:INSTAGRAM_REELS', 'tenant_beta')).toBe(true);
    });

    it('immediately opens tenant breaker on TikTok v2 creator_info 401 without poisoning tenant_beta', async () => {
      const fetchAlpha = vi.fn().mockResolvedValue(makeResponse({}, { ok: false, status: 401 }));

      await expect(
        executePlatformUpload({
          ...baseInput,
          platform: 'TIKTOK_V2',
          channelId: 'tt_alpha',
          tenantId: 'tenant_alpha',
          fetchImpl: fetchAlpha as unknown as typeof fetch,
        }),
      ).rejects.toThrow(CreatorInfoUnavailableError);

      expect(getState('tiktok', 'tenant_alpha').state).toBe(CircuitState.OPEN);
      expect(getState('social_upload:TIKTOK_V2', 'tenant_alpha').state).toBe(CircuitState.OPEN);
      expect(shouldAllowRequest('tiktok', 'tenant_beta')).toBe(true);
      expect(shouldAllowRequest('social_upload:TIKTOK_V2', 'tenant_beta')).toBe(true);
    });
  });

  describe('Circuit breaker OPEN -> HALF_OPEN recovery and probe failure re-open', () => {
    it('allows a single HALF_OPEN probe after cooldown and closes circuit on success', async () => {
      __testSetEntry('social_upload:INSTAGRAM_REELS', undefined, {
        state: CircuitState.OPEN,
        failureCount: 5,
        cooldownUntil: Date.now() - 1000,
      });

      const fetchImpl = vi
        .fn()
        .mockResolvedValueOnce(makeResponse({ id: 'ig_container_1' }))
        .mockResolvedValueOnce(makeResponse({ id: 'ig_reel_recovered' }));

      const res = await executePlatformUpload({
        ...baseInput,
        platform: 'INSTAGRAM_REELS',
        channelId: 'ig_acct_1',
        fetchImpl: fetchImpl as unknown as typeof fetch,
      });

      expect(res.platformPostId).toBe('ig_reel_recovered');
      expect(getState('social_upload:INSTAGRAM_REELS').state).toBe(CircuitState.CLOSED);
      expect(getState('social_upload:INSTAGRAM_REELS').failureCount).toBe(0);
    });

    it('re-opens circuit immediately when HALF_OPEN probe fails', async () => {
      __testSetEntry('social_upload:YOUTUBE_SHORTS', undefined, {
        state: CircuitState.OPEN,
        failureCount: 5,
        cooldownUntil: Date.now() - 1000,
      });

      const fetchImpl = vi.fn().mockResolvedValue(makeResponse({}, { ok: false, status: 503 }));

      await expect(
        executePlatformUpload({
          ...baseInput,
          retryPolicy: { sleepImpl: zeroSleep, maxTransientRetries: 0 },
          fetchImpl: fetchImpl as unknown as typeof fetch,
        }),
      ).rejects.toThrow('HTTP_503');

      expect(getState('social_upload:YOUTUBE_SHORTS').state).toBe(CircuitState.OPEN);
      expect(shouldAllowRequest('social_upload:YOUTUBE_SHORTS')).toBe(false);
    });
  });

  describe('429 Retry-After handling & bounded 5xx retries', () => {
    it('parses numeric and HTTP-date Retry-After headers', () => {
      expect(parseRetryAfterMs('3')).toBe(3000);
      expect(parseRetryAfterMs('0')).toBe(0);
      const now = Date.UTC(2026, 11, 8, 12, 0, 0);
      expect(parseRetryAfterMs('Tue, 08 Dec 2026 12:00:05 GMT', now)).toBe(5000);
      expect(parseRetryAfterMs('invalid-header')).toBeUndefined();
      expect(parseRetryAfterMs(null)).toBeUndefined();
    });

    it('honors bounded 429 Retry-After and succeeds on retry', async () => {
      const fetchImpl = vi
        .fn()
        .mockResolvedValueOnce(makeResponse({}, { ok: false, status: 429, headers: { 'Retry-After': '2' } }))
        .mockResolvedValueOnce(makeResponse({ id: 'ig_c1' }))
        .mockResolvedValueOnce(makeResponse({ id: 'ig_media_ok' }));

      const res = await executePlatformUpload({
        ...baseInput,
        platform: 'INSTAGRAM_REELS',
        channelId: 'ig_rate_1',
        fetchImpl: fetchImpl as unknown as typeof fetch,
      });

      expect(res.platformPostId).toBe('ig_media_ok');
      expect(zeroSleep).toHaveBeenCalledWith(2000);
      expect(fetchImpl).toHaveBeenCalledTimes(3);
    });

    it('fails immediately without sleeping when 429 Retry-After exceeds maxRetryAfterMs', async () => {
      const fetchImpl = vi
        .fn()
        .mockResolvedValue(makeResponse({}, { ok: false, status: 429, headers: { 'Retry-After': '120' } }));

      await expect(
        executePlatformUpload({
          ...baseInput,
          platform: 'INSTAGRAM_REELS',
          channelId: 'ig_rate_2',
          fetchImpl: fetchImpl as unknown as typeof fetch,
        }),
      ).rejects.toSatisfy(
        (err: unknown) =>
          err instanceof PlatformHttpError &&
          err.failureKind === FailureKind.RATE_LIMIT &&
          err.retryAfterMs === 120_000,
      );

      expect(zeroSleep).not.toHaveBeenCalled();
      expect(fetchImpl).toHaveBeenCalledTimes(1);
      expect(getState('social_upload:INSTAGRAM_REELS').failureCount).toBe(1);
    });

    it('retries transient 5xx with bounded exponential backoff and recovers', async () => {
      const fetchImpl = vi
        .fn()
        .mockResolvedValueOnce(makeResponse({}, { ok: false, status: 503 }))
        .mockResolvedValueOnce(makeResponse({}, { ok: false, status: 502 }))
        .mockResolvedValueOnce(makeResponse({}, { headers: { Location: 'https://upload.googleapis.test/s1' } }))
        .mockResolvedValueOnce(makeResponse({ id: 'yt_recovered_5xx' }));

      const res = await executePlatformUpload({
        ...baseInput,
        fetchImpl: fetchImpl as unknown as typeof fetch,
      });

      expect(res.platformPostId).toBe('yt_recovered_5xx');
      expect(zeroSleep).toHaveBeenNthCalledWith(1, 100);
      expect(zeroSleep).toHaveBeenNthCalledWith(2, 200);
    });

    it('stops retrying after maxTransientRetries on persistent 500 and records one failure', async () => {
      const fetchImpl = vi.fn().mockResolvedValue(makeResponse({}, { ok: false, status: 500 }));

      await expect(
        executePlatformUpload({ ...baseInput, fetchImpl: fetchImpl as unknown as typeof fetch }),
      ).rejects.toSatisfy((err: unknown) => err instanceof PlatformHttpError && err.failureKind === FailureKind.SERVER_ERROR);

      // 1 initial + 2 retries = 3 HTTP attempts, 1 circuit-breaker failure record
      expect(fetchImpl).toHaveBeenCalledTimes(3);
      expect(getState('social_upload:YOUTUBE_SHORTS').failureCount).toBe(1);
    });
  });

  describe('Fail-closed credentials, in-flight deduplication & adapter validation', () => {
    it('fails closed on missing/whitespace credentials without touching fetch or circuit breaker', async () => {
      const fetchImpl = vi.fn();

      await expect(
        executePlatformUpload({ ...baseInput, accessToken: '   ', fetchImpl: fetchImpl as unknown as typeof fetch }),
      ).rejects.toThrow(MissingCredentialsError);

      await expect(
        executePlatformUpload({ ...baseInput, channelId: '', fetchImpl: fetchImpl as unknown as typeof fetch }),
      ).rejects.toThrow(MissingCredentialsError);

      await expect(
        executePlatformUpload({
          ...baseInput,
          platform: 'INSTAGRAM_REELS',
          videoUrl: 'http://insecure.test/v.mp4',
          fetchImpl: fetchImpl as unknown as typeof fetch,
        }),
      ).rejects.toThrow(/secure public HTTPS URL/);

      await expect(fetchTikTokCreatorInfo('   ', fetchImpl as unknown as typeof fetch)).rejects.toThrow(
        CreatorInfoUnavailableError,
      );

      expect(fetchImpl).not.toHaveBeenCalled();
      expect(getState('social_upload:YOUTUBE_SHORTS').failureCount).toBe(0);
      expect(getState('tiktok').failureCount).toBe(0);
    });

    it('coalesces concurrent identical in-flight uploads so provider is only called once', async () => {
      let releaseFirst!: () => void;
      const gate = new Promise<void>((resolve) => {
        releaseFirst = resolve;
      });

      const fetchImpl = vi
        .fn()
        .mockImplementationOnce(async () => {
          await gate;
          return makeResponse({ id: 'ig_c_dedup' });
        })
        .mockResolvedValueOnce(makeResponse({ id: 'ig_reel_dedup_1' }));

      const igInput: UploadExecutionInput = {
        ...baseInput,
        platform: 'INSTAGRAM_REELS',
        channelId: 'ig_dedup_acct',
        fetchImpl: fetchImpl as unknown as typeof fetch,
      };

      const p1 = executePlatformUpload(igInput);
      const p2 = executePlatformUpload({ ...igInput, jobId: 'job_contract_2' });
      releaseFirst();

      const [r1, r2] = await Promise.all([p1, p2]);
      expect(r1.platformPostId).toBe('ig_reel_dedup_1');
      expect(r2.platformPostId).toBe('ig_reel_dedup_1');
      // Only 2 HTTP calls total (container + publish) for 2 concurrent callers -> 0 duplicate publishes
      expect(fetchImpl).toHaveBeenCalledTimes(2);
    });

    it('blocks duplicate publish in pacing engine when idempotency key is active', () => {
      const key = buildPublishIdempotencyKey({
        tenantId: 'tenant_alpha',
        videoId: 'https://cdn.example.test/shorts/video-1.mp4',
        platform: 'TIKTOK_V2',
        accountId: 'tt_acct_1',
      });
      const decision = evaluateChannelPacing(
        { platform: 'TIKTOK_V2', channelId: 'tt_acct_1', todayPublishedCount: 0, lastPublishedAtMs: null },
        { nowMs: 1760000000000, idempotencyKey: key, activeIdempotencyKeys: new Set([key]) },
      );

      expect(decision.allowed).toBe(false);
      expect(decision.reason).toBe('DUPLICATE_PUBLISH_BLOCKED');
      expect(decision.delayMs).toBe(0);
    });

    it('validates adapter identifiers, SSRF Location headers, non-idempotent publish retries, and 4xx breaker isolation', async () => {
      expect(() =>
        buildInstagramContainerInit('..', { videoUrl: 'https://cdn.example.test/v.mp4', caption: 'hi' }),
      ).toThrow(/INVALID_INSTAGRAM_ID/);
      expect(() => buildInstagramPublishRequest('ig_ok', 'bad/id?x=1')).toThrow(/INVALID_INSTAGRAM_ID/);
      expect(() => buildTikTokStatusPollingRequest('   ')).toThrow(/INVALID_TIKTOK_PUBLISH_ID/);
      expect(() => buildYouTubeInitRequest({ title: 'Bad Size', totalSizeBytes: 0 })).toThrow(/greater than 0/);

      // SSRF guard: YouTube resumable Location on untrusted host is rejected before PUT
      const ssrfFetch = vi
        .fn()
        .mockResolvedValueOnce(makeResponse({}, { headers: { Location: 'https://evil.attacker.test/steal-token' } }));
      await expect(
        executePlatformUpload({ ...baseInput, fetchImpl: ssrfFetch as unknown as typeof fetch }),
      ).rejects.toThrow(/host allowlist/);
      expect(ssrfFetch).toHaveBeenCalledTimes(1);

      // Non-idempotent Instagram media_publish MUST NOT inline-retry on 503
      const igNoRetryFetch = vi
        .fn()
        .mockResolvedValueOnce(makeResponse({ id: 'ig_container_ok' }))
        .mockResolvedValueOnce(makeResponse({}, { ok: false, status: 503 }));
      await expect(
        executePlatformUpload({
          ...baseInput,
          platform: 'INSTAGRAM_REELS',
          channelId: 'ig_no_retry',
          fetchImpl: igNoRetryFetch as unknown as typeof fetch,
        }),
      ).rejects.toThrow('HTTP_503');
      expect(igNoRetryFetch).toHaveBeenCalledTimes(2);

      // 400 Bad Request does NOT poison global circuit breaker
      reset('social_upload:YOUTUBE_SHORTS');
      const badReqFetch = vi.fn().mockResolvedValue(makeResponse({}, { ok: false, status: 400 }));
      await expect(
        executePlatformUpload({ ...baseInput, fetchImpl: badReqFetch as unknown as typeof fetch }),
      ).rejects.toThrow('HTTP_400');
      expect(getState('social_upload:YOUTUBE_SHORTS').failureCount).toBe(0);
    });
  });
});
