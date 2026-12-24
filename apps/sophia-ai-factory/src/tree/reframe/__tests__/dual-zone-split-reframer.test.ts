/**
 * @file dual-zone-split-reframer.test.ts
 * @description Unit tests for Dual-Zone 16:9 -> 9:16 (60% UI / 40% Speaker) Split-Screen Cropper
 * @layer tree
 */

import { describe, it, expect } from 'vitest';
import {
  computeDualZoneSplit9x16Layout,
  calculateDualZoneSplitCrop,
} from '../dual-zone-split-reframer';
import { computeDualZoneSplit9x16Layout as reExportedFromRepurposing } from '@/tree/repurposing/saliency-cropper-fsm';

describe('Dual-Zone Split 9:16 Reframer', () => {
  it.each([
    { label: '1080p', width: 1920, height: 1080 },
    { label: '720p', width: 1280, height: 720 },
    { label: '4K', width: 3840, height: 2160 },
  ])(
    'produces exact 1080x1152 + 1080x768 = 1080x1920 partition inside bounds for $label',
    ({ width, height }) => {
      const layout = computeDualZoneSplit9x16Layout({
        sourceWidth: width,
        sourceHeight: height,
        uiFocalX: 0.4,
        uiFocalY: 0.5,
      });

      expect(layout.outputWidth).toBe(1080);
      expect(layout.outputHeight).toBe(1920);
      expect(layout.topUiTargetRect).toEqual({ x: 0, y: 0, width: 1080, height: 1152 });
      expect(layout.bottomSpeakerTargetRect).toEqual({ x: 0, y: 1152, width: 1080, height: 768 });
      expect(layout.topUiTargetRect.height + layout.bottomSpeakerTargetRect.height).toBe(1920);
      expect(layout.seamCaptionSafeBand).toEqual({
        centerY: 1152,
        topY: 1088,
        bottomY: 1216,
        maxWidthPx: 880,
      });
      expect(layout.speakerRegion).toBe('bottom_right');

      // Source crops stay strictly inside [0, width] x [0, height]
      for (const crop of [layout.topUiSourceCrop, layout.bottomSpeakerSourceCrop]) {
        expect(crop.x).toBeGreaterThanOrEqual(0);
        expect(crop.y).toBeGreaterThanOrEqual(0);
        expect(crop.width).toBeGreaterThan(0);
        expect(crop.height).toBeGreaterThan(0);
        expect(crop.x + crop.width).toBeLessThanOrEqual(width);
        expect(crop.y + crop.height).toBeLessThanOrEqual(height);
      }

      // bottom_right speaker crop touches bottom-right corner
      expect(layout.bottomSpeakerSourceCrop.x + layout.bottomSpeakerSourceCrop.width).toBe(width);
      expect(layout.bottomSpeakerSourceCrop.y + layout.bottomSpeakerSourceCrop.height).toBe(height);
    }
  );

  it('supports bottom_left, center_face, and customSpeakerBox with clamping', () => {
    const leftLayout = computeDualZoneSplit9x16Layout({
      sourceWidth: 1920,
      sourceHeight: 1080,
      uiFocalX: 0.1,
      uiFocalY: 0.2,
      speakerRegion: 'bottom_left',
    });
    expect(leftLayout.bottomSpeakerSourceCrop.x).toBe(0);
    expect(leftLayout.bottomSpeakerSourceCrop.y + leftLayout.bottomSpeakerSourceCrop.height).toBe(
      1080
    );
    expect(leftLayout.speakerRegion).toBe('bottom_left');

    const centerLayout = computeDualZoneSplit9x16Layout({
      sourceWidth: 1920,
      sourceHeight: 1080,
      uiFocalX: 1.5, // clamped to 1
      uiFocalY: -0.3, // clamped to 0
      speakerRegion: 'center_face',
    });
    expect(centerLayout.speakerRegion).toBe('center_face');
    expect(centerLayout.topUiSourceCrop.x + centerLayout.topUiSourceCrop.width).toBe(1920);
    expect(centerLayout.bottomSpeakerSourceCrop.x).toBeGreaterThan(0);

    const customLayout = calculateDualZoneSplitCrop({
      sourceWidth: 1920,
      sourceHeight: 1080,
      uiFocalX: 0.5,
      uiFocalY: 0.5,
      customSpeakerBox: { x: 1500, y: 700, width: 600, height: 500 }, // overflows right/bottom -> clamped
    });
    expect(customLayout.speakerRegion).toBe('custom');
    expect(customLayout.bottomSpeakerSourceCrop.x + customLayout.bottomSpeakerSourceCrop.width).toBeLessThanOrEqual(1920);
    expect(customLayout.bottomSpeakerSourceCrop.y + customLayout.bottomSpeakerSourceCrop.height).toBeLessThanOrEqual(1080);
  });

  it('handles narrow portrait source dimensions without exceeding bounds', () => {
    const portrait = computeDualZoneSplit9x16Layout({
      sourceWidth: 400,
      sourceHeight: 1000,
      uiFocalX: 0.5,
      uiFocalY: 0.5,
    });
    expect(portrait.topUiSourceCrop.width).toBe(400);
    expect(portrait.topUiSourceCrop.y + portrait.topUiSourceCrop.height).toBeLessThanOrEqual(1000);
    expect(portrait.bottomSpeakerSourceCrop.width).toBe(400);
    expect(
      portrait.bottomSpeakerSourceCrop.y + portrait.bottomSpeakerSourceCrop.height
    ).toBeLessThanOrEqual(1000);
  });

  it('throws RangeError on invalid source dimensions or invalid customSpeakerBox', () => {
    expect(() =>
      computeDualZoneSplit9x16Layout({
        sourceWidth: 200,
        sourceHeight: 1080,
        uiFocalX: 0.5,
        uiFocalY: 0.5,
      })
    ).toThrow(RangeError);

    expect(() =>
      computeDualZoneSplit9x16Layout({
        sourceWidth: Number.NaN,
        sourceHeight: 1080,
        uiFocalX: 0.5,
        uiFocalY: 0.5,
      })
    ).toThrow(RangeError);

    expect(() =>
      computeDualZoneSplit9x16Layout({
        sourceWidth: 1920,
        sourceHeight: 1080,
        uiFocalX: 0.5,
        uiFocalY: 0.5,
        customSpeakerBox: { x: 0, y: 0, width: 0, height: 400 },
      })
    ).toThrow(RangeError);

    expect(() =>
      computeDualZoneSplit9x16Layout({
        sourceWidth: 1920,
        sourceHeight: 1080,
        uiFocalX: 0.5,
        uiFocalY: 0.5,
        speakerRegion: 'invalid_region' as unknown as 'bottom_right',
      })
    ).toThrow(RangeError);
  });

  it('is cleanly re-exported from saliency-cropper-fsm', () => {
    expect(reExportedFromRepurposing).toBe(computeDualZoneSplit9x16Layout);
  });
});
