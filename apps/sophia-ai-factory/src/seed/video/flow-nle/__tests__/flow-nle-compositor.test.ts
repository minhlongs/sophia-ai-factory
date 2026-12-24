import { describe, expect, it } from 'vitest';

import {
  DEFAULT_SAAS_DEMO_PLAYBACK_RATE,
  compileDefault21sAffiliateFlowIR,
  criticallyDampedSpring,
  evaluateFlowCameraAndCursor,
  evaluateKolRectAtMs,
  parseSophiaFlowProjectIR,
  type FlowFocalKeyframe,
} from '../index';

function buildBaseInput(
  overrides: Partial<Parameters<typeof compileDefault21sAffiliateFlowIR>[0]> = {},
): Parameters<typeof compileDefault21sAffiliateFlowIR>[0] {
  return {
    ingredients: {
      personaId: 'persona-alex-saas',
      kolPortraitHttpsUrl: 'https://cdn.example.com/kol/alex-portrait.png',
      kolStudioBackdropHttpsUrl: 'https://cdn.example.com/kol/studio.png',
      productDemoSource: {
        kind: 'interactive_steps',
        screenshots: [
          'https://cdn.example.com/demo/step-1.png',
          'https://cdn.example.com/demo/step-2.png',
          'https://cdn.example.com/demo/step-3.png',
        ],
        steps: [
          'Paste affiliate product URL',
          'Click Auto-Generate 21s Flow',
          'Publish 9:16 video with UTM link',
        ],
        domain: 'aff.mekongmind.com',
        productName: 'Sophia Flow',
        pricingSignal: '$29/mo -> 4x Faster Video Output',
      },
    },
    kolVideoUrl: 'https://cdn.example.com/kol/alex-talking.mp4',
    voiceoverUrl: 'https://cdn.example.com/audio/vo-21s.mp3',
    veo31ContinuityUrl: 'https://cdn.example.com/video/veo31-agitation.mp4',
    ambientFoleyUrl: 'https://cdn.example.com/audio/studio-foley.mp3',
    ...overrides,
  };
}

describe('flow-project-ir: 21.5s 5-Beat Anti-Ad Micro-Demo Compiler', () => {
  it('compiles exact canonical 21.5s 5-beat timeline with flash-forward, 3 zoom cuts, ROI & CTA', () => {
    const ir = compileDefault21sAffiliateFlowIR(buildBaseInput());

    expect(ir.version).toBe('1.0');
    expect(ir.width).toBe(1080);
    expect(ir.height).toBe(1920);
    expect(ir.fps).toBe(30);
    expect(ir.durationMs).toBe(21_500);

    expect(ir.kolTrack).toHaveLength(3);
    expect(ir.kolTrack[0]).toMatchObject({ startMs: 0, endMs: 2_800, mode: 'fullscreen' });
    expect(ir.kolTrack[1]).toMatchObject({ startMs: 2_800, endMs: 18_500, mode: 'split_bottom_40' });
    expect(ir.kolTrack[2]).toMatchObject({ startMs: 18_500, endMs: 21_500, mode: 'fullscreen' });

    const flashForward = ir.canvasTrack.find((s) => s.startMs === 1_800 && s.endMs === 2_500);
    expect(flashForward?.kind).toBe('guided_micro_demo');
    expect(flashForward?.playbackRate).toBe(DEFAULT_SAAS_DEMO_PLAYBACK_RATE);

    const veoSeg = ir.canvasTrack.find((s) => s.kind === 'veo31_continuity');
    expect(veoSeg).toMatchObject({ startMs: 2_800, endMs: 6_200 });

    const beat3Cuts = ir.canvasTrack.filter(
      (s) => s.kind === 'guided_micro_demo' && s.startMs >= 6_200 && s.endMs <= 15_500,
    );
    expect(beat3Cuts).toHaveLength(3);
    expect(beat3Cuts.map((c) => c.endMs - c.startMs)).toEqual([3_100, 3_100, 3_100]);
    for (const cut of beat3Cuts) {
      expect(cut.focalKeyframes?.[0]?.zoom).toBe(1.85);
      expect(cut.playbackRate).toBe(1.65);
    }

    const beat4Seg = ir.canvasTrack.find((s) => s.startMs === 15_500 && s.endMs === 18_500);
    expect(beat4Seg?.kind).toBe('guided_micro_demo');
    expect(beat4Seg?.playbackRate).toBe(1.65);

    expect(ir.overlays).toHaveLength(2);
    expect(ir.overlays[0]).toMatchObject({ kind: 'roi_pricing_pill', startMs: 15_500, endMs: 18_500 });
    expect(ir.overlays[1]).toMatchObject({
      kind: 'cta_coupon_toast',
      startMs: 18_500,
      endMs: 21_500,
      couponCode: 'SOPHIA30',
    });
  });

  it('clamps voiceoverDurationMs to [18000, 26000] and supports explicit pip_bottom_right, custom playbackRate & screen_video', () => {
    const shortIr = compileDefault21sAffiliateFlowIR(
      buildBaseInput({
        voiceoverDurationMs: 12_000,
        preferredLayout: 'pip_bottom_right',
        demoPlaybackRate: 1.85,
      }),
    );
    expect(shortIr.durationMs).toBe(18_000);
    expect(shortIr.kolTrack[1]?.mode).toBe('pip_bottom_right');
    const demoCuts = shortIr.canvasTrack.filter((s) => s.kind === 'guided_micro_demo');
    expect(demoCuts.length).toBeGreaterThan(0);
    for (const cut of demoCuts) {
      expect(cut.playbackRate).toBe(1.85);
    }

    expect(() =>
      compileDefault21sAffiliateFlowIR(buildBaseInput({ demoPlaybackRate: 3.0 })),
    ).toThrow();

    const longIr = compileDefault21sAffiliateFlowIR(
      buildBaseInput({
        voiceoverDurationMs: 35_000,
        ingredients: {
          personaId: 'persona-screen',
          kolPortraitHttpsUrl: 'https://cdn.example.com/kol/portrait.png',
          productDemoSource: {
            kind: 'screen_video',
            videoUrl: 'https://cdn.example.com/demo/screen.mp4',
            focalClicks: [
              { atMs: 11_000, normX: 0.72, normY: 0.45, zoom: 2.0, sfx: 'ui_click' },
            ],
          },
        },
      }),
    );
    expect(longIr.durationMs).toBe(26_000);
    const hasCustomClick = longIr.canvasTrack.some((seg) =>
      seg.focalKeyframes?.some((k) => k.atMs === 11_000 && k.zoom === 2.0),
    );
    expect(hasCustomClick).toBe(true);
  });

  it('rejects non-HTTPS kolPortraitHttpsUrl in Zod validation', () => {
    expect(() =>
      parseSophiaFlowProjectIR({
        ...compileDefault21sAffiliateFlowIR(buildBaseInput()),
        ingredients: {
          ...buildBaseInput().ingredients,
          kolPortraitHttpsUrl: 'http://insecure.example.com/portrait.png',
        },
      }),
    ).toThrow();
  });
});

describe('flow-spring-camera: Damped-Spring Zoom, Cursor & KOL Layout Morphing', () => {
  it('interpolates zoom 1.0 -> 1.85 -> 1.0 smoothly and pulses clickRippleProgress over 380ms', () => {
    const keyframes: FlowFocalKeyframe[] = [
      { atMs: 7_500, normX: 0.65, normY: 0.48, zoom: 1.85, holdMs: 1_200, sfx: 'ui_click' },
    ];

    expect(criticallyDampedSpring(0)).toBe(0);
    expect(criticallyDampedSpring(1)).toBe(1);

    const before = evaluateFlowCameraAndCursor(6_900, keyframes);
    const midApproach = evaluateFlowCameraAndCursor(7_290, keyframes);
    const atClick = evaluateFlowCameraAndCursor(7_550, keyframes);
    const midRipple = evaluateFlowCameraAndCursor(7_690, keyframes);
    const afterRipple = evaluateFlowCameraAndCursor(7_950, keyframes);
    const midRelease = evaluateFlowCameraAndCursor(8_910, keyframes);
    const afterRelease = evaluateFlowCameraAndCursor(9_300, keyframes);

    expect(before.zoom).toBe(1);
    expect(midApproach.zoom).toBeGreaterThan(1.05);
    expect(midApproach.zoom).toBeLessThan(1.85);
    expect(atClick.zoom).toBe(1.85);
    expect(atClick.isClicking).toBe(true);
    expect(atClick.clickRippleProgress).toBeGreaterThan(0);
    expect(midRipple.isClicking).toBe(false);
    expect(midRipple.clickRippleProgress).toBeCloseTo(0.5, 1);
    expect(afterRipple.clickRippleProgress).toBe(0);
    expect(midRelease.zoom).toBeGreaterThan(1);
    expect(midRelease.zoom).toBeLessThan(1.85);
    expect(afterRelease.zoom).toBe(1);
  });

  it('morphs KOL rect continuously over 320ms without 1-frame teleports', () => {
    const ir = compileDefault21sAffiliateFlowIR(
      buildBaseInput({ preferredLayout: 'pip_bottom_right' }),
    );
    const full = evaluateKolRectAtMs(1_000, ir.kolTrack);
    expect(full).toMatchObject({ x: 0, y: 0, w: 1080, h: 1920, borderRadius: 0 });

    let prevX = full.x;
    let prevW = full.w;
    for (let ms = 2_816; ms <= 3_120; ms += 16) {
      const rect = evaluateKolRectAtMs(ms, ir.kolTrack);
      expect(rect.x).toBeGreaterThanOrEqual(prevX);
      expect(rect.w).toBeLessThanOrEqual(prevW);
      prevX = rect.x;
      prevW = rect.w;
    }

    const settledPip = evaluateKolRectAtMs(3_200, ir.kolTrack);
    expect(settledPip).toMatchObject({ x: 708, y: 1060, w: 320, h: 420, borderRadius: 36 });

    const splitIr = compileDefault21sAffiliateFlowIR(buildBaseInput());
    const settledSplit = evaluateKolRectAtMs(4_000, splitIr.kolTrack);
    expect(settledSplit).toMatchObject({ x: 0, y: 1152, w: 1080, h: 768, borderRadius: 0 });
  });

  it('maintains smooth continuity across overlapping and spaced multi-keyframe transitions', () => {
    const overlapping: FlowFocalKeyframe[] = [
      { atMs: 1_000, normX: 0.25, normY: 0.3, zoom: 1.9, holdMs: 1_200 },
      { atMs: 1_800, normX: 0.8, normY: 0.7, zoom: 1.6, holdMs: 600 },
    ];
    // At 1500ms (inside kf1's approach [1380..1800]), kf1 must preempt kf0's hold smoothly
    const midOverlap = evaluateFlowCameraAndCursor(1_500, overlapping);
    expect(midOverlap.cursorNormX).toBeGreaterThan(0.25);
    expect(midOverlap.cursorNormX).toBeLessThan(0.8);
    expect(evaluateFlowCameraAndCursor(1_850, overlapping).isClicking).toBe(true);

    // Spaced keyframes: after kf0 fully releases, kf1 approach starts pan cleanly from 0.5
    const spaced: FlowFocalKeyframe[] = [
      { atMs: 1_000, normX: 0.2, normY: 0.2, zoom: 1.8, holdMs: 500 },
      { atMs: 3_000, normX: 0.8, normY: 0.7, zoom: 1.8, holdMs: 500 },
    ];
    const beforeApproach = evaluateFlowCameraAndCursor(2_570, spaced);
    const startApproach = evaluateFlowCameraAndCursor(2_585, spaced);
    expect(Math.abs(startApproach.panNormX - beforeApproach.panNormX)).toBeLessThan(0.05);
  });
});
