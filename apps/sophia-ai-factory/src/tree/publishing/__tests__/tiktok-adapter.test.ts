import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  shouldAllowRequest: vi.fn(),
  recordSuccess: vi.fn(),
  recordFailure: vi.fn(),
  classifyError: vi.fn(),
  fetchTikTokCreatorInfo: vi.fn(),
  uploadVideoChunkedToTikTok: vi.fn(),
}));

vi.mock('@/seed/security/circuit-breaker', () => ({
  shouldAllowRequest: mocks.shouldAllowRequest,
  recordSuccess: mocks.recordSuccess,
  recordFailure: mocks.recordFailure,
}));
vi.mock('@/seed/types/failure-kind', () => ({ classifyError: mocks.classifyError }));
vi.mock('@/seed/utils/logger-utility', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));
vi.mock('@/tree/social/publisher/tiktok-creator-info', () => ({
  fetchTikTokCreatorInfo: mocks.fetchTikTokCreatorInfo,
  resolveTikTokPublishPlan: () => ({
    privacyLevel: 'PUBLIC_TO_EVERYONE',
    disableDuet: false,
    disableComment: false,
    disableStitch: false,
    downgraded: false,
  }),
  isDurationAllowed: () => true,
  logPublishDowngrade: vi.fn(),
}));
vi.mock('../tiktok-chunked-upload', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../tiktok-chunked-upload')>();
  return {
    ...actual,
    uploadVideoChunkedToTikTok: mocks.uploadVideoChunkedToTikTok,
  };
});

import { tiktokAdapter, type TikTokAdapterPublishResult } from '../tiktok-adapter';
import { TIKTOK_INBOX_DRAFT_GUIDANCE } from '../tiktok-chunked-upload';

describe('tiktokAdapter', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.shouldAllowRequest.mockReturnValue(true);
    mocks.classifyError.mockReturnValue('SERVER_ERROR');
  });

  it('skips fetchTikTokCreatorInfo and uploads via inbox_draft when publishMode is inbox_draft', async () => {
    mocks.uploadVideoChunkedToTikTok.mockResolvedValueOnce({
      publishId: 'inbox-tt-1',
      totalBytes: 1024,
      totalChunks: 1,
      publishMode: 'inbox_draft',
      userGuidance: TIKTOK_INBOX_DRAFT_GUIDANCE,
    });

    const res = (await tiktokAdapter.uploadVideo('tt-token', {
      videoUrl: 'https://cdn.example/video.mp4',
      title: 'Draft clip',
      description: 'Desc',
      publishMode: 'inbox_draft',
    } as Parameters<typeof tiktokAdapter.uploadVideo>[1])) as TikTokAdapterPublishResult;

    expect(mocks.fetchTikTokCreatorInfo).not.toHaveBeenCalled();
    expect(mocks.uploadVideoChunkedToTikTok).toHaveBeenCalledWith(
      expect.objectContaining({
        accessToken: 'tt-token',
        videoUrl: 'https://cdn.example/video.mp4',
        publishMode: 'inbox_draft',
      }),
    );
    expect(res).toEqual({
      platformVideoId: 'inbox-tt-1',
      status: 'processing',
      publishMode: 'inbox_draft',
      userGuidance: TIKTOK_INBOX_DRAFT_GUIDANCE,
    });
    expect(mocks.recordSuccess).toHaveBeenCalledWith('tiktok');
  });

  it('auto-selects inbox_draft when grantedScopes only includes video.upload', async () => {
    mocks.uploadVideoChunkedToTikTok.mockResolvedValueOnce({
      publishId: 'inbox-scope-2',
      totalBytes: 512,
      totalChunks: 1,
      publishMode: 'inbox_draft',
      userGuidance: TIKTOK_INBOX_DRAFT_GUIDANCE,
    });

    const res = (await tiktokAdapter.uploadVideo('tt-token', {
      videoUrl: 'https://cdn.example/video.mp4',
      title: 'Scoped clip',
      description: 'Desc',
      grantedScopes: ['user.info.basic', 'video.upload'],
    } as Parameters<typeof tiktokAdapter.uploadVideo>[1])) as TikTokAdapterPublishResult;

    expect(mocks.fetchTikTokCreatorInfo).not.toHaveBeenCalled();
    expect(res.publishMode).toBe('inbox_draft');
    expect(res.platformVideoId).toBe('inbox-scope-2');
  });

  it('queries creator_info and uploads in direct mode by default', async () => {
    mocks.fetchTikTokCreatorInfo.mockResolvedValueOnce({
      privacyLevelOptions: ['PUBLIC_TO_EVERYONE'],
      maxVideoDurationSeconds: 600,
    });
    mocks.uploadVideoChunkedToTikTok.mockResolvedValueOnce({
      publishId: 'direct-tt-3',
      totalBytes: 2048,
      totalChunks: 1,
      publishMode: 'direct',
    });

    const res = await tiktokAdapter.uploadVideo('tt-token', {
      videoUrl: 'https://cdn.example/video.mp4',
      title: 'Direct clip',
      description: 'Desc',
      privacy: 'public',
    });

    expect(mocks.fetchTikTokCreatorInfo).toHaveBeenCalledWith('tt-token');
    expect(res).toEqual({ platformVideoId: 'direct-tt-3', status: 'processing' });
    expect(mocks.recordSuccess).toHaveBeenCalledWith('tiktok');
  });

  it('fails fast when circuit breaker is open and records failures on upload error', async () => {
    mocks.shouldAllowRequest.mockReturnValueOnce(false);
    await expect(
      tiktokAdapter.uploadVideo('tt-token', {
        videoUrl: 'https://cdn.example/video.mp4',
        title: 'Blocked',
        description: '',
      }),
    ).rejects.toThrow(/Circuit breaker open/);

    mocks.uploadVideoChunkedToTikTok.mockRejectedValueOnce(new Error('HTTP 502'));
    await expect(
      tiktokAdapter.uploadVideo('tt-token', {
        videoUrl: 'https://cdn.example/video.mp4',
        title: 'Fail',
        description: '',
        publishMode: 'inbox_draft',
      } as Parameters<typeof tiktokAdapter.uploadVideo>[1]),
    ).rejects.toThrow('HTTP 502');
    expect(mocks.recordFailure).toHaveBeenCalledWith('tiktok', 'SERVER_ERROR');
  });
});
