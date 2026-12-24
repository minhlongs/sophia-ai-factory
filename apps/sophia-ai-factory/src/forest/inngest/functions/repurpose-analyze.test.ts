import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const {
  mockDetectScenes,
  mockScoreHighlights,
  mockMergeClipBoundaries,
  mockInsertRepurposeClips,
  mockUpdateRepurposeJobStatus,
  mockResolveUserApiKey,
  mockGetD1,
  mockShouldAllowRequest,
  mockRecordSuccess,
  mockRecordFailure,
} = vi.hoisted(() => ({
  mockDetectScenes: vi.fn(),
  mockScoreHighlights: vi.fn(),
  mockMergeClipBoundaries: vi.fn(),
  mockInsertRepurposeClips: vi.fn(),
  mockUpdateRepurposeJobStatus: vi.fn(),
  mockResolveUserApiKey: vi.fn(),
  mockGetD1: vi.fn(),
  mockShouldAllowRequest: vi.fn(() => true),
  mockRecordSuccess: vi.fn(),
  mockRecordFailure: vi.fn(),
}));

vi.mock('@/seed/inngest/client', () => ({
  inngest: {
    createFunction: (_cfg: unknown, _evt: unknown, handler: (...args: unknown[]) => unknown) => handler,
  },
}));

vi.mock('@/land/video/templates/scene-detector', () => ({ detectScenes: mockDetectScenes }));
vi.mock('@/land/video/generation/highlight-scorer', () => ({ scoreHighlights: mockScoreHighlights }));
vi.mock('@/land/video/assembly/clip-boundary-merger', () => ({
  mergeClipBoundaries: mockMergeClipBoundaries,
}));
vi.mock('@/seed/db/repositories/repurpose-jobs-repo', () => ({
  insertRepurposeClips: mockInsertRepurposeClips,
  updateRepurposeJobStatus: mockUpdateRepurposeJobStatus,
}));
vi.mock('@/tree/byok/resolve-user-api-key', () => ({
  resolveUserApiKey: mockResolveUserApiKey,
}));
vi.mock('@/seed/db/client', () => ({
  getD1: mockGetD1,
}));
vi.mock('@/seed/security/circuit-breaker', () => ({
  shouldAllowRequest: mockShouldAllowRequest,
  recordSuccess: mockRecordSuccess,
  recordFailure: mockRecordFailure,
}));
vi.mock('@/seed/utils/logger-utility', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

import { repurposeAnalyze } from './repurpose-analyze';

const handler = repurposeAnalyze as unknown as (ctx: {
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

describe('repurposeAnalyze Inngest function', () => {
  const originalFetch = global.fetch;
  const originalR2Base = process.env.R2_PUBLIC_BASE_URL;

  beforeEach(() => {
    vi.clearAllMocks();
    mockShouldAllowRequest.mockReturnValue(true);
    mockDetectScenes.mockResolvedValue([{ timestamp_ms: 1000 }]);
    mockScoreHighlights.mockResolvedValue([{ start_ms: 0, end_ms: 5000, score: 0.9, title: 'Highlight' }]);
    mockMergeClipBoundaries.mockResolvedValue([{ start_ms: 0, end_ms: 5000, score: 0.9, title: 'Merged' }]);
  });

  afterEach(() => {
    global.fetch = originalFetch;
    if (originalR2Base === undefined) {
      delete process.env.R2_PUBLIC_BASE_URL;
    } else {
      process.env.R2_PUBLIC_BASE_URL = originalR2Base;
    }
  });

  it('runs steps in parallel and saves manifest', async () => {
    const step = buildStep();
    const result = await handler({
      event: {
        data: {
          jobId: 'job-rep-1',
          userId: 'user-rep-1',
          videoUrl: 'https://r2.test/video.mp4',
          transcript: [
            { text: 'Hello', start_ms: 0, end_ms: 1000 },
          ],
        },
      },
      step,
    });

    expect(result.jobId).toBe('job-rep-1');
    expect(result.clipCount).toBe(1);
    expect(mockDetectScenes).toHaveBeenCalledWith('https://r2.test/video.mp4', [
      { text: 'Hello', start: 0, end: 1000 },
    ]);
    expect(mockScoreHighlights).toHaveBeenCalledOnce();
    expect(mockMergeClipBoundaries).toHaveBeenCalledOnce();
    expect(mockInsertRepurposeClips).toHaveBeenCalledOnce();
    expect(mockUpdateRepurposeJobStatus).toHaveBeenCalledWith('job-rep-1', 'clips_ready', expect.any(Object));
  });

  it('auto-transcribes via fal-ai/wizper when transcript is empty and videoUrl is public HTTPS', async () => {
    mockResolveUserApiKey.mockResolvedValue('fal_wizper_key');

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      headers: new Headers(),
      json: async () => ({
        chunks: [
          { text: 'Stop wasting time editing.', timestamp: [0, 3.2] },
          { text: 'Use 1-Key FAL_KEY for shorts!', timestamp: [3.6, 21.5] },
        ],
      }),
    } as unknown as Response);
    global.fetch = fetchMock;

    const step = buildStep();
    const result = await handler({
      event: {
        data: {
          jobId: 'job-rep-auto',
          userId: 'user-fal-1',
          videoUrl: 'https://cdn.example.com/demo-16x9.mp4',
          transcript: [],
        },
      },
      step,
    });

    expect(fetchMock).toHaveBeenCalledWith(
      'https://fal.run/fal-ai/wizper',
      expect.objectContaining({
        method: 'POST',
        redirect: 'manual',
        headers: expect.objectContaining({
          Authorization: 'Key fal_wizper_key',
        }),
      }),
    );
    expect(mockRecordSuccess).toHaveBeenCalledWith('fal-wizper-stt', 'user-fal-1');

    const expectedTranscript = [
      { text: 'Stop wasting time editing.', start: 0, end: 3_200 },
      { text: 'Use 1-Key FAL_KEY for shorts!', start: 3_600, end: 21_500 },
    ];
    expect(mockDetectScenes).toHaveBeenCalledWith(
      'https://cdn.example.com/demo-16x9.mp4',
      expectedTranscript,
    );
    expect(mockScoreHighlights).toHaveBeenCalledWith('user-fal-1', expectedTranscript);
    expect(mockMergeClipBoundaries).toHaveBeenCalledWith(
      expect.any(Array),
      expect.any(Array),
      [
        { text: 'Stop wasting time editing.', start: 0, end: 3_200, confidence: 1.0 },
        { text: 'Use 1-Key FAL_KEY for shorts!', start: 3_600, end: 21_500, confidence: 1.0 },
      ],
    );
    expect(result.clipCount).toBe(1);
  });

  it('resolves video URL from D1 videos.r2_key via R2_PUBLIC_BASE_URL when event videoUrl is empty', async () => {
    process.env.R2_PUBLIC_BASE_URL = 'https://media.example.com';
    mockResolveUserApiKey.mockResolvedValue('fal_wizper_key');

    const mockPrepare = vi
      .fn()
      .mockReturnValueOnce({
        bind: vi.fn().mockReturnValue({
          first: vi.fn().mockResolvedValue({ source_video_id: 'vid-123' }),
        }),
      })
      .mockReturnValueOnce({
        bind: vi.fn().mockReturnValue({
          first: vi.fn().mockResolvedValue({ video_url: null, r2_key: 'tenants/u1/demo.mp4' }),
        }),
      });
    mockGetD1.mockResolvedValue({ prepare: mockPrepare });

    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      headers: new Headers(),
      json: async () => ({
        chunks: [{ text: 'Demo segment.', timestamp: [0, 19] }],
      }),
    } as unknown as Response);

    const step = buildStep();
    await handler({
      event: {
        data: {
          jobId: 'job-rep-d1',
          userId: 'user-fal-2',
          videoUrl: '',
          transcript: [],
        },
      },
      step,
    });

    expect(mockDetectScenes).toHaveBeenCalledWith('https://media.example.com/tenants/u1/demo.mp4', [
      { text: 'Demo segment.', start: 0, end: 19_000 },
    ]);
  });

  it('blocks unsafe private videoUrl before calling fal-ai/wizper', async () => {
    const fetchMock = vi.fn();
    global.fetch = fetchMock;
    mockGetD1.mockResolvedValue(null);

    const step = buildStep();
    await handler({
      event: {
        data: {
          jobId: 'job-rep-ssrf',
          userId: 'user-fal-3',
          videoUrl: 'http://127.0.0.1/internal.mp4',
          transcript: [],
        },
      },
      step,
    });

    expect(fetchMock).not.toHaveBeenCalled();
    expect(mockScoreHighlights).toHaveBeenCalledWith('user-fal-3', []);
  });
});
