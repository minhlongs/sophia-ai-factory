import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import {
  COMMERCIAL_SMARTPHONE_FPS,
  submitCommercialSmartphoneMergeJob,
  submitRealUiPanZoomClipJob,
  validateRealUiScreenshotUrl,
} from '../index';
import { reset as resetCircuitBreaker } from '@/seed/security/circuit-breaker';

describe('30fps commercial smartphone merge & real UI pan-zoom clip helper', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    resetCircuitBreaker('fal-ffmpeg-compose');
    resetCircuitBreaker('fal-i2v-motion');
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('submitCommercialSmartphoneMergeJob defaults to 30fps and 1080x1920 resolution', async () => {
    expect(COMMERCIAL_SMARTPHONE_FPS).toBe(30);
    let capturedBody: Record<string, unknown> | null = null;

    vi.stubGlobal(
      'fetch',
      vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
        capturedBody = JSON.parse(String(init?.body)) as Record<string, unknown>;
        return new Response(
          JSON.stringify({
            status_url: 'https://queue.fal.run/fal-ai/ffmpeg-api/requests/m30/status',
            response_url: 'https://queue.fal.run/fal-ai/ffmpeg-api/requests/m30',
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }),
    );

    const outcome = await submitCommercialSmartphoneMergeJob({
      videoUrls: ['https://cdn.example.com/a.mp4', 'https://cdn.example.com/b.mp4'],
      falApiKey: 'fal-test-key',
    });

    expect(outcome.kind).toBe('queued');
    expect(capturedBody).toEqual({
      video_urls: ['https://cdn.example.com/a.mp4', 'https://cdn.example.com/b.mp4'],
      target_fps: 30,
      resolution: { width: 1080, height: 1920 },
    });
  });

  it('validateRealUiScreenshotUrl accepts public HTTPS URLs and blocks private/non-HTTPS URLs', () => {
    expect(validateRealUiScreenshotUrl('https://cdn.microlink.io/shot.png')).toBe(
      'https://cdn.microlink.io/shot.png',
    );
    expect(validateRealUiScreenshotUrl('http://127.0.0.1/internal.png')).toBeNull();
    expect(validateRealUiScreenshotUrl('https://169.254.169.254/meta.png')).toBeNull();
    expect(validateRealUiScreenshotUrl('   ')).toBeNull();
  });

  it('submitRealUiPanZoomClipJob routes default i2v_pan_zoom mode to 9:16 motion I2V without static card chrome', async () => {
    const captured: { url: string; body: Record<string, unknown> | null } = { url: '', body: null };

    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        captured.url = String(input);
        captured.body = JSON.parse(String(init?.body)) as Record<string, unknown>;
        return new Response(
          JSON.stringify({
            status_url: 'https://queue.fal.run/fal-ai/wan/requests/ui1/status',
            response_url: 'https://queue.fal.run/fal-ai/wan/requests/ui1',
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }),
    );

    const outcome = await submitRealUiPanZoomClipJob({
      screenshotUrl: 'https://cdn.microlink.io/saas-dashboard.png',
      apiKey: 'fal-test-key',
      productName: 'Linear',
      focusHint: 'cycle roadmap view',
    });

    expect(outcome.kind).toBe('queued');
    expect(captured.url).toContain('image-to-video/turbo');
    expect(captured.body).toMatchObject({
      image_url: 'https://cdn.microlink.io/saas-dashboard.png',
      aspect_ratio: '9:16',
      resolution: '720p',
    });
    expect(String(captured.body?.prompt)).toContain('Linear live SaaS interface');
    expect(String(captured.body?.prompt)).toContain('zero poster borders');
  });

  it('submitRealUiPanZoomClipJob supports compose_30fps_clip mode with 1080x1920 30fps dense keyframes and fails closed on bad inputs', async () => {
    expect(
      await submitRealUiPanZoomClipJob({ screenshotUrl: 'https://cdn.microlink.io/a.png', apiKey: ' ' }),
    ).toEqual({ kind: 'degraded', reason: 'FAL_API_KEY_MISSING' });

    expect(
      await submitRealUiPanZoomClipJob({ screenshotUrl: 'http://localhost/x.png', apiKey: 'fal-key' }),
    ).toEqual({ kind: 'degraded', reason: 'REAL_UI_SCREENSHOT_URL_INVALID' });

    const captured: { body: Record<string, unknown> | null } = { body: null };
    vi.stubGlobal(
      'fetch',
      vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
        captured.body = JSON.parse(String(init?.body)) as Record<string, unknown>;
        return new Response(
          JSON.stringify({ video_url: 'https://v3b.fal.media/files/ui-30fps.mp4' }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }),
    );

    const outcome = await submitRealUiPanZoomClipJob({
      screenshotUrl: 'https://cdn.microlink.io/pricing.png',
      apiKey: 'fal-test-key',
      durationSec: 5,
      mode: 'compose_30fps_clip',
    });

    expect(outcome).toEqual({
      kind: 'completed',
      outputVideoUrl: 'https://v3b.fal.media/files/ui-30fps.mp4',
    });
    expect(captured.body).toMatchObject({
      fps: 30,
      resolution: { width: 1080, height: 1920 },
    });
    const tracks = captured.body?.tracks as Array<{ keyframes: Array<{ duration: number }> }>;
    expect(tracks[0]?.keyframes.length).toBe(3);
    for (const kf of tracks[0]?.keyframes ?? []) {
      expect(kf.duration).toBeLessThanOrEqual(2_000);
    }
  });

  it('handles queued receipts, HTTP errors, untrusted queue hosts, and network failures in compose_30fps_clip mode', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            status_url: 'https://queue.fal.run/fal-ai/ffmpeg-api/requests/ui-q1/status',
            response_url: 'https://queue.fal.run/fal-ai/ffmpeg-api/requests/ui-q1',
          }),
          { status: 200 },
        ),
      ),
    );
    const queued = await submitRealUiPanZoomClipJob({
      screenshotUrl: 'https://cdn.microlink.io/ui.png',
      apiKey: 'fal-key',
      mode: 'compose_30fps_clip',
    });
    expect(queued.kind).toBe('queued');

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            status_url: 'https://evil.example.com/status',
            response_url: 'https://queue.fal.run/fal-ai/ffmpeg-api/requests/ui-q2',
          }),
          { status: 200 },
        ),
      ),
    );
    expect(
      await submitRealUiPanZoomClipJob({
        screenshotUrl: 'https://cdn.microlink.io/ui.png',
        apiKey: 'fal-key',
        mode: 'compose_30fps_clip',
      }),
    ).toEqual({ kind: 'degraded', reason: 'FAL_QUEUE_URL_UNTRUSTED' });

    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(new Response('err', { status: 503 })));
    expect(
      await submitRealUiPanZoomClipJob({
        screenshotUrl: 'https://cdn.microlink.io/ui.png',
        apiKey: 'fal-key',
        mode: 'compose_30fps_clip',
      }),
    ).toEqual({ kind: 'degraded', reason: 'FAL_SUBMIT_HTTP_503' });

    vi.stubGlobal('fetch', vi.fn().mockRejectedValueOnce(new Error('network down')));
    expect(
      await submitRealUiPanZoomClipJob({
        screenshotUrl: 'https://cdn.microlink.io/ui.png',
        apiKey: 'fal-key',
        mode: 'compose_30fps_clip',
      }),
    ).toEqual({ kind: 'degraded', reason: 'FAL_SUBMIT_NETWORK_ERROR' });
  });
});
