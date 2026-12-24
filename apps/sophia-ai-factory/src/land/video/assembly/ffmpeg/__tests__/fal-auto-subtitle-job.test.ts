import { describe, it, expect, vi, beforeEach } from 'vitest';
import { submitFalAutoSubtitleJob } from '../serverless-ffmpeg-composer';
import { reset as resetCircuitBreaker } from '@/seed/security/circuit-breaker';

describe('submitFalAutoSubtitleJob', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    resetCircuitBreaker('fal-auto-subtitle');
  });

  it('submits verified TikTok/Shorts karaoke subtitle payload to fal-ai/workflow-utilities/auto-subtitle', async () => {
    let capturedUrl = '';
    let capturedBody: Record<string, unknown> | null = null;
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        capturedUrl = String(input);
        capturedBody = JSON.parse(String(init?.body)) as Record<string, unknown>;
        return new Response(
          JSON.stringify({
            status_url: 'https://queue.fal.run/fal-ai/workflow-utilities/requests/sub_1/status',
            response_url: 'https://queue.fal.run/fal-ai/workflow-utilities/requests/sub_1',
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }),
    );

    const outcome = await submitFalAutoSubtitleJob({
      videoUrl: 'https://v3b.fal.media/files/composed.mp4',
      apiKey: 'fal_test_key',
      language: 'en',
    });

    expect(outcome.kind).toBe('queued');
    expect(capturedUrl).toBe('https://queue.fal.run/fal-ai/workflow-utilities/auto-subtitle');
    expect(capturedBody).toMatchObject({
      video_url: 'https://v3b.fal.media/files/composed.mp4',
      language: 'en',
      font_name: 'Montserrat',
      font_size: 62,
      font_weight: 'bold',
      font_color: 'white',
      highlight_color: 'yellow',
      stroke_width: 5,
      stroke_color: 'black',
      position: 'center',
      y_offset: 180,
      words_per_subtitle: 3,
      enable_animation: true,
    });
    const body = capturedBody as Record<string, unknown> | null;
    expect(Number(body?.words_per_subtitle)).toBeLessThanOrEqual(4);
    expect(Number(body?.y_offset)).toBeGreaterThanOrEqual(-200);
    expect(Number(body?.y_offset)).toBeLessThanOrEqual(200);
  });

  it('uses 4-syllable Vietnamese phrase grouping and 58px center-seam safe zone for locale vi', async () => {
    let capturedBody: Record<string, unknown> | null = null;
    vi.stubGlobal(
      'fetch',
      vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
        capturedBody = JSON.parse(String(init?.body)) as Record<string, unknown>;
        return new Response(
          JSON.stringify({
            status_url: 'https://queue.fal.run/fal-ai/workflow-utilities/requests/sub_vi/status',
            response_url: 'https://queue.fal.run/fal-ai/workflow-utilities/requests/sub_vi',
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }),
    );

    const outcome = await submitFalAutoSubtitleJob({
      videoUrl: 'https://v3b.fal.media/files/composed-vi.mp4',
      apiKey: 'fal_test_key',
      language: 'vi',
    });

    expect(outcome.kind).toBe('queued');
    expect(capturedBody).toMatchObject({
      language: 'vi',
      font_name: 'Montserrat',
      font_size: 58,
      font_weight: 'bold',
      stroke_width: 5,
      position: 'center',
      y_offset: 180,
      words_per_subtitle: 4,
      enable_animation: true,
    });
  });

  it('maps 12-language GlobalVideoLocale codes (e.g., ja, de) to Whisper language codes and clamps words_per_subtitle <= 4', async () => {
    let capturedBody: Record<string, unknown> | null = null;
    vi.stubGlobal(
      'fetch',
      vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
        capturedBody = JSON.parse(String(init?.body)) as Record<string, unknown>;
        return new Response(
          JSON.stringify({
            status_url: 'https://queue.fal.run/fal-ai/workflow-utilities/requests/sub_ja/status',
            response_url: 'https://queue.fal.run/fal-ai/workflow-utilities/requests/sub_ja',
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }),
    );

    const outcome = await submitFalAutoSubtitleJob({
      videoUrl: 'https://v3b.fal.media/files/composed-ja.mp4',
      apiKey: 'fal_test_key',
      language: 'ja',
    });

    expect(outcome.kind).toBe('queued');
    expect(capturedBody).toMatchObject({
      language: 'ja',
      font_size: 58,
      stroke_width: 5,
      position: 'center',
      y_offset: 180,
      enable_animation: true,
    });
    const body = capturedBody as Record<string, unknown> | null;
    expect(Number(body?.words_per_subtitle)).toBeLessThanOrEqual(4);
  });

  it('rejects private/non-HTTPS video URLs before making outbound request', async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);

    const outcome = await submitFalAutoSubtitleJob({
      videoUrl: 'http://127.0.0.1/private.mp4',
      apiKey: 'fal_test_key',
    });

    expect(outcome).toEqual({ kind: 'degraded', reason: 'AUTO_SUBTITLE_VIDEO_URL_INVALID' });
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});
