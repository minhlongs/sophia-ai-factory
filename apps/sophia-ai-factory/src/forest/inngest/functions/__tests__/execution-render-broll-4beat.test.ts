import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const mocks = vi.hoisted(() => ({
  mockGetPlatformConfig: vi.fn(),
  mockGenerateImage: vi.fn(),
  mockSubmitSlideshow: vi.fn(),
  mockSubmitI2v: vi.fn(),
  mockSubmitSingleCard: vi.fn(),
  mockSubmitMergeVideos: vi.fn(),
  mockSubmitMergeAudioVideo: vi.fn(),
  mockSubmitMultiAudioMix: vi.fn(),
  mockPollFal: vi.fn(),
  mockSubmitFalVideoJob: vi.fn(),
  mockSubmitVeo31Ingredients: vi.fn(),
  mockSubmitCnCinema: vi.fn(),
  mockSubmitBgm: vi.fn(),
  mockPollBgm: vi.fn(),
  mockSubmitVeo31Dialogue: vi.fn(),
  mockResolveProVideoBundle: vi.fn(),
  mockCaptureLiveScroll: vi.fn(),
  mockStageCustomerMediaBytes: vi.fn(),
  mockSubmitRealUiPanZoom: vi.fn(),
  mockFetchZeroKeyLiveScreenshot: vi.fn(),
}));

vi.mock('@/seed/db/platform-config-repo', () => ({
  getPlatformConfig: mocks.mockGetPlatformConfig,
}));

vi.mock('@/seed/ai/providers/fal-image-provider', () => ({
  FalImageProvider: class MockFalImageProvider {
    generate = mocks.mockGenerateImage;
  },
}));

vi.mock('@/tree/video/providers/fal-aggregator-client', () => ({
  submitFalVideoJob: mocks.mockSubmitFalVideoJob,
}));

vi.mock('@/tree/video/flow-continuity', () => ({
  submitVeo31IngredientsClip: mocks.mockSubmitVeo31Ingredients,
}));

vi.mock('@/tree/video/cn-cinema-director', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/tree/video/cn-cinema-director')>();
  return {
    ...actual,
    submitCnCinemaJobWithFailover: mocks.mockSubmitCnCinema,
  };
});

vi.mock('@/tree/video/commercial-spine', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/tree/video/commercial-spine')>();
  return {
    ...actual,
    submitFalCommercialBgmJob: mocks.mockSubmitBgm,
    pollFalCommercialBgmJob: mocks.mockPollBgm,
    submitVeo31NativeDialogueClip: mocks.mockSubmitVeo31Dialogue,
  };
});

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
    captureLiveSaasScrollingMp4: mocks.mockCaptureLiveScroll,
  };
});

vi.mock('@/land/video/assembly/ffmpeg/serverless-ffmpeg-composer', () => ({
  COMMERCIAL_SMARTPHONE_FPS: 30,
  submitFalSlideshowBrollJob: mocks.mockSubmitSlideshow,
  submitFalI2vMotionClipJob: mocks.mockSubmitI2v,
  submitFalSingleCardVideoJob: mocks.mockSubmitSingleCard,
  submitFalMergeVideosJob: mocks.mockSubmitMergeVideos,
  submitFalMergeAudioVideoJob: mocks.mockSubmitMergeAudioVideo,
  pollFalComposeStatusOnce: mocks.mockPollFal,
}));

vi.mock('@/land/video/assembly/ffmpeg/real-ui-showcase-clip', () => ({
  submitRealUiPanZoomClipJob: mocks.mockSubmitRealUiPanZoom,
}));

vi.mock('@/land/video/storage/byok-media-staging', () => ({
  stageCustomerMediaBytes: mocks.mockStageCustomerMediaBytes,
}));

vi.mock('@/land/video/assembly/ffmpeg/fal-multi-audio-compose', () => ({
  submitFalMultiAudioVideoMixJob: mocks.mockSubmitMultiAudioMix,
}));

vi.mock('@/land/factory/url-to-revenue/zero-key-ui-screenshot', () => ({
  fetchZeroKeyLiveSaasScreenshotUrl: mocks.mockFetchZeroKeyLiveScreenshot,
}));

import {
  generateAndSubmitSunTzu4BeatBroll,
  prepareSunTzu4BeatAssets,
  resolveWorkspaceBrollMode,
  submitMotionProBeatJobs,
  VEO31_FAST_I2V_MODEL,
} from '../execution-render-broll-4beat';
import {
  submitContinuityAnimatedBeatJob,
  VEO31_FLAGSHIP_I2V_MODEL,
} from '../execution-render-broll-cinema-submitter';
import { runDurableMotionPro4BeatBroll } from '../execution-render-broll-motion-steps';

describe('execution-render-broll-4beat & durable motion_pro_i2v', () => {
  const origAppUrl = process.env.NEXT_PUBLIC_APP_URL;
  const origSecret = process.env.RENDER_CARD_SIGNING_SECRET;

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.NEXT_PUBLIC_APP_URL = 'https://aff.mekongmind.com';
    process.env.RENDER_CARD_SIGNING_SECRET = 'test-broll-signing-secret-32chars';
    mocks.mockGetPlatformConfig.mockResolvedValue(null);
    mocks.mockFetchZeroKeyLiveScreenshot.mockResolvedValue(null);
    mocks.mockGenerateImage.mockResolvedValue({
      assetRef: 'https://v3b.fal.media/files/b/still.png',
    });
    mocks.mockSubmitVeo31Ingredients.mockResolvedValue({
      ok: false,
      error: { code: 'FAL_HTTP_422', message: 'Fallback to next tier in test' },
    });
    mocks.mockSubmitCnCinema.mockResolvedValue({
      ok: false,
      error: { code: 'FAL_HTTP_503', message: 'Fallback to Veo 3.1 Fast in test' },
    });
    mocks.mockSubmitBgm.mockResolvedValue({
      ok: false,
      error: { code: 'BGM_SKIPPED_IN_TEST', message: 'No BGM in default test' },
    });
    mocks.mockStageCustomerMediaBytes.mockRejectedValue(new Error('BGM_STAGING_SKIPPED_IN_TEST'));
    mocks.mockSubmitRealUiPanZoom.mockResolvedValue({
      kind: 'completed',
      outputVideoUrl: 'https://v3b.fal.media/files/b/real-ui-panzoom.mp4',
    });
    mocks.mockResolveProVideoBundle.mockResolvedValue({
      liveScrollCapture: null,
      cloudMultilayerNle: null,
    });
  });

  afterEach(() => {
    if (origAppUrl === undefined) delete process.env.NEXT_PUBLIC_APP_URL;
    else process.env.NEXT_PUBLIC_APP_URL = origAppUrl;
    if (origSecret === undefined) delete process.env.RENDER_CARD_SIGNING_SECRET;
    else process.env.RENDER_CARD_SIGNING_SECRET = origSecret;
  });

  it('resolves workspace B-Roll preference when explicit mode is omitted', async () => {
    mocks.mockGetPlatformConfig.mockResolvedValueOnce('motion_pro_i2v');
    expect(await resolveWorkspaceBrollMode('ws_1')).toBe('motion_pro_i2v');
    expect(await resolveWorkspaceBrollMode('ws_1', 'standard_4beat')).toBe('standard_4beat');
  });

  it('submits 5 non-face animated beats with 0 data_cards and never feeds speaker portrait into silent B-Roll I2V', async () => {
    mocks.mockSubmitFalVideoJob.mockResolvedValue({
      ok: true,
      value: {
        jobId: 'veo_1',
        aggregator: 'fal-ai',
        modelId: VEO31_FAST_I2V_MODEL,
        status: 'QUEUED',
        statusUrl: 'https://queue.fal.run/veo/status/1',
        responseUrl: 'https://queue.fal.run/veo/response/1',
        estimatedCostUsd: 0.6,
      },
    });
    mocks.mockGenerateImage.mockResolvedValue({
      assetRef: 'https://v3b.fal.media/files/b/non-face-macro.png',
    });
    mocks.mockSubmitSingleCard.mockResolvedValue({
      kind: 'completed',
      outputVideoUrl: 'https://v3b.fal.media/files/b/cta-card.mp4',
    });

    const speakerPortraitUrl = 'https://v3b.fal.media/files/speaker-face-portrait.png';
    const prepared = await prepareSunTzu4BeatAssets({
      tenantId: 'ws_1',
      runId: 'run_veo1',
      scriptBody: 'Hook. Pain. Proof. Workflow. CTA.',
      falApiKey: 'fal_test_key',
      brollMode: 'motion_pro_i2v',
      dispatchMeta: {
        productName: 'Linear App',
        vanityCoupon: 'SOPHIA20',
        creatorAvatarUrl: speakerPortraitUrl,
      },
    });
    expect(prepared.ok).toBe(true);
    if (!prepared.ok) return;
    expect(prepared.kolIngredientUrl).toBe(speakerPortraitUrl);
    expect(prepared.resolvedBeats.slice(0, 4).every((b) => b.beat.kind !== 'data_card')).toBe(true);
    expect(prepared.resolvedBeats[4].beat.kind).toBe('data_card');
    expect(prepared.resolvedBeats[4].beat.role).toBe('cta_coupon_card');
    expect(prepared.resolvedBeats.every((b) => b.url !== speakerPortraitUrl)).toBe(true);

    const jobs = await submitMotionProBeatJobs({
      resolvedBeats: prepared.resolvedBeats,
      brollDurationSec: 24,
      falApiKey: 'fal_test_key',
      maxRenderCostCents: 250,
      kolIngredientUrl: prepared.kolIngredientUrl,
    });

    expect(jobs).toHaveLength(5);
    expect(mocks.mockSubmitFalVideoJob).toHaveBeenCalledTimes(4);
    expect(mocks.mockSubmitFalVideoJob).toHaveBeenCalledWith(
      'fal_test_key',
      VEO31_FLAGSHIP_I2V_MODEL,
      expect.objectContaining({
        aspectRatio: '9:16',
        durationSec: 4,
        generateAudio: false,
        imageUrl: 'https://v3b.fal.media/files/b/non-face-macro.png',
      }),
    );
    for (const call of mocks.mockSubmitFalVideoJob.mock.calls) {
      expect(call[2]?.imageUrl).not.toBe(speakerPortraitUrl);
    }
    expect(mocks.mockSubmitVeo31Ingredients).not.toHaveBeenCalled();
    expect(mocks.mockSubmitCnCinema).not.toHaveBeenCalled();
    expect(mocks.mockSubmitSingleCard).toHaveBeenCalledTimes(1); // Beat 5 closing CTA coupon card
    expect(mocks.mockSubmitI2v).not.toHaveBeenCalled();
  });

  it('falls back to Wan 2.2 720p when budget < 120c or Veo 3.1 fails, and card MP4 if Wan degrades', async () => {
    mocks.mockSubmitI2v
      .mockResolvedValueOnce({
        kind: 'completed',
        outputVideoUrl: 'https://v3b.fal.media/files/b/wan720.mp4',
      })
      .mockResolvedValue({ kind: 'degraded', reason: 'FAL_I2V_CIRCUIT_BREAKER_OPEN' });
    mocks.mockSubmitSingleCard.mockResolvedValue({
      kind: 'completed',
      outputVideoUrl: 'https://v3b.fal.media/files/b/card-fallback.mp4',
    });

    const prepared = await prepareSunTzu4BeatAssets({
      tenantId: 'ws_1',
      runId: 'run_wan1',
      scriptBody: 'Hook. Pain. Proof. Workflow. CTA.',
      falApiKey: 'fal_test_key',
      brollMode: 'motion_pro_i2v',
    });
    expect(prepared.ok).toBe(true);
    if (!prepared.ok) return;

    const jobs = await submitMotionProBeatJobs({
      resolvedBeats: prepared.resolvedBeats,
      brollDurationSec: 24,
      falApiKey: 'fal_test_key',
      maxRenderCostCents: 90,
    });

    expect(mocks.mockSubmitFalVideoJob).not.toHaveBeenCalled();
    expect(mocks.mockSubmitI2v).toHaveBeenCalledTimes(4);
    expect(mocks.mockSubmitSingleCard).toHaveBeenCalledTimes(4); // 3 degraded Wan fallbacks + 1 Beat 5 CTA card
    expect(jobs.every((j) => j.kind === 'completed')).toBe(true);
  });

  it('orchestrates durable step.sleep polling, per-beat card fallback, merge-videos, and merge-audio-video', async () => {
    mocks.mockSubmitFalVideoJob
      .mockResolvedValueOnce({
        ok: true,
        value: {
          jobId: 'veo_b1',
          aggregator: 'fal-ai',
          modelId: VEO31_FAST_I2V_MODEL,
          status: 'QUEUED',
          statusUrl: 'https://queue.fal.run/veo/status/b1',
          responseUrl: 'https://queue.fal.run/veo/response/b1',
          estimatedCostUsd: 0.6,
        },
      })
      .mockResolvedValueOnce({
        ok: true,
        value: {
          jobId: 'veo_b2',
          aggregator: 'fal-ai',
          modelId: VEO31_FAST_I2V_MODEL,
          status: 'COMPLETED',
          videoUrl: 'https://v3b.fal.media/files/b/card-clip.mp4',
          estimatedCostUsd: 0.6,
        },
      })
      .mockResolvedValueOnce({
        ok: true,
        value: {
          jobId: 'veo_b3',
          aggregator: 'fal-ai',
          modelId: VEO31_FAST_I2V_MODEL,
          status: 'QUEUED',
          statusUrl: 'https://queue.fal.run/veo/status/b3',
          responseUrl: 'https://queue.fal.run/veo/response/b3',
          estimatedCostUsd: 0.6,
        },
      })
      .mockResolvedValue({
        ok: true,
        value: {
          jobId: 'veo_rest',
          aggregator: 'fal-ai',
          modelId: VEO31_FAST_I2V_MODEL,
          status: 'COMPLETED',
          videoUrl: 'https://v3b.fal.media/files/b/card-clip.mp4',
          estimatedCostUsd: 0.6,
        },
      });
    mocks.mockSubmitSingleCard.mockResolvedValue({
      kind: 'completed',
      outputVideoUrl: 'https://v3b.fal.media/files/b/card-clip.mp4',
    });
    // Poll 1: b1 completes, b3 fails -> b3 triggers single-card fallback and completes immediately!
    mocks.mockPollFal
      .mockResolvedValueOnce({
        status: 'COMPLETED',
        outputVideoUrl: 'https://v3b.fal.media/files/b/veo-beat1.mp4',
      })
      .mockResolvedValueOnce({ status: 'FAILED', error: 'veo timeout' });
    mocks.mockSubmitMergeVideos.mockResolvedValueOnce({
      kind: 'completed',
      outputVideoUrl: 'https://v3b.fal.media/files/b/merged-4beat.mp4',
    });
    mocks.mockSubmitMergeAudioVideo.mockResolvedValueOnce({
      kind: 'completed',
      outputVideoUrl: 'https://v3b.fal.media/files/b/muxed-4beat.mp4',
    });

    const sleepCalls: Array<{ name: string; duration: string }> = [];
    const renderStep = {
      run: async <T>(_name: string, fn: () => Promise<T>): Promise<T> => fn(),
      sleep: async (name: string, duration: string) => {
        sleepCalls.push({ name, duration });
      },
    };

    const res = await runDurableMotionPro4BeatBroll({
      renderStep,
      tenantId: 'ws_1',
      runId: 'run_durable_1',
      scriptBody: 'Hook. Pain. Proof. Workflow. CTA.',
      brollDurationSec: 24,
      voiceoverUrl: 'https://v3b.fal.media/files/b/vo.mp3',
      maxRenderCostCents: 250,
      resolveFalKey: async () => 'fal_test_key',
      pollFalLoop: async () => ({
        kind: 'completed',
        outputVideoUrl: 'https://v3b.fal.media/files/b/unused.mp4',
      }),
    });

    expect(res).toEqual({
      kind: 'completed',
      outputVideoUrl: 'https://v3b.fal.media/files/b/muxed-4beat.mp4',
      brollAudioEmbedded: true,
    });
    expect(sleepCalls).toEqual([{ name: 'await-motion-beats-1', duration: '3s' }]);
    expect(mocks.mockSubmitMergeVideos).toHaveBeenCalledWith(
      expect.objectContaining({
        videoUrls: [
          'https://v3b.fal.media/files/b/veo-beat1.mp4',
          'https://v3b.fal.media/files/b/card-clip.mp4',
          'https://v3b.fal.media/files/b/card-clip.mp4',
          'https://v3b.fal.media/files/b/card-clip.mp4',
          'https://v3b.fal.media/files/b/card-clip.mp4',
        ],
        targetFps: 30,
        resolution: { width: 1080, height: 1920 },
      }),
    );
    expect(mocks.mockSubmitMergeAudioVideo).toHaveBeenCalledWith({
      videoUrl: 'https://v3b.fal.media/files/b/merged-4beat.mp4',
      audioUrl: 'https://v3b.fal.media/files/b/vo.mp3',
      videoFill: 'freeze',
      apiKey: 'fal_test_key',
    });
  });

  it('returns failed when fewer than 2 visual beats resolve', async () => {
    delete process.env.NEXT_PUBLIC_APP_URL;
    mocks.mockGenerateImage.mockRejectedValue(new Error('fal 500'));

    const res = await generateAndSubmitSunTzu4BeatBroll({
      tenantId: 'ws_1',
      runId: 'run_err',
      scriptBody: 'Hook. Pain.',
      falApiKey: 'fal_test_key',
      brollDurationSec: 20,
    });

    expect(res.kind).toBe('failed');
    if (res.kind === 'failed') {
      expect(res.reason).toContain('AUTO_BROLL_IMAGE_GENERATION_FAILED');
    }
  });

  it('keeps Flux editorial stills in standard_4beat even when creatorAvatarUrl is set and rejects private SSRF URLs', async () => {
    const standard = await prepareSunTzu4BeatAssets({
      tenantId: 'ws_1',
      runId: 'run_std_avatar',
      scriptBody: 'Hook. Pain. Proof. Workflow. CTA.',
      falApiKey: 'fal_test_key',
      brollMode: 'standard_4beat',
      dispatchMeta: {
        creatorAvatarUrl: 'https://v3b.fal.media/files/avatar-static.png',
      },
    });
    expect(standard.ok).toBe(true);
    if (!standard.ok) return;
    expect(standard.kolIngredientUrl).toBeUndefined();
    expect(mocks.mockGenerateImage).toHaveBeenCalledTimes(2);
    expect(standard.resolvedBeats[0].url).toBe('https://v3b.fal.media/files/b/still.png');

    mocks.mockGenerateImage.mockClear();
    const ssrfAttempt = await prepareSunTzu4BeatAssets({
      tenantId: 'ws_1',
      runId: 'run_ssrf',
      scriptBody: 'Hook. Pain. Proof. Workflow. CTA.',
      falApiKey: 'fal_test_key',
      brollMode: 'motion_pro_i2v',
      dispatchMeta: {
        creatorAvatarUrl: 'https://169.254.169.254/latest/meta-data',
        proofCard: {
          title: 'Unsafe',
          proofBullets: ['Fast'],
          demoVideoUrls: ['https://127.0.0.1/internal.mp4'],
        },
      },
    });
    expect(ssrfAttempt.ok).toBe(true);
    if (!ssrfAttempt.ok) return;
    expect(ssrfAttempt.kolIngredientUrl).toBeUndefined();
    expect(ssrfAttempt.resolvedBeats.some((b) => b.url.includes('127.0.0.1'))).toBe(false);
    expect(ssrfAttempt.resolvedBeats.some((b) => b.url.includes('169.254.169.254'))).toBe(false);
  });

  it('handles Veo immediate completion, Veo failure -> Wan queued, and queued merge/mux polling without voiceover', async () => {
    let flagshipCalls = 0;
    mocks.mockSubmitFalVideoJob.mockImplementation(async (_apiKey: string, modelId: string) => {
      if (modelId === VEO31_FLAGSHIP_I2V_MODEL) {
        flagshipCalls += 1;
        if (flagshipCalls === 1) {
          return {
            ok: true,
            value: {
              jobId: 'veo_imm',
              aggregator: 'fal-ai',
              modelId: VEO31_FLAGSHIP_I2V_MODEL,
              status: 'COMPLETED',
              videoUrl: 'https://v3b.fal.media/files/b/veo-imm.mp4',
              estimatedCostUsd: 0.6,
            },
          };
        }
        if (flagshipCalls === 2) {
          return {
            ok: false,
            error: { code: 'HTTP_503', message: 'veo flagship busy' },
          };
        }
      }
      if (modelId === VEO31_FAST_I2V_MODEL) {
        return {
          ok: false,
          error: { code: 'HTTP_503', message: 'veo fast busy' },
        };
      }
      return {
        ok: true,
        value: {
          jobId: 'veo_other',
          aggregator: 'fal-ai',
          modelId,
          status: 'COMPLETED',
          videoUrl: 'https://v3b.fal.media/files/b/veo-other.mp4',
          estimatedCostUsd: 0.6,
        },
      };
    });
    mocks.mockSubmitI2v.mockResolvedValueOnce({
      kind: 'queued',
      statusUrl: 'https://queue.fal.run/wan/status/1',
      responseUrl: 'https://queue.fal.run/wan/resp/1',
    });

    // Poll 1: wan IN_PROGRESS
    // Poll 2: wan COMPLETED
    mocks.mockPollFal
      .mockResolvedValueOnce({ status: 'IN_PROGRESS', responseUrl: 'https://queue.fal.run/wan/resp/1b' })
      .mockResolvedValueOnce({ status: 'COMPLETED', outputVideoUrl: 'https://v3b.fal.media/files/b/wan-done.mp4' });

    mocks.mockSubmitMergeVideos.mockResolvedValueOnce({
      kind: 'queued',
      statusUrl: 'https://queue.fal.run/merge/status/1',
      responseUrl: 'https://queue.fal.run/merge/resp/1',
    });

    const renderStep = {
      run: async <T>(_name: string, fn: () => Promise<T>): Promise<T> => fn(),
      sleep: vi.fn(async () => undefined),
    };

    const res = await runDurableMotionPro4BeatBroll({
      renderStep,
      tenantId: 'ws_1',
      runId: 'run_durable_2',
      scriptBody: 'Hook. Pain. Proof. Workflow. CTA.',
      brollDurationSec: 24,
      maxRenderCostCents: 250,
      resolveFalKey: async () => 'fal_test_key',
      pollFalLoop: async () => ({
        kind: 'completed',
        outputVideoUrl: 'https://v3b.fal.media/files/b/merged-no-vo.mp4',
      }),
    });

    expect(res).toEqual({
      kind: 'completed',
      outputVideoUrl: 'https://v3b.fal.media/files/b/merged-no-vo.mp4',
      brollAudioEmbedded: false,
    });
    expect(renderStep.sleep).toHaveBeenCalledTimes(2);
  });

  it('fails cleanly when FAL key is missing or merge/mux times out', async () => {
    const renderStep = {
      run: async <T>(_name: string, fn: () => Promise<T>): Promise<T> => fn(),
      sleep: vi.fn(async () => undefined),
    };

    const noKey = await runDurableMotionPro4BeatBroll({
      renderStep,
      tenantId: 'ws_1',
      runId: 'run_nokey',
      scriptBody: 'Hook. Pain. Proof. Workflow. CTA.',
      brollDurationSec: 20,
      resolveFalKey: async () => null,
      pollFalLoop: async () => ({ kind: 'timeout' }),
    });
    expect(noKey).toEqual({ kind: 'failed', reason: 'FAL_API_KEY_MISSING' });

    mocks.mockSubmitFalVideoJob.mockResolvedValue({
      ok: true,
      value: {
        jobId: 'veo_ok',
        aggregator: 'fal-ai',
        modelId: VEO31_FAST_I2V_MODEL,
        status: 'COMPLETED',
        videoUrl: 'https://v3b.fal.media/files/b/veo-ok.mp4',
        estimatedCostUsd: 0.6,
      },
    });
    mocks.mockSubmitSingleCard.mockResolvedValue({
      kind: 'completed',
      outputVideoUrl: 'https://v3b.fal.media/files/b/card-ok.mp4',
    });
    mocks.mockSubmitMergeVideos.mockResolvedValueOnce({
      kind: 'queued',
      statusUrl: 'https://queue.fal.run/merge/status/t',
      responseUrl: 'https://queue.fal.run/merge/resp/t',
    });

    const mergeTimeout = await runDurableMotionPro4BeatBroll({
      renderStep,
      tenantId: 'ws_1',
      runId: 'run_timeout',
      scriptBody: 'Hook. Pain. Proof. Workflow. CTA.',
      brollDurationSec: 20,
      voiceoverUrl: 'https://v3b.fal.media/files/b/vo.mp3',
      resolveFalKey: async () => 'fal_test_key',
      pollFalLoop: async () => ({ kind: 'timeout' }),
    });
    expect(mergeTimeout).toEqual({
      kind: 'failed',
      reason: 'MOTION_PRO_MERGE_FAILED: merge-videos timed out',
    });
  });

  it('captures live scrolling SaaS MP4 via optional ScreenshotOne BYOK key for Beat 2 and falls back cleanly on error', async () => {
    mocks.mockResolveProVideoBundle.mockResolvedValueOnce({
      liveScrollCapture: { provider: 'screenshotone', apiKey: 's1_test_key_123456' },
      cloudMultilayerNle: null,
    });
    mocks.mockCaptureLiveScroll.mockResolvedValueOnce({
      ok: true,
      value: {
        videoUrl: 'https://cdn.screenshotone.com/elevenlabs-scroll.mp4',
        provider: 'screenshotone',
        durationSec: 6,
      },
    });

    const prepared = await prepareSunTzu4BeatAssets({
      tenantId: 'ws_1',
      runId: 'run_scroll_ok',
      userId: 'user_1',
      scriptBody: 'Hook. Pain. Proof. Workflow. CTA.',
      falApiKey: 'fal_test_key',
      brollMode: 'motion_pro_i2v',
      dispatchMeta: {
        productName: 'ElevenLabs',
        productUrl: 'https://elevenlabs.io',
      },
    });
    expect(prepared.ok).toBe(true);
    if (!prepared.ok) return;
    expect(prepared.resolvedBeats[1].beat.kind).toBe('demo_video');
    expect(prepared.resolvedBeats[1].url).toBe('https://cdn.screenshotone.com/elevenlabs-scroll.mp4');

    // Graceful fallback when capture fails
    mocks.mockResolveProVideoBundle.mockResolvedValueOnce({
      liveScrollCapture: { provider: 'urlbox', apiKey: 'ub_test_key_123456' },
      cloudMultilayerNle: null,
    });
    mocks.mockCaptureLiveScroll.mockResolvedValueOnce({
      ok: false,
      error: { code: 'PROVIDER_HTTP_ERROR', message: 'timeout' },
    });

    const fallbackPrepared = await prepareSunTzu4BeatAssets({
      tenantId: 'ws_1',
      runId: 'run_scroll_fb',
      userId: 'user_1',
      scriptBody: 'Hook. Pain. Proof. Workflow. CTA.',
      falApiKey: 'fal_test_key',
      brollMode: 'motion_pro_i2v',
      dispatchMeta: {
        productName: 'ElevenLabs',
        productUrl: 'https://elevenlabs.io',
      },
    });
    expect(fallbackPrepared.ok).toBe(true);
    if (!fallbackPrepared.ok) return;
    expect(fallbackPrepared.resolvedBeats[1].beat.kind).toBe('ai_visual');
  });

  it('synthesizes pre-ducked -20dB WAV bed + room tone into 3-bus submitFalMultiAudioVideoMixJob at 30fps without cassetteai', async () => {
    mocks.mockSubmitFalVideoJob.mockResolvedValue({
      ok: true,
      value: {
        jobId: 'veo_bgm',
        aggregator: 'fal-ai',
        modelId: VEO31_FAST_I2V_MODEL,
        status: 'COMPLETED',
        videoUrl: 'https://v3b.fal.media/files/b/veo-beat.mp4',
        estimatedCostUsd: 0.6,
      },
    });
    mocks.mockSubmitMergeVideos.mockResolvedValueOnce({
      kind: 'completed',
      outputVideoUrl: 'https://v3b.fal.media/files/b/merged-bgm.mp4',
    });
    mocks.mockStageCustomerMediaBytes.mockResolvedValueOnce({
      url: 'https://v3b.fal.media/files/b/bgm-ducked-roomtone.wav',
      storageKey: 'fal-storage/bgm-ducked-roomtone.wav',
      provider: 'fal_storage',
    });
    mocks.mockSubmitMultiAudioMix.mockResolvedValueOnce({
      kind: 'completed',
      outputVideoUrl: 'https://v3b.fal.media/files/b/final-3bus.mp4',
    });

    const renderStep = {
      run: async <T>(_name: string, fn: () => Promise<T>): Promise<T> => fn(),
      sleep: vi.fn(async () => undefined),
    };

    const res = await runDurableMotionPro4BeatBroll({
      renderStep,
      tenantId: 'ws_1',
      runId: 'run_3bus',
      scriptBody: 'Hook. Pain. Proof. Workflow. CTA.',
      brollDurationSec: 18,
      voiceoverUrl: 'https://v3b.fal.media/files/b/vo.mp3',
      maxRenderCostCents: 250,
      userId: 'user_1',
      resolveFalKey: async () => 'fal_test_key',
      pollFalLoop: async () => ({
        kind: 'completed',
        outputVideoUrl: 'https://v3b.fal.media/files/b/unused.mp4',
      }),
    });

    expect(res).toEqual({
      kind: 'completed',
      outputVideoUrl: 'https://v3b.fal.media/files/b/final-3bus.mp4',
      brollAudioEmbedded: true,
    });
    expect(mocks.mockSubmitMergeVideos).toHaveBeenCalledWith(
      expect.objectContaining({ targetFps: 30 }),
    );
    expect(mocks.mockStageCustomerMediaBytes).toHaveBeenCalledWith(
      expect.objectContaining({
        filename: 'bgm-ducked-roomtone.wav',
        contentType: 'audio/wav',
      }),
    );
    expect(mocks.mockSubmitBgm).not.toHaveBeenCalled();
    expect(mocks.mockSubmitMultiAudioMix).toHaveBeenCalledWith({
      videoUrl: 'https://v3b.fal.media/files/b/merged-bgm.mp4',
      voiceoverUrl: 'https://v3b.fal.media/files/b/vo.mp3',
      bgmUrl: 'https://v3b.fal.media/files/b/bgm-ducked-roomtone.wav',
      totalDurationSec: 18,
      apiKey: 'fal_test_key',
      userId: 'user_1',
    });
    expect(mocks.mockSubmitMergeAudioVideo).not.toHaveBeenCalled();
  });

  it('routes dialogue beats through Veo 3.1 native dialogue when veo31NativeDialogue is true', async () => {
    mocks.mockSubmitVeo31Dialogue.mockResolvedValueOnce({
      ok: true,
      value: {
        jobId: 'veo_dlg_1',
        modelId: 'fal-ai/veo3.1/reference-to-video',
        status: 'COMPLETED',
        generateAudio: true,
        prompt: 'UGC dialogue',
        spokenWordCount: 5,
        videoUrl: 'https://v3b.fal.media/files/b/veo-dialogue.mp4',
        estimatedCostUsd: 0.8,
        estimatedCostCents: 80,
      },
    });

    const jobs = await submitMotionProBeatJobs({
      kolIngredientUrl: 'https://v3b.fal.media/files/speaker-portrait.png',
      veo31NativeDialogue: true,
      productName: 'ElevenLabs',
      locale: 'en',
      resolvedBeats: [
        {
          beat: {
            beatIndex: 1,
            role: 'pain_agitation',
            kind: 'ai_visual',
            animateInMotionPro: true,
            targetDurationSec: 4,
            prompt: 'non-face macro prompt strictly NO human face',
            captionLine: 'ElevenLabs cuts voiceover time fast',
          },
          url: 'https://v3b.fal.media/files/macro-bg.png',
        },
      ],
      brollDurationSec: 16,
      falApiKey: 'fal_test_key',
      maxRenderCostCents: 250,
    });

    expect(mocks.mockSubmitVeo31Dialogue).toHaveBeenCalledWith(
      expect.objectContaining({
        spokenLine: 'ElevenLabs cuts voiceover time fast',
        referenceImageUrls: ['https://v3b.fal.media/files/speaker-portrait.png'],
      }),
    );
    expect(jobs[0]).toMatchObject({
      kind: 'completed',
      videoUrl: 'https://v3b.fal.media/files/b/veo-dialogue.mp4',
    });
  });

  it('defaults non-face B-Roll to 4s Veo 3.1 Fast I2V -> CN Cinema failover and reserves 8s Ingredients Ref2V for explicit opt-in', async () => {
    const sampleBeat = {
      beatIndex: 1 as const,
      role: 'pain_agitation' as const,
      kind: 'ai_visual' as const,
      animateInMotionPro: true,
      targetDurationSec: 4,
      prompt: 'macro keyboard workflow strictly NO human face',
      captionLine: 'Fast AI workflow',
    };

    // 1. Default non-face B-Roll: calls 4s Fast I2V first, fails over to 5s CN Cinema, never calls 8s Ingredients Ref2V
    mocks.mockSubmitFalVideoJob.mockResolvedValueOnce({
      ok: false,
      error: { code: 'FAL_HTTP_503', message: 'fast busy' },
    });
    mocks.mockSubmitCnCinema.mockResolvedValueOnce({
      ok: true,
      value: {
        status: 'COMPLETED',
        videoUrl: 'https://v3b.fal.media/files/b/cn-cinema-5s.mp4',
      },
    });

    const failoverJob = await submitContinuityAnimatedBeatJob({
      index: 0,
      beat: sampleBeat,
      beatImageUrl: 'https://v3b.fal.media/files/b/macro.png',
      durationSec: 4,
      falApiKey: 'fal_test_key',
      runId: 'run_fast_failover',
      useVeo31: true,
    });

    expect(mocks.mockSubmitVeo31Ingredients).not.toHaveBeenCalled();
    expect(mocks.mockSubmitFalVideoJob).toHaveBeenCalledWith(
      'fal_test_key',
      VEO31_FLAGSHIP_I2V_MODEL,
      expect.objectContaining({ durationSec: 4, aspectRatio: '9:16', generateAudio: false }),
    );
    expect(mocks.mockSubmitCnCinema).toHaveBeenCalledWith(
      expect.objectContaining({ durationSec: 5, aspectRatio: '9:16' }),
    );
    expect(failoverJob).toMatchObject({
      kind: 'completed',
      videoUrl: 'https://v3b.fal.media/files/b/cn-cinema-5s.mp4',
    });

    // 2. Explicit useIngredientsRef2V: true invokes submitVeo31IngredientsClip
    vi.clearAllMocks();
    mocks.mockSubmitVeo31Ingredients.mockResolvedValueOnce({
      ok: true,
      value: {
        status: 'COMPLETED',
        videoUrl: 'https://v3b.fal.media/files/b/ref2v-8s.mp4',
      },
    });

    const refJob = await submitContinuityAnimatedBeatJob({
      index: 1,
      beat: sampleBeat,
      beatImageUrl: 'https://v3b.fal.media/files/b/macro.png',
      durationSec: 4,
      falApiKey: 'fal_test_key',
      runId: 'run_ref_optin',
      useVeo31: true,
      useIngredientsRef2V: true,
    });

    expect(mocks.mockSubmitVeo31Ingredients).toHaveBeenCalledTimes(1);
    expect(mocks.mockSubmitFalVideoJob).not.toHaveBeenCalled();
    expect(refJob).toMatchObject({
      kind: 'completed',
      videoUrl: 'https://v3b.fal.media/files/b/ref2v-8s.mp4',
    });
  });

  it('polls queued cassetteai BGM, falls back to voiceover-only mux when 3-bus compose degrades, and handles dialogue/scroll exceptions', async () => {
    // 1. Live scroll capture throws -> gracefully falls back to macro ai_visual
    mocks.mockResolveProVideoBundle.mockResolvedValueOnce({
      liveScrollCapture: { provider: 'screenshotone', apiKey: 's1_test_key_123456' },
      cloudMultilayerNle: null,
    });
    mocks.mockCaptureLiveScroll.mockRejectedValueOnce(new Error('network drop'));
    const prepThrow = await prepareSunTzu4BeatAssets({
      tenantId: 'ws_1',
      runId: 'run_scroll_throw',
      userId: 'user_1',
      scriptBody: 'Hook. Pain. Proof. Workflow. CTA.',
      falApiKey: 'fal_test_key',
      brollMode: 'motion_pro_i2v',
      dispatchMeta: { productName: 'Linear', productUrl: 'https://linear.app' },
    });
    expect(prepThrow.ok).toBe(true);

    // 2. Veo 3.1 native dialogue fails -> falls back to silent non-face macro I2V
    mocks.mockSubmitVeo31Dialogue.mockResolvedValueOnce({
      ok: false,
      error: { code: 'FAL_HTTP_503', message: 'dialogue busy' },
    });
    mocks.mockSubmitFalVideoJob.mockResolvedValue({
      ok: true,
      value: {
        jobId: 'veo_fb',
        aggregator: 'fal-ai',
        modelId: VEO31_FAST_I2V_MODEL,
        status: 'COMPLETED',
        videoUrl: 'https://v3b.fal.media/files/b/veo-fb.mp4',
        estimatedCostUsd: 0.6,
      },
    });
    const fallbackJobs = await submitMotionProBeatJobs({
      veo31NativeDialogue: true,
      resolvedBeats: [
        {
          beat: {
            beatIndex: 1,
            role: 'pain_agitation',
            kind: 'ai_visual',
            animateInMotionPro: true,
            targetDurationSec: 4,
            prompt: 'Custom prompt without guardrail',
            captionLine: 'Save hours weekly',
          },
          url: 'https://v3b.fal.media/files/macro-bg.png',
        },
      ],
      brollDurationSec: 16,
      falApiKey: 'fal_test_key',
      maxRenderCostCents: 250,
    });
    expect(fallbackJobs[0]).toMatchObject({ kind: 'completed' });

    // 3. Pre-ducked WAV bed staged + 3-bus compose degrades -> voiceover-only fallback
    mocks.mockSubmitMergeVideos.mockResolvedValueOnce({
      kind: 'completed',
      outputVideoUrl: 'https://v3b.fal.media/files/b/merged-q.mp4',
    });
    mocks.mockStageCustomerMediaBytes.mockResolvedValueOnce({
      url: 'https://v3b.fal.media/files/b/bgm-ducked-roomtone.wav',
      storageKey: 'fal-storage/bgm-ducked-roomtone.wav',
      provider: 'fal_storage',
    });
    mocks.mockSubmitMultiAudioMix.mockResolvedValueOnce({
      kind: 'degraded',
      reason: 'FAL_SUBMIT_HTTP_503',
    });
    mocks.mockSubmitMergeAudioVideo.mockResolvedValueOnce({
      kind: 'completed',
      outputVideoUrl: 'https://v3b.fal.media/files/b/vo-only-fallback.mp4',
    });

    const renderStep = {
      run: async <T>(_name: string, fn: () => Promise<T>): Promise<T> => fn(),
      sleep: vi.fn(async () => undefined),
    };
    const res = await runDurableMotionPro4BeatBroll({
      renderStep,
      tenantId: 'ws_1',
      runId: 'run_bgm_q_fb',
      scriptBody: 'Hook. Pain. Proof. Workflow. CTA.',
      brollDurationSec: 18,
      voiceoverUrl: 'https://v3b.fal.media/files/b/vo.mp3',
      maxRenderCostCents: 250,
      userId: 'user_1',
      resolveFalKey: async () => 'fal_test_key',
      pollFalLoop: async () => ({
        kind: 'completed',
        outputVideoUrl: 'https://v3b.fal.media/files/b/unused.mp4',
      }),
    });

    expect(res).toEqual({
      kind: 'completed',
      outputVideoUrl: 'https://v3b.fal.media/files/b/vo-only-fallback.mp4',
      brollAudioEmbedded: true,
    });
    expect(mocks.mockStageCustomerMediaBytes).toHaveBeenCalledTimes(1);
    expect(mocks.mockSubmitMergeAudioVideo).toHaveBeenCalledTimes(1);
  });

  it('skips paid Flux portrait generation on silent motion_pro_i2v without creatorAvatarUrl, and synthesizes portrait only when veo31NativeDialogue is true', async () => {
    mocks.mockGenerateImage.mockResolvedValue({
      assetRef: 'https://v3b.fal.media/files/b/beat-visual.png',
    });

    const silentPrepared = await prepareSunTzu4BeatAssets({
      tenantId: 'ws_1',
      runId: 'run_silent_zero_portrait',
      scriptBody: 'Hook. Pain. Proof. Workflow. CTA.',
      falApiKey: 'fal_test_key',
      brollMode: 'motion_pro_i2v',
      dispatchMeta: {
        productName: 'Linear App',
      },
    });
    expect(silentPrepared.ok).toBe(true);
    if (!silentPrepared.ok) return;
    expect(silentPrepared.kolIngredientUrl).toBeUndefined();
    // 4 animated beat visuals only — Beat 5 uses signed /api/render/card CTA card, 0 extra portrait calls
    expect(mocks.mockGenerateImage).toHaveBeenCalledTimes(4);

    mocks.mockGenerateImage.mockClear();
    const dialoguePrepared = await prepareSunTzu4BeatAssets({
      tenantId: 'ws_1',
      runId: 'run_dialogue_portrait',
      scriptBody: 'Hook. Pain. Proof. Workflow. CTA.',
      falApiKey: 'fal_test_key',
      brollMode: 'motion_pro_i2v',
      dispatchMeta: {
        productName: 'Linear App',
        veo31NativeDialogue: true,
      },
    });
    expect(dialoguePrepared.ok).toBe(true);
    if (!dialoguePrepared.ok) return;
    expect(dialoguePrepared.kolIngredientUrl).toBe('https://v3b.fal.media/files/b/beat-visual.png');
    // 1 portrait + 4 animated beat visuals = 5 calls when veo31NativeDialogue is enabled
    expect(mocks.mockGenerateImage).toHaveBeenCalledTimes(5);
  });

  it('routes both Beat 2 and Beat 4 (workflow_solution) to real-UI pan-zoom when proofCard provides 2 distinct safe HTTPS screenshots', async () => {
    mocks.mockSubmitFalVideoJob.mockResolvedValue({
      ok: true,
      value: {
        jobId: 'veo_macro',
        aggregator: 'fal-ai',
        modelId: VEO31_FAST_I2V_MODEL,
        status: 'COMPLETED',
        videoUrl: 'https://v3b.fal.media/files/b/veo-macro.mp4',
        estimatedCostUsd: 0.5,
      },
    });

    const primaryUiUrl = 'https://cdn.linear.app/ui/dashboard-home.png';
    const secondaryUiUrl = 'https://cdn.linear.app/ui/workflow-pricing.png';
    const prepared = await prepareSunTzu4BeatAssets({
      tenantId: 'ws_1',
      runId: 'run_double_real_ui',
      scriptBody: 'Hook. Pain. Proof. Workflow. CTA.',
      falApiKey: 'fal_test_key',
      brollMode: 'motion_pro_i2v',
      dispatchMeta: {
        productName: 'Linear App',
        proofCard: {
          title: 'Linear App',
          proofBullets: ['2x faster triage', 'Clean sprint boards'],
          liveScreenshotUrl: primaryUiUrl,
          featureImageUrls: [secondaryUiUrl],
        },
      },
    });
    expect(prepared.ok).toBe(true);
    if (!prepared.ok) return;
    // Beat 2 (index 1) and Beat 4 / workflow_solution (index 2) reuse real UI screenshots directly
    expect(prepared.resolvedBeats[1].beat.realUiImageUrl).toBe(primaryUiUrl);
    expect(prepared.resolvedBeats[2].beat.role).toBe('workflow_solution');
    expect(prepared.resolvedBeats[2].beat.realUiImageUrl).toBe(secondaryUiUrl);
    // Only 2 non-UI animated beats need Flux image generation (saved 2 Flux stills + 1 Beat 5 CTA card + 1 portrait)
    expect(mocks.mockGenerateImage).toHaveBeenCalledTimes(2);

    const jobs = await submitMotionProBeatJobs({
      resolvedBeats: prepared.resolvedBeats,
      brollDurationSec: 20,
      falApiKey: 'fal_test_key',
      maxRenderCostCents: 250,
      productName: 'Linear App',
    });
    expect(jobs).toHaveLength(5);
    expect(mocks.mockSubmitRealUiPanZoom).toHaveBeenCalledTimes(2);
    expect(mocks.mockSubmitRealUiPanZoom).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ screenshotUrl: primaryUiUrl }),
    );
    expect(mocks.mockSubmitRealUiPanZoom).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({ screenshotUrl: secondaryUiUrl }),
    );
    // Synthetic Veo 3.1 calls cut down to 2 (Beats 1 & 4), plus 2 real-UI pan-zoom + 1 Beat 5 CTA card
    expect(mocks.mockSubmitFalVideoJob).toHaveBeenCalledTimes(2);

    // When Beat 2 uses demoVideoUrls[0], Beat 4 (workflow_solution) receives liveScreenshotUrl
    vi.clearAllMocks();
    mocks.mockGenerateImage.mockResolvedValue({
      assetRef: 'https://v3b.fal.media/files/b/still.png',
    });
    mocks.mockSubmitRealUiPanZoom.mockResolvedValue({
      kind: 'completed',
      outputVideoUrl: 'https://v3b.fal.media/files/b/real-ui-panzoom.mp4',
    });
    const withDemoAndShot = await prepareSunTzu4BeatAssets({
      tenantId: 'ws_1',
      runId: 'run_demo_plus_ui',
      scriptBody: 'Hook. Pain. Proof. Workflow. CTA.',
      falApiKey: 'fal_test_key',
      brollMode: 'motion_pro_i2v',
      dispatchMeta: {
        productName: 'Linear App',
        proofCard: {
          title: 'Linear App',
          proofBullets: ['Fast triage'],
          demoVideoUrls: ['https://cdn.linear.app/hero.mp4'],
          liveScreenshotUrl: primaryUiUrl,
        },
      },
    });
    expect(withDemoAndShot.ok).toBe(true);
    if (!withDemoAndShot.ok) return;
    expect(withDemoAndShot.resolvedBeats[1].beat.kind).toBe('demo_video');
    expect(withDemoAndShot.resolvedBeats[2].beat.realUiImageUrl).toBe(primaryUiUrl);

    // Padded duplicate or SSRF secondary URLs do not leak onto Beat 4 (workflow_solution)
    const paddedDuplicate = await prepareSunTzu4BeatAssets({
      tenantId: 'ws_1',
      runId: 'run_padded_dup_ui',
      scriptBody: 'Hook. Pain. Proof. Workflow. CTA.',
      falApiKey: 'fal_test_key',
      brollMode: 'motion_pro_i2v',
      dispatchMeta: {
        productName: 'Linear App',
        proofCard: {
          title: 'Linear App',
          proofBullets: ['Fast triage'],
          liveScreenshotUrl: primaryUiUrl,
          featureImageUrls: [`  ${primaryUiUrl}  `, 'https://127.0.0.1/internal.png'],
        },
      },
    });
    expect(paddedDuplicate.ok).toBe(true);
    if (!paddedDuplicate.ok) return;
    expect(paddedDuplicate.resolvedBeats[1].beat.realUiImageUrl).toBe(primaryUiUrl);
    expect(paddedDuplicate.resolvedBeats[2].beat.realUiImageUrl).toBeUndefined();
  });

  it('dynamically sizes closing CTA card beat and falls back to videoFill=freeze when voiceover exceeds merged beat duration', async () => {
    mocks.mockSubmitFalVideoJob.mockResolvedValue({
      ok: true,
      value: {
        jobId: 'veo_cta',
        aggregator: 'fal-ai',
        modelId: VEO31_FAST_I2V_MODEL,
        status: 'COMPLETED',
        videoUrl: 'https://v3b.fal.media/files/b/veo-beat.mp4',
        estimatedCostUsd: 0.5,
      },
    });
    mocks.mockSubmitSingleCard.mockResolvedValue({
      kind: 'completed',
      outputVideoUrl: 'https://v3b.fal.media/files/b/cta-card.mp4',
    });

    const prepared = await prepareSunTzu4BeatAssets({
      tenantId: 'ws_1',
      runId: 'run_cta_extend',
      scriptBody: 'Hook. Pain. Proof. Workflow. CTA.',
      falApiKey: 'fal_test_key',
      brollMode: 'motion_pro_i2v',
    });
    expect(prepared.ok).toBe(true);
    if (!prepared.ok) return;

    // Make the final CTA beat a card beat (!animateInMotionPro) and verify dynamic sizing
    const cardEndingBeats = prepared.resolvedBeats.map((entry, idx) =>
      idx === prepared.resolvedBeats.length - 1
        ? { ...entry, beat: { ...entry.beat, animateInMotionPro: false } }
        : entry,
    );

    // 4 animated prior beats => 16.0s priorDurationSec; brollDurationSec=25.0s => 9.4s CTA card
    await submitMotionProBeatJobs({
      resolvedBeats: cardEndingBeats,
      brollDurationSec: 25,
      falApiKey: 'fal_test_key',
      maxRenderCostCents: 250,
    });
    expect(mocks.mockSubmitSingleCard).toHaveBeenCalledWith(
      expect.objectContaining({ durationSec: 9.4 }),
    );

    // Durable orchestration skips 3-bus compose (which truncates at video end) and uses videoFill='freeze'
    // when voiceover (25.5s) exceeds completedVideoDurationSec (18.3s) + 0.6s
    vi.clearAllMocks();
    mocks.mockFetchZeroKeyLiveScreenshot.mockResolvedValue(null);
    mocks.mockGenerateImage.mockResolvedValue({
      assetRef: 'https://v3b.fal.media/files/b/still.png',
    });
    mocks.mockSubmitFalVideoJob.mockResolvedValue({
      ok: true,
      value: {
        jobId: 'veo_long_audio',
        aggregator: 'fal-ai',
        modelId: VEO31_FAST_I2V_MODEL,
        status: 'COMPLETED',
        videoUrl: 'https://v3b.fal.media/files/b/veo-beat.mp4',
        estimatedCostUsd: 0.5,
      },
    });
    mocks.mockSubmitMergeVideos.mockResolvedValueOnce({
      kind: 'completed',
      outputVideoUrl: 'https://v3b.fal.media/files/b/merged-20s.mp4',
    });
    mocks.mockSubmitMergeAudioVideo.mockResolvedValueOnce({
      kind: 'completed',
      outputVideoUrl: 'https://v3b.fal.media/files/b/frozen-cta-25s.mp4',
    });

    const renderStep = {
      run: async <T>(_name: string, fn: () => Promise<T>): Promise<T> => fn(),
      sleep: vi.fn(async () => undefined),
    };
    const res = await runDurableMotionPro4BeatBroll({
      renderStep,
      tenantId: 'ws_1',
      runId: 'run_freeze_cta',
      scriptBody: 'Hook. Pain. Proof. Workflow. CTA.',
      brollDurationSec: 25.5,
      voiceoverUrl: 'https://v3b.fal.media/files/b/vo-25s.mp3',
      maxRenderCostCents: 250,
      userId: 'user_1',
      resolveFalKey: async () => 'fal_test_key',
      pollFalLoop: async () => ({
        kind: 'completed',
        outputVideoUrl: 'https://v3b.fal.media/files/b/unused.mp4',
      }),
    });

    expect(res).toEqual({
      kind: 'completed',
      outputVideoUrl: 'https://v3b.fal.media/files/b/frozen-cta-25s.mp4',
      brollAudioEmbedded: true,
    });
    expect(mocks.mockSubmitMultiAudioMix).not.toHaveBeenCalled();
    expect(mocks.mockStageCustomerMediaBytes).not.toHaveBeenCalled();
    expect(mocks.mockSubmitMergeAudioVideo).toHaveBeenCalledWith({
      videoUrl: 'https://v3b.fal.media/files/b/merged-20s.mp4',
      audioUrl: 'https://v3b.fal.media/files/b/vo-25s.mp3',
      videoFill: 'freeze',
      apiKey: 'fal_test_key',
    });
  });

  it('lazily harvests zero-key live SaaS screenshot when missing and preserves safe creatorAvatarUrl in standard_4beat', async () => {
    const harvestedShot = 'https://iad.microlink.io/live-elevenlabs-ui.png';
    const creatorAvatar = 'https://v3b.fal.media/files/creator-face.png';
    mocks.mockFetchZeroKeyLiveScreenshot.mockResolvedValueOnce(harvestedShot);

    const standard = await prepareSunTzu4BeatAssets({
      tenantId: 'ws_1',
      runId: 'run_lazy_harvest_std',
      scriptBody: 'Hook. Pain. Proof. Workflow. CTA.',
      falApiKey: 'fal_test_key',
      brollMode: 'standard_4beat',
      dispatchMeta: {
        productName: 'ElevenLabs',
        productUrl: 'https://elevenlabs.io',
        creatorAvatarUrl: creatorAvatar,
        proofCard: {
          title: 'ElevenLabs',
          proofBullets: ['Natural AI voices'],
          ogImageUrl: 'https://elevenlabs.io/og-logo.png',
        },
      },
    });

    expect(standard.ok).toBe(true);
    if (!standard.ok) return;
    expect(mocks.mockFetchZeroKeyLiveScreenshot).toHaveBeenCalledWith({
      productUrl: 'https://elevenlabs.io',
      viewport: 'mobile_9x16',
      timeoutMs: 10_000,
    });
    // Proof card beat uses the newly harvested live SaaS screenshot and preserves creatorAvatarUrl
    const proofBeat = standard.resolvedBeats.find((b) => b.beat.role === 'proof_roi_card');
    const ctaBeat = standard.resolvedBeats.find((b) => b.beat.role === 'cta_coupon_card');
    expect(proofBeat?.beat.cardFields?.ogImage).toBe(harvestedShot);
    expect(proofBeat?.beat.cardFields?.avatar).toBe(creatorAvatar);
    expect(ctaBeat?.beat.cardFields?.avatar).toBe(creatorAvatar);

    // When liveScreenshotUrl is already present, skips redundant worker-side harvest
    mocks.mockFetchZeroKeyLiveScreenshot.mockClear();
    const alreadyPresent = await prepareSunTzu4BeatAssets({
      tenantId: 'ws_1',
      runId: 'run_already_shot',
      scriptBody: 'Hook. Pain. Proof. Workflow. CTA.',
      falApiKey: 'fal_test_key',
      brollMode: 'motion_pro_i2v',
      dispatchMeta: {
        productName: 'Linear',
        productUrl: 'https://linear.app',
        proofCard: {
          title: 'Linear',
          proofBullets: ['Fast triage'],
          liveScreenshotUrl: 'https://cdn.linear.app/existing-shot.png',
        },
      },
    });
    expect(alreadyPresent.ok).toBe(true);
    expect(mocks.mockFetchZeroKeyLiveScreenshot).not.toHaveBeenCalled();
  });
});
