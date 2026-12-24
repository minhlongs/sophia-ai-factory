/**
 * Fal.ai pricing config tests — deterministic, env-isolated.
 *
 * Validates:
 * 1. Known models return correct cents
 * 2. Unknown models return undefined
 * 3. FAL_PRICING_JSON env override works
 * 4. Malformed FAL_PRICING_JSON falls back to static table
 * 5. Negative/zero values rejected by schema
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { getFalModelPriceCents, DEFAULT_FAL_PRICING } from '../fal-pricing';

describe('fal-pricing', () => {
  const originalEnv = process.env.FAL_PRICING_JSON;

  beforeEach(() => {
    // Clear env override for each test
    delete process.env.FAL_PRICING_JSON;
    // Reset module cache so pricing re-evaluates
    vi.resetModules();
  });

  afterEach(() => {
    // Restore original env
    if (originalEnv !== undefined) {
      process.env.FAL_PRICING_JSON = originalEnv;
    } else {
      delete process.env.FAL_PRICING_JSON;
    }
  });

  describe('static table', () => {
    it('returns 1 cent for fal-ai/flux-schnell', async () => {
      const mod = await import('../fal-pricing');
      expect(mod.getFalModelPriceCents('fal-ai/flux-schnell')).toBe(1);
    });

    it('returns 3 cents for fal-ai/flux/dev', async () => {
      const mod = await import('../fal-pricing');
      expect(mod.getFalModelPriceCents('fal-ai/flux/dev')).toBe(3);
    });

    it('returns 5 cents for fal-ai/flux-pro', async () => {
      const mod = await import('../fal-pricing');
      expect(mod.getFalModelPriceCents('fal-ai/flux-pro')).toBe(5);
    });

    it('returns undefined for unknown model', async () => {
      const mod = await import('../fal-pricing');
      expect(mod.getFalModelPriceCents('fal-ai/nonexistent')).toBeUndefined();
    });

    it('DEFAULT_FAL_PRICING exposes flagship Flux models', () => {
      expect(DEFAULT_FAL_PRICING['fal-ai/flux-schnell']).toBe(1);
      expect(DEFAULT_FAL_PRICING['fal-ai/flux/dev']).toBe(3);
      expect(DEFAULT_FAL_PRICING['fal-ai/flux-pro']).toBe(5);
      expect(DEFAULT_FAL_PRICING['fal-ai/flux-2-pro']).toBe(5);
      expect(DEFAULT_FAL_PRICING['fal-ai/flux-pro/v1.1-ultra']).toBe(6);
    });
  });

  describe('env override', () => {
    it('returns override value when FAL_PRICING_JSON is valid', async () => {
      process.env.FAL_PRICING_JSON = JSON.stringify({ 'fal-ai/flux-schnell': 2 });
      const mod = await import('../fal-pricing');
      expect(mod.getFalModelPriceCents('fal-ai/flux-schnell')).toBe(2);
    });

    it('overrides entire table (not merge)', async () => {
      process.env.FAL_PRICING_JSON = JSON.stringify({ 'fal-ai/custom-model': 7 });
      const mod = await import('../fal-pricing');
      expect(mod.getFalModelPriceCents('fal-ai/custom-model')).toBe(7);
      // Static models NOT in override → undefined
      expect(mod.getFalModelPriceCents('fal-ai/flux-schnell')).toBeUndefined();
    });

    it('falls back to static table on malformed JSON', async () => {
      process.env.FAL_PRICING_JSON = 'not-valid-json{{{';
      const mod = await import('../fal-pricing');
      // Should fall back to static, not throw
      expect(mod.getFalModelPriceCents('fal-ai/flux-schnell')).toBe(1);
    });

    it('falls back to static table on schema-violating JSON (negative value)', async () => {
      process.env.FAL_PRICING_JSON = JSON.stringify({ 'fal-ai/flux-schnell': -5 });
      const mod = await import('../fal-pricing');
      // Negative rejected by schema → fallback
      expect(mod.getFalModelPriceCents('fal-ai/flux-schnell')).toBe(1);
    });

    it('falls back to static table on non-object JSON (array)', async () => {
      process.env.FAL_PRICING_JSON = JSON.stringify([1, 2, 3]);
      const mod = await import('../fal-pricing');
      expect(mod.getFalModelPriceCents('fal-ai/flux-schnell')).toBe(1);
    });
  });

  describe('per-second video & audio pricing', () => {
    it('computes accurate silent vs audio Veo 3.1 Fast costs', async () => {
      const mod = await import('../fal-pricing');
      expect(mod.getFalPerSecondRateUsd('fal-ai/veo3.1/fast')).toBe(0.1);
      expect(mod.estimateFalMediaCostCents('fal-ai/veo3.1/fast', 5)).toBe(50);
      expect(mod.estimateFalMediaCostUsd('fal-ai/veo3.1/fast', 5)).toBe(0.5);
      expect(mod.getFalPerSecondRateUsd('fal-ai/veo3.1/fast', { withAudio: true })).toBe(0.15);
      expect(mod.estimateFalMediaCostCents('fal-ai/veo3.1/fast', 5, { withAudio: true })).toBe(75);
    });

    it('computes accurate talking-head (Kling v2, OmniHuman v2, OmniHuman v1.5) and MMAudio v2 costs', async () => {
      const mod = await import('../fal-pricing');
      expect(mod.estimateFalMediaCostUsd('fal-ai/kling-video/ai-avatar/v2/standard', 4.5)).toBe(0.252);
      expect(mod.estimateFalMediaCostCents('fal-ai/kling-video/ai-avatar/v2/standard', 4.5)).toBe(26);
      expect(mod.getFalPerSecondRateUsd('fal-ai/bytedance/omnihuman/v2')).toBe(0.105);
      expect(mod.estimateFalMediaCostUsd('fal-ai/bytedance/omnihuman/v2', 4.5)).toBe(0.4725);
      expect(mod.estimateFalMediaCostCents('fal-ai/bytedance/omnihuman/v2', 4.5)).toBe(48);
      expect(mod.estimateFalMediaCostUsd('fal-ai/bytedance/omnihuman/v1.5', 4.5)).toBe(0.63);
      expect(mod.estimateFalMediaCostCents('fal-ai/bytedance/omnihuman/v1.5', 4.5)).toBe(63);
      expect(mod.estimateFalMediaCostUsd('fal-ai/mmaudio-v2', 5)).toBe(0.005);
      expect(mod.estimateFalMediaCostCents('fal-ai/mmaudio-v2', 5)).toBe(1);
      expect(mod.estimateFalMediaCostUsd('fal-ai/mmaudio-v2/text-to-audio', 5)).toBe(0.005);
      expect(mod.estimateFalMediaCostUsd('fal-ai/wan/v2.2-a14b/text-to-video', 5)).toBe(0.1);
      expect(mod.estimateFalMediaCostUsd('fal-ai/wan/v2.2-a14b/image-to-video', 5)).toBe(0.1);
    });

    it('computes accurate silent vs audio Veo 3.1 continuity & fast variant costs', async () => {
      const mod = await import('../fal-pricing');
      for (const standardId of [
        'fal-ai/veo3.1/reference-to-video',
        'fal-ai/veo3.1/first-last-frame-to-video',
        'fal-ai/veo3.1/extend-video',
      ]) {
        expect(mod.getFalPerSecondRateUsd(standardId)).toBe(0.2);
        expect(mod.getFalPerSecondRateUsd(standardId, { withAudio: true })).toBe(0.3);
        expect(mod.estimateFalMediaCostCents(standardId, 8)).toBe(160);
        expect(mod.estimateFalMediaCostUsd(standardId, 8, { withAudio: true })).toBe(2.4);
      }
      for (const fastId of [
        'fal-ai/veo3.1/fast/reference-to-video',
        'fal-ai/veo3.1/fast/first-last-frame-to-video',
        'fal-ai/veo3.1/fast/extend-video',
      ]) {
        expect(mod.getFalPerSecondRateUsd(fastId)).toBe(0.1);
        expect(mod.getFalPerSecondRateUsd(fastId, { withAudio: true })).toBe(0.15);
        expect(mod.estimateFalMediaCostCents(fastId, 7)).toBe(70);
      }
    });

    it('computes accurate 2026 Flagship Pro model rates (Kling Avatar v2 Pro, Veo 3.1 Full, Kling v3 Pro, Seedance Pro Fast)', async () => {
      const mod = await import('../fal-pricing');
      expect(mod.getFalPerSecondRateUsd('fal-ai/kling-video/ai-avatar/v2/pro')).toBe(0.115);
      expect(mod.estimateFalMediaCostUsd('fal-ai/kling-video/ai-avatar/v2/pro', 10)).toBe(1.15);
      expect(mod.estimateFalMediaCostCents('fal-ai/kling-video/ai-avatar/v2/pro', 10)).toBe(115);
      expect(mod.getFalPerSecondRateUsd('fal-ai/veo3.1/image-to-video')).toBe(0.2);
      expect(mod.getFalPerSecondRateUsd('fal-ai/veo3.1/image-to-video', { withAudio: true })).toBe(0.3);
      expect(mod.estimateFalMediaCostCents('fal-ai/veo3.1/image-to-video', 4)).toBe(80);
      expect(mod.getFalPerSecondRateUsd('fal-ai/kling-video/v3/pro/image-to-video')).toBe(0.224);
      expect(mod.getFalPerSecondRateUsd('fal-ai/kling-video/v3/pro/text-to-video')).toBe(0.224);
      expect(mod.estimateFalMediaCostCents('fal-ai/kling-video/v3/pro/image-to-video', 5)).toBe(112);
      expect(mod.getFalPerSecondRateUsd('fal-ai/bytedance/seedance/v1/pro/fast/image-to-video')).toBe(0.08);
      expect(mod.getFalPerSecondRateUsd('fal-ai/bytedance/seedance/v1/pro/fast/text-to-video')).toBe(0.08);
      expect(mod.estimateFalMediaCostCents('fal-ai/bytedance/seedance/v1/pro/fast/image-to-video', 5)).toBe(40);
    });

    it('rejects prototype keys in per-second lookup via Object.hasOwn', async () => {
      const mod = await import('../fal-pricing');
      expect(mod.getFalPerSecondRateUsd('toString')).toBeUndefined();
      expect(mod.getFalPerSecondRateUsd('constructor')).toBeUndefined();
    });

    it('handles zero/negative duration and unknown models safely', async () => {
      const mod = await import('../fal-pricing');
      expect(mod.estimateFalMediaCostCents('fal-ai/veo3.1/fast', 0)).toBe(0);
      expect(mod.estimateFalMediaCostCents('fal-ai/veo3.1/fast', -3)).toBe(0);
      expect(mod.estimateFalMediaCostCents('fal-ai/unknown-video', 5)).toBeUndefined();
      expect(mod.estimateFalMediaCostUsd('fal-ai/unknown-video', 5)).toBeUndefined();
    });
  });
});
