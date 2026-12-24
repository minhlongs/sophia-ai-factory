import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  submitMotionProBeatJobs,
} from '../execution-render-broll-4beat';
import { VEO31_FLAGSHIP_I2V_MODEL } from '../execution-render-broll-cinema-submitter';
import * as flowContinuity from '@/tree/video/flow-continuity';
import * as cnCinema from '@/tree/video/cn-cinema-director';
import * as falAggregator from '@/tree/video/providers/fal-aggregator-client';
import * as composer from '@/land/video/assembly/ffmpeg/serverless-ffmpeg-composer';

describe('submitMotionProBeatJobs 4s Veo 3.1 Fast I2V + CN Cinema failover + dynamic 3.5s-10s CTA', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('routes non-face animated beats directly to 4s Veo 3.1 Fast I2V (skipping 8s Ingredients Ref2V) and completes demo_video beats immediately', async () => {
    const ingredientsSpy = vi.spyOn(flowContinuity, 'submitVeo31IngredientsClip');
    const veoFastSpy = vi.spyOn(falAggregator, 'submitFalVideoJob').mockResolvedValue({
      ok: true,
      value: {
        jobId: 'veo_fast_1',
        aggregator: 'fal-ai',
        modelId: VEO31_FLAGSHIP_I2V_MODEL,
        status: 'QUEUED',
        statusUrl: 'https://queue.fal.run/fal-ai/veo3.1/requests/veo_fast_1/status',
        responseUrl: 'https://queue.fal.run/fal-ai/veo3.1/requests/veo_fast_1',
        estimatedCostUsd: 0.4,
      },
    });
    const cardSpy = vi.spyOn(composer, 'submitFalSingleCardVideoJob').mockResolvedValue({
      kind: 'queued',
      statusUrl: 'https://queue.fal.run/fal-ai/ffmpeg-api/requests/card_1/status',
      responseUrl: 'https://queue.fal.run/fal-ai/ffmpeg-api/requests/card_1',
    });

    const macroStill = 'https://v3b.fal.media/files/macro-desk.png';
    const jobs = await submitMotionProBeatJobs({
      kolIngredientUrl: macroStill,
      resolvedBeats: [
        {
          beat: {
            beatIndex: 1,
            role: 'pain_agitation',
            kind: 'ai_visual',
            animateInMotionPro: true,
            targetDurationSec: 3.8,
            prompt: 'Founder pain',
            captionLine: 'Pain',
          },
          url: macroStill,
        },
        {
          beat: {
            beatIndex: 2,
            role: 'saas_demo_showcase',
            kind: 'demo_video',
            animateInMotionPro: false,
            targetDurationSec: 4.0,
            directVideoUrl: 'https://cdn.linear.app/hero.mp4',
            prompt: 'Live demo',
            captionLine: 'Demo',
          },
          url: 'https://cdn.linear.app/hero.mp4',
        },
        {
          beat: {
            beatIndex: 5,
            role: 'cta_coupon_card',
            kind: 'data_card',
            animateInMotionPro: false,
            targetDurationSec: 5.0,
            prompt: 'CTA',
            captionLine: 'CTA',
          },
          url: 'https://aff.mekongmind.com/api/render/card?type=cta',
        },
      ],
      brollDurationSec: 20,
      falApiKey: 'fal_test_key',
      runId: 'run_veo_test',
      maxRenderCostCents: 250,
      userId: 'user_1',
    });

    expect(jobs).toHaveLength(3);
    expect(ingredientsSpy).not.toHaveBeenCalled();
    expect(veoFastSpy).toHaveBeenCalledWith(
      'fal_test_key',
      VEO31_FLAGSHIP_I2V_MODEL,
      expect.objectContaining({
        imageUrl: macroStill,
        aspectRatio: '9:16',
        durationSec: 4,
        generateAudio: false,
      }),
    );
    expect(jobs[1]).toMatchObject({
      kind: 'completed',
      videoUrl: 'https://cdn.linear.app/hero.mp4',
    });
    expect(cardSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        durationSec: 10,
      }),
    );
  });

  it('fails over from 4s Veo 3.1 Fast I2V -> 5s CN HD Cinema Router -> Wan 2.2 I2V', async () => {
    const ingredientsSpy = vi.spyOn(flowContinuity, 'submitVeo31IngredientsClip');
    const veoFastSpy = vi.spyOn(falAggregator, 'submitFalVideoJob').mockResolvedValue({
      ok: false,
      error: { code: 'FAL_HTTP_503', message: 'Busy' },
    });
    const cnSpy = vi.spyOn(cnCinema, 'submitCnCinemaJobWithFailover').mockResolvedValue({
      ok: true,
      value: {
        jobId: 'cn_1',
        modelId: 'fal-ai/minimax/hailuo-02/pro/image-to-video',
        attemptedModels: ['fal-ai/minimax/hailuo-02/pro/image-to-video'],
        status: 'QUEUED',
        statusUrl: 'https://queue.fal.run/fal-ai/minimax/requests/cn_1/status',
        responseUrl: 'https://queue.fal.run/fal-ai/minimax/requests/cn_1',
        estimatedCostUsd: 0.35,
        estimatedCostCents: 35,
      },
    });

    const macroStill = 'https://v3b.fal.media/files/macro-desk.png';
    const jobs = await submitMotionProBeatJobs({
      kolIngredientUrl: macroStill,
      resolvedBeats: [
        {
          beat: {
            beatIndex: 3,
            role: 'workflow_solution',
            kind: 'ai_visual',
            animateInMotionPro: true,
            targetDurationSec: 3.8,
            prompt: 'Creator smiling',
            captionLine: 'Flow',
          },
          url: macroStill,
        },
      ],
      brollDurationSec: 18,
      falApiKey: 'fal_test_key',
      runId: 'run_failover',
      maxRenderCostCents: 220,
    });

    expect(ingredientsSpy).not.toHaveBeenCalled();
    expect(veoFastSpy).toHaveBeenCalledWith(
      'fal_test_key',
      VEO31_FLAGSHIP_I2V_MODEL,
      expect.objectContaining({
        imageUrl: macroStill,
        aspectRatio: '9:16',
        durationSec: 4,
      }),
    );
    expect(cnSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        imageUrl: macroStill,
        referenceImageUrls: [macroStill],
        aspectRatio: '9:16',
        durationSec: 5,
      }),
    );
    expect(jobs[0]).toMatchObject({ kind: 'queued', isCardFallback: false });
  });
});
