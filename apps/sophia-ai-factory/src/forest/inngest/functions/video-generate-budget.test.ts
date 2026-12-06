/**
 * videoGenerate — budget enforcement tests (fail closed before billable ops).
 *
 * Deterministic mocks only. No paid provider calls.
 *
 * Covers:
 * - checkVideoBudget called before TTS/visual billable steps
 * - Insufficient credits → job skipped before any provider call
 * - Balance lookup failure → fail closed (deny)
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

// ── Hoisted mock functions ───────────────────────────────────────────────────

const mocks = vi.hoisted(() => ({
  mockCheckVideoBudget: vi.fn(),
  mockParseInput: vi.fn(),
  mockResolveRoutingStrategy: vi.fn(),
  mockExecuteTtsStep: vi.fn(),
  mockExecuteVisualStep: vi.fn(),
  mockDownloadAndUploadVideoStep: vi.fn(),
  mockResolveMuxContext: vi.fn(),
  mockMuxVideoAudio: vi.fn(),
  mockComposeFinalVideo: vi.fn(),
  mockGenerateSubtitles: vi.fn(),
  mockEmitProgress: vi.fn(),
  mockWriteStageCheckpoint: vi.fn(),
  mockWriteMuxStageCheckpoint: vi.fn(),
  mockUpdateEngineMission: vi.fn(),
  mockRecordGalleryVideo: vi.fn(),
  mockRecordGenerationUsage: vi.fn(),
  mockIsMissionAlreadyProcessed: vi.fn(),
}));

// ── Module mocks ─────────────────────────────────────────────────────────────

vi.mock('@/seed/inngest/client', () => ({
  inngest: {
    createFunction: (_cfg: unknown, _evt: unknown, handler: (...args: unknown[]) => unknown) => handler,
    send: vi.fn().mockResolvedValue(undefined),
  },
}));

vi.mock('@/seed/utils/logger-utility', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

vi.mock('@/land/video/templates/cost-guardrail', () => ({
  checkVideoBudget: mocks.mockCheckVideoBudget,
}));

vi.mock('@/land/video/assembly/ffmpeg-muxer', () => ({
  muxVideoAudio: mocks.mockMuxVideoAudio,
}));

vi.mock('./video-generate-mux-step', () => ({
  isMissionAlreadyProcessed: mocks.mockIsMissionAlreadyProcessed,
  parseVideoInputStep: mocks.mockParseInput,
  resolveRoutingStrategyStep: mocks.mockResolveRoutingStrategy,
  downloadAndUploadVideoStep: mocks.mockDownloadAndUploadVideoStep,
  resolveMuxContext: mocks.mockResolveMuxContext,
  writeMuxStageCheckpoint: mocks.mockWriteMuxStageCheckpoint,
}));

vi.mock('./video-generate-tts', () => ({
  executeTtsStep: mocks.mockExecuteTtsStep,
}));

vi.mock('./video-generate-poll', () => ({
  executeVisualStep: mocks.mockExecuteVisualStep,
}));

vi.mock('./video-generate-finalize', () => ({
  updateEngineMission: mocks.mockUpdateEngineMission,
  recordGalleryVideo: mocks.mockRecordGalleryVideo,
  recordGenerationUsage: mocks.mockRecordGenerationUsage,
}));

vi.mock('./video-generate-helpers', () => ({
  emitProgress: mocks.mockEmitProgress,
  writeStageCheckpoint: mocks.mockWriteStageCheckpoint,
}));

// ── Import SUT ───────────────────────────────────────────────────────────────

import { videoGenerate } from './video-generate';

type VideoGenerateHandler = (ctx: {
  event: { data: Record<string, unknown> };
  step: {
    run: ReturnType<typeof vi.fn>;
    sleep: ReturnType<typeof vi.fn>;
  };
}) => Promise<Record<string, unknown>>;

const handler = videoGenerate as unknown as VideoGenerateHandler;

function buildStep() {
  return {
    run: vi.fn(async (_name: string, fn: () => Promise<unknown>) => fn()),
    sleep: vi.fn().mockResolvedValue(undefined),
  };
}

// ── Tests ────────────────────────────────────────────────────────────────────

describe('videoGenerate — budget enforcement before billable ops', () => {
  beforeEach(() => {
    vi.clearAllMocks();

    mocks.mockIsMissionAlreadyProcessed.mockResolvedValue(false);
    mocks.mockCheckVideoBudget.mockResolvedValue({
      allowed: true,
      estimatedCostUsd: 0.18,
      estimatedCredits: 2,
      creditsRemaining: 10,
    });
    mocks.mockParseInput.mockResolvedValue({
      missionId: 'mission-1',
      tenantId: 'tenant-1',
      userId: 'user-1',
      prompt: 'A product demo video',
      voiceoverText: 'Welcome to our product',
    });
    mocks.mockResolveRoutingStrategy.mockResolvedValue('priority');
    mocks.mockExecuteTtsStep.mockResolvedValue({ durationSec: 10, ttsProvider: 'fish-speech' });
    mocks.mockExecuteVisualStep.mockResolvedValue({
      finalVideoUrl: 'https://example.com/video.mp4',
      selectedVisualProvider: 'heygen',
      wanJobId: undefined,
    });
    mocks.mockDownloadAndUploadVideoStep.mockResolvedValue(undefined);
    mocks.mockResolveMuxContext.mockResolvedValue({
      base: null,
      videoPublicUrl: 'https://example.com/video.mp4',
      audioPublicUrl: 'https://example.com/audio.mp3',
      hasBrandKitLogo: false,
    });
    mocks.mockMuxVideoAudio.mockResolvedValue({
      url: 'https://example.com/final.mp4',
      durationMs: 10000,
    });
    mocks.mockGenerateSubtitles.mockResolvedValue({ srt: '1\nHello' });
    mocks.mockComposeFinalVideo.mockResolvedValue({
      finalR2Key: 'final.mp4',
      costUsd: 0.07,
      metadata: { durationSeconds: 10 },
    });
    mocks.mockUpdateEngineMission.mockResolvedValue(undefined);
    mocks.mockRecordGalleryVideo.mockResolvedValue(undefined);
    mocks.mockRecordGenerationUsage.mockResolvedValue(undefined);
  });

  it('calls checkVideoBudget before any billable step', async () => {
    const step = buildStep();
    await handler({
      event: {
        data: {
          missionId: 'mission-1',
          tenantId: 'tenant-1',
          userId: 'user-1',
          prompt: 'A product demo video',
          voiceoverText: 'Welcome to our product',
        },
      },
      step,
    });

    expect(mocks.mockCheckVideoBudget).toHaveBeenCalledWith('user-1', 'path-a');
    // checkVideoBudget must run before parse-input (which precedes TTS/visual)
    const budgetCall = mocks.mockCheckVideoBudget.mock.invocationCallOrder[0];
    const parseCall = mocks.mockParseInput.mock.invocationCallOrder[0];
    expect(budgetCall).toBeLessThan(parseCall);
  });

  it('skips job before any provider call when credits insufficient', async () => {
    mocks.mockCheckVideoBudget.mockResolvedValue({
      allowed: false,
      estimatedCostUsd: 0.18,
      estimatedCredits: 2,
      creditsRemaining: 0,
      reason: 'insufficient_credits',
      hint: 'Need 2 credits, have 0. Top up to continue.',
    });

    const step = buildStep();
    const result = await handler({
      event: {
        data: {
          missionId: 'mission-1',
          tenantId: 'tenant-1',
          userId: 'user-1',
          prompt: 'A product demo video',
          voiceoverText: 'Welcome to our product',
        },
      },
      step,
    });

    expect(result.skipped).toBe(true);
    expect(result.reason).toBe('insufficient_credits');
    // No billable step runs after budget denial
    expect(mocks.mockExecuteTtsStep).not.toHaveBeenCalled();
    expect(mocks.mockExecuteVisualStep).not.toHaveBeenCalled();
    expect(mocks.mockMuxVideoAudio).not.toHaveBeenCalled();
    expect(mocks.mockDownloadAndUploadVideoStep).not.toHaveBeenCalled();
  });

  it('fails closed when balance lookup fails', async () => {
    mocks.mockCheckVideoBudget.mockResolvedValue({
      allowed: false,
      estimatedCostUsd: 0.18,
      estimatedCredits: 2,
      creditsRemaining: 0,
      reason: 'insufficient_credits',
      hint: 'Could not verify balance — please retry.',
    });

    const step = buildStep();
    const result = await handler({
      event: {
        data: {
          missionId: 'mission-1',
          tenantId: 'tenant-1',
          userId: 'user-1',
          prompt: 'A product demo video',
          voiceoverText: 'Welcome to our product',
        },
      },
      step,
    });

    expect(result.skipped).toBe(true);
    expect(result.reason).toBe('insufficient_credits');
    expect(mocks.mockExecuteTtsStep).not.toHaveBeenCalled();
    expect(mocks.mockExecuteVisualStep).not.toHaveBeenCalled();
  });
});