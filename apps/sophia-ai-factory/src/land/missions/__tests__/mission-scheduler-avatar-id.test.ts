import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockSubmitByokVideo = vi.fn();
const mockGetKillSwitch = vi.fn();

vi.mock('@/land/video/generation/render-byok-video', () => ({
  submitByokVideo: (...args: unknown[]) => mockSubmitByokVideo(...args),
  RenderByokVideoError: class extends Error {
    code: string;
    constructor(code: string, message: string) {
      super(message);
      this.code = code;
    }
  },
}));
vi.mock('@/tree/affiliate/kill-switch/kill-switch-store', () => ({
  getAffiliateKillSwitchState: (...args: unknown[]) => mockGetKillSwitch(...args),
}));

import { submitMissionVideo } from '../auto-video/mission-scheduler';

describe('submitMissionVideo avatarId forwarding', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetKillSwitch.mockResolvedValue({ active: false, known: true });
    mockSubmitByokVideo.mockResolvedValue({
      videoId: 'vid-1',
      heygenJobId: 'hg-1',
      status: 'processing',
    });
  });

  it('forwards input.avatarId to submitByokVideo when provided', async () => {
    await submitMissionVideo(
      { userId: 'u-1', topic: 'Test topic', avatarId: 'look_anna_v3' },
      'Script body',
      'Video Title',
      'mission-1',
    );

    expect(mockSubmitByokVideo).toHaveBeenCalledWith({
      userId: 'u-1',
      script: 'Script body',
      title: 'Video Title',
      avatarId: 'look_anna_v3',
    });
  });

  it('omits avatarId from submitByokVideo when not provided', async () => {
    await submitMissionVideo(
      { userId: 'u-1', topic: 'Test topic' },
      'Script body',
      'Video Title',
      'mission-2',
    );

    expect(mockSubmitByokVideo).toHaveBeenCalledWith({
      userId: 'u-1',
      script: 'Script body',
      title: 'Video Title',
    });
  });
});
