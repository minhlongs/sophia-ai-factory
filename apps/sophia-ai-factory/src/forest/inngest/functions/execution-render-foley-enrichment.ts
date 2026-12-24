/**
 * Optional MMAudio v2 Foley Ambience Enrichment Helper for Execution Render Worker.
 *
 * Synthesizes a subtle standalone `-22 dB` room/desk ambience audio track via
 * `fal-ai/mmaudio-v2/text-to-audio` (`$0.001/sec`, ~$0.015 for a 15s clip).
 * Enforces strict SSRF validation on returned audio URLs and ALWAYS degrades
 * gracefully to `null` on missing key, timeout, or provider failure so renders
 * are never blocked by optional foley enrichment.
 *
 * Layer: forest (Inngest worker helper)
 * @module forest/inngest/functions/execution-render-foley-enrichment
 */

import { isSafePublicHttpsUrl } from '@/seed/security/public-url-ssrf-guard';
import { logger } from '@/seed/utils/logger-utility';
import {
  DEFAULT_FOLEY_MIX_DB,
  isAllowedFalMediaUrl,
  pollMmaudioFoleyJob,
  submitMmaudioFoleyJob,
} from '@/tree/video/realism';

export const DEFAULT_TECH_DESK_FOLEY_PROMPT =
  'subtle modern tech desk ambience, soft room tone, gentle distant mechanical keyboard clicks, calm studio atmosphere';

export const DEFAULT_CRYPTO_DESK_FOLEY_PROMPT =
  'subtle quiet trading desk room tone, soft ambient hum, gentle mouse click, minimal modern studio ambience';

const DEFAULT_FOLEY_POLL_MAX_WAIT_MS = 20_000;
const DEFAULT_FOLEY_POLL_INTERVAL_MS = 2_000;

export interface OptionalFoleyEnrichmentParams {
  falApiKey: string;
  durationSec: number;
  niche?: 'saas_global' | 'crypto_global' | 'ecommerce_vn';
  prompt?: string;
  userId?: string;
  maxWaitMs?: number;
  pollIntervalMs?: number;
}

export interface OptionalFoleyTrackResult {
  audioUrl: string;
  recommendedMixDb: number;
  estimatedCostUsd: number;
  modelId: string;
}

export function resolveFoleyAmbiencePrompt(
  niche?: 'saas_global' | 'crypto_global' | 'ecommerce_vn',
  customPrompt?: string,
): string {
  const trimmed = customPrompt?.trim();
  if (trimmed) return trimmed;
  if (niche === 'crypto_global') return DEFAULT_CRYPTO_DESK_FOLEY_PROMPT;
  return DEFAULT_TECH_DESK_FOLEY_PROMPT;
}

function isVerifiedFoleyAudioUrl(url: string | undefined): url is string {
  if (!url || !url.trim()) return false;
  return isAllowedFalMediaUrl(url) && isSafePublicHttpsUrl(url);
}

/**
 * Best-effort optional MMAudio v2 text-to-audio foley synthesis.
 * Never throws; returns `null` if disabled, invalid, timed out, or SSRF-rejected.
 */
export async function synthesizeOptionalMmaudioFoleyTrack(
  params: OptionalFoleyEnrichmentParams,
): Promise<OptionalFoleyTrackResult | null> {
  const apiKey = params.falApiKey.trim();
  if (!apiKey || !Number.isFinite(params.durationSec) || params.durationSec <= 0) {
    return null;
  }

  const boundedDurationSec = Math.max(1, Math.min(30, Math.round(params.durationSec)));
  const prompt = resolveFoleyAmbiencePrompt(params.niche, params.prompt);

  try {
    const submitted = await submitMmaudioFoleyJob({
      apiKey,
      mode: 'text-to-audio',
      prompt,
      durationSec: boundedDurationSec,
      userId: params.userId,
    });
    if (!submitted.ok) {
      logger.warn('executionRenderFoley: MMAudio v2 submit degraded to null', {
        code: submitted.error.code,
        message: submitted.error.message,
      });
      return null;
    }

    const mixDb = submitted.value.recommendedMixDb ?? DEFAULT_FOLEY_MIX_DB;
    if (submitted.value.status === 'COMPLETED' && submitted.value.audioUrl) {
      if (!isVerifiedFoleyAudioUrl(submitted.value.audioUrl)) {
        logger.warn('executionRenderFoley: rejected non-allowlisted foley audio URL');
        return null;
      }
      return {
        audioUrl: submitted.value.audioUrl,
        recommendedMixDb: mixDb,
        estimatedCostUsd: submitted.value.estimatedCostUsd,
        modelId: submitted.value.modelId,
      };
    }

    if (!submitted.value.statusUrl) {
      logger.warn('executionRenderFoley: MMAudio v2 job missing statusUrl, degrading to null', {
        jobId: submitted.value.jobId,
      });
      return null;
    }

    const polled = await pollMmaudioFoleyJob({
      apiKey,
      statusUrl: submitted.value.statusUrl,
      responseUrl: submitted.value.responseUrl,
      userId: params.userId,
      maxWaitMs: params.maxWaitMs ?? DEFAULT_FOLEY_POLL_MAX_WAIT_MS,
      pollIntervalMs: params.pollIntervalMs ?? DEFAULT_FOLEY_POLL_INTERVAL_MS,
    });
    if (!polled.ok || !polled.value.audioUrl) {
      logger.warn('executionRenderFoley: MMAudio v2 poll degraded to null', {
        jobId: submitted.value.jobId,
        code: polled.ok ? 'MISSING_AUDIO_URL' : polled.error.code,
      });
      return null;
    }

    if (!isVerifiedFoleyAudioUrl(polled.value.audioUrl)) {
      logger.warn('executionRenderFoley: rejected non-allowlisted polled foley audio URL');
      return null;
    }

    return {
      audioUrl: polled.value.audioUrl,
      recommendedMixDb: mixDb,
      estimatedCostUsd: submitted.value.estimatedCostUsd,
      modelId: submitted.value.modelId,
    };
  } catch (err) {
    logger.warn('executionRenderFoley: unexpected error, degrading to null', {
      error: err instanceof Error ? err.message : String(err),
    });
    return null;
  }
}
