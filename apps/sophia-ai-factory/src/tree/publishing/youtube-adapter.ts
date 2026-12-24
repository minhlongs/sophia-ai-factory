import { fetchRejectRedirects } from '@/seed/security/fetch-reject-redirects';
import type { PlatformAdapter, PublishParams, PublishResult, PublishStatus } from './platform-adapter';
import { uploadYoutubeVideo } from './youtube-upload-helper';
import { resolveProviderEgress } from './provider-fixture-egress';

export const youtubeAdapter: PlatformAdapter = {
  platform: 'youtube',

  async uploadVideo(accessToken: string, params: PublishParams): Promise<PublishResult> {
    return uploadYoutubeVideo(accessToken, params);
  },

  async checkStatus(
    accessToken: string,
    platformVideoId: string,
  ): Promise<{ status: PublishStatus; error?: string }> {
    const egress = resolveProviderEgress('youtube');
    const res = await fetchRejectRedirects(
      `${egress.videosUrl}?id=${platformVideoId}&part=status,processingDetails`,
      {
        headers: { Authorization: `Bearer ${accessToken}` },
      },
    );

    if (!res.ok) {
      return { status: 'failed', error: `YouTube API ${res.status}` };
    }

    const data = await res.json() as {
      items?: Array<{
        status?: { uploadStatus?: string; privacyStatus?: string; publishAt?: string };
        processingDetails?: { processingStatus?: string };
      }>;
    };

    const item = data.items?.[0];
    if (!item) return { status: 'failed', error: 'Video not found on YouTube' };

    const uploadStatus = item.status?.uploadStatus;
    const processingStatus = item.processingDetails?.processingStatus;

    if (uploadStatus === 'rejected' || uploadStatus === 'failed') {
      return { status: 'failed', error: `Upload ${uploadStatus}` };
    }

    if (processingStatus === 'succeeded' || uploadStatus === 'processed') {
      return { status: 'published' };
    }

    return { status: 'processing' };
  },

  async refreshToken(
    clientId: string,
    clientSecret: string,
    refreshToken: string,
  ): Promise<{ accessToken: string; expiresIn: number }> {
    const egress = resolveProviderEgress('youtube');
    const res = await fetchRejectRedirects(egress.tokenUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        refresh_token: refreshToken,
        grant_type: 'refresh_token',
      }),
    });

    if (!res.ok) {
      const err = await res.text();
      throw new Error(`YouTube token refresh failed: ${res.status} ${err}`);
    }

    const data = await res.json() as { access_token: string; expires_in: number };
    return { accessToken: data.access_token, expiresIn: data.expires_in };
  },
};
