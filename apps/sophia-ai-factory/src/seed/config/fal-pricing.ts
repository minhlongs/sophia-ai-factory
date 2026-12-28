/**
 * @module seed/config/fal-pricing
 *
 * Static fal.ai model pricing (per-image cost in USD cents) with an
 * env-overridable price table. Fal.ai does NOT return cost in the API
 * response — cost is computed client-side from the model ID.
 *
 * Layer rule: seed only — no imports from tree/, forest/, or land/.
 *
 * Pricing source: fal.ai published rates (as of 2026-08-31).
 * - fal-ai/flux-schnell: $0.01/image (4 steps)
 * - fal-ai/flux/dev:     $0.025/image → rounded UP to 3¢
 * - fal-ai/flux-pro:     $0.05/image
 *
 * Fractional-cent prices are rounded UP to the nearest whole cent and
 * documented here so the rounding policy is auditable.
 *
 * Override: set `FAL_PRICING_JSON` env var to a JSON object mapping
 * model IDs to integer cents, e.g. '{"fal-ai/flux-schnell":1}'. Malformed
 * env falls back to the static table (logged, never throws).
 */

import { z } from 'zod';
import { createLogger } from '@/seed/utils/logger-utility';

const logger = createLogger('seed/config/fal-pricing');

// ── Static fallback (cents) ──────────────────────────────────────────────────

export const DEFAULT_FAL_PRICING: Readonly<Record<string, number>> = {
  'fal-ai/flux-schnell': 1, // $0.01 (legacy alias)
  'fal-ai/flux/schnell': 1, // $0.01 (canonical fal.ai endpoint)
  'fal-ai/flux/dev': 3, // $0.025 → round UP to 3¢
  'fal-ai/flux-pro': 5, // $0.05
  'fal-ai/flux-2-pro': 5, // $0.05 (2026 Flux 2 Pro portrait failover)
  'fal-ai/flux-pro/v1.1-ultra': 6, // $0.06 (2K Raw candid smartphone photography)
};

export const MUSE_VIDEO2_ALLOWED_FAL_MODELS = [
  'meta/muse-video-2/image-to-video',
  'meta/muse-video-2/reference-to-video',
  'meta/muse-video-2/text-to-video',
] as const;

export const MUSE_VIDEO2_DOUBLE_BILL_BLOCKED_MODELS = [
  'meta/muse-video-2/continue-video',
  'meta/muse-video-2/video-to-video',
] as const;

const MUSE_VIDEO2_ALLOWED_SET: ReadonlySet<string> = new Set(MUSE_VIDEO2_ALLOWED_FAL_MODELS);
const MUSE_VIDEO2_BLOCKED_SET: ReadonlySet<string> = new Set(MUSE_VIDEO2_DOUBLE_BILL_BLOCKED_MODELS);

/**
 * Returns `true` when `modelId` is a double-billed Meta Muse Video 2 edit/extension
 * endpoint (`continue-video` or `video-to-video`, which bills both input + output seconds).
 */
export function isDoubleBilledMuse2EditEndpoint(modelId: string): boolean {
  return MUSE_VIDEO2_BLOCKED_SET.has(modelId.trim().toLowerCase());
}

/**
 * Per-second USD rates for fal.ai video & audio models (2026 published rates).
 * Used to estimate BYOK cost in whole cents (rounded UP) or USD.
 */
export const DEFAULT_FAL_PER_SECOND_PRICING_USD: Readonly<Record<string, number>> = Object.freeze({
  'fal-ai/veo3.1/image-to-video': 0.2, // $0.20/sec silent Full Flagship 1080p I2V
  'fal-ai/veo3.1/fast': 0.1, // $0.10/sec silent (generate_audio: false)
  'fal-ai/veo3.1/fast/image-to-video': 0.1, // $0.10/sec silent I2V
  'fal-ai/veo3.1/fast/reference-to-video': 0.1, // $0.10/sec silent Ingredients R2V (Fast)
  'fal-ai/veo3.1/fast/first-last-frame-to-video': 0.1, // $0.10/sec silent First-Last Frame (Fast)
  'fal-ai/veo3.1/fast/extend-video': 0.1, // $0.10/sec silent Extend Video (Fast)
  'fal-ai/veo3.1/reference-to-video': 0.2, // $0.20/sec silent Ingredients R2V (Standard)
  'fal-ai/veo3.1/first-last-frame-to-video': 0.2, // $0.20/sec silent First-Last Frame (Standard)
  'fal-ai/veo3.1/extend-video': 0.2, // $0.20/sec silent Extend Video (Standard)
  'fal-ai/veo3/fast': 0.1, // legacy alias
  'fal-ai/kling-video/ai-avatar/v2/pro': 0.115, // $0.115/sec 1080p HD Pro UGC talking-head
  'fal-ai/bytedance/omnihuman/v2': 0.105, // $0.105/sec UGC talking-head (primary failover)
  'fal-ai/bytedance/omnihuman/v1.5': 0.14, // $0.14/sec UGC talking-head (legacy failover)
  'fal-ai/kling-video/ai-avatar/v2/standard': 0.056, // $0.056/sec UGC talking-head (cost_optimized)
  'fal-ai/kling-video/v3/pro/image-to-video': 0.224, // $0.224/sec Kling Video v3 Pro 1080p I2V
  'fal-ai/kling-video/v3/pro/text-to-video': 0.224, // $0.224/sec Kling Video v3 Pro 1080p T2V
  'fal-ai/bytedance/seedance/v1/pro/fast/image-to-video': 0.08, // $0.08/sec Seedance Pro Fast 1080p I2V
  'fal-ai/bytedance/seedance/v1/pro/fast/text-to-video': 0.08, // $0.08/sec Seedance Pro Fast 1080p T2V
  'fal-ai/kling-video/v2.1/master/text-to-video': 0.045,
  'fal-ai/wan/v2.2-a14b/text-to-video': 0.02,
  'fal-ai/wan/v2.2-a14b/image-to-video': 0.02,
  'fal-ai/mmaudio-v2': 0.001, // $0.001/sec video-to-audio foley ($0.005 / 5s clip)
  'fal-ai/mmaudio-v2/text-to-audio': 0.001, // $0.001/sec standalone audio foley
  'fal-ai/elevenlabs/tts/eleven-v3': 0.002, // $0.002/sec ElevenLabs v3 TTS via fal.ai unified key
  'fal-ai/ffmpeg-api/compose': 0.01,
  'meta/muse-video-2/image-to-video': 0.08, // $0.08/sec Meta Muse Video 2 720p I2V ($0.04/s promo)
  'meta/muse-video-2/reference-to-video': 0.08, // $0.08/sec Meta Muse Video 2 720p Ref2V ($0.04/s promo)
  'meta/muse-video-2/text-to-video': 0.08, // $0.08/sec Meta Muse Video 2 720p T2V ($0.04/s promo)
});

const VEO_WITH_AUDIO_MULTIPLIER = 1.5; // $0.15/sec when generate_audio: true
const MUSE_VIDEO2_PROMO_RATE_USD = 0.04; // $0.04/sec when 50%-off launch promo is enabled

// ── Env override (parsed once, cached) ───────────────────────────────────────

const FalPricingSchema = z.record(z.string(), z.number().int().nonnegative());

let cachedPricing: Readonly<Record<string, number>> | null = null;

function resolvePricingTable(): Readonly<Record<string, number>> {
  if (cachedPricing) return cachedPricing;

  const raw = process.env.FAL_PRICING_JSON;
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      const result = FalPricingSchema.safeParse(parsed);
      if (result.success) {
        cachedPricing = Object.freeze({ ...result.data });
        return cachedPricing;
      }
      // Malformed env — fall back to static, warn once.
      logger.warn('[fal-pricing] malformed FAL_PRICING_JSON — using static pricing table');
    } catch {
      // JSON.parse failure — fall back to static, warn once.
      logger.warn('[fal-pricing] failed to parse FAL_PRICING_JSON — using static pricing table');
    }
  }

  cachedPricing = Object.freeze({ ...DEFAULT_FAL_PRICING });
  return cachedPricing;
}

// ── Public API ───────────────────────────────────────────────────────────────

/**
 * Return the per-image cost in cents for a fal.ai model, or `undefined`
 * if the model is not in the price table. Never throws, never guesses.
 */
export function getFalModelPriceCents(modelId: string): number | undefined {
  const table = resolvePricingTable();
  return table[modelId];
}

/**
 * Return the per-second USD rate for a fal.ai video/audio model, or `undefined` if unknown.
 * For Veo 3.1 Fast, `withAudio: true` applies the audio-enabled multiplier ($0.15/s vs $0.10/s).
 * For Meta Muse Video 2 allowed endpoints, `promo50Off: true` or `FAL_MUSE2_PROMO_50_OFF=true`
 * applies the $0.04/s launch promo rate. Double-billed Muse 2 edit endpoints return `undefined`.
 */
export function getFalPerSecondRateUsd(
  modelId: string,
  opts?: { withAudio?: boolean; promo50Off?: boolean },
): number | undefined {
  if (isDoubleBilledMuse2EditEndpoint(modelId)) return undefined;
  if (!Object.hasOwn(DEFAULT_FAL_PER_SECOND_PRICING_USD, modelId)) return undefined;
  const base = DEFAULT_FAL_PER_SECOND_PRICING_USD[modelId];
  if (base === undefined) return undefined;
  if (
    MUSE_VIDEO2_ALLOWED_SET.has(modelId) &&
    (opts?.promo50Off === true || (opts?.promo50Off !== false && process.env.FAL_MUSE2_PROMO_50_OFF === 'true'))
  ) {
    return MUSE_VIDEO2_PROMO_RATE_USD;
  }
  if (opts?.withAudio && modelId.startsWith('fal-ai/veo3')) {
    return Math.round(base * VEO_WITH_AUDIO_MULTIPLIER * 10_000) / 10_000;
  }
  return base;
}

/**
 * Estimate total cost in whole USD cents (rounded UP) for a fal.ai video/audio job.
 * Returns `undefined` when modelId is not in the per-second table; returns `0` for durationSec <= 0.
 */
export function estimateFalMediaCostCents(
  modelId: string,
  durationSec: number,
  opts?: { withAudio?: boolean; promo50Off?: boolean },
): number | undefined {
  const rateUsd = getFalPerSecondRateUsd(modelId, opts);
  if (rateUsd === undefined) return undefined;
  if (!Number.isFinite(durationSec) || durationSec <= 0) return 0;
  return Math.ceil(rateUsd * durationSec * 100 - 1e-9);
}

/**
 * Estimate total cost in USD (rounded to 4 decimal places) for a fal.ai video/audio job.
 */
export function estimateFalMediaCostUsd(
  modelId: string,
  durationSec: number,
  opts?: { withAudio?: boolean; promo50Off?: boolean },
): number | undefined {
  const rateUsd = getFalPerSecondRateUsd(modelId, opts);
  if (rateUsd === undefined) return undefined;
  if (!Number.isFinite(durationSec) || durationSec <= 0) return 0;
  return Math.round(rateUsd * durationSec * 10_000) / 10_000;
}
