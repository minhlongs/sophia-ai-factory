/**
 * @file saliency-reframer-engine.test.ts
 * @description Unit tests for 3-Regime Hysteresis Saliency Re-Framer & Unicode Kinetic Subtitle Engine
 * @layer tree
 */

import { describe, it, expect } from 'vitest';
import {
  computeSmoothedCropWindows,
  computeHysteresisCropWindows,
  generateKineticSubtitleTokens,
  groupKineticTokensIntoShortPhrases,
} from '../saliency-reframer-engine';
import type { KeyframeFocalPoint } from '@/seed/types/growth-triad-v7-types';

describe('Saliency Re-Framer Engine', () => {
  it('smooths high-frequency focal jitter when converting 16:9 to 9:16', () => {
    const noisyKeyframes: KeyframeFocalPoint[] = [
      { timestampSec: 0, focalX: 0.5, focalY: 0.5, faceDetected: true },
      { timestampSec: 1, focalX: 0.8, focalY: 0.5, faceDetected: true }, // Sudden jump
      { timestampSec: 2, focalX: 0.2, focalY: 0.5, faceDetected: true }, // Reverse jump
      { timestampSec: 3, focalX: 0.5, focalY: 0.5, faceDetected: true },
    ];

    const { cropWindows, jitterScore } = computeSmoothedCropWindows(
      noisyKeyframes,
      '16:9',
      '9:16',
      0.85
    );

    expect(cropWindows).toHaveLength(4);
    expect(jitterScore).toBeLessThan(0.15); // Smoothed jitter is much less than raw jumps (~0.6)
    // Validate bounds
    cropWindows.forEach((cw) => {
      expect(cw.cropX).toBeGreaterThanOrEqual(0);
      expect(cw.cropX + cw.cropWidth).toBeLessThanOrEqual(1.0001);
    });
  });

  it('handles empty keyframe array without crashing', () => {
    const { cropWindows, jitterScore, sceneCutCount } = computeSmoothedCropWindows(
      [],
      '16:9',
      '9:16'
    );
    expect(cropWindows).toEqual([]);
    expect(jitterScore).toBe(0);
    expect(sceneCutCount).toBe(0);
  });

  it('reduces jitterScore by >= 70% on micro-movements (±0.03 around 0.5) via hysteresis deadzone', () => {
    const microJitterFrames: KeyframeFocalPoint[] = [
      { timestampSec: 0, focalX: 0.5, focalY: 0.5, faceDetected: true },
      { timestampSec: 0.2, focalX: 0.53, focalY: 0.5, faceDetected: true },
      { timestampSec: 0.4, focalX: 0.47, focalY: 0.5, faceDetected: true },
      { timestampSec: 0.6, focalX: 0.52, focalY: 0.5, faceDetected: true },
      { timestampSec: 0.8, focalX: 0.48, focalY: 0.5, faceDetected: true },
      { timestampSec: 1.0, focalX: 0.53, focalY: 0.5, faceDetected: true },
      { timestampSec: 1.2, focalX: 0.47, focalY: 0.5, faceDetected: true },
    ];

    const naiveEma = computeSmoothedCropWindows(microJitterFrames, '16:9', '9:16', {
      alpha: 0.85,
      deadzone: 0,
      hardCutThreshold: 1,
    });
    const hysteresis = computeHysteresisCropWindows(microJitterFrames, '16:9', '9:16');

    expect(naiveEma.jitterScore).toBeGreaterThan(0);
    expect(hysteresis.jitterScore).toBe(0);
    expect(hysteresis.sceneCutCount).toBe(0);
    // >= 70% reduction (in fact 100% reduction inside deadzone)
    const reductionRatio = (naiveEma.jitterScore - hysteresis.jitterScore) / naiveEma.jitterScore;
    expect(reductionRatio).toBeGreaterThanOrEqual(0.7);
  });

  it('snaps cleanly in 1 frame on a 0.15 -> 0.82 hard scene cut without inflating jitterScore', () => {
    const sceneCutFrames: KeyframeFocalPoint[] = [
      { timestampSec: 0, focalX: 0.15, focalY: 0.5, faceDetected: true },
      { timestampSec: 1, focalX: 0.17, focalY: 0.5, faceDetected: true }, // inside deadzone
      { timestampSec: 2, focalX: 0.82, focalY: 0.5, faceDetected: true }, // hard scene cut (delta = 0.67 > 0.35)
      { timestampSec: 3, focalX: 0.84, focalY: 0.5, faceDetected: true }, // inside deadzone after snap
    ];

    const result = computeHysteresisCropWindows(sceneCutFrames, '16:9', '9:16');

    expect(result.sceneCutCount).toBe(1);
    expect(result.jitterScore).toBe(0);

    const cropW = result.cropWindows[2].cropWidth;
    const expectedRightCenter = Math.min(1 - cropW / 2, 0.82);
    const actualCenterAtCut = result.cropWindows[2].cropX + cropW / 2;
    expect(actualCenterAtCut).toBeCloseTo(expectedRightCenter, 3);

    result.cropWindows.forEach((cw) => {
      expect(cw.cropX).toBeGreaterThanOrEqual(0);
      expect(cw.cropY).toBeGreaterThanOrEqual(0);
      expect(cw.cropX + cw.cropWidth).toBeLessThanOrEqual(1.0001);
      expect(cw.cropY + cw.cropHeight).toBeLessThanOrEqual(1.0001);
    });
  });

  it('tracks focalY with hysteresis when converting portrait 9:16 to landscape 16:9', () => {
    const portraitFrames: KeyframeFocalPoint[] = [
      { timestampSec: 0, focalX: 0.5, focalY: 0.2, faceDetected: true },
      { timestampSec: 1, focalX: 0.5, focalY: 0.85, faceDetected: true }, // vertical hard cut
    ];

    const result = computeHysteresisCropWindows(portraitFrames, '9:16', '16:9');
    expect(result.sceneCutCount).toBe(1);
    expect(result.cropWindows[0].cropX).toBe(0);
    expect(result.cropWindows[1].cropY).toBeGreaterThan(result.cropWindows[0].cropY);
    expect(result.cropWindows[1].cropY + result.cropWindows[1].cropHeight).toBeLessThanOrEqual(1.0001);
  });

  it('generates kinetic subtitle tokens with word timing and emphasis highlight', () => {
    const transcript = [
      {
        text: 'UNLOCK your potential with Sophia AI',
        startSec: 0.0,
        endSec: 3.0,
      },
    ];

    const tokens = generateKineticSubtitleTokens(transcript);
    expect(tokens).toHaveLength(6);
    expect(tokens[0].word).toBe('UNLOCK');
    expect(tokens[0].emphasis).toBe(true);
    expect(tokens[0].highlightColor).toBe('#fbbf24');
    expect(tokens[tokens.length - 1].endSec).toBeCloseTo(3.0, 1);
  });

  it('preserves Vietnamese diacritics, highlights uppercase/long/metric tokens, and handles empty segments', () => {
    const transcript = [
      { text: '   ', startSec: 0, endSec: 0.5 },
      {
        text: 'ĐỪNG bỏ lỡ ưu đãi 30% chuyển đổi $99 SOPHIA30',
        startSec: 0.5,
        endSec: 5.0,
      },
    ];

    const tokens = generateKineticSubtitleTokens(transcript);
    const byWord = new Map(tokens.map((t) => [t.word, t]));

    expect(byWord.get('ĐỪNG')?.emphasis).toBe(true);
    expect(byWord.get('ĐỪNG')?.highlightColor).toBe('#fbbf24');
    expect(byWord.get('30%')?.emphasis).toBe(true);
    expect(byWord.get('$99')?.emphasis).toBe(true);
    expect(byWord.get('chuyển')?.emphasis).toBe(true); // 6 Unicode letters preserved
    expect(byWord.get('SOPHIA30')?.emphasis).toBe(true);
    expect(byWord.get('bỏ')?.emphasis).toBe(false);
    expect(byWord.get('lỡ')?.emphasis).toBe(false);
    expect(byWord.get('ưu')?.emphasis).toBe(false);
    expect(byWord.get('đãi')?.emphasis).toBe(false);
  });

  it('groups kinetic tokens into 3-4 word phrases breaking on punctuation and >280ms pauses', () => {
    const tokens = generateKineticSubtitleTokens([
      { text: 'ĐỪNG bỏ lỡ! Nhận ưu đãi 30% ngay hôm nay', startSec: 0, endSec: 3.0 },
      { text: 'Link bên dưới phần mô tả', startSec: 3.5, endSec: 5.0 }, // 500ms pause > 280ms
    ]);

    const phrases = groupKineticTokensIntoShortPhrases(tokens, 4);

    expect(phrases[0].text).toBe('ĐỪNG bỏ lỡ!');
    expect(phrases[0].tokens).toHaveLength(3);
    expect(phrases[0].hasEmphasis).toBe(true);

    expect(phrases[1].text).toBe('Nhận ưu đãi 30%');
    expect(phrases[1].tokens).toHaveLength(4);
    expect(phrases[1].hasEmphasis).toBe(true);

    expect(phrases[2].text).toBe('ngay hôm nay');
    expect(phrases[2].tokens).toHaveLength(3);

    // Pause > 280ms starts a fresh phrase
    expect(phrases[3].text).toBe('Link bên dưới phần');
    expect(phrases[3].startSec).toBe(3.5);
    expect(phrases[4].text).toBe('mô tả');

    expect(groupKineticTokensIntoShortPhrases([])).toEqual([]);
  });
});
