import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockGetCurrentUser = vi.fn();
const mockCreateServerClient = vi.fn();
const mockGetVideoService = vi.fn();
const mockLoggerInfo = vi.fn();
const mockLoggerError = vi.fn();

vi.mock('@/seed/auth/better-auth-session', () => ({
  getCurrentUser: (...args: unknown[]) => mockGetCurrentUser(...args),
}));

vi.mock('@/seed/db/client', () => ({
  createServerClient: (...args: unknown[]) => mockCreateServerClient(...args),
}));

vi.mock('@/land/services/factory', () => ({
  ServiceFactory: {
    getVideoService: (...args: unknown[]) => mockGetVideoService(...args),
  },
}));

vi.mock('@/seed/utils/logger-utility', () => ({
  logger: {
    info: (...args: unknown[]) => mockLoggerInfo(...args),
    error: (...args: unknown[]) => mockLoggerError(...args),
    warn: vi.fn(),
  },
}));

const mockDownloadAndStore = vi.fn();

vi.mock('@/land/video/storage/video-storage-service', () => ({
  downloadAndStore: (...args: unknown[]) => mockDownloadAndStore(...args),
}));

import { GET } from '../route';

function makeMockDb(options: {
  ownerUserId?: string | null;
  r2Key?: string | null;
  videoUrl?: string | null;
  updateThrows?: unknown;
} = {}) {
  const updateEqUser = vi.fn(async () => {
    if (options.updateThrows !== undefined) {
      throw options.updateThrows;
    }
    return { data: null, error: null };
  });
  const updateEqJob = vi.fn(() => ({ eq: updateEqUser }));
  const updateFn = vi.fn(() => ({ eq: updateEqJob }));

  const maybeSingle = vi.fn(async () => ({
    data: options.ownerUserId
      ? {
          user_id: options.ownerUserId,
          r2_key: options.r2Key ?? null,
          video_url: options.videoUrl ?? null,
        }
      : null,
  }));
  const selectEq = vi.fn(() => ({ maybeSingle }));
  const selectFn = vi.fn(() => ({ eq: selectEq }));

  return {
    db: {
      from: vi.fn(() => ({
        select: selectFn,
        update: updateFn,
      })),
    },
    updateFn,
    updateEqUser,
  };
}

describe('GET /api/heygen/status/[id]', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetCurrentUser.mockResolvedValue({ id: 'user-1' });
    mockDownloadAndStore.mockImplementation(async (url: string, _id: string, key: string) => ({
      permanentUrl: url,
      bucket: 'VIDEO_BUCKET',
      path: key,
      sizeBytes: 1024,
    }));
  });

  it('returns 401 when user is unauthenticated', async () => {
    mockGetCurrentUser.mockResolvedValue(null);

    const res = await GET(new Request('https://example.com/api/heygen/status/job-1'), {
      params: Promise.resolve({ id: 'job-1' }),
    });

    expect(res.status).toBe(401);
  });

  it('returns 400 when video id is empty', async () => {
    const res = await GET(new Request('https://example.com/api/heygen/status/'), {
      params: Promise.resolve({ id: '' }),
    });

    expect(res.status).toBe(400);
  });

  it('returns 404 when video belongs to another user', async () => {
    const { db } = makeMockDb({ ownerUserId: 'other-user' });
    mockCreateServerClient.mockReturnValue(db);

    const res = await GET(new Request('https://example.com/api/heygen/status/job-1'), {
      params: Promise.resolve({ id: 'job-1' }),
    });

    expect(res.status).toBe(404);
    expect(mockGetVideoService).not.toHaveBeenCalled();
  });

  it('returns non-terminal status without persisting to D1', async () => {
    const { db, updateFn } = makeMockDb({ ownerUserId: 'user-1' });
    mockCreateServerClient.mockReturnValue(db);
    mockGetVideoService.mockResolvedValue({
      getVideoStatus: vi.fn().mockResolvedValue({
        status: 'processing',
        duration: 'not-a-number',
      }),
    });

    const res = await GET(new Request('https://example.com/api/heygen/status/job-1'), {
      params: Promise.resolve({ id: 'job-1' }),
    });

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      status: 'processing',
      video_url: null,
      thumbnail_url: null,
      duration_sec: null,
      error: null,
    });
    expect(updateFn).not.toHaveBeenCalled();
  });

  it('persists terminal completed status to D1 when user owns video', async () => {
    const { db, updateFn } = makeMockDb({ ownerUserId: 'user-1' });
    mockCreateServerClient.mockReturnValue(db);
    mockGetVideoService.mockResolvedValue({
      getVideoStatus: vi.fn().mockResolvedValue({
        status: 'completed',
        video_url: 'https://cdn.example.com/video.mp4',
        thumbnail_url: 'https://cdn.example.com/thumb.jpg',
        duration: 42,
        error: null,
      }),
    });

    const res = await GET(new Request('https://example.com/api/heygen/status/job-1'), {
      params: Promise.resolve({ id: 'job-1' }),
    });

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      status: 'completed',
      video_url: 'https://cdn.example.com/video.mp4',
      thumbnail_url: 'https://cdn.example.com/thumb.jpg',
      duration_sec: 42,
      error: null,
    });
    expect(updateFn).toHaveBeenCalledTimes(1);
    expect(mockLoggerInfo).toHaveBeenCalledWith(
      '[status] Terminal state persisted to D1',
      expect.objectContaining({ heygenJobId: 'job-1', status: 'completed', userId: 'user-1' }),
    );
  });

  it('coerces non-terminal status with error into failed and persists to D1', async () => {
    const { db, updateFn } = makeMockDb({ ownerUserId: 'user-1' });
    mockCreateServerClient.mockReturnValue(db);
    mockGetVideoService.mockResolvedValue({
      getVideoStatus: vi.fn().mockResolvedValue({
        status: 'processing',
        error: 'Render quota exceeded',
      }),
    });

    const res = await GET(new Request('https://example.com/api/heygen/status/job-2'), {
      params: Promise.resolve({ id: 'job-2' }),
    });

    expect(res.status).toBe(200);
    const json = (await res.json()) as { status: string; error: string };
    expect(json.status).toBe('failed');
    expect(json.error).toBe('Render quota exceeded');
    expect(updateFn).toHaveBeenCalledTimes(1);
  });

  it('logs DB error and still returns 200 when terminal state persistence fails', async () => {
    const { db: db1 } = makeMockDb({
      ownerUserId: 'user-1',
      updateThrows: new Error('D1 write error'),
    });
    mockCreateServerClient.mockReturnValue(db1);
    mockGetVideoService.mockResolvedValue({
      getVideoStatus: vi.fn().mockResolvedValue({ status: 'failed', error: 'bad input' }),
    });

    const res1 = await GET(new Request('https://example.com/api/heygen/status/job-3'), {
      params: Promise.resolve({ id: 'job-3' }),
    });
    expect(res1.status).toBe(200);
    expect(mockLoggerError).toHaveBeenCalledWith(
      '[status] D1 UPDATE failed for terminal state',
      expect.any(Error),
      expect.objectContaining({ heygenJobId: 'job-3', status: 'failed' }),
    );

    const { db: db2 } = makeMockDb({
      ownerUserId: 'user-1',
      updateThrows: 'string-db-error',
    });
    mockCreateServerClient.mockReturnValue(db2);
    const res2 = await GET(new Request('https://example.com/api/heygen/status/job-4'), {
      params: Promise.resolve({ id: 'job-4' }),
    });
    expect(res2.status).toBe(200);
    expect(mockLoggerError).toHaveBeenCalledWith(
      '[status] D1 UPDATE failed for terminal state',
      undefined,
      expect.objectContaining({ heygenJobId: 'job-4', status: 'failed' }),
    );
  });

  it('returns 404 and skips D1 persistence when ownership row is absent (F31a)', async () => {
    const { db, updateFn } = makeMockDb({ ownerUserId: null });
    mockCreateServerClient.mockReturnValue(db);
    mockGetVideoService.mockResolvedValue({
      getVideoStatus: vi.fn().mockResolvedValue({ status: 'completed' }),
    });

    const res = await GET(new Request('https://example.com/api/heygen/status/job-5'), {
      params: Promise.resolve({ id: 'job-5' }),
    });

    expect(res.status).toBe(404);
    expect(updateFn).not.toHaveBeenCalled();
    expect(mockGetVideoService).not.toHaveBeenCalled();
  });

  it('returns 500 on unhandled service errors (Error and non-Error)', async () => {
    const { db } = makeMockDb({ ownerUserId: 'user-1' });
    mockCreateServerClient.mockReturnValue(db);
    mockGetVideoService.mockRejectedValueOnce(new Error('service down'));

    const res1 = await GET(new Request('https://example.com/api/heygen/status/job-6'), {
      params: Promise.resolve({ id: 'job-6' }),
    });
    expect(res1.status).toBe(500);
    expect(mockLoggerError).toHaveBeenCalledWith('[status] Unhandled error', expect.any(Error));

    mockGetVideoService.mockRejectedValueOnce('raw-failure');
    const res2 = await GET(new Request('https://example.com/api/heygen/status/job-7'), {
      params: Promise.resolve({ id: 'job-7' }),
    });
    expect(res2.status).toBe(500);
    expect(mockLoggerError).toHaveBeenCalledWith('[status] Unhandled error', undefined);
  });

  it('preserves existing R2 URL without re-mirroring, rejects unsafe URLs, and falls back on R2 error (F15)', async () => {
    // 1. Existing R2 key + URL -> skip downloadAndStore
    const { db: dbExisting } = makeMockDb({
      ownerUserId: 'user-1',
      r2Key: 'videos/user-1/job-8.mp4',
      videoUrl: 'https://cdn.sophia.example.com/videos/user-1/job-8.mp4',
    });
    mockCreateServerClient.mockReturnValue(dbExisting);
    mockGetVideoService.mockResolvedValue({
      getVideoStatus: vi.fn().mockResolvedValue({
        status: 'completed',
        video_url: 'https://expiring.heygen.ai/temp.mp4',
      }),
    });
    const resExisting = await GET(new Request('https://example.com/api/heygen/status/job-8'), {
      params: Promise.resolve({ id: 'job-8' }),
    });
    expect(resExisting.status).toBe(200);
    expect((await resExisting.json() as { video_url: string }).video_url).toBe(
      'https://cdn.sophia.example.com/videos/user-1/job-8.mp4',
    );
    expect(mockDownloadAndStore).not.toHaveBeenCalled();

    // 2. Unsafe private/non-HTTPS URL -> rejected to null
    const { db: dbUnsafe } = makeMockDb({ ownerUserId: 'user-1' });
    mockCreateServerClient.mockReturnValue(dbUnsafe);
    mockGetVideoService.mockResolvedValue({
      getVideoStatus: vi.fn().mockResolvedValue({
        status: 'completed',
        video_url: 'http://127.0.0.1/internal.mp4',
      }),
    });
    const resUnsafe = await GET(new Request('https://example.com/api/heygen/status/job-9'), {
      params: Promise.resolve({ id: 'job-9' }),
    });
    expect(resUnsafe.status).toBe(200);
    expect((await resUnsafe.json() as { video_url: string | null }).video_url).toBeNull();
    expect(mockDownloadAndStore).not.toHaveBeenCalled();

    // 3. R2 mirror failure -> best-effort fallback to validated HTTPS URL
    const { db: dbFallback } = makeMockDb({ ownerUserId: 'user-1' });
    mockCreateServerClient.mockReturnValue(dbFallback);
    mockDownloadAndStore.mockRejectedValueOnce(new Error('R2 transient outage'));
    mockGetVideoService.mockResolvedValue({
      getVideoStatus: vi.fn().mockResolvedValue({
        status: 'completed',
        video_url: 'https://cdn.heygen.ai/valid.mp4',
      }),
    });
    const resFallback = await GET(new Request('https://example.com/api/heygen/status/job-10'), {
      params: Promise.resolve({ id: 'job-10' }),
    });
    expect(resFallback.status).toBe(200);
    expect((await resFallback.json() as { video_url: string }).video_url).toBe(
      'https://cdn.heygen.ai/valid.mp4',
    );
  });
});
