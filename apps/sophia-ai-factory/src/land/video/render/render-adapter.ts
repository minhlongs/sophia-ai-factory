/**
 * Render adapter contract for OPC execution runs + HeyGen BYOK implementation.
 *
 * Security rules (non-negotiable for this path):
 * - The adapter only talks to the provider API with the workspace's own key.
 * - Media bytes are downloaded ONLY from provider allowlisted hosts, over
 *   https, with redirects rejected, a size cap, and a timeout. Arbitrary
 *   callback URLs are never fetched (SSRF).
 * - Downloaded bytes are verified (size, media magic bytes) and checksummed
 *   (SHA-256) by the caller before anything is recorded as verified media.
 *
 * Layer: land/video (provider integration)
 * @module land/video/render/render-adapter
 */

import { createHeyGenCommercialVideoWithAgentFallback } from '@/land/video/templates/heygen-commercial-agent-adapter';
import {
  createHeyGenVideo,
  HEYGEN_STATUS_URL,
  resolveHeyGenBreakerRef,
  shouldRecordHeyGenHttpFailure,
} from '@/land/video/templates/heygen-helpers';
import {
  recordFailure,
  recordSuccess,
  shouldAllowRequest,
} from '@/seed/security/circuit-breaker';
import { classifyError, classifyHttpStatus, FailureKind } from '@/seed/types/failure-kind';
import { logger } from '@/seed/utils/logger-utility';
import {
  assertProviderMediaUrl,
  guardedDownloadWithValidator,
} from './render-media-download';

export {
  FAL_MEDIA_HOST_SUFFIXES,
  MAX_RENDER_BYTES,
  assertFalMediaUrl,
  assertProviderMediaUrl,
  downloadVerifiedFalBytes,
  hasMediaMagicBytes,
  sha256Hex,
} from './render-media-download';

export interface RenderSubmitInput {
  scriptBody: string;
  title: string;
  apiKey: string;
  userId?: string;
  avatarId?: string;
  voiceId?: string;
  /** Optional external HTTPS audio URL (ElevenLabs voiceover) for audio-driven lip-sync. */
  audioUrl?: string;
  personaId?: string;
  strictCustomAvatar?: boolean;
  aspectRatio?: '9:16' | '16:9' | '1:1';
  /** Opt into HeyGen v3 Video Agent (Hyperframes) commercial producer when no audioUrl is set. */
  preferHyperframesAgent?: boolean;
  productName?: string;
  productDomain?: string;
  proofBullets?: readonly string[];
  pricingSignal?: string;
  vanityCoupon?: string | null;
  assetUrls?: readonly string[];
  locale?: 'en' | 'vi';
}

export type RenderJobStatus = 'processing' | 'completed' | 'failed';

export interface RenderStatusResult {
  status: RenderJobStatus;
  /** Provider-hosted media URL. Only present when completed. */
  mediaUrl?: string;
  durationSec?: number;
  errorMessage?: string;
}

export interface RenderAdapter {
  readonly provider: string;
  submit(input: RenderSubmitInput): Promise<{ providerJobId: string }>;
  /** Single-shot status read. Polling cadence is the caller's decision. */
  fetchStatus(providerJobId: string, apiKey: string, userId?: string): Promise<RenderStatusResult>;
  /** Guarded media download. Rejects non-provider hosts, redirects, oversize. */
  downloadBytes(mediaUrl: string): Promise<Uint8Array>;
}

const DEFAULT_COMMERCIAL_DOMAIN = 'aff.mekongmind.com';

export const heyGenRenderAdapter: RenderAdapter = {
  provider: 'heygen',

  async submit(input: RenderSubmitInput): Promise<{ providerJobId: string }> {
    if (input.preferHyperframesAgent === true && !input.audioUrl?.trim()) {
      const created = await createHeyGenCommercialVideoWithAgentFallback({
        apiKey: input.apiKey,
        userId: input.userId,
        productName: input.productName?.trim() || input.title,
        productDomain: input.productDomain?.trim() || DEFAULT_COMMERCIAL_DOMAIN,
        script: input.scriptBody,
        proofBullets: input.proofBullets,
        pricingSignal: input.pricingSignal,
        vanityCoupon: input.vanityCoupon,
        assetUrls: input.assetUrls,
        locale: input.locale,
        avatarId: input.avatarId,
        voiceId: input.voiceId,
        preferHyperframesAgent: true,
        aspectRatio: input.aspectRatio === '16:9' ? '16:9' : '9:16',
      });
      logger.info('[render-adapter] HeyGen commercial job submitted', {
        providerJobId: created.videoId,
        mode: created.mode,
        ...(created.fallbackReason ? { fallbackReason: created.fallbackReason } : {}),
      });
      return { providerJobId: created.videoId };
    }

    const created = await createHeyGenVideo({
      script: input.scriptBody,
      title: input.title,
      apiKey: input.apiKey,
      userId: input.userId,
      avatarId: input.avatarId,
      voiceId: input.voiceId,
      audioUrl: input.audioUrl,
      personaId: input.personaId,
      strictCustomAvatar: input.strictCustomAvatar,
      aspectRatio: input.aspectRatio ?? '9:16',
      useAvatarIv: true,
      avatarIvPreset: 'ugc_hook',
      // No callback_url: completion is observed by polling the provider API
      // with our own key, so no inbound URL can inject a media location.
    });
    logger.info('[render-adapter] HeyGen job submitted', { providerJobId: created.videoId });
    return { providerJobId: created.videoId };
  },

  async fetchStatus(
    providerJobId: string,
    apiKey: string,
    userId?: string,
  ): Promise<RenderStatusResult> {
    const breakerRef = resolveHeyGenBreakerRef(userId, apiKey);
    if (!shouldAllowRequest('heygen', breakerRef)) {
      throw new Error('Circuit breaker open for HeyGen — too many failures');
    }

    const url = `${HEYGEN_STATUS_URL}/${encodeURIComponent(providerJobId)}`;
    let res: Response;
    try {
      res = await fetch(url, {
        headers: { Accept: 'application/json', 'X-Api-Key': apiKey },
        signal: AbortSignal.timeout(10_000),
      });
    } catch (err) {
      const kind = classifyError(err);
      recordFailure('heygen', kind === FailureKind.UNKNOWN ? FailureKind.NETWORK : kind, breakerRef);
      throw err;
    }

    if (!res.ok) {
      if (shouldRecordHeyGenHttpFailure(res.status)) {
        recordFailure('heygen', classifyHttpStatus(res.status), breakerRef);
      }
      throw new Error(`HeyGen status ${res.status}`);
    }

    recordSuccess('heygen', breakerRef);
    const json = (await res.json()) as {
      data?: {
        status?: string;
        video_url?: string;
        duration?: number;
        error?: { message?: string };
      };
    };
    const status = json.data?.status;
    if (status === 'completed' && json.data?.video_url) {
      return {
        status: 'completed',
        mediaUrl: json.data.video_url,
        durationSec: json.data?.duration,
      };
    }
    if (status === 'failed') {
      return {
        status: 'failed',
        errorMessage: json.data?.error?.message ?? 'HeyGen reported failure',
      };
    }
    return { status: 'processing' };
  },

  async downloadBytes(mediaUrl: string): Promise<Uint8Array> {
    return guardedDownloadWithValidator(mediaUrl, assertProviderMediaUrl);
  },
};
