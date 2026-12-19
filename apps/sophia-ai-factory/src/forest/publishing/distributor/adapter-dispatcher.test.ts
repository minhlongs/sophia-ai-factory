import { afterEach, describe, expect, it, vi } from 'vitest';
import { NonRetriableError } from 'inngest';
import type { ViralPlatform, ViralPublishInput } from '@/seed/types/growth';
import { facebookAdapter } from '@/tree/publishing/facebook-adapter';
import * as userApiKeyStore from '@/tree/byok/user-api-key-store';
import * as socialRelayAdapter from '@/tree/publishing/social-relay-adapter';
import { instagramAdapter } from '../instagram-adapter';
import { tiktokAdapter } from '../tiktok-adapter';
import { youtubeAdapter } from '../youtube-adapter';
import * as urlHelpers from './adapter-url-helpers';
import { dispatchPlatformUpload } from './adapter-dispatcher';

const input = (overrides: Partial<ViralPublishInput> = {}): ViralPublishInput => ({
  videoId: 'video-1',
  videoTitle: 'A video title',
  niche: 'ai_automation',
  hookArchetype: 'curiosity_gap',
  platforms: ['tiktok'],
  videoUrl: 'https://example.test/video.mp4',
  byokKeys: {
    tiktokApiKey: 'tiktok-token',
    youtubeApiKey: 'youtube-token',
    twitterApiKey: 'x-token',
  },
  ...overrides,
});

const published = (platformVideoId: string, url?: string) => ({
  platformVideoId,
  status: 'published' as const,
  url,
});

describe('dispatchPlatformUpload', () => {
  afterEach(() => vi.restoreAllMocks());

  it('fails closed with NonRetriableError when BYOK key or video URL is missing', async () => {
    vi.spyOn(urlHelpers, 'resolveByokKey').mockReturnValue(undefined);
    await expect(dispatchPlatformUpload('tiktok', input(), 'caption')).rejects.toThrow(
      NonRetriableError,
    );
    await expect(dispatchPlatformUpload('tiktok', input(), 'caption')).rejects.toThrow(
      /PROVIDER_NOT_CONFIGURED/,
    );

    vi.spyOn(urlHelpers, 'resolveByokKey').mockReturnValue('token');
    await expect(
      dispatchPlatformUpload(
        'youtube_shorts',
        input({ videoUrl: undefined, scheduledAt: Date.UTC(2026, 0, 1) }),
        'caption',
      ),
    ).rejects.toThrow(NonRetriableError);
  });

  it('uploads TikTok and falls back to its canonical post URL when the adapter omits one', async () => {
    vi.spyOn(urlHelpers, 'resolveByokKey').mockReturnValue('tiktok-token');
    vi.spyOn(tiktokAdapter, 'uploadVideo').mockResolvedValue(published('tt-1'));

    await expect(dispatchPlatformUpload('tiktok', input(), 'x'.repeat(200))).resolves.toEqual({
      postId: 'tt-1',
      status: 'published',
      postUrl: 'https://www.tiktok.com/@creator/video/tt-1',
    });
  });

  it('passes scheduled time to YouTube and handles both permalink outcomes', async () => {
    vi.spyOn(urlHelpers, 'resolveByokKey').mockReturnValue('youtube-token');
    const upload = vi.spyOn(youtubeAdapter, 'uploadVideo')
      .mockResolvedValueOnce(published('yt-1', 'https://youtube.test/yt-1'))
      .mockResolvedValueOnce(published('yt-2'));
    const scheduledAt = Date.UTC(2026, 0, 1);

    await expect(dispatchPlatformUpload('youtube_shorts', input({ scheduledAt }), 'caption')).resolves.toEqual({
      postId: 'yt-1',
      status: 'scheduled',
      postUrl: 'https://youtube.test/yt-1',
    });
    await expect(dispatchPlatformUpload('youtube_shorts', input({ scheduledAt: undefined }), 'caption')).resolves.toEqual({
      postId: 'yt-2',
      status: 'published',
      postUrl: 'https://www.youtube.com/shorts/yt-2',
    });
    expect(upload.mock.calls[0]?.[1].scheduledAt).toBe(new Date(scheduledAt).toISOString());
    expect(upload.mock.calls[1]?.[1].scheduledAt).toBeUndefined();
  });

  it('dispatches Instagram and Facebook reels with adapter URLs and fallback URLs', async () => {
    vi.spyOn(urlHelpers, 'resolveByokKey').mockReturnValue('meta-token');
    vi.spyOn(instagramAdapter, 'uploadVideo')
      .mockResolvedValueOnce(published('ig-1', 'https://instagram.test/ig-1'))
      .mockResolvedValueOnce(published('ig-2'));
    vi.spyOn(facebookAdapter, 'uploadVideo')
      .mockResolvedValueOnce(published('fb-1', 'https://facebook.test/fb-1'))
      .mockResolvedValueOnce(published('fb-2'));

    await expect(dispatchPlatformUpload('instagram_reels', input(), 'caption')).resolves.toMatchObject({
      postUrl: 'https://instagram.test/ig-1',
    });
    await expect(dispatchPlatformUpload('instagram_reels', input(), 'caption')).resolves.toMatchObject({
      postUrl: 'https://www.instagram.com/reel/ig-2',
    });
    await expect(dispatchPlatformUpload('facebook_reels', input(), 'caption')).resolves.toMatchObject({
      postUrl: 'https://facebook.test/fb-1',
    });
    await expect(dispatchPlatformUpload('facebook_reels', input(), 'caption')).resolves.toMatchObject({
      postUrl: 'https://www.facebook.com/reel/fb-2',
    });
  });

  it('uses the shared X tweet dispatcher for both aliases and fails closed for unknown platforms', async () => {
    vi.spyOn(urlHelpers, 'resolveByokKey').mockReturnValue('x-token');
    const tweetResult = { postId: 'tweet-1', postUrl: 'https://x.com/i/status/tweet-1', status: 'published' as const };
    const tweet = vi.spyOn(urlHelpers, 'dispatchXTweet').mockResolvedValue(tweetResult);

    await expect(dispatchPlatformUpload('twitter', input(), 'caption')).resolves.toEqual(tweetResult);
    await expect(dispatchPlatformUpload('x', input(), 'caption')).resolves.toEqual(tweetResult);
    expect(tweet).toHaveBeenCalledTimes(2);

    await expect(
      dispatchPlatformUpload('linkedin' as ViralPlatform, input(), 'caption'),
    ).rejects.toThrow(NonRetriableError);
  });

  it('dispatches via BYOK Social Relay when native OAuth key is absent for youtube/tiktok/instagram', async () => {
    vi.spyOn(urlHelpers, 'resolveByokKey').mockReturnValue(undefined);
    const relaySpy = vi.spyOn(socialRelayAdapter, 'publishViaSocialRelay').mockResolvedValueOnce({
      success: true,
      postId: 'relay-tt-1',
      postUrl: 'https://www.tiktok.com/@creator/video/relay-tt-1',
      provider: 'upload_post',
      platform: 'tiktok',
    });

    const res = await dispatchPlatformUpload(
      'tiktok',
      input({
        byokKeys: {
          socialRelayApiKey: 'up_live_secret_123',
          socialRelayProvider: 'upload_post',
          socialRelayProfileId: 'creator-1',
        },
      }),
      'Relay caption',
    );

    expect(res).toEqual({
      postId: 'relay-tt-1',
      postUrl: 'https://www.tiktok.com/@creator/video/relay-tt-1',
      status: 'published',
    });
    expect(relaySpy).toHaveBeenCalledWith({
      config: { provider: 'upload_post', apiKey: 'up_live_secret_123', profileId: 'creator-1' },
      platform: 'tiktok',
      videoUrl: 'https://example.test/video.mp4',
      title: 'A video title',
      caption: 'Relay caption',
      scheduledAt: undefined,
    });
  });

  it('prefers BYOK Social Relay when preferSocialRelay is enabled and throws when relay fails', async () => {
    vi.spyOn(urlHelpers, 'resolveByokKey').mockReturnValue('youtube-token');
    const relaySpy = vi
      .spyOn(socialRelayAdapter, 'publishViaSocialRelay')
      .mockResolvedValueOnce({
        success: true,
        postId: 'relay-yt-2',
        postUrl: 'https://youtube.com/shorts/relay-yt-2',
        provider: 'late',
        platform: 'youtube',
      })
      .mockResolvedValueOnce({
        success: false,
        provider: 'late',
        platform: 'instagram',
        error: 'HTTP 401 Unauthorized',
      });

    const scheduledAt = Date.UTC(2026, 5, 1);
    const ytRes = await dispatchPlatformUpload(
      'youtube_shorts',
      input({
        scheduledAt,
        byokKeys: {
          youtubeApiKey: 'youtube-token',
          socialRelayApiKey: 'late_live_key_999',
          socialRelayProvider: 'late',
          preferSocialRelay: true,
        },
      }),
      'Scheduled short',
    );
    expect(ytRes).toEqual({
      postId: 'relay-yt-2',
      postUrl: 'https://youtube.com/shorts/relay-yt-2',
      status: 'scheduled',
    });

    await expect(
      dispatchPlatformUpload(
        'instagram_reels',
        input({
          byokKeys: {
            socialRelayApiKey: 'late_live_key_999',
            socialRelayProvider: 'late',
            preferSocialRelay: true,
          },
        }),
        'Failed reel',
      ),
    ).rejects.toThrow(/SOCIAL_RELAY_FAILED: HTTP 401 Unauthorized/);
    expect(relaySpy).toHaveBeenCalledTimes(2);
  });

  it('hydrates BYOK Social Relay config from D1 via lookupUserApiKey when userId is provided and native OAuth is absent', async () => {
    vi.spyOn(urlHelpers, 'resolveByokKey').mockReturnValue(undefined);
    const lookupSpy = vi.spyOn(userApiKeyStore, 'lookupUserApiKey').mockResolvedValueOnce({
      status: 'FOUND',
      key: JSON.stringify({
        provider: 'late',
        apiKey: 'late_d1_hydrated_key_99',
        profileId: 'd1-profile-1',
      }),
    });
    const relaySpy = vi.spyOn(socialRelayAdapter, 'publishViaSocialRelay').mockResolvedValueOnce({
      success: true,
      postId: 'relay-d1-1',
      postUrl: 'https://www.instagram.com/reel/relay-d1-1',
      provider: 'late',
      platform: 'instagram',
    });

    const res = await dispatchPlatformUpload(
      'instagram_reels',
      input({
        userId: 'user-d1-42',
        byokKeys: undefined,
      }),
      'Hydrated caption',
    );

    expect(lookupSpy).toHaveBeenCalledWith('user-d1-42', 'social_relay');
    expect(relaySpy).toHaveBeenCalledWith({
      config: {
        provider: 'late',
        apiKey: 'late_d1_hydrated_key_99',
        profileId: 'd1-profile-1',
      },
      platform: 'instagram',
      videoUrl: 'https://example.test/video.mp4',
      title: 'A video title',
      caption: 'Hydrated caption',
      scheduledAt: undefined,
    });
    expect(res).toEqual({
      postId: 'relay-d1-1',
      postUrl: 'https://www.instagram.com/reel/relay-d1-1',
      status: 'published',
    });
  });

  it('ignores non-finite or out-of-range scheduledAt timestamps without throwing RangeError', async () => {
    vi.spyOn(urlHelpers, 'resolveByokKey').mockReturnValue(undefined);
    const relaySpy = vi.spyOn(socialRelayAdapter, 'publishViaSocialRelay').mockResolvedValueOnce({
      success: true,
      postId: 'relay-safe-ts',
      postUrl: 'https://www.tiktok.com/@creator/video/relay-safe-ts',
      provider: 'upload_post',
      platform: 'tiktok',
    });

    const res = await dispatchPlatformUpload(
      'tiktok',
      input({
        scheduledAt: Number.NaN,
        byokKeys: {
          socialRelayApiKey: 'up_live_secret_123',
          socialRelayProvider: 'upload_post',
        },
      }),
      'Safe timestamp caption',
    );

    expect(res.status).toBe('published');
    expect(relaySpy.mock.calls[0]?.[0].scheduledAt).toBeUndefined();
  });
});
