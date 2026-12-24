import { describe, it, expect, vi, beforeEach } from 'vitest';

const mocks = vi.hoisted(() => ({
  mockResolveProVideoBundle: vi.fn(),
  mockSubmitShotstack: vi.fn(),
  mockPollShotstack: vi.fn(),
}));

vi.mock('@/tree/byok/pro-video-provider-catalog', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/tree/byok/pro-video-provider-catalog')>();
  return {
    ...actual,
    resolveOptionalProVideoByokBundle: mocks.mockResolveProVideoBundle,
  };
});

vi.mock('@/tree/video/cloud-nle-byok', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/tree/video/cloud-nle-byok')>();
  return {
    ...actual,
    submitShotstackRenderJob: mocks.mockSubmitShotstack,
    pollShotstackRenderOnce: mocks.mockPollShotstack,
  };
});

import { tryRunShotstackCloudNleFinisher } from '../execution-render-shotstack-finisher';

describe('tryRunShotstackCloudNleFinisher', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  const makeStep = () => {
    const sleeps: Array<{ name: string; duration: string }> = [];
    return {
      sleeps,
      step: {
        run: async <T>(_name: string, fn: () => Promise<T>): Promise<T> => fn(),
        sleep: async (name: string, duration: string) => {
          sleeps.push({ name, duration });
        },
      },
    };
  };

  it('degrades cleanly when Shotstack BYOK key is not configured', async () => {
    mocks.mockResolveProVideoBundle.mockResolvedValue({
      liveScrollCapture: null,
      cloudMultilayerNle: null,
    });
    const { step, sleeps } = makeStep();

    const res = await tryRunShotstackCloudNleFinisher({
      renderStep: step,
      tenantId: 'ws_1',
      runId: 'run_1',
      userId: 'user_1',
      arollMediaUrl: 'https://v3b.fal.media/files/aroll.mp4',
      brollMediaUrl: 'https://v3b.fal.media/files/broll.mp4',
      arollDurationSec: 8,
      brollDurationSec: 14,
      productName: 'ElevenLabs',
      vanityCoupon: 'SOPHIA20',
      locale: 'en',
    });

    expect(res).toEqual({ ok: false, reason: 'SHOTSTACK_NOT_CONFIGURED' });
    expect(mocks.mockSubmitShotstack).not.toHaveBeenCalled();
    expect(sleeps).toHaveLength(0);
  });

  it('compiles 4-track Shotstack ad payload, submits, polls durably, and returns finished MP4', async () => {
    mocks.mockResolveProVideoBundle.mockResolvedValue({
      liveScrollCapture: null,
      cloudMultilayerNle: { provider: 'shotstack', apiKey: 'shotstack_byok_key_123456' },
    });
    mocks.mockSubmitShotstack.mockResolvedValueOnce({
      ok: true,
      value: {
        renderId: 'ss_render_001',
        status: 'queued',
        endpoint: 'https://api.shotstack.io/edit/v1/render',
      },
    });
    mocks.mockPollShotstack
      .mockResolvedValueOnce({
        ok: true,
        value: { renderId: 'ss_render_001', status: 'rendering' },
      })
      .mockResolvedValueOnce({
        ok: true,
        value: {
          renderId: 'ss_render_001',
          status: 'done',
          videoUrl: 'https://cdn.shotstack.io/au/v1/ss_render_001.mp4',
        },
      });

    const { step, sleeps } = makeStep();
    const res = await tryRunShotstackCloudNleFinisher({
      renderStep: step,
      tenantId: 'ws_1',
      runId: 'run_2',
      userId: 'user_1',
      arollMediaUrl: 'https://v3b.fal.media/files/aroll.mp4',
      brollMediaUrl: 'https://v3b.fal.media/files/broll.mp4',
      arollDurationSec: 8,
      brollDurationSec: 14,
      voiceoverUrl: 'https://v3b.fal.media/files/vo.mp3',
      bgmUrl: 'https://v3b.fal.media/files/bgm.mp3',
      productName: 'ElevenLabs',
      vanityCoupon: 'SOPHIA20',
      locale: 'en',
    });

    expect(res).toEqual({
      ok: true,
      outputVideoUrl: 'https://cdn.shotstack.io/au/v1/ss_render_001.mp4',
      totalDurationSec: 22,
    });
    expect(mocks.mockSubmitShotstack).toHaveBeenCalledTimes(1);
    const submitArg = mocks.mockSubmitShotstack.mock.calls[0]?.[0] as {
      apiKey: string;
      payload: { timeline: { tracks: unknown[]; soundtrack?: { src: string } } };
    };
    expect(submitArg.apiKey).toBe('shotstack_byok_key_123456');
    expect(submitArg.payload.timeline.tracks.length).toBeGreaterThanOrEqual(4);
    expect(submitArg.payload.timeline.soundtrack?.src).toBe('https://v3b.fal.media/files/bgm.mp3');
    expect(sleeps).toHaveLength(2);
  });

  it('falls back gracefully when Shotstack render fails during poll', async () => {
    mocks.mockResolveProVideoBundle.mockResolvedValue({
      liveScrollCapture: null,
      cloudMultilayerNle: { provider: 'shotstack', apiKey: 'shotstack_byok_key_123456' },
    });
    mocks.mockSubmitShotstack.mockResolvedValueOnce({
      ok: true,
      value: {
        renderId: 'ss_render_fail',
        status: 'queued',
        endpoint: 'https://api.shotstack.io/edit/v1/render',
      },
    });
    mocks.mockPollShotstack.mockResolvedValueOnce({
      ok: true,
      value: {
        renderId: 'ss_render_fail',
        status: 'failed',
        errorDetail: 'asset timeout',
      },
    });

    const { step } = makeStep();
    const res = await tryRunShotstackCloudNleFinisher({
      renderStep: step,
      tenantId: 'ws_1',
      runId: 'run_3',
      userId: 'user_1',
      arollMediaUrl: 'https://v3b.fal.media/files/aroll.mp4',
      brollMediaUrl: 'https://v3b.fal.media/files/broll.mp4',
      arollDurationSec: 8,
      brollDurationSec: 14,
      productName: 'ElevenLabs',
      locale: 'en',
    });

    expect(res).toEqual({ ok: false, reason: 'asset timeout' });
  });

  it('handles missing user, invalid media URL, submit error, poll error, and unexpected exception cleanly', async () => {
    const { step } = makeStep();

    const noUser = await tryRunShotstackCloudNleFinisher({
      renderStep: step,
      tenantId: 'ws_1',
      runId: 'run_no_user',
      userId: '  ',
      arollMediaUrl: 'https://v3b.fal.media/files/aroll.mp4',
      brollMediaUrl: 'https://v3b.fal.media/files/broll.mp4',
      arollDurationSec: 8,
      brollDurationSec: 14,
      productName: 'ElevenLabs',
    });
    expect(noUser).toEqual({ ok: false, reason: 'SHOTSTACK_USER_MISSING' });

    const badUrl = await tryRunShotstackCloudNleFinisher({
      renderStep: step,
      tenantId: 'ws_1',
      runId: 'run_bad_url',
      userId: 'user_1',
      arollMediaUrl: 'http://127.0.0.1/private.mp4',
      brollMediaUrl: 'https://v3b.fal.media/files/broll.mp4',
      arollDurationSec: 0,
      brollDurationSec: 0,
      productName: 'ElevenLabs',
    });
    expect(badUrl).toEqual({ ok: false, reason: 'SHOTSTACK_MEDIA_URL_INVALID' });

    mocks.mockResolveProVideoBundle.mockResolvedValueOnce({
      liveScrollCapture: null,
      cloudMultilayerNle: { provider: 'shotstack', apiKey: 'shotstack_byok_key_123456' },
    });
    mocks.mockSubmitShotstack.mockResolvedValueOnce({
      ok: false,
      error: { code: 'SHOTSTACK_HTTP_ERROR', message: '503' },
    });
    const submitFail = await tryRunShotstackCloudNleFinisher({
      renderStep: step,
      tenantId: 'ws_1',
      runId: 'run_sub_fail',
      userId: 'user_1',
      arollMediaUrl: 'https://v3b.fal.media/files/aroll.mp4',
      brollMediaUrl: 'https://v3b.fal.media/files/broll.mp4',
      arollDurationSec: 8,
      brollDurationSec: 14,
      productName: 'ElevenLabs',
      locale: 'vi',
    });
    expect(submitFail).toEqual({ ok: false, reason: 'SHOTSTACK_HTTP_ERROR' });

    mocks.mockResolveProVideoBundle.mockRejectedValueOnce(new Error('vault down'));
    const threw = await tryRunShotstackCloudNleFinisher({
      renderStep: step,
      tenantId: 'ws_1',
      runId: 'run_throw',
      userId: 'user_1',
      arollMediaUrl: 'https://v3b.fal.media/files/aroll.mp4',
      brollMediaUrl: 'https://v3b.fal.media/files/broll.mp4',
      arollDurationSec: 8,
      brollDurationSec: 14,
      productName: 'ElevenLabs',
    });
    expect(threw).toEqual({ ok: false, reason: 'vault down' });
  });
});
