import { describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_SCENEBUILDER_DEMO_PLAYBACK_RATE,
  FLOW_CONVERSION_ARCHETYPE_PRESETS,
  KARAOKE_MAX_WORDS_PER_WINDOW,
  TIKTOK_BOTTOM_SAFE_FLOOR,
  applyConversionArchetypeToProject,
  computeAcceleratedVideoTimeSec,
  computeKaraokeBlockTopY,
  createStarterAffiliateFlowProject,
  getConversionArchetypePreset,
  paintSceneBuilderFrame,
  type FlowConversionArchetypeId,
  type SceneCanvas2DContext,
} from '../index';
import { drawLayer3Overlays } from '../scenebuilder-overlay-painter';
import { seekVideoElementForExport } from '../scenebuilder-webcodecs-helpers';
import { resolveScenePalette } from '../scenebuilder-canvas-math';

function createTrackedCanvas2dContext() {
  const fillTextCalls: Array<{ text: string; x: number; y: number }> = [];
  const ctx = {
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    font: '',
    textAlign: 'left',
    textBaseline: 'alphabetic',
    globalAlpha: 1,
    save: vi.fn(),
    restore: vi.fn(),
    fillRect: vi.fn(),
    beginPath: vi.fn(),
    closePath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    quadraticCurveTo: vi.fn(),
    arc: vi.fn(),
    rect: vi.fn(),
    clip: vi.fn(),
    fill: vi.fn(),
    stroke: vi.fn(),
    translate: vi.fn(),
    scale: vi.fn(),
    drawImage: vi.fn(),
    measureText: vi.fn((text: string) => ({ width: text.length * 24 })),
    fillText: vi.fn((text: string, x: number, y: number) => {
      fillTextCalls.push({ text, x, y });
    }),
  };
  return { ctx: ctx as unknown as SceneCanvas2DContext, fillTextCalls };
}

describe('Seam-Safe 4-Word Karaoke & 1.65x Demo Speed', () => {
  it('defaults starter project to split_bottom_40 and 1.65x demoPlaybackRate', () => {
    const viProj = createStarterAffiliateFlowProject('vi');
    const enProj = createStarterAffiliateFlowProject('en');

    expect(viProj.kolLayoutPreference).toBe('split_bottom_40');
    expect(viProj.demoPlaybackRate).toBe(DEFAULT_SCENEBUILDER_DEMO_PLAYBACK_RATE);
    expect(viProj.demoPlaybackRate).toBe(1.65);
    expect(viProj.archetypeId).toBe('saas_split_60_40');
    expect(viProj.beats[1]?.kolMode).toBe('split_bottom_40');
    expect(viProj.beats[2]?.kolMode).toBe('split_bottom_40');
    expect(viProj.beats[3]?.kolMode).toBe('split_bottom_40');

    expect(enProj.kolLayoutPreference).toBe('split_bottom_40');
    expect(enProj.demoPlaybackRate).toBe(1.65);
  });

  it('centers karaoke pill on the 60/40 seam (y=1152) in split_bottom_40 and uses lower-third otherwise', () => {
    const height = 1920;
    const blockHeight = 96;

    const splitTopY = computeKaraokeBlockTopY(height, blockHeight, 'split_bottom_40');
    expect(splitTopY).toBe(Math.round(height * 0.6 - blockHeight / 2));
    expect(splitTopY + blockHeight / 2).toBe(1152);

    const pipTopY = computeKaraokeBlockTopY(height, blockHeight, 'pip_bottom_right');
    const fullTopY = computeKaraokeBlockTopY(height, blockHeight, 'fullscreen_cutback');
    const expectedLowerThird = height - TIKTOK_BOTTOM_SAFE_FLOOR - 24 - blockHeight;
    expect(pipTopY).toBe(expectedLowerThird);
    expect(fullTopY).toBe(expectedLowerThird);
  });

  it('renders at most 4 words per karaoke window and places words across the 60/40 seam in split mode', () => {
    expect(KARAOKE_MAX_WORDS_PER_WINDOW).toBe(4);
    const proj = createStarterAffiliateFlowProject('en');
    const beat3 = proj.beats[2]!;
    const palette = resolveScenePalette();

    const splitCanvas = createTrackedCanvas2dContext();
    drawLayer3Overlays(splitCanvas.ctx, proj, beat3, 7_200, palette);

    // Filter out top hook pill (y=126) to inspect karaoke word fillText calls
    const splitKaraokeCalls = splitCanvas.fillTextCalls.filter((c) => c.y > 200);
    expect(splitKaraokeCalls.length).toBeGreaterThanOrEqual(1);
    expect(splitKaraokeCalls.length).toBeLessThanOrEqual(4);
    for (const call of splitKaraokeCalls) {
      expect(call.y).toBeGreaterThanOrEqual(1050);
      expect(call.y).toBeLessThanOrEqual(1250);
    }

    // Same beat in PiP mode places karaoke in safe lower-third (~1450..1550)
    const pipCanvas = createTrackedCanvas2dContext();
    drawLayer3Overlays(
      pipCanvas.ctx,
      { ...proj, kolLayoutPreference: 'pip_bottom_right' },
      beat3,
      7_200,
      palette,
    );
    const pipKaraokeCalls = pipCanvas.fillTextCalls.filter((c) => c.y > 200);
    expect(pipKaraokeCalls.length).toBeLessThanOrEqual(4);
    for (const call of pipKaraokeCalls) {
      expect(call.y).toBeGreaterThan(1350);
    }
  });

  it('accelerates screenVideo seek time by demoPlaybackRate modulo duration', async () => {
    expect(computeAcceleratedVideoTimeSec(4_000, 10, 1.65)).toBeCloseTo(6.6, 5);
    expect(computeAcceleratedVideoTimeSec(8_000, 10, 1.65)).toBeCloseTo(3.2, 5);
    expect(computeAcceleratedVideoTimeSec(4_000, 10, 1.0)).toBeCloseTo(4.0, 5);
    expect(computeAcceleratedVideoTimeSec(4_000, 0, 1.65)).toBe(0);

    const fakeVideo = {
      readyState: 4,
      duration: 10,
      currentTime: 0,
      addEventListener: vi.fn((event: string, cb: () => void) => {
        if (event === 'seeked') cb();
      }),
    } as unknown as HTMLVideoElement;

    await seekVideoElementForExport(fakeVideo, 4_000, 1.65);
    expect(fakeVideo.currentTime).toBeCloseTo(6.6, 5);

    const { ctx } = createTrackedCanvas2dContext();
    paintSceneBuilderFrame(ctx, createStarterAffiliateFlowProject('vi'), 7_500);
  });
});

describe('5 Global High-Converting AI KOL Archetype Presets', () => {
  const expectedIds: readonly FlowConversionArchetypeId[] = [
    'saas_split_60_40',
    'three_tool_replacement',
    'calm_b2b_micro_feature',
    'coupon_flash_proof',
    'podcast_clip_split',
  ];

  it('defines all 5 bilingual (VI + EN) presets with valid layout, speed, beats, and focal clicks', () => {
    expect(FLOW_CONVERSION_ARCHETYPE_PRESETS.map((p) => p.id)).toEqual(expectedIds);

    for (const id of expectedIds) {
      const preset = getConversionArchetypePreset(id);
      expect(preset.id).toBe(id);
      expect(preset.demoPlaybackRate).toBeGreaterThanOrEqual(1);
      expect(preset.demoPlaybackRate).toBeLessThanOrEqual(1.85);
      for (const locale of ['vi', 'en'] as const) {
        expect(preset.name[locale].length).toBeGreaterThan(3);
        expect(preset.summary[locale].length).toBeGreaterThan(10);
        expect(preset.topHookBadge[locale].length).toBeGreaterThan(3);
        expect(preset.beats[locale]).toHaveLength(5);
        expect(preset.focalClicks[locale]).toHaveLength(3);
        expect(preset.beats[locale][0]?.kolMode).toBe('fullscreen_cutback');
        expect(preset.beats[locale][4]?.kolMode).toBe('fullscreen_cutback');
      }
    }
  });

  it('preserves captured screenVideoUrl and local file metadata when switching archetypes in VI and EN', () => {
    const base = createStarterAffiliateFlowProject('vi');
    const withCapturedVideo = {
      ...base,
      ingredients: {
        ...base.ingredients,
        screenSourceKind: 'local_video_file' as const,
        screenVideoUrl: 'blob:https://aff.mekongmind.com/local-demo-123',
        screenFileName: 'saas-walkthrough.mp4',
      },
    };

    for (const id of expectedIds) {
      for (const locale of ['vi', 'en'] as const) {
        const applied = applyConversionArchetypeToProject(withCapturedVideo, id, locale);
        expect(applied.archetypeId).toBe(id);
        expect(applied.locale).toBe(locale);
        expect(applied.ingredients.screenVideoUrl).toBe(
          'blob:https://aff.mekongmind.com/local-demo-123',
        );
        expect(applied.ingredients.screenFileName).toBe('saas-walkthrough.mp4');
        expect(applied.ingredients.screenSourceKind).toBe('local_video_file');
        expect(applied.captions.length).toBeGreaterThan(15);
      }
    }

    const b2b = applyConversionArchetypeToProject(withCapturedVideo, 'calm_b2b_micro_feature', 'en');
    expect(b2b.kolLayoutPreference).toBe('pip_bottom_right');
    expect(b2b.demoPlaybackRate).toBe(1.5);
    expect(b2b.durationMs).toBe(20_000);

    const swap = applyConversionArchetypeToProject(withCapturedVideo, 'three_tool_replacement', 'vi');
    expect(swap.kolLayoutPreference).toBe('split_bottom_40');
    expect(swap.demoPlaybackRate).toBe(1.85);
  });
});
