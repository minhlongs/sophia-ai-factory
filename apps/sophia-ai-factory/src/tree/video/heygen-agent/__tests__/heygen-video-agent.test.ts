import { afterEach, describe, expect, it, vi } from 'vitest';
import { getState, reset } from '@/seed/security/circuit-breaker';
import { CircuitState } from '@/seed/types/failure-kind';
import {
  assertHeyGenApiUrl,
  listHeyGenVideoAgentStyles,
  pollHeyGenVideoAgentOnce,
  resolveHeyGenBreakerKeyRef,
  submitHeyGenVideoAgentJob,
} from '../index';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('HeyGen v3 Video Agent (Hyperframes) Client', () => {
  const users = ['user-a', 'user-b', 'user-plan', 'user-poll', 'user-style'];

  afterEach(() => {
    for (const u of users) {
      reset('heygen', resolveHeyGenBreakerKeyRef('key-1', u));
    }
    reset('heygen', resolveHeyGenBreakerKeyRef('anon-key-1'));
  });

  it('enforces SSRF host lock on HeyGen endpoints and rejects unsafe assetUrls before network', async () => {
    expect(() => assertHeyGenApiUrl('https://evil.example.com/v3/video-agents')).toThrow('SSRF_BLOCKED');
    expect(() => assertHeyGenApiUrl('https://api.heygen.com/v3/video-agents')).not.toThrow();

    const fetchMock = vi.fn<typeof fetch>();
    const metadataRes = await submitHeyGenVideoAgentJob({
      apiKey: 'key-1',
      userId: 'user-a',
      prompt: 'Build a 22s 9:16 Hyperframes SaaS ad.',
      assetUrls: ['http://169.254.169.254/latest/meta-data'],
      fetchImpl: fetchMock,
    });

    expect(metadataRes.ok).toBe(false);
    if (!metadataRes.ok) expect(metadataRes.error.code).toBe('INVALID_ASSET_URL');
    expect(fetchMock).not.toHaveBeenCalled();

    const tooManyRes = await submitHeyGenVideoAgentJob({
      apiKey: 'key-1',
      userId: 'user-a',
      prompt: 'Build ad',
      assetUrls: Array.from({ length: 11 }, (_, i) => `https://cdn.example.com/img-${i}.png`),
      fetchImpl: fetchMock,
    });
    expect(tooManyRes.ok).toBe(false);
    if (!tooManyRes.ok) expect(tooManyRes.error.code).toBe('INVALID_ASSET_URL');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('submits exact POST /v3/video-agents schema with validated files and optional fields', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValueOnce(
      jsonResponse({ data: { video_id: 'vid_hyper_001' } }),
    );

    const res = await submitHeyGenVideoAgentJob({
      apiKey: 'key-1',
      userId: 'user-a',
      prompt: 'Direct 22s 9:16 UGC Hyperframes commercial.',
      avatarId: 'avatar_28yo',
      voiceId: 'voice_en_1',
      styleId: 'style_ugc_916',
      assetUrls: ['https://cdn.example.com/ui-card-1.png'],
      callbackUrl: 'https://app.example.com/api/webhooks/heygen',
      callbackId: 'cb_123',
      fetchImpl: fetchMock,
    });

    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.value).toEqual({ videoId: 'vid_hyper_001', status: 'pending' });
    }

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [calledUrl, init] = fetchMock.mock.calls[0];
    expect(calledUrl).toBe('https://api.heygen.com/v3/video-agents');
    expect(init?.method).toBe('POST');
    expect(init?.redirect).toBe('manual');
    const sentBody = JSON.parse(String(init?.body)) as Record<string, unknown>;
    expect(sentBody).toEqual({
      prompt: 'Direct 22s 9:16 UGC Hyperframes commercial.',
      mode: 'generate',
      orientation: 'portrait',
      incognito_mode: true,
      avatar_id: 'avatar_28yo',
      voice_id: 'voice_en_1',
      style_id: 'style_ugc_916',
      files: [{ url: 'https://cdn.example.com/ui-card-1.png' }],
      callback_url: 'https://app.example.com/api/webhooks/heygen',
      callback_id: 'cb_123',
    });
  });

  it('returns VIDEO_AGENT_PLAN_UNSUPPORTED on 402/403/404 without poisoning the circuit breaker', async () => {
    for (const status of [402, 403, 404]) {
      const fetchMock = vi.fn<typeof fetch>().mockResolvedValueOnce(new Response('plan error', { status }));
      const res = await submitHeyGenVideoAgentJob({
        apiKey: 'key-1',
        userId: 'user-plan',
        prompt: '22s Hyperframes commercial',
        fetchImpl: fetchMock,
      });

      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.error.code).toBe('VIDEO_AGENT_PLAN_UNSUPPORTED');
        expect(res.error.status).toBe(status);
      }
      const state = getState('heygen', resolveHeyGenBreakerKeyRef('key-1', 'user-plan'));
      expect(state.state).toBe(CircuitState.CLOSED);
      expect(state.failureCount).toBe(0);
    }
  });

  it('isolates per-user circuit breakers when 500/429 trips one user', async () => {
    const failFetch = vi.fn<typeof fetch>().mockResolvedValue(new Response('server down', { status: 503 }));
    for (let i = 0; i < 6; i++) {
      await submitHeyGenVideoAgentJob({
        apiKey: 'key-1',
        userId: 'user-a',
        prompt: '22s Hyperframes commercial',
        fetchImpl: failFetch,
      });
    }

    const blockedA = await submitHeyGenVideoAgentJob({
      apiKey: 'key-1',
      userId: 'user-a',
      prompt: '22s Hyperframes commercial',
      fetchImpl: failFetch,
    });
    expect(blockedA.ok).toBe(false);
    if (!blockedA.ok) expect(blockedA.error.code).toBe('CIRCUIT_OPEN');

    const okFetchB = vi.fn<typeof fetch>().mockResolvedValueOnce(jsonResponse({ video_id: 'vid_user_b' }));
    const resB = await submitHeyGenVideoAgentJob({
      apiKey: 'key-1',
      userId: 'user-b',
      prompt: '22s Hyperframes commercial',
      fetchImpl: okFetchB,
    });
    expect(resB.ok).toBe(true);
    if (resB.ok) expect(resB.value.videoId).toBe('vid_user_b');
  });

  it('discovers best social/UGC portrait style and degrades gracefully on 404 or empty', async () => {
    const stylesFetch = vi.fn<typeof fetch>().mockResolvedValueOnce(
      jsonResponse({
        data: [
          { style_id: 'style_webinar', name: 'Corporate Webinar 16:9', orientation: 'landscape' },
          { style_id: 'style_ugc_shorts', name: 'TikTok UGC Tech Promo', orientation: 'portrait' },
        ],
      }),
    );
    expect(
      await listHeyGenVideoAgentStyles({ apiKey: 'key-1', userId: 'user-style', fetchImpl: stylesFetch }),
    ).toBe('style_ugc_shorts');

    const notFoundFetch = vi.fn<typeof fetch>().mockResolvedValueOnce(new Response('missing', { status: 404 }));
    expect(
      await listHeyGenVideoAgentStyles({ apiKey: 'key-1', userId: 'user-style', fetchImpl: notFoundFetch }),
    ).toBeUndefined();
  });

  it('polls GET /v3/videos/:id for completed, processing, failed, and redirect rejection', async () => {
    const completedFetch = vi.fn<typeof fetch>().mockResolvedValueOnce(
      jsonResponse({
        data: { status: 'completed', video_url: 'https://cdn.heygen.com/final.mp4', duration: 22.4 },
      }),
    );
    const done = await pollHeyGenVideoAgentOnce({
      apiKey: 'key-1',
      videoId: 'vid_1',
      userId: 'user-poll',
      fetchImpl: completedFetch,
    });
    expect(done.ok).toBe(true);
    if (done.ok && done.value.status === 'completed') {
      expect(done.value.videoUrl).toBe('https://cdn.heygen.com/final.mp4');
      expect(done.value.durationSec).toBe(22.4);
    }

    const processingFetch = vi.fn<typeof fetch>().mockResolvedValueOnce(jsonResponse({ data: { status: 'processing' } }));
    const proc = await pollHeyGenVideoAgentOnce({
      apiKey: 'key-1',
      videoId: 'vid_1',
      userId: 'user-poll',
      fetchImpl: processingFetch,
    });
    expect(proc.ok && proc.value.status === 'processing').toBe(true);

    const failedFetch = vi.fn<typeof fetch>().mockResolvedValueOnce(
      jsonResponse({ data: { status: 'failed', error: { message: 'Render timeout' } } }),
    );
    const fail = await pollHeyGenVideoAgentOnce({
      apiKey: 'key-1',
      videoId: 'vid_1',
      userId: 'user-poll',
      fetchImpl: failedFetch,
    });
    expect(fail.ok && fail.value.status === 'failed' && fail.value.errorMessage === 'Render timeout').toBe(true);

    const redirectFetch = vi.fn<typeof fetch>().mockResolvedValueOnce(
      new Response(null, { status: 302, headers: { Location: 'https://evil.example.com' } }),
    );
    const redirected = await pollHeyGenVideoAgentOnce({
      apiKey: 'anon-key-1',
      videoId: 'vid_1',
      fetchImpl: redirectFetch,
    });
    expect(redirected.ok).toBe(false);
    if (!redirected.ok) expect(redirected.error.code).toBe('HEYGEN_NETWORK_ERROR');
  });
});
