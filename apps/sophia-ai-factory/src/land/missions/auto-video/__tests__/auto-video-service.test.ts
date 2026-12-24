import { describe, it, expect, vi, beforeEach } from 'vitest';
import { runAutoVideoMission } from '../auto-video-service';
import { AutoVideoMissionError, type AutoVideoMissionInput } from '../types';

const mockGetKillSwitch = vi.fn();
vi.mock('@/tree/affiliate/kill-switch/kill-switch-store', () => ({
  getAffiliateKillSwitchState: (...args: unknown[]) => mockGetKillSwitch(...args),
}));

const mockBuildMissionScript = vi.fn();
const mockBuildMissionDescription = vi.fn();
vi.mock('../prompt-builder', () => ({
  buildMissionScript: (...args: unknown[]) => mockBuildMissionScript(...args),
  buildMissionDescription: (...args: unknown[]) => mockBuildMissionDescription(...args),
}));

const mockSubmitMissionVideo = vi.fn();
const mockScheduleMissionPublish = vi.fn();
vi.mock('../mission-scheduler', () => ({
  submitMissionVideo: (...args: unknown[]) => mockSubmitMissionVideo(...args),
  scheduleMissionPublish: (...args: unknown[]) => mockScheduleMissionPublish(...args),
}));

const mockInsertMissionRow = vi.fn();
const mockMarkMissionBlocked = vi.fn();
const mockMarkMissionFailed = vi.fn();
const mockMarkMissionInProgress = vi.fn();
const mockMarkMissionSucceeded = vi.fn();
vi.mock('../auto-video-persistence', () => ({
  insertMissionRow: (...args: unknown[]) => mockInsertMissionRow(...args),
  markMissionBlocked: (...args: unknown[]) => mockMarkMissionBlocked(...args),
  markMissionFailed: (...args: unknown[]) => mockMarkMissionFailed(...args),
  markMissionInProgress: (...args: unknown[]) => mockMarkMissionInProgress(...args),
  markMissionSucceeded: (...args: unknown[]) => mockMarkMissionSucceeded(...args),
}));

function makeInput(overrides: Partial<AutoVideoMissionInput> = {}): AutoVideoMissionInput {
  return {
    userId: 'u1',
    topic: 'Best AI Tools',
    keywords: ['ai'],
    ...overrides,
  };
}

const defaultScript = {
  primary: {
    language: 'en' as const,
    body: 'Script text',
    seoScore: 90,
    suggestedTitles: ['Best AI Tools 2026'],
    wordCount: 50,
  },
};

describe('auto-video-service', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetKillSwitch.mockResolvedValue({ active: false, known: true });
    mockInsertMissionRow.mockResolvedValue('mission-1');
    mockBuildMissionScript.mockResolvedValue(defaultScript);
    mockBuildMissionDescription.mockResolvedValue({
      body: 'Check https://aff.example.com/offer',
      affiliateCount: 1,
    });
  });

  it('throws EMPTY_TOPIC when topic is blank', async () => {
    await expect(runAutoVideoMission(makeInput({ topic: '   ' }))).rejects.toMatchObject({
      code: 'EMPTY_TOPIC',
    });
  });

  it('fails closed when kill switch is active or unknown', async () => {
    mockGetKillSwitch.mockResolvedValueOnce({ active: true, known: true });
    await expect(runAutoVideoMission(makeInput())).rejects.toMatchObject({
      code: 'KILL_SWITCH_ACTIVE',
    });

    mockGetKillSwitch.mockResolvedValueOnce({ active: false, known: false });
    await expect(runAutoVideoMission(makeInput({ tenantId: 't1' }))).rejects.toMatchObject({
      code: 'KILL_SWITCH_UNKNOWN',
    });
  });

  it('marks mission succeeded when video is completed and publish succeeds', async () => {
    mockSubmitMissionVideo.mockResolvedValue({ videoId: 'vid-1', status: 'completed' });
    mockScheduleMissionPublish.mockResolvedValue({ scheduledId: 'pub-1' });

    const res = await runAutoVideoMission(makeInput());
    expect(res.status).toBe('succeeded');
    expect(mockMarkMissionSucceeded).toHaveBeenCalledWith('mission-1', res);
  });

  it('marks mission render_queued when video is submitted but not yet completed', async () => {
    mockBuildMissionDescription.mockResolvedValue({ body: 'No link here', affiliateCount: 0 });
    mockSubmitMissionVideo.mockResolvedValue({ videoId: 'vid-2', status: 'queued' });
    mockScheduleMissionPublish.mockResolvedValue(undefined);

    const res = await runAutoVideoMission(makeInput());
    expect(res.status).toBe('render_queued');
    expect(mockMarkMissionInProgress).toHaveBeenCalledWith('mission-1', res);
  });

  it('marks mission blocked with NO_BYOK when videoId is missing', async () => {
    mockSubmitMissionVideo.mockResolvedValue({ status: 'skipped' });
    mockScheduleMissionPublish.mockResolvedValue(undefined);

    const res = await runAutoVideoMission(makeInput());
    expect(res.status).toBe('blocked');
    expect(res.blockReason).toBe('NO_BYOK');
    expect(mockMarkMissionBlocked).toHaveBeenCalledWith('mission-1', 'NO_BYOK', res);
  });

  it('marks mission blocked with PUBLISH_FAILED when publish has skipped or failed flag', async () => {
    mockSubmitMissionVideo.mockResolvedValue({ videoId: 'vid-3', status: 'completed' });
    mockScheduleMissionPublish.mockResolvedValue({ failed: true, reason: 'auth' });

    const res = await runAutoVideoMission(makeInput());
    expect(res.status).toBe('blocked');
    expect(res.blockReason).toBe('PUBLISH_FAILED');
    expect(mockMarkMissionBlocked).toHaveBeenCalledWith('mission-1', 'PUBLISH_FAILED', res);
  });

  it('records and rethrows AutoVideoMissionError and wraps unknown errors as PERSIST_FAILED', async () => {
    mockBuildMissionScript.mockRejectedValueOnce(
      new AutoVideoMissionError('BYOK_REQUIRED', 'need key', 'mission-1'),
    );
    await expect(runAutoVideoMission(makeInput())).rejects.toMatchObject({
      code: 'BYOK_REQUIRED',
    });
    expect(mockMarkMissionFailed).toHaveBeenCalledWith('mission-1', 'BYOK_REQUIRED', 'need key');

    mockBuildMissionScript.mockRejectedValueOnce(new Error('unexpected crash'));
    await expect(runAutoVideoMission(makeInput())).rejects.toMatchObject({
      code: 'PERSIST_FAILED',
      message: 'unexpected crash',
    });
    expect(mockMarkMissionFailed).toHaveBeenCalledWith('mission-1', 'PERSIST_FAILED', 'unexpected crash');

    mockBuildMissionScript.mockRejectedValueOnce('string crash');
    await expect(runAutoVideoMission(makeInput())).rejects.toMatchObject({
      code: 'PERSIST_FAILED',
      message: 'string crash',
    });
  });
});
