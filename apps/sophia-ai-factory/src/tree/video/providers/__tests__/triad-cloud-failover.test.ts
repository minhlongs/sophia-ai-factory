/**
 * TRIAD-1 3-Pillar BYOK Multi-Cloud Survival Failover Test Suite
 * Covers: fal-ai -> wavespeed -> replicate failover, SSRF & redirect blocking,
 * tenant-scoped circuit breaker isolation, non-retryable validation handling,
 * official vs version Replicate routing, and WaveSpeed $0.00 balance probe.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { reset as resetCircuitBreakers, recordFailure } from '@/seed/security/circuit-breaker';
import { FailureKind } from '@/seed/types/failure-kind';
import { probeProviderApiKey } from '@/tree/byok/provider-probe';
import {
  isAllowedWaveSpeedApiUrl,
  isAllowedWaveSpeedMediaUrl,
  pollWaveSpeedPrediction,
  resolveWaveSpeedModelSlug,
  submitWaveSpeedJob,
} from '../wavespeed-ssrf-client';
import {
  isAllowedReplicateApiUrl,
  isAllowedReplicateMediaUrl,
  pollReplicatePrediction,
  submitReplicateVideoJob,
} from '../replicate-aggregator-client';
import {
  routeTriadCloudMediaJob,
  type TriadCloudMediaRequest,
  type TriadCloudPillar,
} from '../triad-cloud-failover-router';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

const baseRequest: TriadCloudMediaRequest = {
  userId: 'tenant-alpha',
  campaignId: 'camp-01',
  taskIntent: 'cinema_broll',
  prompt: 'Sleek SaaS analytics dashboard reveal in warm studio lighting',
  durationSec: 5,
  aspectRatio: '9:16',
};

const allKeysLookup = async (_uid: string, pillar: TriadCloudPillar) => {
  if (pillar === 'fal-ai') return { status: 'FOUND' as const, key: 'fal-key-id:fal-secret-1234' };
  if (pillar === 'wavespeed') return { status: 'FOUND' as const, key: 'ws_live_1234567890abcdef' };
  return { status: 'FOUND' as const, key: 'r8_1234567890abcdef1234567890abcdef' };
};

describe('TRIAD-1 Multi-Cloud Survival Failover', () => {
  const originalFetch = globalThis.fetch;
  const resetTestBreakers = () => {
    for (const pillar of ['fal-ai', 'wavespeed', 'replicate']) {
      for (const uid of [undefined, 'tenant-alpha', 'tenant-a', 'tenant-b', 'u-redirect', 'u-media', 'u-ver']) {
        resetCircuitBreakers(pillar, uid);
      }
    }
  };

  beforeEach(() => {
    vi.restoreAllMocks();
    resetTestBreakers();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    resetTestBreakers();
  });

  it.each([503, 429, 402, 401])(
    'fails over instantaneously from fal.ai HTTP %i to WaveSpeedAI v3',
    async (falStatus) => {
      const fetchMock = vi
        .fn()
        .mockResolvedValueOnce(jsonResponse({ error: 'fal unavailable' }, falStatus))
        .mockResolvedValueOnce(
          jsonResponse({
            code: 200,
            data: {
              id: 'ws_pred_001',
              status: 'completed',
              outputs: ['https://d12345.cloudfront.net/videos/output.mp4'],
              urls: { get: 'https://api.wavespeed.ai/api/v3/predictions/ws_pred_001/result' },
            },
          }),
        );
      globalThis.fetch = fetchMock;

      const started = Date.now();
      const res = await routeTriadCloudMediaJob(baseRequest, { lookupKey: allKeysLookup });
      const elapsedMs = Date.now() - started;

      expect(elapsedMs).toBeLessThan(3000);
      expect(res.ok).toBe(true);
      if (!res.ok) return;
      expect(res.value.selectedPillar).toBe('wavespeed');
      expect(res.value.failoverOccurred).toBe(true);
      expect(res.value.modelId).toBe('bytedance/seedance-v1-pro');
      expect(res.value.outputUrl).toBe('https://d12345.cloudfront.net/videos/output.mp4');
      expect(res.value.attempts).toHaveLength(2);
      expect(res.value.attempts[0]).toMatchObject({ pillar: 'fal-ai', status: 'failed', code: `HTTP_${falStatus}` });
      expect(res.value.attempts[1]).toMatchObject({ pillar: 'wavespeed', status: 'succeeded' });

      expect(fetchMock).toHaveBeenNthCalledWith(
        2,
        'https://api.wavespeed.ai/api/v3/bytedance/seedance-v1-pro',
        expect.objectContaining({
          method: 'POST',
          redirect: 'manual',
          headers: expect.objectContaining({ Authorization: 'Bearer ws_live_1234567890abcdef' }),
        }),
      );
    },
  );

  it('fails over to Replicate official model endpoint when fal.ai and WaveSpeedAI are down/breaker-open', async () => {
    // Open fal-ai circuit breaker for tenant-alpha
    recordFailure('fal-ai', FailureKind.AUTH_FAILURE, 'tenant-alpha');

    const fetchMock = vi
      .fn()
      // WaveSpeedAI returns 503
      .mockResolvedValueOnce(jsonResponse({ error: 'gpu cluster overloaded' }, 503))
      // Replicate official model endpoint succeeds
      .mockResolvedValueOnce(
        jsonResponse({
          id: 'rep_pred_777',
          status: 'succeeded',
          output: ['https://pbxt.replicate.delivery/pbxt/abc123/video.mp4'],
          urls: { get: 'https://api.replicate.com/v1/predictions/rep_pred_777' },
        }),
      );
    globalThis.fetch = fetchMock;

    const res = await routeTriadCloudMediaJob(baseRequest, { lookupKey: allKeysLookup });

    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.value.selectedPillar).toBe('replicate');
    expect(res.value.failoverOccurred).toBe(true);
    expect(res.value.outputUrl).toBe('https://pbxt.replicate.delivery/pbxt/abc123/video.mp4');
    expect(res.value.attempts.map((a) => `${a.pillar}:${a.status}`)).toEqual([
      'fal-ai:skipped_breaker_open',
      'wavespeed:failed',
      'replicate:succeeded',
    ]);

    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      'https://api.replicate.com/v1/models/bytedance/seedance-1-pro/predictions',
      expect.objectContaining({
        method: 'POST',
        redirect: 'manual',
        headers: expect.objectContaining({ Authorization: 'Bearer r8_1234567890abcdef1234567890abcdef' }),
      }),
    );
  });

  it('isolates circuit breakers per tenant: Tenant A open fal-ai breaker does NOT trip Tenant B', async () => {
    recordFailure('fal-ai', FailureKind.AUTH_FAILURE, 'tenant-a');

    const fetchMock = vi
      .fn()
      // Tenant A skips fal-ai and lands on WaveSpeedAI
      .mockResolvedValueOnce(
        jsonResponse({
          code: 200,
          data: { id: 'ws_tenant_a', status: 'completed', outputs: ['https://cdn.wavespeed.ai/a.mp4'] },
        }),
      )
      // Tenant B hits fal-ai directly and succeeds on Pillar #1
      .mockResolvedValueOnce(
        jsonResponse({
          request_id: 'fal_tenant_b',
          video: { url: 'https://v3.fal.media/files/b.mp4' },
        }),
      );
    globalThis.fetch = fetchMock;

    const resA = await routeTriadCloudMediaJob({ ...baseRequest, userId: 'tenant-a' }, { lookupKey: allKeysLookup });
    const resB = await routeTriadCloudMediaJob({ ...baseRequest, userId: 'tenant-b' }, { lookupKey: allKeysLookup });

    expect(resA.ok && resA.value.selectedPillar).toBe('wavespeed');
    expect(resA.ok && resA.value.attempts[0]).toMatchObject({ pillar: 'fal-ai', status: 'skipped_breaker_open' });

    expect(resB.ok && resB.value.selectedPillar).toBe('fal-ai');
    expect(resB.ok && resB.value.failoverOccurred).toBe(false);
    expect(resB.ok && resB.value.attempts).toHaveLength(1);
  });

  it('never retries or fails over on non-retryable client validation errors (INVALID_MEDIA_URL / HTTP 422)', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(jsonResponse({ error: 'validation error' }, 422));
    globalThis.fetch = fetchMock;

    const res422 = await routeTriadCloudMediaJob(baseRequest, { lookupKey: allKeysLookup });
    expect(res422.ok).toBe(false);
    if (!res422.ok) {
      expect(res422.error.code).toBe('HTTP_422');
      expect(res422.error.attempts).toHaveLength(1);
    }
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const resPrivateUrl = await routeTriadCloudMediaJob(
      { ...baseRequest, imageUrl: 'http://169.254.169.254/latest/meta-data/' },
      { lookupKey: allKeysLookup },
    );
    expect(resPrivateUrl.ok).toBe(false);
    if (!resPrivateUrl.ok) {
      expect(resPrivateUrl.error.code).toBe('INVALID_MEDIA_URL');
      expect(resPrivateUrl.error.attempts).toHaveLength(1);
    }
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('blocks SSRF, redirect chains, and Authorization header leakage on WaveSpeedAI & Replicate', async () => {
    const fetchMock = vi.fn();
    globalThis.fetch = fetchMock;

    // 1. Poll URLs targeting CDN or private/attacker hosts must fail BEFORE fetch (zero Authorization leakage!)
    const wsLeak = await pollWaveSpeedPrediction({
      apiKey: 'ws_secret_key_123456',
      pollUrl: 'https://cdn.wavespeed.ai/media/video.mp4',
    });
    expect(wsLeak.ok).toBe(false);
    expect(!wsLeak.ok && wsLeak.error.code).toBe('WAVESPEED_SSRF_BLOCKED');

    const repLeak = await pollReplicatePrediction({
      apiKey: 'r8_secret_key_123456',
      pollUrl: 'https://replicate.delivery/pbxt/evil.mp4',
    });
    expect(repLeak.ok).toBe(false);
    expect(!repLeak.ok && repLeak.error.code).toBe('REPLICATE_SSRF_BLOCKED');

    const metaLeak = await pollWaveSpeedPrediction({
      apiKey: 'ws_secret_key_123456',
      pollUrl: 'https://169.254.169.254/api/v3/predictions/123/result',
    });
    expect(metaLeak.ok).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();

    // 2. HTTP 302 redirect from upstream must be rejected
    fetchMock.mockResolvedValueOnce(
      new Response(null, { status: 302, headers: { Location: 'https://evil.example.com/steal' } }),
    );
    const wsRedirect = await submitWaveSpeedJob({
      apiKey: 'ws_secret_key_123456',
      modelSlug: 'bytedance/omnihuman',
      payload: { prompt: 'hello' },
      userId: 'u-redirect',
    });
    expect(wsRedirect.ok).toBe(false);
    expect(!wsRedirect.ok && wsRedirect.error.message).toContain('HTTP redirect rejected: 302');

    // 3. Disallowed media output URL returned by upstream must be blocked
    fetchMock.mockResolvedValueOnce(
      jsonResponse({ id: 'rep_bad', output: 'https://127.0.0.1/internal.mp4' }),
    );
    const repBadMedia = await submitReplicateVideoJob('r8_key_123456', 'kwaivgi/kling-v2.1', {
      userId: 'u-media',
      campaignId: 'c1',
      sceneTask: 'BROLL_TECH_LOOP',
      prompt: 'demo',
      durationSec: 5,
      aspectRatio: '9:16',
    });
    expect(repBadMedia.ok).toBe(false);
    expect(!repBadMedia.ok && repBadMedia.error.code).toBe('REPLICATE_SSRF_BLOCKED');

    // 4. URL allowlist helpers
    expect(isAllowedWaveSpeedApiUrl('https://api.wavespeed.ai/api/v3/balance')).toBe(true);
    expect(isAllowedWaveSpeedApiUrl('https://cdn.wavespeed.ai/api/v3/balance')).toBe(false);
    expect(isAllowedWaveSpeedMediaUrl('https://d123.cloudfront.net/out.mp4')).toBe(true);
    expect(isAllowedWaveSpeedMediaUrl('https://evil.com/out.mp4')).toBe(false);
    expect(isAllowedReplicateApiUrl('https://api.replicate.com/v1/predictions/abc')).toBe(true);
    expect(isAllowedReplicateApiUrl('https://replicate.delivery/v1/predictions/abc')).toBe(false);
    expect(isAllowedReplicateMediaUrl('https://pbxt.replicate.delivery/a/b.mp4')).toBe(true);
    expect(isAllowedReplicateMediaUrl('https://evil.com/a/b.mp4')).toBe(false);
  });

  it('supports backward-compatible Replicate version-hash routing and WaveSpeed/Replicate polling', async () => {
    const fetchMock = vi
      .fn()
      // Replicate version-hash submit
      .mockResolvedValueOnce(
        jsonResponse({
          id: 'rep_ver_1',
          urls: { get: 'https://api.replicate.com/v1/predictions/rep_ver_1' },
        }),
      )
      // Replicate poll completed
      .mockResolvedValueOnce(
        jsonResponse({
          id: 'rep_ver_1',
          status: 'succeeded',
          output: 'https://replicate.delivery/out.mp4',
        }),
      )
      // WaveSpeed poll completed
      .mockResolvedValueOnce(
        jsonResponse({
          code: 200,
          data: { id: 'ws_999', status: 'completed', outputs: ['https://cdn.wavespeed.ai/out.mp4'] },
        }),
      );
    globalThis.fetch = fetchMock;

    const repSubmit = await submitReplicateVideoJob('r8_key_123456', 'a1b2c3d4e5f6', {
      userId: 'u-ver',
      campaignId: 'c1',
      sceneTask: 'BROLL_TECH_LOOP',
      prompt: 'demo',
      durationSec: 4,
      aspectRatio: '16:9',
    });
    expect(repSubmit.ok).toBe(true);
    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      'https://api.replicate.com/v1/predictions',
      expect.objectContaining({
        method: 'POST',
        body: expect.stringContaining('"version":"a1b2c3d4e5f6"'),
      }),
    );

    const repPoll = await pollReplicatePrediction({ apiKey: 'r8_key_123456', predictionId: 'rep_ver_1', maxWaitMs: 500 });
    expect(repPoll.ok && repPoll.value.outputUrl).toBe('https://replicate.delivery/out.mp4');

    const wsPoll = await pollWaveSpeedPrediction({ apiKey: 'ws_key_1234567890', predictionId: 'ws_999', maxWaitMs: 500 });
    expect(wsPoll.ok && wsPoll.value.outputUrl).toBe('https://cdn.wavespeed.ai/out.mp4');

    expect(resolveWaveSpeedModelSlug('talking_head')).toBe('bytedance/omnihuman');
    expect(resolveWaveSpeedModelSlug('talking_head', { qualityTier: 'cost_optimized' })).toBe('kwaivgi/kling-avatar');
    expect(resolveWaveSpeedModelSlug('tts_audio')).toBe('minimax/speech-02-turbo');
    expect(resolveWaveSpeedModelSlug('portrait_image')).toBe('wavespeed-ai/flux-schnell');
  });

  it('probes WaveSpeedAI via $0.00 read-only GET /api/v3/balance with Bearer auth', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({ ok: true, status: 200 })
      .mockResolvedValueOnce({ ok: false, status: 401 });
    globalThis.fetch = fetchMock;

    const active = await probeProviderApiKey('wavespeed', 'ws_live_1234567890abcdef');
    expect(active.ok).toBe(true);
    expect(active.valid).toBe(true);
    expect(active.status).toBe('ACTIVE');
    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      'https://api.wavespeed.ai/api/v3/balance',
      expect.objectContaining({
        method: 'GET',
        headers: { Authorization: 'Bearer ws_live_1234567890abcdef' },
      }),
    );

    const invalid = await probeProviderApiKey('wavespeed', 'ws_bad_1234567890abcdef');
    expect(invalid.ok).toBe(false);
    expect(invalid.status).toBe('INVALID');
    expect(invalid.httpStatus).toBe(401);
  });

  it('preserves outputUrl for synchronous fal.ai tts_audio & portrait_image completions and marks skipped_no_key as non-failover', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({ request_id: 'fal_tts_1', audio: { url: 'https://v3.fal.media/audio/speech.mp3' } }))
      .mockResolvedValueOnce(jsonResponse({ request_id: 'fal_img_1', images: [{ url: 'https://v3.fal.media/images/portrait.png' }] }))
      .mockResolvedValueOnce(
        jsonResponse({ code: 200, data: { id: 'ws_only_1', status: 'completed', outputs: ['https://cdn.wavespeed.ai/only.mp4'] } }),
      );
    globalThis.fetch = fetchMock;

    const ttsRes = await routeTriadCloudMediaJob({ ...baseRequest, taskIntent: 'tts_audio' }, { lookupKey: allKeysLookup });
    expect(ttsRes.ok).toBe(true);
    expect(ttsRes.ok && ttsRes.value.outputUrl).toBe('https://v3.fal.media/audio/speech.mp3');

    const imgRes = await routeTriadCloudMediaJob({ ...baseRequest, taskIntent: 'portrait_image' }, { lookupKey: allKeysLookup });
    expect(imgRes.ok).toBe(true);
    expect(imgRes.ok && imgRes.value.outputUrl).toBe('https://v3.fal.media/images/portrait.png');

    const wavespeedOnlyLookup = async (_uid: string, pillar: TriadCloudPillar) =>
      pillar === 'wavespeed'
        ? { status: 'FOUND' as const, key: 'ws_live_1234567890abcdef' }
        : { status: 'NOT_CONFIGURED' as const };
    const wsOnly = await routeTriadCloudMediaJob(baseRequest, { lookupKey: wavespeedOnlyLookup });
    expect(wsOnly.ok).toBe(true);
    expect(wsOnly.ok && wsOnly.value.selectedPillar).toBe('wavespeed');
    expect(wsOnly.ok && wsOnly.value.failoverOccurred).toBe(false);
  });

  it('covers Replicate submit & poll SSRF, validation, breaker, network, failure, and timeout branches', async () => {
    expect(isAllowedReplicateApiUrl('https://api.replicate.com:8443/v1/predictions')).toBe(false);
    expect(isAllowedReplicateMediaUrl('https://replicate.delivery/pbxt/clip.mp4')).toBe(true);
    expect(isAllowedReplicateMediaUrl('https://pbxt.replicate.delivery/clip.mp4')).toBe(true);
    expect(isAllowedReplicateMediaUrl('https://evil.example/clip.mp4')).toBe(false);

    const jobBase = {
      campaignId: 'c1',
      sceneTask: 'BROLL_TECH_LOOP' as const,
      prompt: 'Product showcase',
      aspectRatio: '9:16' as const,
      durationSec: 5,
      userId: 'u-ver',
    };

    // Invalid model IDs (path traversal & invalid version hash)
    const badSlash = await submitReplicateVideoJob('r8_key', '../evil', jobBase);
    expect(badSlash.ok).toBe(false);
    expect(!badSlash.ok && badSlash.error.code).toBe('INVALID_MODEL_ID');

    const badVer = await submitReplicateVideoJob('r8_key', 'bad!version', jobBase);
    expect(badVer.ok).toBe(false);
    expect(!badVer.ok && badVer.error.code).toBe('INVALID_MODEL_ID');

    // Invalid imageUrl & audioUrl
    const badImg = await submitReplicateVideoJob('r8_key', 'kwaivgi/kling-v2.1', {
      ...jobBase,
      imageUrl: 'http://127.0.0.1/private.png',
    });
    expect(!badImg.ok && badImg.error.code).toBe('INVALID_MEDIA_URL');

    const badAud = await submitReplicateVideoJob('r8_key', 'kwaivgi/kling-v2.1', {
      ...jobBase,
      imageUrl: 'https://cdn.example.com/ok.png',
      audioUrl: 'http://169.254.169.254/latest',
    });
    expect(!badAud.ok && badAud.error.code).toBe('INVALID_MEDIA_URL');

    // HTTP 500 + network timeout + non-Error throw + SSRF blocked output URL
    globalThis.fetch = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({ detail: 'server error' }, 500))
      .mockRejectedValueOnce(new Error('TimeoutError: timed out'))
      .mockRejectedValueOnce('raw-network-string')
      .mockResolvedValueOnce(
        jsonResponse({ id: 'rep_ssrf', output: ['https://evil.example/bad.mp4'] }, 200),
      );

    const http500 = await submitReplicateVideoJob('r8_key', 'kwaivgi/kling-v2.1', {
      ...jobBase,
      imageUrl: 'https://cdn.example.com/ok.png',
      audioUrl: 'https://cdn.example.com/ok.mp3',
    });
    expect(!http500.ok && http500.error.code).toBe('HTTP_500');

    const timedOut = await submitReplicateVideoJob('r8_key', 'kwaivgi/kling-v2.1', jobBase);
    expect(!timedOut.ok && timedOut.error.code).toBe('TIMEOUT');

    const netErr = await submitReplicateVideoJob('r8_key', 'kwaivgi/kling-v2.1', jobBase);
    expect(!netErr.ok && netErr.error.code).toBe('NETWORK_ERROR');

    resetCircuitBreakers('replicate', 'u-ver');
    const ssrfOut = await submitReplicateVideoJob('r8_key', 'kwaivgi/kling-v2.1', jobBase);
    expect(!ssrfOut.ok && ssrfOut.error.code).toBe('REPLICATE_SSRF_BLOCKED');

    // Open breaker blocks submit & poll
    recordFailure('replicate', FailureKind.AUTH_FAILURE, 'u-ver');
    const openSub = await submitReplicateVideoJob('r8_key', 'kwaivgi/kling-v2.1', jobBase);
    expect(!openSub.ok && openSub.error.code).toBe('CIRCUIT_BREAKER_OPEN');

    const openPoll = await pollReplicatePrediction({
      apiKey: 'r8_key',
      predictionId: 'pred_1234',
      userId: 'u-ver',
    });
    expect(!openPoll.ok && openPoll.error.code).toBe('CIRCUIT_BREAKER_OPEN');

    // Poll SSRF block, processing -> succeeded, failed, disallowed output, HTTP 503, network error, timeout
    resetCircuitBreakers('replicate', 'u-ver');
    const badPollUrl = await pollReplicatePrediction({
      apiKey: 'r8_key',
      pollUrl: 'https://evil.example/v1/predictions/1',
    });
    expect(!badPollUrl.ok && badPollUrl.error.code).toBe('REPLICATE_SSRF_BLOCKED');

    globalThis.fetch = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({ id: 'pred_1', status: 'processing' }, 200))
      .mockResolvedValueOnce(
        jsonResponse({ id: 'pred_1', status: 'succeeded', output: 'https://replicate.delivery/pbxt/ok.mp4' }, 200),
      )
      .mockResolvedValueOnce(jsonResponse({ id: 'pred_2', status: 'failed', error: 'OOM' }, 200))
      .mockResolvedValueOnce(
        jsonResponse({ id: 'pred_3', status: 'succeeded', output: 'https://evil.example/x.mp4' }, 200),
      )
      .mockResolvedValueOnce(jsonResponse({ detail: 'down' }, 503))
      .mockRejectedValueOnce(new Error('socket hang up'))
      .mockResolvedValueOnce(jsonResponse({ id: 'pred_4', status: 'starting' }, 200));

    const okPoll = await pollReplicatePrediction({
      apiKey: 'r8_key',
      predictionId: 'pred_1',
      userId: 'u-ver',
      pollIntervalMs: 1,
      maxWaitMs: 10_000,
    });
    expect(okPoll).toEqual({
      ok: true,
      value: { outputUrl: 'https://replicate.delivery/pbxt/ok.mp4', predictionId: 'pred_1' },
    });

    const failPoll = await pollReplicatePrediction({
      apiKey: 'r8_key',
      predictionId: 'pred_2',
      userId: 'u-ver',
    });
    expect(!failPoll.ok && failPoll.error.code).toBe('REPLICATE_JOB_FAILED');

    const ssrfPoll = await pollReplicatePrediction({
      apiKey: 'r8_key',
      predictionId: 'pred_3',
      userId: 'u-ver',
    });
    expect(!ssrfPoll.ok && ssrfPoll.error.code).toBe('REPLICATE_SSRF_BLOCKED');

    const http503Poll = await pollReplicatePrediction({
      apiKey: 'r8_key',
      predictionId: 'pred_3',
      userId: 'u-ver',
    });
    expect(!http503Poll.ok && http503Poll.error.code).toBe('HTTP_503');

    const netPoll = await pollReplicatePrediction({
      apiKey: 'r8_key',
      predictionId: 'pred_3',
      userId: 'u-ver',
    });
    expect(!netPoll.ok && netPoll.error.code).toBe('NETWORK_ERROR');

    resetCircuitBreakers('replicate', 'u-ver');
    const timeoutPoll = await pollReplicatePrediction({
      apiKey: 'r8_key',
      predictionId: 'pred_4',
      userId: 'u-ver',
      pollIntervalMs: 50,
      maxWaitMs: 10,
    });
    expect(!timeoutPoll.ok && timeoutPoll.error.code).toBe('TIMEOUT');
  });
});
