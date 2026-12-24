import { describe, it, expect, vi, beforeEach } from 'vitest';
import { submitFalQueueJob } from '../fal-queue-ssrf-client';

describe('fal-queue-ssrf-client Cloudflare Workers redirect safety', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('submits Veo 3.1 jobs with Workers-safe redirect: manual (never redirect: error) and rejects 3xx redirects', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            request_id: 'req_veo_1',
            status_url: 'https://queue.fal.run/fal-ai/veo3.1/requests/req_veo_1/status',
            response_url: 'https://queue.fal.run/fal-ai/veo3.1/requests/req_veo_1',
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(null, {
          status: 302,
          headers: { location: 'https://evil.example.com/steal' },
        }),
      );

    const okRes = await submitFalQueueJob({
      apiKey: 'fal_test_key',
      modelId: 'fal-ai/veo3.1/fast/image-to-video',
      payload: { prompt: 'Cinematic shot', duration: '4s', resolution: '1080p' },
      userId: 'usr_veo_test',
    });
    expect(okRes.ok).toBe(true);
    expect(fetchSpy.mock.calls[0]?.[1]?.redirect).toBe('manual');

    const redirectRes = await submitFalQueueJob({
      apiKey: 'fal_test_key',
      modelId: 'fal-ai/veo3.1/fast/image-to-video',
      payload: { prompt: 'Cinematic shot' },
      userId: 'usr_veo_test_2',
    });
    expect(redirectRes.ok).toBe(false);
    if (!redirectRes.ok) {
      expect(redirectRes.error.code).toBe('NETWORK_ERROR');
      expect(redirectRes.error.message).toContain('redirect');
    }
  });

  it('compiles outbound queue payloads with FAL-RTK by default and attaches rtkReceipt (supports skipRtk)', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ request_id: 'req_rtk_1' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ request_id: 'req_rtk_skip' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      );

    const compiledRes = await submitFalQueueJob({
      apiKey: 'fal_test_key',
      modelId: 'fal-ai/veo3.1/fast/image-to-video',
      payload: {
        prompt: '8k masterpiece founder typing on laptop, floating text',
        duration: '4.4s',
        generate_audio: true,
      },
      userId: 'usr_rtk_1',
    });
    expect(compiledRes.ok).toBe(true);
    const sentBody = JSON.parse(String(fetchSpy.mock.calls[0]?.[1]?.body)) as Record<string, unknown>;
    expect(sentBody.duration).toBe('4s');
    expect(sentBody.generate_audio).toBe(false);
    expect(String(sentBody.prompt).toLowerCase()).not.toContain('8k');
    if (compiledRes.ok) {
      expect(compiledRes.value.rtkReceipt?.durationClamped).toBe(true);
      expect(compiledRes.value.rtkReceipt?.audioTaxBlocked).toBe(true);
      expect(compiledRes.value.rtkReceipt?.rtkHash).toMatch(/^[a-f0-9]{64}$/);
    }

    const skippedRes = await submitFalQueueJob({
      apiKey: 'fal_test_key',
      modelId: 'fal-ai/veo3.1/fast/image-to-video',
      payload: { prompt: '8k raw', duration: '4.4s', generate_audio: true },
      userId: 'usr_rtk_2',
      skipRtk: true,
    });
    expect(skippedRes.ok).toBe(true);
    const rawBody = JSON.parse(String(fetchSpy.mock.calls[1]?.[1]?.body)) as Record<string, unknown>;
    expect(rawBody.duration).toBe('4.4s');
    expect(rawBody.generate_audio).toBe(true);
    if (skippedRes.ok) {
      expect(skippedRes.value.rtkReceipt).toBeUndefined();
    }
  });
});
