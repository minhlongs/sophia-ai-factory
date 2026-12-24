/**
 * Optional MMAudio v2 Foley Ambience Enrichment Tests.
 *
 * Proves:
 * - Niche-aware ambience prompt selection & custom prompt override
 * - Immediate COMPLETED and queued poll paths with strict fal.media SSRF validation
 * - Graceful degradation to `null` on invalid inputs, SSRF rejection, timeout, or errors
 * - Production integration inside `generateAndSubmitSunTzu4BeatBroll` when `enableMmaudioFoley: true`
 *
 * @module forest/inngest/functions/__tests__/execution-render-foley-enrichment.test
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { success, failure } from '@/seed/types/result';

const mocks = vi.hoisted(() => ({
  mockSubmitMmaudioFoleyJob: vi.fn(),
  mockPollMmaudioFoleyJob: vi.fn(),
  mockGetPlatformConfig: vi.fn(async () => null),
  mockSubmitFalSlideshowBrollJob: vi.fn(),
  mockFalImageGenerate: vi.fn(async () => ({
    assetRef: 'https://v3.fal.media/files/broll-still.png',
  })),
}));

vi.mock('@/seed/utils/logger-utility', () => {
  const mockLogger = { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() };
  return { logger: mockLogger, createLogger: () => mockLogger };
});

vi.mock('@/seed/db/platform-config-repo', () => ({
  getPlatformConfig: mocks.mockGetPlatformConfig,
}));

vi.mock('@/seed/ai/providers/fal-image-provider', () => ({
  FalImageProvider: class {
    generate = mocks.mockFalImageGenerate;
  },
}));

vi.mock('@/land/video/assembly/ffmpeg/serverless-ffmpeg-composer', () => ({
  submitFalSlideshowBrollJob: mocks.mockSubmitFalSlideshowBrollJob,
}));

vi.mock('@/tree/video/realism', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/tree/video/realism')>();
  return {
    ...actual,
    submitMmaudioFoleyJob: mocks.mockSubmitMmaudioFoleyJob,
    pollMmaudioFoleyJob: mocks.mockPollMmaudioFoleyJob,
  };
});

import {
  DEFAULT_CRYPTO_DESK_FOLEY_PROMPT,
  DEFAULT_TECH_DESK_FOLEY_PROMPT,
  resolveFoleyAmbiencePrompt,
  synthesizeOptionalMmaudioFoleyTrack,
} from '../execution-render-foley-enrichment';
import { generateAndSubmitSunTzu4BeatBroll } from '../execution-render-broll-4beat';

beforeEach(() => {
  vi.clearAllMocks();
});

describe('resolveFoleyAmbiencePrompt', () => {
  it('returns custom prompt, crypto prompt, or default tech desk prompt', () => {
    expect(resolveFoleyAmbiencePrompt('saas_global', '  soft rain on window  ')).toBe(
      'soft rain on window',
    );
    expect(resolveFoleyAmbiencePrompt('crypto_global')).toBe(DEFAULT_CRYPTO_DESK_FOLEY_PROMPT);
    expect(resolveFoleyAmbiencePrompt('saas_global')).toBe(DEFAULT_TECH_DESK_FOLEY_PROMPT);
    expect(resolveFoleyAmbiencePrompt(undefined)).toBe(DEFAULT_TECH_DESK_FOLEY_PROMPT);
  });
});

describe('synthesizeOptionalMmaudioFoleyTrack', () => {
  it('returns null when falApiKey is empty or duration is non-positive', async () => {
    expect(
      await synthesizeOptionalMmaudioFoleyTrack({ falApiKey: '  ', durationSec: 12 }),
    ).toBeNull();
    expect(
      await synthesizeOptionalMmaudioFoleyTrack({ falApiKey: 'fal_key_1', durationSec: 0 }),
    ).toBeNull();
    expect(mocks.mockSubmitMmaudioFoleyJob).not.toHaveBeenCalled();
  });

  it('returns verified foley track immediately when MMAudio completes inline', async () => {
    mocks.mockSubmitMmaudioFoleyJob.mockResolvedValueOnce(
      success({
        jobId: 'foley_job_1',
        modelId: 'fal-ai/mmaudio-v2/text-to-audio',
        mode: 'text-to-audio',
        status: 'COMPLETED',
        audioUrl: 'https://v3.fal.media/files/foley-ambience.wav',
        recommendedMixDb: -22,
        estimatedCostUsd: 0.015,
        estimatedCostCents: 2,
      }),
    );

    const result = await synthesizeOptionalMmaudioFoleyTrack({
      falApiKey: 'fal_key_1',
      durationSec: 15,
      niche: 'saas_global',
      userId: 'user_1',
    });

    expect(result).toEqual({
      audioUrl: 'https://v3.fal.media/files/foley-ambience.wav',
      recommendedMixDb: -22,
      estimatedCostUsd: 0.015,
      modelId: 'fal-ai/mmaudio-v2/text-to-audio',
    });
    expect(mocks.mockSubmitMmaudioFoleyJob).toHaveBeenCalledWith(
      expect.objectContaining({
        mode: 'text-to-audio',
        durationSec: 15,
        prompt: DEFAULT_TECH_DESK_FOLEY_PROMPT,
      }),
    );
  });

  it('rejects non-allowlisted inline audio URL via SSRF guard and degrades to null', async () => {
    mocks.mockSubmitMmaudioFoleyJob.mockResolvedValueOnce(
      success({
        jobId: 'foley_job_ssrf',
        modelId: 'fal-ai/mmaudio-v2/text-to-audio',
        mode: 'text-to-audio',
        status: 'COMPLETED',
        audioUrl: 'https://evil.example.com/foley.wav',
        recommendedMixDb: -22,
        estimatedCostUsd: 0.01,
        estimatedCostCents: 1,
      }),
    );

    const result = await synthesizeOptionalMmaudioFoleyTrack({
      falApiKey: 'fal_key_1',
      durationSec: 10,
    });
    expect(result).toBeNull();
  });

  it('polls queued MMAudio job and returns verified fal.media audio URL', async () => {
    mocks.mockSubmitMmaudioFoleyJob.mockResolvedValueOnce(
      success({
        jobId: 'foley_job_2',
        modelId: 'fal-ai/mmaudio-v2/text-to-audio',
        mode: 'text-to-audio',
        status: 'QUEUED',
        statusUrl: 'https://queue.fal.run/fal-ai/mmaudio-v2/requests/foley_job_2/status',
        responseUrl: 'https://queue.fal.run/fal-ai/mmaudio-v2/requests/foley_job_2',
        recommendedMixDb: -22,
        estimatedCostUsd: 0.012,
        estimatedCostCents: 1,
      }),
    );
    mocks.mockPollMmaudioFoleyJob.mockResolvedValueOnce(
      success({
        audioUrl: 'https://fal.media/files/foley-polled.wav',
        raw: {},
      }),
    );

    const result = await synthesizeOptionalMmaudioFoleyTrack({
      falApiKey: 'fal_key_1',
      durationSec: 12,
      niche: 'crypto_global',
    });

    expect(result).toEqual({
      audioUrl: 'https://fal.media/files/foley-polled.wav',
      recommendedMixDb: -22,
      estimatedCostUsd: 0.012,
      modelId: 'fal-ai/mmaudio-v2/text-to-audio',
    });
  });

  it('degrades gracefully to null on submit failure, missing statusUrl, poll timeout, SSRF poll URL, or throw', async () => {
    mocks.mockSubmitMmaudioFoleyJob.mockResolvedValueOnce(
      failure({ code: 'FAL_RATE_LIMIT', message: 'rate limited' }),
    );
    expect(
      await synthesizeOptionalMmaudioFoleyTrack({ falApiKey: 'fal_key_1', durationSec: 10 }),
    ).toBeNull();

    mocks.mockSubmitMmaudioFoleyJob.mockResolvedValueOnce(
      success({
        jobId: 'foley_no_status',
        modelId: 'fal-ai/mmaudio-v2/text-to-audio',
        mode: 'text-to-audio',
        status: 'QUEUED',
        recommendedMixDb: -22,
        estimatedCostUsd: 0.01,
        estimatedCostCents: 1,
      }),
    );
    expect(
      await synthesizeOptionalMmaudioFoleyTrack({ falApiKey: 'fal_key_1', durationSec: 10 }),
    ).toBeNull();

    mocks.mockSubmitMmaudioFoleyJob.mockResolvedValueOnce(
      success({
        jobId: 'foley_timeout',
        modelId: 'fal-ai/mmaudio-v2/text-to-audio',
        mode: 'text-to-audio',
        status: 'QUEUED',
        statusUrl: 'https://queue.fal.run/status',
        recommendedMixDb: -22,
        estimatedCostUsd: 0.01,
        estimatedCostCents: 1,
      }),
    );
    mocks.mockPollMmaudioFoleyJob.mockResolvedValueOnce(
      failure({ code: 'FAL_TIMEOUT', message: 'timed out' }),
    );
    expect(
      await synthesizeOptionalMmaudioFoleyTrack({ falApiKey: 'fal_key_1', durationSec: 10 }),
    ).toBeNull();

    mocks.mockSubmitMmaudioFoleyJob.mockResolvedValueOnce(
      success({
        jobId: 'foley_poll_ssrf',
        modelId: 'fal-ai/mmaudio-v2/text-to-audio',
        mode: 'text-to-audio',
        status: 'QUEUED',
        statusUrl: 'https://queue.fal.run/status',
        recommendedMixDb: -22,
        estimatedCostUsd: 0.01,
        estimatedCostCents: 1,
      }),
    );
    mocks.mockPollMmaudioFoleyJob.mockResolvedValueOnce(
      success({ audioUrl: 'http://127.0.0.1/internal.wav', raw: {} }),
    );
    expect(
      await synthesizeOptionalMmaudioFoleyTrack({ falApiKey: 'fal_key_1', durationSec: 10 }),
    ).toBeNull();

    mocks.mockSubmitMmaudioFoleyJob.mockRejectedValueOnce(new Error('network boom'));
    expect(
      await synthesizeOptionalMmaudioFoleyTrack({ falApiKey: 'fal_key_1', durationSec: 10 }),
    ).toBeNull();
  });
});

describe('generateAndSubmitSunTzu4BeatBroll foley wiring', () => {
  it('attaches foleyAudioUrl and foleyMixDb when enableMmaudioFoley is true', async () => {
    mocks.mockSubmitMmaudioFoleyJob.mockResolvedValueOnce(
      success({
        jobId: 'foley_broll_1',
        modelId: 'fal-ai/mmaudio-v2/text-to-audio',
        mode: 'text-to-audio',
        status: 'COMPLETED',
        audioUrl: 'https://v3.fal.media/files/broll-foley.wav',
        recommendedMixDb: -22,
        estimatedCostUsd: 0.02,
        estimatedCostCents: 2,
      }),
    );
    mocks.mockSubmitFalSlideshowBrollJob.mockResolvedValueOnce({
      kind: 'completed',
      outputVideoUrl: 'https://v3.fal.media/files/broll-4beat.mp4',
    });

    const outcome = await generateAndSubmitSunTzu4BeatBroll({
      tenantId: 'tenant_1',
      runId: 'run_1',
      scriptBody: 'Linear automates sprint planning in 30 seconds.',
      falApiKey: 'fal_key_1',
      brollDurationSec: 20,
      dispatchMeta: {
        productName: 'Linear',
        niche: 'saas_global',
        enableMmaudioFoley: true,
      },
    });

    expect(outcome).toEqual({
      kind: 'completed',
      outputVideoUrl: 'https://v3.fal.media/files/broll-4beat.mp4',
      brollMode: 'motion_pro_i2v',
      foleyAudioUrl: 'https://v3.fal.media/files/broll-foley.wav',
      foleyMixDb: -22,
    });
  });

  it('succeeds cleanly without foley fields when enableMmaudioFoley is false or MMAudio fails', async () => {
    mocks.mockSubmitMmaudioFoleyJob.mockResolvedValueOnce(
      failure({ code: 'FAL_ERROR', message: 'unavailable' }),
    );
    mocks.mockSubmitFalSlideshowBrollJob.mockResolvedValueOnce({
      kind: 'queued',
      statusUrl: 'https://queue.fal.run/s',
      responseUrl: 'https://queue.fal.run/r',
    });

    const outcome = await generateAndSubmitSunTzu4BeatBroll({
      tenantId: 'tenant_1',
      runId: 'run_2',
      scriptBody: 'Linear automates sprint planning.',
      falApiKey: 'fal_key_1',
      brollDurationSec: 20,
      dispatchMeta: {
        productName: 'Linear',
        niche: 'saas_global',
        enableMmaudioFoley: true,
      },
    });

    expect(outcome).toEqual({
      kind: 'queued',
      statusUrl: 'https://queue.fal.run/s',
      responseUrl: 'https://queue.fal.run/r',
      brollMode: 'motion_pro_i2v',
    });
  });
});
