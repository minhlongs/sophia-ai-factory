import { Tier } from '@/seed/types';
import { getErrorMessage } from '@/seed/utils/to-error';
import { trackUsage, calculateCredits, startTimer } from '@/tree/usage-metering';
import { assertProductionPersonaAvatar } from '@/tree/video/persona/persona-guard';
import { sendHeyGenRequest } from './http-transport';
import {
  HEYGEN_V1_STATUS_URL,
  HeyGenAvatar,
  HeyGenVoice,
  HeyGenVideoStatus,
  HeyGenVideoStatusResponse,
  HeyGenCreateVideoParams,
  buildCreateVideoPayload,
} from './types';

export class HeyGenClient {
  private apiKey: string;
  private tier: Tier;
  private userId: string;
  private licenseNonce: string;
  private licenseKeyHash: string;

  constructor(
    apiKey: string,
    tier: Tier = 'BASIC',
    userId: string = 'unknown',
    licenseNonce: string = 'unknown',
    licenseKeyHash: string = ''
  ) {
    this.apiKey = apiKey;
    this.tier = tier;
    this.userId = userId;
    this.licenseNonce = licenseNonce;
    this.licenseKeyHash = licenseKeyHash;
  }

  private async request<T = unknown>(endpoint: string, options: RequestInit = {}): Promise<T> {
    return sendHeyGenRequest<T>(this.apiKey, endpoint, options);
  }

  async listAvatars(options?: { ownership?: 'public' | 'private' }): Promise<HeyGenAvatar[]> {
    const ownership = options?.ownership === 'private' ? 'private' : 'public';
    try {
      const data = await this.request<{
        data?: { avatars?: HeyGenAvatar[] } | Array<HeyGenAvatar & { id?: string }>;
      }>(`/avatars/looks?ownership=${ownership}&limit=20`);
      const inner = data?.data;
      if (inner && Array.isArray(inner)) {
        return inner.map((item) => ({
          ...item,
          avatar_id: item.avatar_id ?? item.id ?? '',
        }));
      }
      return (inner as { avatars?: HeyGenAvatar[] })?.avatars ?? [];
    } catch {
      return [];
    }
  }

  async listVoices(): Promise<HeyGenVoice[]> {
    try {
      const data = await this.request<{ data?: { voices?: HeyGenVoice[] } | HeyGenVoice[] }>('/voices');
      const inner = data?.data;
      if (inner && Array.isArray(inner)) return inner;
      return (inner as { voices?: HeyGenVoice[] })?.voices ?? [];
    } catch {
      return [];
    }
  }

  async createVideo(
    params: HeyGenCreateVideoParams & { strictCustomAvatar?: boolean; personaId?: string },
  ): Promise<string> {
    if (params.strictCustomAvatar || params.personaId?.trim()) {
      const guard = assertProductionPersonaAvatar({
        productionMode: true,
        avatarLookId: params.avatarId,
        personaId: params.personaId,
      });
      if (!guard.ok) {
        throw new Error(`${guard.error.code}: ${guard.error.message}`);
      }
    }

    const stopTimer = startTimer();
    const body = buildCreateVideoPayload(params);

    try {
      const data = await this.request<{ data?: { video_id?: string } }>('/videos', {
        method: 'POST',
        body: JSON.stringify(body),
      });

      const videoId = data?.data?.video_id;
      if (!videoId) {
        throw new Error('HeyGen API: missing video_id in response');
      }

      await trackUsage({
        userId: this.userId,
        licenseKeyHash: this.licenseKeyHash,
        licenseNonce: this.licenseNonce,
        service: 'heygen',
        endpoint: '/videos',
        action: 'create_video',
        creditsUsed: calculateCredits('heygen', 'createVideo', undefined, this.tier),
        requestId: videoId,
        tierAtRequest: this.tier,
        statusCode: 200,
        responseTimeMs: stopTimer(),
      });

      return videoId;
    } catch (error) {
      await trackUsage({
        userId: this.userId,
        licenseKeyHash: this.licenseKeyHash,
        licenseNonce: this.licenseNonce,
        service: 'heygen',
        endpoint: '/videos',
        action: 'create_video',
        tierAtRequest: this.tier,
        errorMessage: getErrorMessage(error),
        responseTimeMs: stopTimer(),
        creditsUsed: 0,
      });
      throw error;
    }
  }

  async getVideoStatus(videoId: string): Promise<HeyGenVideoStatus> {
    const data = await this.request<HeyGenVideoStatusResponse>(
      `${HEYGEN_V1_STATUS_URL}/${encodeURIComponent(videoId)}`,
    );
    const status = data.data?.status;
    const rawError = data.data?.error;
    const errorMessage = typeof rawError === 'string' ? rawError : rawError?.message;

    return {
      id: videoId,
      status: status ?? 'pending',
      video_url: data.data?.video_url,
      thumbnail_url: data.data?.thumbnail_url,
      ...(typeof data.data?.duration === 'number' ? { duration: data.data.duration } : {}),
      error: errorMessage,
    };
  }
}
