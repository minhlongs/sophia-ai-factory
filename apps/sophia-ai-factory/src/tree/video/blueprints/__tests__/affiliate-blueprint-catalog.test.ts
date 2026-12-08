/**
 * 10-Niche Affiliate Video Blueprint Library — Deterministic Unit Tests
 *
 * Verifies:
 * - >= 10 distinct proven affiliate niches registered and Zod-validated
 * - Mandatory FTC #ad disclosure guard on every blueprint and custom submissions
 * - Platform pacing metadata (YouTube Shorts, TikTok, Instagram Reels) on every blueprint
 * - Beat timing integrity (monotonic, non-overlapping, within defaultDurationSec)
 *
 * @vitest
 */

import { describe, it, expect } from 'vitest';
import {
  AFFILIATE_NICHE_IDS,
  SHORT_FORM_PLATFORMS,
  AffiliateVideoBlueprintSchema,
  assertFtcDisclosureCompliance,
  enforceFtcDisclosure,
  getAffiliateBlueprintById,
  getAffiliateBlueprintsByNiche,
  getPlatformPacing,
  listAffiliateBlueprints,
  listCoveredAffiliateNiches,
  validateCustomAffiliateBlueprint,
} from '../index';

describe('10-Niche Affiliate Video Blueprint Library', () => {
  it('registers >= 10 distinct proven affiliate niches with unique blueprint IDs', () => {
    const blueprints = listAffiliateBlueprints();
    const niches = new Set(blueprints.map((bp) => bp.niche));
    const ids = new Set(blueprints.map((bp) => bp.id));

    expect(blueprints.length).toBeGreaterThanOrEqual(10);
    expect(niches.size).toBeGreaterThanOrEqual(10);
    expect(ids.size).toBe(blueprints.length);

    for (const expectedNiche of AFFILIATE_NICHE_IDS) {
      expect(niches.has(expectedNiche)).toBe(true);
      expect(getAffiliateBlueprintsByNiche(expectedNiche).length).toBeGreaterThanOrEqual(1);
    }
    expect(listCoveredAffiliateNiches().length).toBe(10);
  });

  it('passes strict Zod validation and includes all 3 short-form platforms on every blueprint', () => {
    for (const bp of listAffiliateBlueprints()) {
      const parsed = AffiliateVideoBlueprintSchema.safeParse(bp);
      expect(parsed.success).toBe(true);

      for (const platform of SHORT_FORM_PLATFORMS) {
        const pacing = getPlatformPacing(bp.id, platform);
        expect(pacing).toBeDefined();
        expect(pacing?.aspectRatio).toBe('9:16');
        expect(pacing?.captionsRequired).toBe(true);
        expect(pacing!.idealDurationSec).toBeLessThanOrEqual(pacing!.maxDurationSec);
      }
    }
  });

  it('enforces mandatory FTC #ad disclosure on all built-in blueprints and helper functions', () => {
    for (const bp of listAffiliateBlueprints()) {
      expect(bp.ftcDisclosure.required).toBe(true);
      expect(bp.ftcDisclosure.primaryTag).toBe('#ad');
      expect(assertFtcDisclosureCompliance(bp.defaultCaptionTemplate).ok).toBe(true);
    }

    const saasBp = getAffiliateBlueprintById('aff_ai_saas_workflow_roi');
    expect(saasBp).toBeDefined();

    // Missing #ad gets appended deterministically
    const enforced = enforceFtcDisclosure('Check out this AI workflow tool!', saasBp!);
    expect(enforced).toContain('#ad');
    expect(assertFtcDisclosureCompliance(enforced).ok).toBe(true);

    // Already compliant caption is preserved idempotently
    const idempotent = enforceFtcDisclosure('Save 10 hours/week with FlowCraft #ad', saasBp!);
    expect(idempotent).toBe('Save 10 hours/week with FlowCraft #ad');

    // Blank caption still produces a compliant disclosure string without duplicating #ad
    const fromBlank = enforceFtcDisclosure('   ', saasBp!);
    expect(assertFtcDisclosureCompliance(fromBlank).ok).toBe(true);
    expect(fromBlank.match(/#ad/gi)?.length).toBe(1);

    // Punctuated #ad tokens are accepted without false failure or duplication
    expect(assertFtcDisclosureCompliance('Check out this workflow (#ad)').ok).toBe(true);
    expect(enforceFtcDisclosure('Check out this workflow (#ad)', saasBp!)).toBe('Check out this workflow (#ad)');

    // Registry blueprints are deep-frozen to prevent isolate-wide mutation
    expect(Object.isFrozen(saasBp!)).toBe(true);
    expect(Object.isFrozen(saasBp!.ftcDisclosure)).toBe(true);
    expect(Object.isFrozen(saasBp!.beats)).toBe(true);

    // Non-compliant caption fails assertion
    const missing = assertFtcDisclosureCompliance('Best gadget ever! Buy via my link!');
    expect(missing.ok).toBe(false);
    if (!missing.ok) {
      expect(missing.error.code).toBe('FTC_DISCLOSURE_MISSING');
    }
  });

  it('rejects custom blueprints violating FTC #ad disclosure, substring-ad bypasses, overlapping beats, or missing platform pacing', () => {
    const validBase = getAffiliateBlueprintById('aff_consumer_tech_desk_upgrade')!;

    // 1. Missing #ad in caption template
    const missingAd = validateCustomAffiliateBlueprint({
      ...validBase,
      defaultCaptionTemplate: 'Great USB-C hub review — buy via link in bio!',
    });
    expect(missingAd.ok).toBe(false);
    if (!missingAd.ok) {
      expect(missingAd.error.issues.some((i) => i.includes('#ad'))).toBe(true);
    }

    // 1b. Substring "ad" bypass in onScreenOverlay ("Read more below") must be rejected
    const overlayBypass = validateCustomAffiliateBlueprint({
      ...validBase,
      ftcDisclosure: { ...validBase.ftcDisclosure, onScreenOverlay: 'Read more below' },
    });
    expect(overlayBypass.ok).toBe(false);

    // 1c. spokenCue without any disclosure keyword must be rejected
    const spokenBypass = validateCustomAffiliateBlueprint({
      ...validBase,
      ftcDisclosure: { ...validBase.ftcDisclosure, spokenCue: 'Check out this cool gadget today!' },
    });
    expect(spokenBypass.ok).toBe(false);

    // 2. FTC required set to false
    const disabledFtc = validateCustomAffiliateBlueprint({
      ...validBase,
      ftcDisclosure: { ...validBase.ftcDisclosure, required: false },
    });
    expect(disabledFtc.ok).toBe(false);

    // 3. Overlapping beats
    const overlappingBeats = validateCustomAffiliateBlueprint({
      ...validBase,
      beats: [
        validBase.beats[0],
        { ...validBase.beats[1], startSec: 2, endSec: 12 },
        validBase.beats[2],
        validBase.beats[3],
      ],
    });
    expect(overlappingBeats.ok).toBe(false);
    if (!overlappingBeats.ok) {
      expect(overlappingBeats.error.issues.some((i) => i.includes('overlaps'))).toBe(true);
    }

    // 4. Missing Instagram Reels pacing (duplicate TikTok instead)
    const missingReels = validateCustomAffiliateBlueprint({
      ...validBase,
      platformPacing: [
        validBase.platformPacing[0],
        validBase.platformPacing[1],
        validBase.platformPacing[1],
      ],
    });
    expect(missingReels.ok).toBe(false);
    if (!missingReels.ok) {
      expect(missingReels.error.issues.some((i) => i.includes('instagram_reels'))).toBe(true);
    }
  });
});
