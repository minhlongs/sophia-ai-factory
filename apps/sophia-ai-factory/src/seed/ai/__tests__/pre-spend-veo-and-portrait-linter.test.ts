/**
 * @vitest-environment node
 */
import { describe, it, expect } from 'vitest';
import {
  PRE_SPEND_LINT_PASS_THRESHOLD,
  lintAndUpgradePortraitPrompt,
  lintAndUpgradeSilentBrollPrompt,
} from '../pre-spend-veo-and-portrait-linter';

describe('Pre-Spend Anti-Plastic Flux Portrait Linter (seed layer)', () => {
  it('strips plastic-skin triggers, injects all 5 realism anchors, and upgrades score from <50 to >=85', () => {
    const res = lintAndUpgradePortraitPrompt({
      prompt:
        '8k masterpiece ultra realistic tech founder with flawless glowing skin in neon office, octane render',
    });

    expect(res.strippedPlasticTriggers).toEqual(
      expect.arrayContaining([
        '8k',
        'masterpiece',
        'ultra realistic',
        'flawless',
        'glowing skin',
        'octane render',
      ]),
    );
    expect(res.injectedAnchors).toEqual([
      'key_light_falloff',
      'natural_asymmetry',
      'skin_micro_texture',
      'fabric_micro_detail',
      'single_subject_isolation',
    ]);
    expect(res.initialScore100).toBeLessThan(50);
    expect(res.finalScore100).toBeGreaterThanOrEqual(PRE_SPEND_LINT_PASS_THRESHOLD);
    expect(res.finalScore100).toBeLessThanOrEqual(100);
    expect(res.passed).toBe(true);

    expect(res.upgradedPrompt.toLowerCase()).not.toContain('8k');
    expect(res.upgradedPrompt.toLowerCase()).not.toContain('masterpiece');
    expect(res.upgradedPrompt.toLowerCase()).not.toContain('octane render');
    expect(res.upgradedPrompt).toContain(
      'directional soft 5400K window key light from camera left with natural background shadow falloff',
    );
    expect(res.upgradedPrompt).toContain(
      'subtle natural head-tilt asymmetry and relaxed candid posture',
    );
    expect(res.upgradedPrompt).toContain('visible natural skin pores and fine matte shadow grain');
    expect(res.upgradedPrompt).toContain('matte lived-in cotton fabric weave');
    expect(res.upgradedPrompt).toContain(
      'single centered creator subject, zero secondary background faces, strictly NO on-screen text, NO watermarks',
    );
  });

  it('respects continuityLock.keyLightDirection override and skips already-present anchors', () => {
    const customLight = 'warm 5200K overcast studio window light from camera left with soft shadow falloff';
    const res = lintAndUpgradePortraitPrompt({
      prompt:
        'Candid SaaS operator at desk, subtle natural head-tilt asymmetry and relaxed candid posture, visible natural skin pores and fine matte shadow grain, matte lived-in cotton fabric weave, single centered creator subject, zero secondary background faces, strictly NO on-screen text, NO watermarks',
      continuityLock: { keyLightDirection: customLight },
    });

    expect(res.strippedPlasticTriggers).toEqual([]);
    expect(res.injectedAnchors).toEqual(['key_light_falloff']);
    expect(res.upgradedPrompt).toContain(customLight);
    expect(res.initialScore100).toBe(88);
    expect(res.finalScore100).toBe(100);
    expect(res.passed).toBe(true);
  });

  it('handles additional plastic buzzwords (4k uhd, hyperrealistic, airbrushed, unreal engine, cgi)', () => {
    const res = lintAndUpgradePortraitPrompt({
      prompt:
        '4k uhd best quality hyperrealistic portrait, smooth skin, airbrushed, photorealistic perfection, unreal engine, trending on artstation, cgi',
    });

    expect(res.strippedPlasticTriggers).toEqual(
      expect.arrayContaining([
        '4k uhd',
        'best quality',
        'hyperrealistic',
        'smooth skin',
        'airbrushed',
        'photorealistic perfection',
        'unreal engine',
        'trending on artstation',
        'cgi',
      ]),
    );
    expect(res.passed).toBe(true);
    expect(res.finalScore100).toBeGreaterThanOrEqual(85);
  });

  it('is idempotent on second pass with arbitrary custom keyLightDirection and cleans trailing period after stripped triggers', () => {
    const customLight = 'soft studio fill from right';
    const first = lintAndUpgradePortraitPrompt({
      prompt: 'Portrait of founder, 8k.',
      continuityLock: { keyLightDirection: customLight },
    });
    expect(first.upgradedPrompt).not.toContain(', .');
    expect(first.upgradedPrompt).toContain(customLight);

    const second = lintAndUpgradePortraitPrompt({
      prompt: first.upgradedPrompt,
      continuityLock: { keyLightDirection: customLight },
    });
    expect(second.injectedAnchors).toEqual([]);
    expect(second.upgradedPrompt).toBe(first.upgradedPrompt);
  });
});

describe('Pre-Spend Silent Veo/Wan B-Roll Linter (seed layer)', () => {
  it('rewrites locked tripod, flags referenceAssetCount > 3, and appends silent audio + anti-text tails', () => {
    const res = lintAndUpgradeSilentBrollPrompt({
      prompt: 'Locked tripod shot of modern desk with warm coffee mug and soft monitor glow',
      referenceAssetCount: 4,
    });

    expect(res.rewrittenClauses).toEqual([
      'locked tripod -> steady camera with subtle natural micro-parallax',
    ]);
    expect(res.continuityHazards).toEqual([]);
    expect(res.referenceOverloadWarning).toBe(true);
    expect(res.upgradedPrompt).toContain('steady camera with subtle natural micro-parallax');
    expect(res.upgradedPrompt.toLowerCase()).not.toContain('locked tripod');
    expect(res.upgradedPrompt).toContain('No dialogue, ambient room sound only, Music: None.');
    expect(res.upgradedPrompt).toContain('strictly NO on-screen text, NO subtitles, NO watermarks');
    expect(res.initialScore100).toBeLessThan(50);
    expect(res.finalScore100).toBe(90);
    expect(res.passed).toBe(true);
  });

  it('detects and rewrites multi-room doorway morphing hazards and keeps referenceOverloadWarning false when <= 3', () => {
    const res = lintAndUpgradeSilentBrollPrompt({
      prompt:
        'Static tripod view as subject walks through doorway and enters another room, then cuts to another scene and transitions into a neon hallway',
      referenceAssetCount: 3,
    });

    expect(res.referenceOverloadWarning).toBe(false);
    expect(res.continuityHazards).toEqual([
      'walks through doorway',
      'enters another room',
      'cuts to another scene',
      'transitions into',
    ]);
    expect(res.rewrittenClauses.length).toBe(5);
    expect(res.upgradedPrompt).toContain('steady camera with subtle natural micro-parallax');
    expect(res.upgradedPrompt).toContain('moves naturally within the same continuous room');
    expect(res.upgradedPrompt).toContain('No dialogue, ambient room sound only, Music: None.');
    expect(res.finalScore100).toBe(100);
    expect(res.passed).toBe(true);
  });

  it('does not duplicate silent audio or anti-text tails when already present', () => {
    const inputPrompt =
      'Handheld close-up of keyboard typing on wooden desk. No dialogue, ambient room sound only, Music: None. strictly NO on-screen text, NO subtitles, NO watermarks';
    const res = lintAndUpgradeSilentBrollPrompt({
      prompt: inputPrompt,
      referenceAssetCount: 1,
    });

    expect(res.rewrittenClauses).toEqual([]);
    expect(res.continuityHazards).toEqual([]);
    expect(res.referenceOverloadWarning).toBe(false);
    expect(res.initialScore100).toBe(100);
    expect(res.finalScore100).toBe(100);
    expect(res.upgradedPrompt.match(/Music: None\./g)?.length).toBe(1);
    expect(res.upgradedPrompt.match(/NO watermarks/g)?.length).toBe(1);
  });
});
