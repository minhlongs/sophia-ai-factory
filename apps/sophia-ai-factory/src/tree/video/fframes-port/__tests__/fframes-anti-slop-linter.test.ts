import { describe, expect, it } from 'vitest';
import {
  auditFframesAntiSlopScenePlan,
  compileAtomicSpokenSceneTimeline,
  computeMinReadingHoldSec,
  computeWcagContrastRatio,
  evaluateFframesSpring,
  evaluateSpringEntrance,
  FFRAMES_SPRINGS,
  sanitizeSlopCornerLabel,
  type SpokenSceneClip,
} from '../fframes-anti-slop-linter';

describe('fframes-anti-slop-linter', () => {
  it('flags and strips robotic corner scene-counter labels', () => {
    expect(sanitizeSlopCornerLabel('CHAPTER 02 · Pricing Proof')).toEqual({
      cleaned: 'Pricing Proof',
      wasSlop: true,
      matchedPattern: 'chapter_counter',
    });
    expect(sanitizeSlopCornerLabel('SCENE 3/4')).toEqual({
      cleaned: '',
      wasSlop: true,
      matchedPattern: 'scene_counter',
    });
    expect(sanitizeSlopCornerLabel('03 · VERIFIED PROOF')).toEqual({
      cleaned: 'VERIFIED PROOF',
      wasSlop: true,
      matchedPattern: 'numeric_separator_prefix',
    });
    expect(sanitizeSlopCornerLabel('#2 WORKFLOW')).toEqual({
      cleaned: 'WORKFLOW',
      wasSlop: true,
      matchedPattern: 'hash_prefix',
    });
    expect(sanitizeSlopCornerLabel('Live Revenue Proof')).toEqual({
      cleaned: 'Live Revenue Proof',
      wasSlop: false,
      matchedPattern: null,
    });
  });

  it('catches all 6 anti-slop design violations and passes clean 4K scenes', () => {
    const badReport = auditFframesAntiSlopScenePlan(
      [
        {
          sceneId: 'scene_slop',
          durationSec: 2.0,
          headline: 'This headline has way too many words here',
          cornerLabel: '03 · VERIFIED PROOF',
          bodyLines: ['one two three four five six seven eight nine ten'],
          hasBottomProgressBar: true,
          fontSizePx: 40,
          foregroundHex: '#666666',
          backgroundHex: '#444444',
        },
      ],
      2160,
    );

    expect(badReport.passed).toBe(false);
    const codes = badReport.violations.map((v) => v.code);
    expect(codes).toContain('BOTTOM_PROGRESS_BAR_SLOP');
    expect(codes).toContain('ROBOTIC_SCENE_COUNTER_LABEL_SLOP');
    expect(codes).toContain('EXCESSIVE_TEXT_DENSITY_SLOP');
    expect(codes).toContain('READING_HOLD_TOO_SHORT');
    expect(codes).toContain('ILLEGIBLE_FONT_SIZE');
    expect(codes).toContain('LOW_WCAG_CONTRAST');

    const cleanReport = auditFframesAntiSlopScenePlan(
      [
        {
          sceneId: 'scene_clean',
          durationSec: computeMinReadingHoldSec(9) + 0.5,
          headline: 'Save 64% on Video Ops',
          cornerLabel: 'Verified ROI',
          bodyLines: ['Zero render farms required'],
          hasBottomProgressBar: false,
          fontSizePx: 64,
          foregroundHex: '#FFFFFF',
          backgroundHex: '#090A10',
        },
      ],
      2160,
    );

    expect(cleanReport.passed).toBe(true);
    expect(cleanReport.violations).toHaveLength(0);
    expect(computeWcagContrastRatio('#FFFFFF', '#090A10')).toBeGreaterThan(15);
  });

  it('evaluates closed-form damped springs and staggered entrances accurately', () => {
    expect(evaluateFframesSpring(0, FFRAMES_SPRINGS.SNAPPY)).toBe(0);
    expect(evaluateFframesSpring(2.0, FFRAMES_SPRINGS.SNAPPY)).toBeCloseTo(1, 4);
    expect(evaluateFframesSpring(2.0, FFRAMES_SPRINGS.SOFT)).toBeCloseTo(1, 3);

    // BOUNCY has zeta < 1 (12 / (2*sqrt(220)) ≈ 0.404) so it must overshoot 1.0
    const bouncySamples = [0.1, 0.15, 0.2, 0.25, 0.3].map((t) =>
      evaluateFframesSpring(t, FFRAMES_SPRINGS.BOUNCY),
    );
    expect(Math.max(...bouncySamples)).toBeGreaterThan(1.05);

    // Stagger 80ms: item 2 has not started at t = 0.12s
    const beforeStagger = evaluateSpringEntrance(0.12, 2);
    expect(beforeStagger).toEqual({ progress: 0, scale: 0.94, opacity: 0 });

    const settled = evaluateSpringEntrance(1.5, 2);
    expect(settled.scale).toBeCloseTo(1.0, 3);
    expect(settled.opacity).toBeCloseTo(1.0, 3);
  });

  it('compiles atomic SpokenSceneClip timelines and shifts downstream scenes with 0.0ms A/V drift', () => {
    const baseClips: SpokenSceneClip[] = [
      {
        sceneId: 's1',
        visualClipPath: '/tmp/s1.mp4',
        clipInSec: 0,
        clipOutSec: 5,
        voiceAudioPath: '/tmp/s1.wav',
        voiceDurationSec: 3.25,
        bgmDuckDb: -18,
      },
      {
        sceneId: 's2',
        visualClipPath: '/tmp/s2.mp4',
        clipInSec: 1,
        clipOutSec: 8,
        voiceAudioPath: '/tmp/s2.wav',
        voiceDurationSec: 4.1,
        bgmDuckDb: -18,
      },
      {
        sceneId: 's3',
        visualClipPath: '/tmp/s3.mp4',
        clipInSec: 0,
        clipOutSec: 6,
        voiceAudioPath: '/tmp/s3.wav',
        voiceDurationSec: 2.65,
        bgmDuckDb: -18,
      },
    ];

    const timelineA = compileAtomicSpokenSceneTimeline(baseClips);
    expect(timelineA.totalDurationSec).toBe(10.0);
    expect(timelineA.maxAvDriftMs).toBe(0);
    expect(timelineA.scenes[2]?.sceneStartSec).toBe(7.35);
    expect(timelineA.scenes[2]?.sceneEndSec).toBe(10.0);

    // Retime Scene 2 from 4.1s -> 5.6s (+1.5s) and verify Scene 3 shifts atomically by exactly +1.5s
    const retimedClips: SpokenSceneClip[] = [
      baseClips[0]!,
      { ...baseClips[1]!, voiceDurationSec: 5.6 },
      baseClips[2]!,
    ];
    const timelineB = compileAtomicSpokenSceneTimeline(retimedClips);
    expect(timelineB.maxAvDriftMs).toBe(0);
    expect(timelineB.scenes[2]!.sceneStartMs - timelineA.scenes[2]!.sceneStartMs).toBe(1500);
    expect(timelineB.scenes[2]!.sceneEndMs - timelineA.scenes[2]!.sceneEndMs).toBe(1500);
    expect(timelineB.totalDurationMs - timelineA.totalDurationMs).toBe(1500);
  });
});
