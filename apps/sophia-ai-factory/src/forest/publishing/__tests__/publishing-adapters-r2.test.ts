import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { instagramAdapter as forestInstagramAdapter } from '@/forest/publishing/instagram-adapter';
import { instagramAdapter as treeInstagramAdapter } from '@/tree/publishing/instagram-adapter';
import { tiktokAdapter as treeTiktokAdapter } from '@/tree/publishing/tiktok-adapter';
import type { PublishParams } from '@/tree/publishing/platform-adapter';

const {
  mockUploadVideoChunkedToTikTok,
  mockFetchTikTokCreatorInfo,
  mockResolveTikTokPublishPlan,
  mockIsDurationAllowed,
  mockLogPublishDowngrade,
} = vi.hoisted(() => ({
  mockUploadVideoChunkedToTikTok: vi.fn(),
  mockFetchTikTokCreatorInfo: vi.fn(),
  mockResolveTikTokPublishPlan: vi.fn(),
  mockIsDurationAllowed: vi.fn(),
  mockLogPublishDowngrade: vi.fn(),
}));

vi.mock('@/seed/security/circuit-breaker', () => ({
  shouldAllowRequest: vi.fn().mockReturnValue(true),
  recordSuccess: vi.fn(),
  recordFailure: vi.fn(),
}));

vi.mock('@/seed/utils/logger-utility', () => ({
  logger: {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  },
}));

vi.mock('@/tree/publishing/tiktok-chunked-upload', () => ({
  uploadVideoChunkedToTikTok: mockUploadVideoChunkedToTikTok,
  resolveTikTokPublishMode: vi.fn().mockReturnValue('direct'),
  TIKTOK_INBOX_DRAFT_GUIDANCE: 'Delivered to TikTok Creator Inbox.',
}));

vi.mock('@/tree/social/publisher/tiktok-creator-info', () => ({
  fetchTikTokCreatorInfo: mockFetchTikTokCreatorInfo,
  resolveTikTokPublishPlan: mockResolveTikTokPublishPlan,
  isDurationAllowed: mockIsDurationAllowed,
  logPublishDowngrade: mockLogPublishDowngrade,
}));

const CANONICAL_R2_URI = `r2://private/distribution/org-1/user-1/art-1/v1-${'a'.repeat(64)}.mp4`;

type OwnedPublishParams = PublishParams & {
  ownerUserId?: string;
  ownerOrgId?: string;
};

describe('Publishing adapters private R2 & streaming delegation', () => {
  const originalEnv = { ...process.env };
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.VIDEO_DOWNLOAD_SIGNING_SECRET = 'test-signing-secret-32-bytes-long!!';
    process.env.NEXT_PUBLIC_APP_URL = 'https://sophia.example.com';

    mockFetchTikTokCreatorInfo.mockResolvedValue({
      maxVideoDurationSeconds: 180,
      privacyLevelOptions: ['PUBLIC_TO_EVERYONE', 'SELF_ONLY'],
    });
    mockIsDurationAllowed.mockReturnValue(true);
    mockResolveTikTokPublishPlan.mockReturnValue({
      privacyLevel: 'PUBLIC_TO_EVERYONE',
      disableDuet: false,
      disableComment: false,
      disableStitch: false,
      downgraded: false,
    });
    mockUploadVideoChunkedToTikTok.mockResolvedValue({ publishId: 'tt-pub-123' });
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    globalThis.fetch = originalFetch;
  });

  describe('forest/publishing/instagram-adapter', () => {
    it('mints a signed /api/publishing/media URL for canonical r2:// URIs with ownerUserId', async () => {
      const capturedBodies: string[] = [];
      globalThis.fetch = vi.fn().mockImplementation((input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        if (url.endsWith('/media')) {
          capturedBodies.push(String(init?.body ?? ''));
          return Promise.resolve(new Response(JSON.stringify({ id: 'ig-container-1' })));
        }
        if (url.includes('fields=status_code')) {
          return Promise.resolve(new Response(JSON.stringify({ status_code: 'FINISHED' })));
        }
        if (url.endsWith('/media_publish')) {
          return Promise.resolve(new Response(JSON.stringify({ id: 'ig-media-1' })));
        }
        return Promise.resolve(new Response('Not found', { status: 404 }));
      });

      const params: OwnedPublishParams = {
        videoUrl: CANONICAL_R2_URI,
        title: 'Affiliate Reel',
        description: 'Demo description',
        ownerUserId: 'user-1',
        ownerOrgId: 'org-1',
      };

      const result = await forestInstagramAdapter.uploadVideo('ig-user-1:ig-token', params);
      expect(result).toEqual({
        platformVideoId: 'ig-media-1',
        status: 'published',
        url: 'https://www.instagram.com/reel/ig-media-1',
      });

      const body = JSON.parse(capturedBodies[0] ?? '{}') as { video_url?: string };
      expect(body.video_url).toMatch(
        /^https:\/\/sophia\.example\.com\/api\/publishing\/media\?token=/,
      );
    });
  });

  describe('tree/publishing/instagram-adapter', () => {
    it('mints a signed /api/publishing/media URL for canonical r2:// URIs with ownerUserId', async () => {
      const capturedBodies: string[] = [];
      globalThis.fetch = vi.fn().mockImplementation((input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        if (url.endsWith('/media')) {
          capturedBodies.push(String(init?.body ?? ''));
          return Promise.resolve(new Response(JSON.stringify({ id: 'ig-tree-container-1' })));
        }
        if (url.includes('fields=status_code')) {
          return Promise.resolve(new Response(JSON.stringify({ status_code: 'FINISHED' })));
        }
        if (url.endsWith('/media_publish')) {
          return Promise.resolve(new Response(JSON.stringify({ id: 'ig-tree-media-1' })));
        }
        return Promise.resolve(new Response('Not found', { status: 404 }));
      });

      const params: OwnedPublishParams = {
        videoUrl: CANONICAL_R2_URI,
        title: 'Tree Reel',
        description: 'Tree description',
        ownerUserId: 'user-1',
        ownerOrgId: 'org-1',
      };

      const result = await treeInstagramAdapter.uploadVideo('ig-user-2:ig-token', params);
      expect(result).toEqual({
        platformVideoId: 'ig-tree-media-1',
        status: 'published',
        url: 'https://www.instagram.com/reel/ig-tree-media-1',
      });

      const body = JSON.parse(capturedBodies[0] ?? '{}') as { video_url?: string };
      expect(body.video_url).toMatch(
        /^https:\/\/sophia\.example\.com\/api\/publishing\/media\?token=/,
      );
    });
  });

  describe('tree/publishing/tiktok-adapter', () => {
    it('delegates canonical r2:// upload to uploadVideoChunkedToTikTok with owner context', async () => {
      const params: OwnedPublishParams = {
        videoUrl: CANONICAL_R2_URI,
        title: 'TikTok R2 Clip',
        description: 'Desc',
        privacy: 'public',
        durationSeconds: 30,
        ownerUserId: 'user-1',
        ownerOrgId: 'org-1',
      };

      const result = await treeTiktokAdapter.uploadVideo('tt-token', params);
      expect(result).toEqual({
        platformVideoId: 'tt-pub-123',
        status: 'processing',
      });
      expect(mockUploadVideoChunkedToTikTok).toHaveBeenCalledWith(
        expect.objectContaining({
          accessToken: 'tt-token',
          videoUrl: CANONICAL_R2_URI,
          ownerUserId: 'user-1',
          ownerOrgId: 'org-1',
          postInfo: expect.objectContaining({
            title: 'TikTok R2 Clip',
            privacy_level: 'PUBLIC_TO_EVERYONE',
          }),
        }),
      );
    });

    it('delegates SSRF-guarded HTTPS URL upload to uploadVideoChunkedToTikTok and logs privacy downgrade', async () => {
      mockResolveTikTokPublishPlan.mockReturnValueOnce({
        privacyLevel: 'SELF_ONLY',
        disableDuet: true,
        disableComment: false,
        disableStitch: true,
        downgraded: true,
      });

      const params: PublishParams = {
        videoUrl: 'https://cdn.example.com/videos/clip.mp4',
        title: 'TikTok HTTPS Clip',
        description: 'Desc',
        privacy: 'private',
        durationSec: 45,
      };

      const result = await treeTiktokAdapter.uploadVideo('tt-token-2', params);
      expect(result).toEqual({
        platformVideoId: 'tt-pub-123',
        status: 'processing',
      });
      expect(mockLogPublishDowngrade).toHaveBeenCalledTimes(1);
      expect(mockUploadVideoChunkedToTikTok).toHaveBeenCalledWith(
        expect.objectContaining({
          accessToken: 'tt-token-2',
          videoUrl: 'https://cdn.example.com/videos/clip.mp4',
          postInfo: expect.objectContaining({
            title: 'TikTok HTTPS Clip',
            privacy_level: 'SELF_ONLY',
          }),
        }),
      );
    });
  });
});
