import { describe, it, expect, vi, beforeEach } from 'vitest';

const {
  mockUpdateRepurposeClipStatus,
  mockIncrementRepurposeProgress,
  mockUpdateRepurposeJobStatus,
  mockGenerateSubtitles,
  mockComposeFinalVideo,
  mockPrepare,
} = vi.hoisted(() => ({
  mockUpdateRepurposeClipStatus: vi.fn(),
  mockIncrementRepurposeProgress: vi.fn(),
  mockUpdateRepurposeJobStatus: vi.fn(),
  mockGenerateSubtitles: vi.fn(),
  mockComposeFinalVideo: vi.fn(),
  mockPrepare: vi.fn(),
}));

vi.mock('@/seed/inngest/client', () => ({
  inngest: {
    createFunction: (_cfg: unknown, _evt: unknown, handler: (...args: unknown[]) => unknown) => handler,
  },
}));

vi.mock('@/seed/db/repositories/repurpose-jobs-repo', () => ({
  updateRepurposeClipStatus: mockUpdateRepurposeClipStatus,
  incrementRepurposeProgress: mockIncrementRepurposeProgress,
  updateRepurposeJobStatus: mockUpdateRepurposeJobStatus,
}));

vi.mock('@/seed/db/client', () => ({
  getD1: vi.fn(() => ({
    prepare: mockPrepare,
  })),
}));

vi.mock('@/land/video/assembly/subtitle-generator', () => ({
  generateSubtitles: mockGenerateSubtitles,
}));

vi.mock('@/land/video/assembly/composer-ffmpeg', () => ({
  composeFinalVideo: mockComposeFinalVideo,
  applyBrandKit: vi.fn((_userId, input) => Promise.resolve(input)),
}));

vi.mock('@/seed/utils/logger-utility', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

import { repurposeClipGenerate } from './repurpose-clip-generate';

const handler = repurposeClipGenerate as unknown as (ctx: {
  event: { data: Record<string, unknown> };
  step: {
    run: ReturnType<typeof vi.fn>;
  };
}) => Promise<Record<string, unknown>>;

function buildStep() {
  return {
    run: vi.fn(async (_name: string, fn: () => Promise<unknown>) => fn()),
  };
}

describe('repurposeClipGenerate Inngest function', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('happy path: fetches DB, calls generateSubtitles, applies brand kit, and composes video', async () => {
    // 1. Mock first DB call (job query)
    const mockFirstQuery = {
      bind: vi.fn().mockReturnValue({
        first: vi.fn().mockResolvedValue({ source_video_id: 'source-vid-1' }),
      }),
    };

    // 2. Mock second DB call (video query)
    const mockSecondQuery = {
      bind: vi.fn().mockReturnValue({
        first: vi.fn().mockResolvedValue({ video_url: 'https://r2.test/video.mp4', r2_key: 'video-jobs/source-vid-1/video.mp4' }),
      }),
    };

    mockPrepare
      .mockReturnValueOnce(mockFirstQuery)
      .mockReturnValueOnce(mockSecondQuery);

    mockGenerateSubtitles.mockResolvedValue({ srt: '1\n00:00:00,000 --> 00:00:05,000\nHello' });
    mockComposeFinalVideo.mockResolvedValue({ finalR2Key: 'tenants/user-1/videos/clip-1/final.mp4' });

    const step = buildStep();
    const result = await handler({
      event: {
        data: {
          clipId: 'clip-1',
          jobId: 'job-1',
          videoUrl: '',
          startMs: 2000,
          endMs: 8000,
          userId: 'user-1',
        },
      },
      step,
    });

    expect(result.clipId).toBe('clip-1');
    expect(result.outputVideoId).toBe('tenants/user-1/videos/clip-1/final.mp4');

    expect(mockUpdateRepurposeClipStatus).toHaveBeenCalledWith('clip-1', 'generating');
    expect(mockGenerateSubtitles).toHaveBeenCalledWith({
      audioR2Key: 'video-jobs/source-vid-1/audio.mp3',
      jobId: 'job-1',
    });
    expect(mockComposeFinalVideo).toHaveBeenCalledWith(expect.objectContaining({
      jobId: 'clip-1',
      tenantId: 'user-1',
      visualR2Key: 'video-jobs/source-vid-1/video.mp4',
      startSec: 2,
      endSec: 8,
      cropVertical: true,
    }));
    expect(mockUpdateRepurposeClipStatus).toHaveBeenCalledWith('clip-1', 'done', 'tenants/user-1/videos/clip-1/final.mp4');
    expect(mockIncrementRepurposeProgress).toHaveBeenCalledWith('job-1');
  });

  it('supports direct public https:// source_video_id URL and marks parent job completed when final clip finishes', async () => {
    const mockJobQuery = {
      bind: vi.fn().mockReturnValue({
        first: vi.fn().mockResolvedValue({ source_video_id: 'https://cdn.example.com/saas-demo.mp4' }),
      }),
    };
    const mockProgressQuery = {
      bind: vi.fn().mockReturnValue({
        first: vi.fn().mockResolvedValue({ total_clips: 3, completed_clips: 3 }),
      }),
    };

    mockPrepare
      .mockReturnValueOnce(mockJobQuery)
      .mockReturnValueOnce(mockProgressQuery);

    mockComposeFinalVideo.mockResolvedValue({ finalR2Key: 'tenants/user-1/videos/clip-3/final.mp4' });

    const step = buildStep();
    const result = await handler({
      event: {
        data: {
          clipId: 'clip-3',
          jobId: 'job-direct-1',
          videoUrl: '',
          startMs: 1000,
          endMs: 24_000,
          userId: 'user-1',
        },
      },
      step,
    });

    expect(result.outputVideoId).toBe('tenants/user-1/videos/clip-3/final.mp4');
    expect(mockGenerateSubtitles).not.toHaveBeenCalled();
    expect(mockComposeFinalVideo).toHaveBeenCalledWith(
      expect.objectContaining({
        visualR2Key: 'https://cdn.example.com/saas-demo.mp4',
        startSec: 1,
        endSec: 24,
        cropVertical: true,
      }),
    );
    expect(mockUpdateRepurposeJobStatus).toHaveBeenCalledWith('job-direct-1', 'completed');
  });

  it('does not mark parent job completed while clips remain pending', async () => {
    const mockJobQuery = {
      bind: vi.fn().mockReturnValue({
        first: vi.fn().mockResolvedValue({ source_video_id: 'https://cdn.example.com/saas-demo.mp4' }),
      }),
    };
    const mockProgressQuery = {
      bind: vi.fn().mockReturnValue({
        first: vi.fn().mockResolvedValue({ total_clips: 3, completed_clips: 2 }),
      }),
    };

    mockPrepare
      .mockReturnValueOnce(mockJobQuery)
      .mockReturnValueOnce(mockProgressQuery);

    mockComposeFinalVideo.mockResolvedValue({ finalR2Key: 'tenants/user-1/videos/clip-2/final.mp4' });

    const step = buildStep();
    await handler({
      event: {
        data: {
          clipId: 'clip-2',
          jobId: 'job-direct-2',
          videoUrl: '',
          startMs: 1000,
          endMs: 20_000,
          userId: 'user-1',
        },
      },
      step,
    });

    expect(mockUpdateRepurposeJobStatus).not.toHaveBeenCalled();
  });

  it('rejects private or non-HTTPS direct source_video_id URLs with SSRF_BLOCKED', async () => {
    const mockJobQuery = {
      bind: vi.fn().mockReturnValue({
        first: vi.fn().mockResolvedValue({ source_video_id: 'http://127.0.0.1/internal.mp4' }),
      }),
    };
    mockPrepare.mockReturnValueOnce(mockJobQuery);

    const step = buildStep();
    await expect(
      handler({
        event: {
          data: {
            clipId: 'clip-ssrf',
            jobId: 'job-ssrf',
            videoUrl: '',
            startMs: 0,
            endMs: 18_000,
            userId: 'user-1',
          },
        },
        step,
      }),
    ).rejects.toThrow('SSRF_BLOCKED');

    expect(mockComposeFinalVideo).not.toHaveBeenCalled();
  });

  it('rejects unsafe fallback video_url when r2_key is null', async () => {
    const mockJobQuery = {
      bind: vi.fn().mockReturnValue({
        first: vi.fn().mockResolvedValue({ source_video_id: 'vid-unsafe-fallback' }),
      }),
    };
    const mockVideoQuery = {
      bind: vi.fn().mockReturnValue({
        first: vi.fn().mockResolvedValue({ video_url: 'http://169.254.169.254/latest/meta-data', r2_key: null }),
      }),
    };
    mockPrepare
      .mockReturnValueOnce(mockJobQuery)
      .mockReturnValueOnce(mockVideoQuery);

    const step = buildStep();
    await expect(
      handler({
        event: {
          data: {
            clipId: 'clip-ssrf-2',
            jobId: 'job-ssrf-2',
            videoUrl: '',
            startMs: 0,
            endMs: 18_000,
            userId: 'user-1',
          },
        },
        step,
      }),
    ).rejects.toThrow('SSRF_BLOCKED');

    expect(mockComposeFinalVideo).not.toHaveBeenCalled();
  });

  it('throws error if repurpose job is not found', async () => {
    const mockFirstQuery = {
      bind: vi.fn().mockReturnValue({
        first: vi.fn().mockResolvedValue(null),
      }),
    };

    mockPrepare.mockReturnValueOnce(mockFirstQuery);

    const step = buildStep();
    await expect(
      handler({
        event: {
          data: {
            clipId: 'clip-1',
            jobId: 'job-invalid',
            videoUrl: '',
            startMs: 2000,
            endMs: 8000,
            userId: 'user-1',
          },
        },
        step,
      })
    ).rejects.toThrow('Repurpose job job-invalid not found');

    expect(mockUpdateRepurposeClipStatus).toHaveBeenCalledWith('clip-1', 'generating');
    expect(mockComposeFinalVideo).not.toHaveBeenCalled();
  });

  it('throws error if source video is not found', async () => {
    const mockFirstQuery = {
      bind: vi.fn().mockReturnValue({
        first: vi.fn().mockResolvedValue({ source_video_id: 'source-missing' }),
      }),
    };
    const mockSecondQuery = {
      bind: vi.fn().mockReturnValue({
        first: vi.fn().mockResolvedValue(null),
      }),
    };

    mockPrepare
      .mockReturnValueOnce(mockFirstQuery)
      .mockReturnValueOnce(mockSecondQuery);

    const step = buildStep();
    await expect(
      handler({
        event: {
          data: {
            clipId: 'clip-1',
            jobId: 'job-1',
            videoUrl: '',
            startMs: 2000,
            endMs: 8000,
            userId: 'user-1',
          },
        },
        step,
      })
    ).rejects.toThrow('Source video source-missing not found');
  });
});
