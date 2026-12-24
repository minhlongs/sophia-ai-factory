import { describe, expect, it } from 'vitest';
import {
  HYPERFRAMES_BLOCK_KINDS,
  HYPERFRAMES_SEAM_TRANSITION_KINDS,
  analyzeFrameLumaAndCutBoundaries,
  applySeamTransitionToCanvas,
  clamp01,
  computeHyperFramesSafeZone,
  computeSafeVietnameseLineHeightPx,
  easeInOutCubic,
  easeOutExpo,
  evaluateCriticallyDampedSpring,
  evaluateSeamTransitionTransform,
  frameToTruncatedSeconds,
  msToExactFrameIndex,
  paintHyperFramesMotionBlock,
  parseHyperFramesBlockSpec,
  type FrameRegionSample,
  type HyperFramesAspectRatio,
  type HyperFramesBlockKind,
  type HyperFramesBlockSpec,
  type HyperFramesCanvas2DLike,
  type HyperFramesLocale,
} from '../index';

interface MockCanvasCallLog {
  fills: number;
  strokes: number;
  saves: number;
  restores: number;
  clips: number;
  readonly texts: string[];
  readonly fonts: string[];
  readonly rotations: number[];
  readonly translates: Array<[number, number]>;
  readonly scales: Array<[number, number]>;
  arcToCalls: number;
  quadCalls: number;
}

function createMockCanvas(
  options: { withQuadratic?: boolean; withArcTo?: boolean; withRotate?: boolean } = {},
): {
  ctx: HyperFramesCanvas2DLike;
  log: MockCanvasCallLog;
} {
  const log: MockCanvasCallLog = {
    fills: 0,
    strokes: 0,
    saves: 0,
    restores: 0,
    clips: 0,
    texts: [],
    fonts: [],
    rotations: [],
    translates: [],
    scales: [],
    arcToCalls: 0,
    quadCalls: 0,
  };

  let currentFont = '';

  const ctx: HyperFramesCanvas2DLike = {
    fillStyle: '#000000',
    strokeStyle: '#000000',
    lineWidth: 1,
    globalAlpha: 1,
    get font() {
      return currentFont;
    },
    set font(v: string) {
      currentFont = v;
      log.fonts.push(v);
    },
    textAlign: 'left',
    textBaseline: 'alphabetic',
    save() {
      log.saves++;
    },
    restore() {
      log.restores++;
    },
    translate(x: number, y: number) {
      log.translates.push([x, y]);
    },
    scale(x: number, y: number) {
      log.scales.push([x, y]);
    },
    beginPath() {},
    moveTo() {},
    lineTo() {},
    closePath() {},
    fill() {
      log.fills++;
    },
    stroke() {
      log.strokes++;
    },
    clip() {
      log.clips++;
    },
    fillRect() {
      log.fills++;
    },
    fillText(text: string) {
      log.texts.push(text);
    },
    measureText(text: string) {
      return { width: text.length * 18 };
    },
  };

  if (options.withArcTo !== false) {
    ctx.arcTo = () => {
      log.arcToCalls++;
    };
  }
  if (options.withQuadratic !== false) {
    ctx.quadraticCurveTo = () => {
      log.quadCalls++;
    };
  }
  if (options.withRotate !== false) {
    ctx.rotate = (angle: number) => {
      log.rotations.push(angle);
    };
  }

  return { ctx, log };
}

function makeSpec(
  kind: HyperFramesBlockKind,
  aspectRatio: HyperFramesAspectRatio,
  locale: HyperFramesLocale,
  overrides: Partial<HyperFramesBlockSpec> = {},
): HyperFramesBlockSpec {
  const isPortrait = aspectRatio === '9:16';
  return parseHyperFramesBlockSpec({
    blockId: `blk-${kind}-${aspectRatio}-${locale}`,
    kind,
    aspectRatio,
    width: isPortrait ? 1080 : 1920,
    height: isPortrait ? 1920 : 1080,
    fps: 60,
    durationMs: 3000,
    locale,
    headline:
      locale === 'vi'
        ? 'Đếm Hoa Hồng SaaS Tự Động — Mã SOPHIA30'
        : 'Automated SaaS Affiliate Revenue — Code SOPHIA30',
    subheadline:
      locale === 'vi'
        ? 'Xuất video 60fps bằng WebCodecs $0.00 chi phí máy chủ'
        : 'Export 60fps video via WebCodecs at $0.00 server COGS',
    primaryMetricValue: 18_750,
    primaryMetricPrefix: '$',
    primaryMetricSuffix: '/mo',
    comparisonBeforeLabel: locale === 'vi' ? 'Thủ Công 8h' : 'Manual 8h',
    comparisonBeforeValue: 480,
    comparisonAfterLabel: locale === 'vi' ? 'AI 45s' : 'AI 45s',
    comparisonAfterValue: 45,
    couponCode: 'SOPHIA30',
    brandName: 'SOPHIA AI FACTORY',
    productUrl: 'https://aff.mekongmind.com/studio',
    codeLines: [
      '$ sophia render --block=saas-roi --fps=60',
      '  [ok] 100% clean-room Apache-2.0',
      '  [done] 0 telemetry · $0.00 COGS',
    ],
    enterTransition: 'camera_dolly_zoom',
    exitTransition: 'whip_pan_blur',
    ...overrides,
  });
}

describe('hyperframes-block-types', () => {
  it('validates valid specs and rejects invalid specs via Zod', () => {
    const valid = makeSpec('apple_money_count', '9:16', 'vi');
    expect(valid.kind).toBe('apple_money_count');
    expect(valid.fps).toBe(60);

    expect(() =>
      parseHyperFramesBlockSpec({
        blockId: '',
        kind: 'apple_money_count',
        aspectRatio: '9:16',
        width: 1080,
        height: 1920,
        fps: 24,
        durationMs: 100,
        locale: 'vi',
        headline: '',
      }),
    ).toThrow();
  });
});

describe('hyperframes-easing-and-seam-transitions', () => {
  it('truncates frame timestamps to 6 decimals without rounding late', () => {
    // Frame 83 at 30fps is 2.766666666... -> MUST truncate to 2.766666, never 2.767
    expect(frameToTruncatedSeconds(83, 30)).toBe(2.766666);
    expect(frameToTruncatedSeconds(0, 30)).toBe(0);
    expect(frameToTruncatedSeconds(60, 60)).toBe(1);
    expect(frameToTruncatedSeconds(30, { num: 30000, den: 1001 })).toBe(1.001);
    expect(frameToTruncatedSeconds(83, { num: 30000, den: 1001 })).toBe(2.769433);
  });

  it('throws RangeError for invalid frameIndex or fps', () => {
    expect(() => frameToTruncatedSeconds(-1, 30)).toThrow(RangeError);
    expect(() => frameToTruncatedSeconds(10, 0)).toThrow(RangeError);
    expect(() => frameToTruncatedSeconds(10, { num: 30000, den: 0 })).toThrow(RangeError);
    expect(() => msToExactFrameIndex(1000, -30)).toThrow(RangeError);
    expect(() => msToExactFrameIndex(0, -30)).toThrow(RangeError);
  });

  it('converts milliseconds to exact 0-based frame indices', () => {
    expect(msToExactFrameIndex(-50, 30)).toBe(0);
    expect(msToExactFrameIndex(0, 30)).toBe(0);
    expect(msToExactFrameIndex(1000, 30)).toBe(30);
    expect(msToExactFrameIndex(500, 60)).toBe(30);
    expect(msToExactFrameIndex(1001, { num: 30000, den: 1001 })).toBe(30);
    expect(msToExactFrameIndex(Number.NaN, 30)).toBe(0);
  });

  it('evaluates clamp01, easeOutExpo, easeInOutCubic, and critically damped spring cleanly', () => {
    expect(clamp01(Number.NaN)).toBe(0);
    expect(clamp01(-2)).toBe(0);
    expect(clamp01(3)).toBe(1);

    expect(easeOutExpo(0)).toBe(0);
    expect(easeOutExpo(1)).toBe(1);
    expect(easeOutExpo(0.5)).toBeGreaterThan(0.9);

    expect(easeInOutCubic(0)).toBe(0);
    expect(easeInOutCubic(0.25)).toBeCloseTo(0.0625, 5);
    expect(easeInOutCubic(0.75)).toBeCloseTo(0.9375, 5);
    expect(easeInOutCubic(1)).toBe(1);

    expect(evaluateCriticallyDampedSpring(0)).toBe(0);
    expect(evaluateCriticallyDampedSpring(1)).toBe(1);
    expect(evaluateCriticallyDampedSpring(0.5)).toBeGreaterThan(0.7);
    expect(evaluateCriticallyDampedSpring(0.5, -1)).toBeGreaterThan(0.7);
  });

  it('evaluates all 6 seam transition kinds and applies them to Canvas2D', () => {
    for (const kind of HYPERFRAMES_SEAM_TRANSITION_KINDS) {
      const start = evaluateSeamTransitionTransform(kind, 0);
      const mid = evaluateSeamTransitionTransform(kind, 0.2);
      const late = evaluateSeamTransitionTransform(kind, 0.7);
      const end = evaluateSeamTransitionTransform(kind, 1);

      expect(end.scaleX).toBe(1);
      expect(end.scaleY).toBe(1);
      expect(end.opacity).toBe(1);
      expect(end.freezeFrameHold).toBe(false);

      if (kind === 'beat_freeze_cut') {
        expect(start.freezeFrameHold).toBe(true);
        expect(mid.freezeFrameHold).toBe(true);
        expect(late.freezeFrameHold).toBe(false);
      }
      if (kind === 'chromatic_radial_split') {
        expect(mid.chromaticOffsetPx).toBeGreaterThan(0);
        expect(mid.rotationRad).toBeGreaterThan(0);
      }

      const { ctx, log } = createMockCanvas();
      applySeamTransitionToCanvas(ctx, mid, 1080, 1920);
      expect(log.translates.length).toBe(2);
      expect(log.scales.length).toBe(1);
    }

    // Verify rotate is safely skipped when optional rotate is absent
    const { ctx: noRotateCtx } = createMockCanvas({ withRotate: false });
    const whip = evaluateSeamTransitionTransform('whip_pan_blur', 0.25);
    expect(() => applySeamTransitionToCanvas(noRotateCtx, whip, 1080, 1920)).not.toThrow();
  });
});

describe('hyperframes-saas-blocks-painter', () => {
  it('enforces safe zones for 9:16 (10% top/bottom) and 16:9 (8% top/bottom) and Vietnamese line-height >= 1.38', () => {
    const portraitZone = computeHyperFramesSafeZone(1080, 1920, '9:16');
    expect(portraitZone.topPx).toBe(192);
    expect(portraitZone.bottomPx).toBe(192);
    expect(portraitZone.contentHeightPx).toBe(1920 - 384);

    const landscapeZone = computeHyperFramesSafeZone(1920, 1080, '16:9');
    expect(landscapeZone.topPx).toBe(86);
    expect(landscapeZone.bottomPx).toBe(86);

    expect(computeSafeVietnameseLineHeightPx(50) / 50).toBeGreaterThanOrEqual(1.38);
    expect(computeSafeVietnameseLineHeightPx(37) / 37).toBeGreaterThanOrEqual(1.38);
  });

  it('paints all 6 block kinds across 9:16 & 16:9 and vi & en with canonical fonts and safe line-height', () => {
    const aspectRatios: HyperFramesAspectRatio[] = ['9:16', '16:9'];
    const locales: HyperFramesLocale[] = ['vi', 'en'];

    for (const kind of HYPERFRAMES_BLOCK_KINDS) {
      for (const aspectRatio of aspectRatios) {
        for (const locale of locales) {
          const spec = makeSpec(kind, aspectRatio, locale);
          for (const atMs of [150, 1500, 2850]) {
            const { ctx, log } = createMockCanvas();
            const telemetry = paintHyperFramesMotionBlock(ctx, spec, atMs);

            expect(telemetry.blockId).toBe(spec.blockId);
            expect(telemetry.kind).toBe(kind);
            expect(telemetry.minLineHeightRatio).toBeGreaterThanOrEqual(1.38);
            expect(telemetry.paintedTextFragments.length).toBeGreaterThan(0);
            expect(log.fills).toBeGreaterThan(0);
            expect(log.saves).toBe(log.restores);

            for (const fam of telemetry.fontFamiliesUsed) {
              expect(['Google Sans Flex', 'JetBrains Mono']).toContain(fam);
            }
            for (const rawFont of log.fonts) {
              expect(rawFont).not.toMatch(/Plus Jakarta Sans|Space Grotesk|Satoshi|Instrument Serif/i);
            }

            if (atMs === 150) {
              expect(telemetry.activeTransition).toBe('camera_dolly_zoom');
            } else if (atMs === 1500) {
              expect(telemetry.activeTransition).toBe('none');
            } else if (atMs === 2850) {
              expect(telemetry.activeTransition).toBe('whip_pan_blur');
            }
          }
        }
      }
    }
  });

  it('supports arcTo fallback when quadraticCurveTo is omitted and handles minimal optional fields', () => {
    for (const kind of HYPERFRAMES_BLOCK_KINDS) {
      const minimalSpec = parseHyperFramesBlockSpec({
        blockId: `min-${kind}`,
        kind,
        aspectRatio: '9:16',
        width: 1080,
        height: 1920,
        fps: 30,
        durationMs: 2000,
        locale: 'en',
        headline: 'Minimal SaaS Block',
      });
      const { ctx, log } = createMockCanvas({ withQuadratic: false, withRotate: false });
      const telemetry = paintHyperFramesMotionBlock(ctx, minimalSpec, 1900);
      expect(telemetry.frameIndex).toBe(57);
      expect(log.arcToCalls).toBeGreaterThan(0);
      expect(log.quadCalls).toBe(0);
      expect(log.saves).toBe(log.restores);
    }

    // FlowCanvas2DContext-compatible (quadraticCurveTo without arcTo) & minimal straight-corner fallback
    const spec = makeSpec('apple_money_count', '9:16', 'vi', {
      headline: 'Đếm Hoa Hồng Tự Động Với Sophia AI Factory Cho Người Làm Affiliate Chuyên Nghiệp',
      enterTransition: 'beat_freeze_cut',
    });
    const flowStyle = createMockCanvas({ withArcTo: false, withQuadratic: true });
    const flowTelemetry = paintHyperFramesMotionBlock(flowStyle.ctx, spec, 50);
    expect(flowTelemetry.freezeFrameHold).toBe(true);
    expect(flowTelemetry.chromaticOffsetPx).toBeGreaterThan(0);
    expect(flowStyle.log.saves).toBe(flowStyle.log.restores);
    // Multi-line wrapping on maxLines=2 must keep multiple words on line 2 (not drop after 1st word)
    const headlineFragments = flowTelemetry.paintedTextFragments.filter((t) =>
      t.includes('Sophia') || t.includes('Affiliate') || t.includes('Đếm'),
    );
    expect(headlineFragments.length).toBeGreaterThanOrEqual(2);
    expect(headlineFragments[1].split(' ').length).toBeGreaterThan(1);

    const straightFallback = createMockCanvas({ withArcTo: false, withQuadratic: false });
    const termSpec = makeSpec('code_terminal_2026', '9:16', 'en', {
      codeLines: Array.from({ length: 24 }, (_, idx) => `$ step-${idx + 1} --ok`),
    });
    const termTelemetry = paintHyperFramesMotionBlock(straightFallback.ctx, termSpec, 2600);
    expect(straightFallback.log.clips).toBeGreaterThan(0);
    expect(straightFallback.log.saves).toBe(straightFallback.log.restores);
    expect(termTelemetry.paintedTextFragments.length).toBeLessThan(24);
  });
});

describe('hyperframes-frame-cut-inspector', () => {
  it('handles empty samples cleanly and validates fps', () => {
    const emptyReport = analyzeFrameLumaAndCutBoundaries([]);
    expect(emptyReport.totalFramesAnalyzed).toBe(0);
    expect(emptyReport.boundaries).toEqual([]);
    expect(emptyReport.blueprintBlocks).toEqual([]);

    expect(() => analyzeFrameLumaAndCutBoundaries([], { fps: 0 })).toThrow(RangeError);
    expect(() =>
      analyzeFrameLumaAndCutBoundaries([], { fps: { num: 30000, den: -1 } }),
    ).toThrow(RangeError);
  });

  it('detects hard cuts, single-take jump-cuts, 1-frame flashes, and caption-band switches with exact truncated timestamps', () => {
    const samples: FrameRegionSample[] = [];
    for (let f = 0; f < 95; f++) {
      // Base calm scene
      let meanLuma = 0.25;
      let centerRoiLuma = 0.3;
      let outerBorderLuma = 0.2;
      let captionRoiLuma = 0.15;
      let captionRoiDelta = 0.01;

      if (f === 12) {
        // 1-frame white strobe flash: diverges sharply from f=11, and f=13 returns to f=11
        meanLuma = 0.92;
        centerRoiLuma = 0.95;
        outerBorderLuma = 0.9;
      } else if (f >= 30 && f < 60) {
        // Hard cut at frame 30: global luma shifts +0.42
        meanLuma = 0.67;
        centerRoiLuma = 0.7;
        outerBorderLuma = 0.64;
      } else if (f >= 60) {
        // Single-take punch-in / jump-cut at frame 60:
        // Global luma barely moves (+0.05), outer border stays ~0.64,
        // while center ROI shifts sharply (-0.26) -> high centerVsOuterAsymmetry!
        meanLuma = 0.72;
        centerRoiLuma = 0.44;
        outerBorderLuma = 0.65;
      }

      if (f === 45 || f === 83) {
        // Caption-band switch at frame 45 and frame 83
        captionRoiLuma = 0.55;
        captionRoiDelta = 0.34;
      }

      samples.push({
        frameIndex: f,
        meanLuma,
        centerRoiLuma,
        outerBorderLuma,
        captionRoiLuma,
        captionRoiDelta,
      });
    }

    // Pass reversed samples to confirm deterministic sorting
    const report = analyzeFrameLumaAndCutBoundaries([...samples].reverse(), {
      fps: 30,
      blueprintAspectRatio: '9:16',
      blueprintLocale: 'vi',
    });

    expect(report.totalFramesAnalyzed).toBe(95);
    expect(report.oneFrameFlashCount).toBe(1);
    expect(report.hardCutCount).toBe(1);
    expect(report.jumpCutCount).toBe(1);
    expect(report.captionSwitchCount).toBeGreaterThanOrEqual(2);

    const flash = report.boundaries.find((b) => b.kind === 'one_frame_flash');
    expect(flash?.frameIndex).toBe(12);
    expect(flash?.timestampSec).toBe(0.4);

    const hardCut = report.boundaries.find((b) => b.kind === 'hard_cut');
    expect(hardCut?.frameIndex).toBe(30);
    expect(hardCut?.timestampSec).toBe(1);

    const jumpCut = report.boundaries.find((b) => b.kind === 'single_take_jump_cut');
    expect(jumpCut?.frameIndex).toBe(60);
    expect(jumpCut?.timestampSec).toBe(2);
    expect(jumpCut?.centerVsOuterAsymmetry).toBeGreaterThanOrEqual(0.14);

    const caption83 = report.boundaries.find(
      (b) => b.kind === 'caption_band_switch' && b.frameIndex === 83,
    );
    expect(caption83?.timestampSec).toBe(2.766666);

    // 3 structural segments: [0..30), [30..60), [60..95)
    expect(report.blueprintBlocks.length).toBe(3);
    for (const blk of report.blueprintBlocks) {
      expect(() => parseHyperFramesBlockSpec(blk)).not.toThrow();
    }
  });

  it('supports NTSC rational 60000/1001 fps and 16:9 English blueprint output', () => {
    const samples: FrameRegionSample[] = [
      { frameIndex: 0, meanLuma: 0.2, centerRoiLuma: 0.2, outerBorderLuma: 0.2, captionRoiLuma: 0.1 },
      { frameIndex: 10, meanLuma: 0.21, centerRoiLuma: 0.21, outerBorderLuma: 0.2, captionRoiLuma: 0.1 },
      {
        frameIndex: 20,
        meanLuma: 0.22,
        centerRoiLuma: 0.22,
        outerBorderLuma: 0.2,
        captionRoiLuma: 0.1,
        motionDelta: 0.45,
      },
    ];

    const report = analyzeFrameLumaAndCutBoundaries(samples, {
      fps: { num: 60000, den: 1001 },
      blueprintAspectRatio: '16:9',
      blueprintLocale: 'en',
    });

    expect(report.hardCutCount).toBe(1);
    expect(report.blueprintBlocks.length).toBe(2);
    expect(report.blueprintBlocks[0].aspectRatio).toBe('16:9');
    expect(report.blueprintBlocks[0].fps).toBe(60);
    expect(report.blueprintBlocks[0].locale).toBe('en');
  });

  it('deduplicates duplicate frameIndex entries, rejects negative single-sample frameIndex, and avoids false flash on sparse frames', () => {
    expect(() =>
      analyzeFrameLumaAndCutBoundaries([
        { frameIndex: -3, meanLuma: 0.2, centerRoiLuma: 0.2, outerBorderLuma: 0.2, captionRoiLuma: 0.1 },
      ]),
    ).toThrow(RangeError);

    // Duplicate frameIndex 5 should deduplicate instead of inflating totalFramesAnalyzed or triggering spurious cuts
    const dupReport = analyzeFrameLumaAndCutBoundaries([
      { frameIndex: 0, meanLuma: 0.2, centerRoiLuma: 0.2, outerBorderLuma: 0.2, captionRoiLuma: 0.1 },
      { frameIndex: 5, meanLuma: 0.9, centerRoiLuma: 0.9, outerBorderLuma: 0.9, captionRoiLuma: 0.1 },
      { frameIndex: 5, meanLuma: 0.21, centerRoiLuma: 0.21, outerBorderLuma: 0.2, captionRoiLuma: 0.1 },
    ]);
    expect(dupReport.totalFramesAnalyzed).toBe(2);
    expect(dupReport.hardCutCount).toBe(0);

    // Sparse stride (0 -> 10 -> 20) must NOT classify frame 10 as a 1-frame flash
    const sparseReport = analyzeFrameLumaAndCutBoundaries([
      { frameIndex: 0, meanLuma: 0.2, centerRoiLuma: 0.2, outerBorderLuma: 0.2, captionRoiLuma: 0.1 },
      { frameIndex: 10, meanLuma: 0.9, centerRoiLuma: 0.9, outerBorderLuma: 0.9, captionRoiLuma: 0.1 },
      { frameIndex: 20, meanLuma: 0.2, centerRoiLuma: 0.2, outerBorderLuma: 0.2, captionRoiLuma: 0.1 },
    ]);
    expect(sparseReport.oneFrameFlashCount).toBe(0);
    expect(sparseReport.hardCutCount).toBe(2);
  });
});
