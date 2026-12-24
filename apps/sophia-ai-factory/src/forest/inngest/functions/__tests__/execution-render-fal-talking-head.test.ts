import { describe, it, expect, vi, beforeEach } from 'vitest';

const mocks = vi.hoisted(() => ({
  mockGetD1: vi.fn(),
  mockGenerateFluxUltra: vi.fn(),
  mockGenerateImage: vi.fn(),
  mockImageModels: [] as string[],
  mockGetExecutionRun: vi.fn(),
  mockClaimRender: vi.fn(),
  mockRecordRender: vi.fn(),
  mockTransitionRun: vi.fn(),
  mockVerifyRenderReady: vi.fn(),
  mockGetPersonaById: vi.fn(),
  mockSubmitTalkingHead: vi.fn(),
  mockPollTalkingHead: vi.fn(),
}));

vi.mock('@/seed/db/client', () => ({
  getD1: mocks.mockGetD1,
}));

vi.mock('@/seed/ai/providers/fal-image-provider', () => ({
  FalImageProvider: class MockFalImageProvider {
    constructor(cfg: { model?: string }) {
      if (cfg?.model) mocks.mockImageModels.push(cfg.model);
    }
    generate = mocks.mockGenerateImage;
  },
}));

vi.mock('@/tree/affiliate/execution', () => ({
  getExecutionRun: mocks.mockGetExecutionRun,
  claimRenderSubmissionAttempt: mocks.mockClaimRender,
  recordRenderSubmission: mocks.mockRecordRender,
  transitionRun: mocks.mockTransitionRun,
}));

vi.mock('@/tree/affiliate/execution/render-verify', () => ({
  verifyRenderReady: mocks.mockVerifyRenderReady,
}));

vi.mock('@/land/personas', () => ({
  getPersonaById: mocks.mockGetPersonaById,
}));

vi.mock('@/tree/video/flagship-2026-radar', async () => {
  const actual = await vi.importActual<typeof import('@/tree/video/flagship-2026-radar')>(
    '@/tree/video/flagship-2026-radar',
  );
  return {
    ...actual,
    generateFluxUltraRawImage: mocks.mockGenerateFluxUltra,
  };
});

vi.mock('@/tree/video/realism', () => ({
  submitFalTalkingHeadWithFailover: mocks.mockSubmitTalkingHead,
  pollFalTalkingHeadJob: mocks.mockPollTalkingHead,
}));

import {
  resolveOrSynthesizePortraitUrl,
  runFalTalkingHeadARollFallback,
} from '../execution-render-fal-talking-head';

describe('execution-render-fal-talking-head', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.mockImageModels.length = 0;
    mocks.mockGetD1.mockResolvedValue({} as D1Database);
    mocks.mockGetExecutionRun.mockResolvedValue({
      id: 'run_th_1',
      tenantId: 'ws_1',
      state: 'render_queued',
      providerJobId: null,
    });
    mocks.mockVerifyRenderReady.mockResolvedValue({
      ok: true,
      scriptBody: 'Hook script',
      apiKey: 'fal_test_key',
      approvalId: 'appr_1',
      maxRenderCostCents: 250,
    });
    mocks.mockClaimRender.mockResolvedValue({ ok: true, value: { replayed: false } });
    mocks.mockRecordRender.mockResolvedValue({ ok: true, value: { providerJobId: 'fal_th:job_1' } });
    mocks.mockTransitionRun.mockResolvedValue({ ok: true, value: { state: 'blocked' } });
    mocks.mockGetPersonaById.mockResolvedValue({
      id: 'per_1',
      displayName: 'Alex Nguyen',
      niche: 'SaaS',
      heygenAvatarLookId: null,
    });
    mocks.mockGenerateFluxUltra.mockResolvedValue({
      ok: true,
      value: {
        imageUrl: 'https://v3b.fal.media/files/b/kol-portrait.png',
        modelId: 'fal-ai/flux-pro/v1.1-ultra',
        requestId: 'req_ultra_1',
        usedFallbackModel: false,
        estimatedCostCents: 6,
      },
    });
    mocks.mockGenerateImage.mockResolvedValue({
      assetRef: 'https://v3b.fal.media/files/b/kol-portrait.png',
    });
  });

  it('synthesizes portrait, submits FAL talking-head with failover, and polls via step.sleep', async () => {
    mocks.mockSubmitTalkingHead.mockResolvedValueOnce({
      ok: true,
      value: {
        jobId: 'job_1',
        modelId: 'fal-ai/kling-video/ai-avatar/v2/standard',
        status: 'QUEUED',
        statusUrl: 'https://queue.fal.run/fal-ai/kling/status/job_1',
        responseUrl: 'https://queue.fal.run/fal-ai/kling/response/job_1',
        estimatedCostUsd: 0.67,
        estimatedCostCents: 67,
      },
    });
    mocks.mockPollTalkingHead
      .mockResolvedValueOnce({
        ok: false,
        error: { code: 'FAL_POLL_TIMEOUT', message: 'still pending' },
      })
      .mockResolvedValueOnce({
        ok: true,
        value: { videoUrl: 'https://v3b.fal.media/files/b/aroll-talking-head.mp4', raw: {} },
      });

    const sleepCalls: Array<{ name: string; duration: string }> = [];
    const renderStep = {
      run: async <T>(_name: string, fn: () => Promise<T>): Promise<T> => fn(),
      sleep: async (name: string, duration: string) => {
        sleepCalls.push({ name, duration });
      },
    };

    const outcome = await runFalTalkingHeadARollFallback({
      renderStep,
      tenantId: 'ws_1',
      runId: 'run_th_1',
      userId: 'user_1',
      personaId: 'per_1',
      arollAudioUrl: 'https://v3b.fal.media/files/b/voiceover-aroll.mp3',
      arollDurationSec: 12,
      resolveFalKey: async () => 'fal_test_key',
    });

    expect(outcome).toEqual({
      kind: 'completed',
      mediaUrl: 'https://v3b.fal.media/files/b/aroll-talking-head.mp4',
      durationSec: 12,
    });
    expect(mocks.mockVerifyRenderReady).toHaveBeenCalledTimes(3); // 1 submit + 2 polls
    expect(mocks.mockGenerateFluxUltra).toHaveBeenCalledTimes(1);
    expect(mocks.mockSubmitTalkingHead).toHaveBeenCalledWith(
      expect.objectContaining({
        apiKey: 'fal_test_key',
        imageUrl: 'https://v3b.fal.media/files/b/kol-portrait.png',
        audioUrl: 'https://v3b.fal.media/files/b/voiceover-aroll.mp3',
      }),
    );
    expect(sleepCalls).toEqual([
      { name: 'await-fal-talking-head-1', duration: '3s' },
      { name: 'await-fal-talking-head-2', duration: '3s' },
    ]);
  });

  it('reuses persona HTTPS portrait URL without calling Flux when present', async () => {
    mocks.mockGetPersonaById.mockResolvedValueOnce({
      id: 'per_2',
      displayName: 'Alex Nguyen',
      niche: 'SaaS',
      heygenAvatarLookId: 'https://v3b.fal.media/files/b/existing-portrait.jpg',
    });
    mocks.mockSubmitTalkingHead.mockResolvedValueOnce({
      ok: true,
      value: {
        jobId: 'job_2',
        modelId: 'fal-ai/bytedance/omnihuman/v1.5',
        status: 'COMPLETED',
        videoUrl: 'https://v3b.fal.media/files/b/immediate-aroll.mp4',
        estimatedCostUsd: 1.4,
        estimatedCostCents: 140,
      },
    });

    const renderStep = {
      run: async <T>(_name: string, fn: () => Promise<T>): Promise<T> => fn(),
      sleep: vi.fn(),
    };

    const outcome = await runFalTalkingHeadARollFallback({
      renderStep,
      tenantId: 'ws_1',
      runId: 'run_th_1',
      personaId: 'per_2',
      arollAudioUrl: 'https://v3b.fal.media/files/b/voiceover-aroll.mp3',
      arollDurationSec: 10,
      resolveFalKey: async () => 'fal_test_key',
    });

    expect(outcome).toEqual({
      kind: 'completed',
      mediaUrl: 'https://v3b.fal.media/files/b/immediate-aroll.mp4',
      durationSec: 10,
    });
    expect(mocks.mockGenerateImage).not.toHaveBeenCalled();
    expect(renderStep.sleep).not.toHaveBeenCalled();
  });

  it('blocks before spending credits when kill switch activates prior to submit', async () => {
    mocks.mockVerifyRenderReady.mockResolvedValueOnce({
      ok: false,
      code: 'KILL_SWITCH_ACTIVE',
      message: 'Kill switch is active',
    });

    const renderStep = {
      run: async <T>(_name: string, fn: () => Promise<T>): Promise<T> => fn(),
      sleep: vi.fn(),
    };

    const outcome = await runFalTalkingHeadARollFallback({
      renderStep,
      tenantId: 'ws_1',
      runId: 'run_th_1',
      arollAudioUrl: 'https://v3b.fal.media/files/b/voiceover-aroll.mp3',
      resolveFalKey: async () => 'fal_test_key',
    });

    expect(outcome).toEqual({ kind: 'blocked_uncertain', reason: 'UNCERTAIN_OUTCOME' });
    expect(mocks.mockTransitionRun).toHaveBeenCalledWith(
      expect.anything(),
      'ws_1',
      'run_th_1',
      'render_queued',
      'blocked',
      expect.objectContaining({ failureReason: 'Kill switch is active' }),
    );
    expect(mocks.mockGenerateImage).not.toHaveBeenCalled();
    expect(mocks.mockSubmitTalkingHead).not.toHaveBeenCalled();
  });

  it('prevents duplicate paid submission when claimRenderSubmissionAttempt reports replay', async () => {
    mocks.mockClaimRender.mockResolvedValueOnce({
      ok: true,
      value: { replayed: true, providerJobId: 'fal_th:existing_1' },
    });

    const renderStep = {
      run: async <T>(_name: string, fn: () => Promise<T>): Promise<T> => fn(),
      sleep: vi.fn(),
    };

    const outcome = await runFalTalkingHeadARollFallback({
      renderStep,
      tenantId: 'ws_1',
      runId: 'run_th_1',
      arollAudioUrl: 'https://v3b.fal.media/files/b/voiceover-aroll.mp3',
      resolveFalKey: async () => 'fal_test_key',
    });

    expect(outcome).toEqual({ kind: 'blocked_uncertain', reason: 'UNCERTAIN_OUTCOME' });
    expect(mocks.mockGenerateImage).not.toHaveBeenCalled();
    expect(mocks.mockSubmitTalkingHead).not.toHaveBeenCalled();
  });

  it('stops polling immediately when run transitions out of render_queued mid-poll', async () => {
    mocks.mockSubmitTalkingHead.mockResolvedValueOnce({
      ok: true,
      value: {
        jobId: 'job_3',
        modelId: 'fal-ai/kling-video/ai-avatar/v2/standard',
        status: 'QUEUED',
        statusUrl: 'https://queue.fal.run/fal-ai/kling/status/job_3',
        responseUrl: 'https://queue.fal.run/fal-ai/kling/response/job_3',
        estimatedCostUsd: 0.67,
        estimatedCostCents: 67,
      },
    });
    // First call in submitTalkingHeadStep sees render_queued; poll sees blocked
    mocks.mockGetExecutionRun
      .mockResolvedValueOnce({ id: 'run_th_1', tenantId: 'ws_1', state: 'render_queued', providerJobId: null })
      .mockResolvedValueOnce({ id: 'run_th_1', tenantId: 'ws_1', state: 'blocked', providerJobId: 'fal_th:job_3' });

    const renderStep = {
      run: async <T>(_name: string, fn: () => Promise<T>): Promise<T> => fn(),
      sleep: vi.fn(),
    };

    const outcome = await runFalTalkingHeadARollFallback({
      renderStep,
      tenantId: 'ws_1',
      runId: 'run_th_1',
      arollAudioUrl: 'https://v3b.fal.media/files/b/voiceover-aroll.mp3',
      resolveFalKey: async () => 'fal_test_key',
    });

    expect(outcome).toEqual({ kind: 'failed', errorMessage: 'RUN_NOT_RENDER_QUEUED: blocked' });
    expect(mocks.mockPollTalkingHead).not.toHaveBeenCalled();
  });

  it('handles pre-bound providerJobId, UNCERTAIN_PRIOR_SUBMIT, non-kill-switch verify failure, and mid-poll convergence/kill-switch/failure', async () => {
    const renderStep = {
      run: async <T>(_name: string, fn: () => Promise<T>): Promise<T> => fn(),
      sleep: vi.fn(async () => undefined),
    };

    // Pre-bound providerJobId blocks before spending credits
    mocks.mockGetExecutionRun.mockResolvedValueOnce({
      id: 'run_th_1',
      tenantId: 'ws_1',
      state: 'render_queued',
      providerJobId: 'fal_th:already',
    });
    expect(
      await runFalTalkingHeadARollFallback({
        renderStep,
        tenantId: 'ws_1',
        runId: 'run_th_1',
        arollAudioUrl: 'https://v3b.fal.media/files/b/vo.mp3',
        resolveFalKey: async () => 'fal_test_key',
      }),
    ).toEqual({ kind: 'blocked_uncertain', reason: 'UNCERTAIN_OUTCOME' });

    // UNCERTAIN_PRIOR_SUBMIT blocks cleanly
    mocks.mockClaimRender.mockResolvedValueOnce({ ok: false, error: 'UNCERTAIN_PRIOR_SUBMIT' });
    expect(
      await runFalTalkingHeadARollFallback({
        renderStep,
        tenantId: 'ws_1',
        runId: 'run_th_1',
        arollAudioUrl: 'https://v3b.fal.media/files/b/vo.mp3',
        resolveFalKey: async () => 'fal_test_key',
      }),
    ).toEqual({ kind: 'blocked_uncertain', reason: 'UNCERTAIN_OUTCOME' });

    // Non-kill-switch verifyRenderReady error fails cleanly
    mocks.mockVerifyRenderReady.mockResolvedValueOnce({
      ok: false,
      code: 'APPROVAL_EXPIRED',
      message: 'expired',
    });
    expect(
      await runFalTalkingHeadARollFallback({
        renderStep,
        tenantId: 'ws_1',
        runId: 'run_th_1',
        arollAudioUrl: 'https://v3b.fal.media/files/b/vo.mp3',
        resolveFalKey: async () => 'fal_test_key',
      }),
    ).toEqual({ kind: 'failed', errorMessage: 'APPROVAL_EXPIRED: expired' });

    // Converged mid-poll
    mocks.mockSubmitTalkingHead.mockResolvedValueOnce({
      ok: true,
      value: {
        jobId: 'job_conv',
        modelId: 'fal-ai/kling-video/ai-avatar/v2/standard',
        status: 'QUEUED',
        statusUrl: 'https://queue.fal.run/fal-ai/kling/status/job_conv',
        estimatedCostUsd: 0.67,
        estimatedCostCents: 67,
      },
    });
    mocks.mockGetExecutionRun
      .mockResolvedValueOnce({ id: 'run_th_1', tenantId: 'ws_1', state: 'render_queued', providerJobId: null })
      .mockResolvedValueOnce({ id: 'run_th_1', tenantId: 'ws_1', state: 'rendered', providerJobId: 'fal_th:job_conv' });
    expect(
      await runFalTalkingHeadARollFallback({
        renderStep,
        tenantId: 'ws_1',
        runId: 'run_th_1',
        arollAudioUrl: 'https://v3b.fal.media/files/b/vo.mp3',
        resolveFalKey: async () => 'fal_test_key',
      }),
    ).toEqual({ kind: 'converged' });

    // Mid-poll kill switch blocks
    mocks.mockSubmitTalkingHead.mockResolvedValueOnce({
      ok: true,
      value: {
        jobId: 'job_ks',
        modelId: 'fal-ai/kling-video/ai-avatar/v2/standard',
        status: 'QUEUED',
        statusUrl: 'https://queue.fal.run/fal-ai/kling/status/job_ks',
        estimatedCostUsd: 0.67,
        estimatedCostCents: 67,
      },
    });
    mocks.mockVerifyRenderReady
      .mockResolvedValueOnce({ ok: true, scriptBody: 's', apiKey: 'fal_test_key', approvalId: 'a' })
      .mockResolvedValueOnce({ ok: false, code: 'KILL_SWITCH_ACTIVE', message: 'ks mid-poll' });
    expect(
      await runFalTalkingHeadARollFallback({
        renderStep,
        tenantId: 'ws_1',
        runId: 'run_th_1',
        arollAudioUrl: 'https://v3b.fal.media/files/b/vo.mp3',
        resolveFalKey: async () => 'fal_test_key',
      }),
    ).toEqual({ kind: 'blocked_uncertain', reason: 'UNCERTAIN_OUTCOME' });
  });

  it('uses flux-pro/v1.1-ultra raw primary with gender-locked Vietnamese daylight framing and falls back to flux/dev -> flux/schnell on error', async () => {
    mocks.mockGenerateFluxUltra.mockResolvedValueOnce({
      ok: false,
      error: { code: 'HTTP_503', message: 'flux ultra busy', statusCode: 503 },
    });
    mocks.mockGenerateImage
      .mockRejectedValueOnce(new Error('flux dev rate limited'))
      .mockResolvedValueOnce({ assetRef: 'https://v3b.fal.media/files/b/fallback-vi-female.png' });

    const url = await resolveOrSynthesizePortraitUrl({
      db: {} as D1Database,
      tenantId: 'ws_1',
      falApiKey: 'fal_test_key',
      speakerGender: 'female',
      locale: 'vi',
      maxRenderCostCents: 250,
    });

    expect(url).toBe('https://v3b.fal.media/files/b/fallback-vi-female.png');
    expect(mocks.mockGenerateFluxUltra).toHaveBeenCalledTimes(1);
    expect(mocks.mockImageModels).toEqual(['fal-ai/flux/dev', 'fal-ai/flux/schnell']);
    const firstPrompt = String(mocks.mockGenerateImage.mock.calls[0]?.[0]?.prompt ?? '');
    expect(firstPrompt).toContain('Vietnamese female tech creator');
    expect(firstPrompt).toContain('5400K window daylight');
    expect(firstPrompt).toContain('medium chest-up');
    expect(firstPrompt).toContain('NO extreme mugshot close-up');
  });

  it('derives male gender from persona displayName when speakerGender is omitted and uses flux/schnell under low budget', async () => {
    mocks.mockGenerateImage.mockResolvedValueOnce({
      assetRef: 'https://v3b.fal.media/files/b/en-male.png',
    });

    const url = await resolveOrSynthesizePortraitUrl({
      db: {} as D1Database,
      tenantId: 'ws_1',
      personaId: 'per_1',
      falApiKey: 'fal_test_key',
      locale: 'en',
      maxRenderCostCents: 45,
    });

    expect(url).toBe('https://v3b.fal.media/files/b/en-male.png');
    expect(mocks.mockImageModels).toEqual(['fal-ai/flux/schnell']);
    const prompt = String(mocks.mockGenerateImage.mock.calls[0]?.[0]?.prompt ?? '');
    expect(prompt).toContain('male tech creator');
  });
});
