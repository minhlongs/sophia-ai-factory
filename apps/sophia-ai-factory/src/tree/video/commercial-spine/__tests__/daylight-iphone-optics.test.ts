/**
 * @vitest-environment node
 */
import { describe, it, expect } from 'vitest';
import {
  DEAI_DOCUMENTARY_SHOT_ARCHETYPES,
  MODERN_TECH_UGC_PORTRAIT_PROMPT,
  RECOMMENDED_DEAI_FLUX_MODEL,
  ULTRA_LOW_BUDGET_FLUX_MODEL,
  assertNoSilentFaceInBrollPrompt,
  buildDiverseDaylightDocumentaryBrollPrompt,
  buildNonFaceMacroBrollPrompt,
  planCommercial5BeatTimeline,
  selectDeAiFluxModel,
} from '../index';
import { sanitizeVisualConceptForImagePrompt } from '../daylight-iphone-optics';

const BANNED_AI_SLOP_RE = /\b(?:indigo|obsidian|glowing\s+aluminum|mechanical\s+keyboard)\b/i;
const BANNED_BORING_CLICHE_RE = /\b(?:paper\s+notebook|desk\s+timer|alarm\s+clock|matte\s+smartphone)\b/i;
const NON_ASCII_RE = /[^\x00-\x7F]/;

describe('daylight-iphone-optics & 4-archetype documentary B-Roll diversity', () => {
  it('locks MODERN_TECH_UGC_PORTRAIT_PROMPT to natural-daylight iPhone 16 Pro creator optics', () => {
    expect(MODERN_TECH_UGC_PORTRAIT_PROMPT).toContain('iPhone 16 Pro 24mm f/1.78');
    expect(MODERN_TECH_UGC_PORTRAIT_PROMPT).toContain('5400K natural white balance');
    expect(MODERN_TECH_UGC_PORTRAIT_PROMPT).toContain('organic CMOS sensor grain');
    expect(MODERN_TECH_UGC_PORTRAIT_PROMPT).toContain('zero neon LEDs');
    expect(MODERN_TECH_UGC_PORTRAIT_PROMPT).not.toMatch(BANNED_AI_SLOP_RE);
  });

  it('cycles deterministically across 4 distinct documentary non-face archetypes with zero purple/obsidian clichés', () => {
    const prompts = [0, 1, 2, 3].map((beatIndex) =>
      buildDiverseDaylightDocumentaryBrollPrompt({
        productName: 'Cursor AI',
        actionSummary: 'shipping production pull requests faster',
        beatIndex,
      }),
    );

    // All 4 beats must produce completely distinct prompts & camera subjects
    expect(new Set(prompts).size).toBe(4);
    expect(prompts[0]).toContain('anodized aluminum creator desk');
    expect(prompts[0]).toContain('studio condenser podcast microphone');
    expect(prompts[1]).toContain('Over-the-shoulder shallow-DOF creator studio shot');
    expect(prompts[2]).toContain('wireless studio headphones');
    expect(prompts[3]).toContain('acoustic wood slats');

    // Deterministic wrap at beatIndex = 4 matches beatIndex = 0
    const wrapped = buildDiverseDaylightDocumentaryBrollPrompt({
      productName: 'Cursor AI',
      actionSummary: 'shipping production pull requests faster',
      beatIndex: 4,
    });
    expect(wrapped).toBe(prompts[0]);

    for (const prompt of prompts) {
      expect(prompt).not.toMatch(BANNED_AI_SLOP_RE);
      expect(prompt).not.toContain('open paper notebook');
      expect(prompt).not.toContain('desk timer');
      expect(prompt).not.toMatch(NON_ASCII_RE);
      expect(prompt).toContain('strictly NO readable screen text');
      expect(prompt).toContain('NO laptop screen facing camera');
      expect(() => assertNoSilentFaceInBrollPrompt(prompt)).not.toThrow();
    }
  });

  it('guarantees zero indigo/obsidian/duplicate keyboard prompts across a full 5-beat timeline', () => {
    const timeline = planCommercial5BeatTimeline({
      productName: 'ElevenLabs',
      actionSummary: 'realistic voice cloning for affiliate shorts',
    });

    const brollPrompts = timeline.beats
      .filter((b) => b.kind === 'moving_product_broll')
      .map((b) => b.brollPrompt ?? '');

    expect(brollPrompts).toHaveLength(2);
    expect(brollPrompts[0]).not.toBe(brollPrompts[1]);
    for (const prompt of brollPrompts) {
      expect(prompt).not.toMatch(BANNED_AI_SLOP_RE);
      expect(() => assertNoSilentFaceInBrollPrompt(prompt)).not.toThrow();
    }
  });

  it('supports explicit archetype, cyber_dark theme, face-term scrubbing, and non-finite beatIndex fallback', () => {
    const darkPrompt = buildDiverseDaylightDocumentaryBrollPrompt({
      productName: 'Portrait Presenter App',
      actionSummary: 'talking head selfie workflow',
      beatIndex: Number.NaN,
      archetype: 'handheld_smartphone_gesture',
      visualTheme: 'cyber_dark',
    });
    expect(darkPrompt).toContain('wireless studio headphones');
    expect(darkPrompt).toContain('evening desk lamp');
    expect(darkPrompt).not.toMatch(BANNED_AI_SLOP_RE);
    expect(() => assertNoSilentFaceInBrollPrompt(darkPrompt)).not.toThrow();

    const delegated = buildNonFaceMacroBrollPrompt('Linear', 'triage sprints', 2);
    expect(delegated).toContain('wireless studio headphones');
    expect(DEAI_DOCUMENTARY_SHOT_ARCHETYPES).toHaveLength(4);
  });

  it('strips 100% of Vietnamese spoken sentences, brand names, URLs, and quotes from Flux prompts', () => {
    const vietnamesePrompt = buildDiverseDaylightDocumentaryBrollPrompt({
      productName: 'ElevenLabs',
      actionSummary: 'Quá nửa app mình lưu về đều bị bỏ xó, xem https://elevenlabs.io giá $29 "giọng AI"',
      beatIndex: 0,
    });

    expect(vietnamesePrompt).not.toMatch(NON_ASCII_RE);
    expect(vietnamesePrompt).not.toContain('ElevenLabs');
    expect(vietnamesePrompt).not.toContain('Quá nửa');
    expect(vietnamesePrompt).not.toContain('elevenlabs.io');
    expect(vietnamesePrompt).not.toContain('$29');
    expect(vietnamesePrompt).not.toMatch(BANNED_BORING_CLICHE_RE);
    expect(vietnamesePrompt).toContain('strictly NO human face');
    expect(vietnamesePrompt).toContain('strictly NO readable screen text');
    expect(() => assertNoSilentFaceInBrollPrompt(vietnamesePrompt)).not.toThrow();
  });

  it('sanitizeVisualConceptForImagePrompt maps concepts to purely visual cues and falls back safely', () => {
    expect(sanitizeVisualConceptForImagePrompt('')).toBe(
      'high-focus modern digital creator studio workflow',
    );
    expect(
      sanitizeVisualConceptForImagePrompt('Quá nửa app mình lưu về đều bị bỏ xó'),
    ).toBe('high-focus modern digital creator studio workflow');
    expect(sanitizeVisualConceptForImagePrompt('ElevenLabs')).toBe(
      'high-focus modern digital creator studio workflow',
    );
    expect(
      sanitizeVisualConceptForImagePrompt('realistic voice cloning for podcasts'),
    ).toBe('studio audio production and vocal mastering craft');
    expect(
      sanitizeVisualConceptForImagePrompt('short-form video editing timeline'),
    ).toBe('cinematic short-form video production workflow');
    expect(
      sanitizeVisualConceptForImagePrompt('visual brand design lighting direction'),
    ).toBe('precision digital creative studio direction');
    expect(
      sanitizeVisualConceptForImagePrompt('affiliate campaign conversion funnel'),
    ).toBe('modern digital creator business studio operations');
    expect(
      sanitizeVisualConceptForImagePrompt('https://example.com "$99" 100%'),
    ).toBe('high-focus modern digital creator studio workflow');
    expect(
      sanitizeVisualConceptForImagePrompt("It's a voice cloning tool that won't miss"),
    ).toBe('studio audio production and vocal mastering craft');
  });

  it('selects fal-ai/flux/dev by default and fal-ai/flux/schnell only under 100c budget', () => {
    expect(RECOMMENDED_DEAI_FLUX_MODEL).toBe('fal-ai/flux/dev');
    expect(ULTRA_LOW_BUDGET_FLUX_MODEL).toBe('fal-ai/flux/schnell');
    expect(selectDeAiFluxModel()).toBe('fal-ai/flux/dev');
    expect(selectDeAiFluxModel(100)).toBe('fal-ai/flux/dev');
    expect(selectDeAiFluxModel(250)).toBe('fal-ai/flux/dev');
    expect(selectDeAiFluxModel(99)).toBe('fal-ai/flux/schnell');
    expect(selectDeAiFluxModel(50)).toBe('fal-ai/flux/schnell');
  });
});
