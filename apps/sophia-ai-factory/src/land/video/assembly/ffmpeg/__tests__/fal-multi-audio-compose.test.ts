import { describe, it, expect, vi, beforeEach } from 'vitest';

const mocks = vi.hoisted(() => ({
  mockFetch: vi.fn(),
  mockShouldAllowRequest: vi.fn(),
  mockRecordSuccess: vi.fn(),
  mockRecordFailure: vi.fn(),
}));

vi.mock('@/seed/security/fetch-reject-redirects', () => ({
  fetchRejectRedirects: mocks.mockFetch,
}));

vi.mock('@/seed/security/circuit-breaker', () => ({
  shouldAllowRequest: mocks.mockShouldAllowRequest,
  recordSuccess: mocks.mockRecordSuccess,
  recordFailure: mocks.mockRecordFailure,
}));

import { submitFalMultiAudioVideoMixJob } from '../fal-multi-audio-compose';

describe('submitFalMultiAudioVideoMixJob (3-bus commercial audio compose)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.mockShouldAllowRequest.mockReturnValue(true);
  });

  it('submits primary_video + voiceover + bgm_bed tracks to fal-ai/ffmpeg-api/compose and returns queued URLs', async () => {
    mocks.mockFetch.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          status_url: 'https://queue.fal.run/fal-ai/ffmpeg-api/requests/mix_1/status',
          response_url: 'https://queue.fal.run/fal-ai/ffmpeg-api/requests/mix_1',
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    const outcome = await submitFalMultiAudioVideoMixJob({
      videoUrl: 'https://v3b.fal.media/files/merged.mp4',
      voiceoverUrl: 'https://v3b.fal.media/files/vo.mp3',
      bgmUrl: 'https://v3b.fal.media/files/bgm.mp3',
      totalDurationSec: 22,
      apiKey: 'fal_test_key',
    });

    expect(outcome).toEqual({
      kind: 'queued',
      statusUrl: 'https://queue.fal.run/fal-ai/ffmpeg-api/requests/mix_1/status',
      responseUrl: 'https://queue.fal.run/fal-ai/ffmpeg-api/requests/mix_1',
    });
    expect(mocks.mockFetch).toHaveBeenCalledTimes(1);
    const [endpoint, init] = mocks.mockFetch.mock.calls[0] as [string, RequestInit];
    expect(endpoint).toBe('https://queue.fal.run/fal-ai/ffmpeg-api/compose');
    const parsedBody = JSON.parse(String(init.body)) as { tracks: Array<{ id: string }> };
    expect(parsedBody.tracks.map((t) => t.id)).toEqual(['primary_video', 'voiceover', 'bgm_bed']);
  });

  it('returns completed immediately when fal.ai returns video.url synchronously', async () => {
    mocks.mockFetch.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          video: { url: 'https://v3b.fal.media/files/final-3bus.mp4' },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    const outcome = await submitFalMultiAudioVideoMixJob({
      videoUrl: 'https://v3b.fal.media/files/merged.mp4',
      voiceoverUrl: 'https://v3b.fal.media/files/vo.mp3',
      bgmUrl: 'https://v3b.fal.media/files/bgm.mp3',
      totalDurationSec: 20,
      apiKey: 'fal_test_key',
      userId: 'user_tenant_1',
    });

    expect(outcome).toEqual({
      kind: 'completed',
      outputVideoUrl: 'https://v3b.fal.media/files/final-3bus.mp4',
    });
    expect(mocks.mockRecordSuccess).toHaveBeenCalledWith('fal-ffmpeg-compose', 'user_tenant_1');
  });

  it('rejects untrusted immediate output URLs returned by fal.ai', async () => {
    mocks.mockFetch.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          video: { url: 'http://169.254.169.254/latest/meta-data' },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    const outcome = await submitFalMultiAudioVideoMixJob({
      videoUrl: 'https://v3b.fal.media/files/merged.mp4',
      voiceoverUrl: 'https://v3b.fal.media/files/vo.mp3',
      totalDurationSec: 20,
      apiKey: 'fal_test_key',
    });

    expect(outcome).toEqual({ kind: 'degraded', reason: 'FAL_OUTPUT_URL_UNTRUSTED' });
  });

  it('degrades cleanly on SSRF private URL, missing API key, open breaker, or HTTP error', async () => {
    const missingKey = await submitFalMultiAudioVideoMixJob({
      videoUrl: 'https://v3b.fal.media/files/merged.mp4',
      voiceoverUrl: 'https://v3b.fal.media/files/vo.mp3',
      totalDurationSec: 20,
      apiKey: '  ',
    });
    expect(missingKey).toEqual({ kind: 'degraded', reason: 'FAL_API_KEY_MISSING' });

    const ssrfBlocked = await submitFalMultiAudioVideoMixJob({
      videoUrl: 'https://127.0.0.1/private.mp4',
      voiceoverUrl: 'https://v3b.fal.media/files/vo.mp3',
      totalDurationSec: 20,
      apiKey: 'fal_test_key',
    });
    expect(ssrfBlocked).toEqual({ kind: 'degraded', reason: 'MULTI_AUDIO_COMPOSE_TRACKS_INVALID' });

    mocks.mockShouldAllowRequest.mockReturnValueOnce(false);
    const breakerOpen = await submitFalMultiAudioVideoMixJob({
      videoUrl: 'https://v3b.fal.media/files/merged.mp4',
      voiceoverUrl: 'https://v3b.fal.media/files/vo.mp3',
      totalDurationSec: 20,
      apiKey: 'fal_test_key',
    });
    expect(breakerOpen).toEqual({ kind: 'degraded', reason: 'FAL_CIRCUIT_BREAKER_OPEN' });

    mocks.mockFetch.mockResolvedValueOnce(new Response('busy', { status: 503 }));
    const httpErr = await submitFalMultiAudioVideoMixJob({
      videoUrl: 'https://v3b.fal.media/files/merged.mp4',
      voiceoverUrl: 'https://v3b.fal.media/files/vo.mp3',
      totalDurationSec: 20,
      apiKey: 'fal_test_key',
    });
    expect(httpErr).toEqual({ kind: 'degraded', reason: 'FAL_SUBMIT_HTTP_503' });
    expect(mocks.mockRecordFailure).toHaveBeenCalledTimes(1);
  });
});
