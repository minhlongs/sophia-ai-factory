import { describe, expect, it } from 'vitest';

import {
  FLOW_SAFE_ZONE,
  compileDefault21sAffiliateFlowIR,
  dbToLinear,
  layoutSafeKaraokeLines,
  mixFlowAudioBuses,
  renderSophiaFlowFrame,
  synthesizeFlowSfxBurst,
  type FlowCanvas2DContext,
  type FlowCaptionWord,
  type FlowFocalKeyframe,
} from '../index';

function createRecordingCanvasContext(charWidthPx = 28): {
  readonly ctx: FlowCanvas2DContext;
  readonly ops: string[];
  readonly drawnTexts: string[];
} {
  const ops: string[] = [];
  const drawnTexts: string[] = [];

  const ctx: FlowCanvas2DContext = {
    fillStyle: '', strokeStyle: '', lineWidth: 1, font: '800 50px "Google Sans Flex", sans-serif',
    textAlign: 'left', textBaseline: 'alphabetic', globalAlpha: 1, shadowColor: '', shadowBlur: 0, shadowOffsetY: 0,
    save: () => ops.push('save'), restore: () => ops.push('restore'),
    translate: () => ops.push('translate'), scale: () => ops.push('scale'),
    beginPath: () => ops.push('beginPath'), closePath: () => ops.push('closePath'),
    moveTo: () => ops.push('moveTo'), lineTo: () => ops.push('lineTo'),
    arc: () => ops.push('arc'), quadraticCurveTo: () => ops.push('quadraticCurveTo'),
    rect: () => ops.push('rect'), clip: () => ops.push('clip'),
    fill: () => ops.push('fill'), stroke: () => ops.push('stroke'), fillRect: () => ops.push('fillRect'),
    measureText: (text: string) => ({ width: text.length * charWidthPx }),
    fillText: (text: string) => { ops.push(`fillText:${text}`); drawnTexts.push(text); },
    drawImage: () => ops.push('drawImage'),
  };

  return { ctx, ops, drawnTexts };
}

describe('flow-safe-karaoke-layout: Zero-Clipping VN + EN Safe-Zone Layout', () => {
  const measurePx = (text: string) => text.length * 32;

  it('guarantees 0% horizontal overflow across long English and Vietnamese diacritic strings', () => {
    const phrases = [
      'Supercalifragilisticexpialidocious automation workflow converts affiliate traffic immediately',
      'Chuyển đổi lưu lượng truy cập tự động hóa siêu tốc không cần viết mã nguồn chuyên nghiệp',
      'https://aff.mekongmind.com/ultra-long-unbreakable-affiliate-tracking-slug-2026',
    ];

    for (const phrase of phrases) {
      const tokens = phrase.split(' ');
      const words: FlowCaptionWord[] = tokens.map((word, idx) => ({
        word,
        startMs: idx * 300,
        endMs: (idx + 1) * 300,
      }));

      for (let i = 0; i < words.length; i++) {
        const layout = layoutSafeKaraokeLines(words, i * 300 + 50, measurePx, 840);
        expect(layout.lines.length).toBeGreaterThanOrEqual(1);
        expect(layout.lines.length).toBeLessThanOrEqual(2);
        expect(layout.maxLineWidth).toBeLessThanOrEqual(FLOW_SAFE_ZONE.maxWidth);

        for (const line of layout.lines) {
          expect(line.totalWidthPx).toBeLessThanOrEqual(840.05);
        }
        const activeCount = layout.lines.flatMap((l) => l.words).filter((w) => w.isActive).length;
        expect(activeCount).toBe(1);
      }
    }
  });

  it('positions karaoke at y=1320 for fullscreen/pip and y=1110 for split_bottom_40', () => {
    const words: FlowCaptionWord[] = [
      { word: 'Watch', startMs: 0, endMs: 400 },
      { word: 'this', startMs: 400, endMs: 800 },
      { word: 'demo', startMs: 800, endMs: 1_200 },
    ];

    const pipLayout = layoutSafeKaraokeLines(words, 500, measurePx, 840, { kolMode: 'pip_bottom_right' });
    const splitLayout = layoutSafeKaraokeLines(words, 500, measurePx, 840, { kolMode: 'split_bottom_40' });
    expect(pipLayout.anchorY).toBe(1320);
    expect(splitLayout.anchorY).toBe(1110);
    expect(pipLayout.anchorY).toBeLessThan(FLOW_SAFE_ZONE.maxCaptionBottomY);

    const megaWords: FlowCaptionWord[] = Array.from({ length: 5 }, (_, idx) => ({
      word: `SupercalifragilisticToken${idx}ExtraLong`, startMs: idx * 400, endMs: (idx + 1) * 400,
    }));
    const megaLayout = layoutSafeKaraokeLines(megaWords, 850, measurePx, 840);
    expect(megaLayout.lines.length).toBeLessThanOrEqual(2);
    for (const line of megaLayout.lines) expect(line.totalWidthPx).toBeLessThanOrEqual(840.05);
  });
});

describe('flow-canvas-renderer: 4-Track Canvas2D Compositor Z-Order', () => {
  it('renders Track V1 -> Track V2 -> Track V3 in exact z-order across all 5 beats', () => {
    const words: FlowCaptionWord[] = [
      { word: 'Stop', startMs: 0, endMs: 500 },
      { word: 'editing', startMs: 500, endMs: 1_000 },
      { word: 'videos', startMs: 1_000, endMs: 1_500 },
      { word: 'manually', startMs: 1_500, endMs: 2_000 },
    ];
    const ir = compileDefault21sAffiliateFlowIR({
      ingredients: {
        personaId: 'persona-alex-saas',
        kolPortraitHttpsUrl: 'https://cdn.example.com/kol/alex-portrait.png',
        productDemoSource: {
          kind: 'interactive_steps',
          screenshots: ['https://cdn.example.com/demo/step-1.png'],
          steps: ['Paste URL', 'Run Flow', 'Publish 9:16'],
          domain: 'aff.mekongmind.com',
          productName: 'Sophia Flow',
          pricingSignal: '$29/mo -> 4x Faster Output',
        },
      },
      kolVideoUrl: 'https://cdn.example.com/kol/alex-talking.mp4',
      voiceoverUrl: 'https://cdn.example.com/audio/vo-21s.mp3',
      captionWords: words,
    });

    const beat3 = createRecordingCanvasContext();
    const t3 = renderSophiaFlowFrame(beat3.ctx, ir, 10_600);
    expect(t3.activeCanvasKind).toBe('guided_micro_demo');
    expect(t3.kolRect.mode).toBe('split_bottom_40');

    const browserIdx = beat3.ops.findIndex((o) => o === 'fillText:https://aff.mekongmind.com');
    const kolClipIdx = beat3.ops.indexOf('clip');
    const badgeIdx = beat3.ops.findIndex((o) => o === 'fillText:Sophia Flow • 21s Proof');
    expect(browserIdx).toBeGreaterThan(-1);
    expect(kolClipIdx).toBeGreaterThan(browserIdx);
    expect(badgeIdx).toBeGreaterThan(kolClipIdx);

    const beat4 = createRecordingCanvasContext();
    const t4 = renderSophiaFlowFrame(beat4.ctx, ir, 16_500, {
      kolFrame: { width: 1080, height: 1920 },
      canvasFrame: { width: 1920, height: 1080 },
    });
    expect(t4.activeOverlayKinds).toEqual(['roi_pricing_pill']);
    expect(beat4.ops.filter((o) => o === 'drawImage').length).toBe(2);

    const beat5 = createRecordingCanvasContext();
    const t5 = renderSophiaFlowFrame(beat5.ctx, ir, 18_500, {
      kolFrame: { width: 0, height: 0 },
    });
    expect(t5.kolRect.mode).toBe('fullscreen');
    expect(t5.activeOverlayKinds).toEqual(['cta_coupon_toast']);
    expect(beat5.ops.filter((o) => o === 'drawImage')).toHaveLength(0);
    expect(beat5.drawnTexts.some((t) => t.includes('SOPHIA30'))).toBe(true);
  });
});

describe('flow-audio-mixer: 3-Bus PCM Mixing, Voice Ducking & Procedural SFX', () => {
  it('ducks ambient bus during voice activity, mixes click/whoosh SFX, and soft-clips <= 0.95', () => {
    const sampleRate = 16_000;
    const totalSamples = sampleRate * 2;
    const voice = new Float32Array(totalSamples);
    const ambient = new Float32Array(totalSamples);

    for (let i = 0; i < totalSamples; i++) {
      ambient[i] = 0.5 * Math.sin((2 * Math.PI * 180 * i) / sampleRate);
      if (i >= sampleRate) {
        voice[i] = 0.35 * Math.sin((2 * Math.PI * 440 * i) / sampleRate);
      }
    }

    const keyframes: FlowFocalKeyframe[] = [
      { atMs: 250, normX: 0.5, normY: 0.5, zoom: 1.85, sfx: 'ui_click' },
      { atMs: 600, normX: 0.6, normY: 0.5, zoom: 1.85, sfx: 'soft_whoosh' },
    ];

    const mixed = mixFlowAudioBuses({
      voiceoverPcm: voice,
      ambientPcm: ambient,
      focalKeyframes: keyframes,
      sampleRate,
      ambientGainDb: -24,
      sfxGainDb: -14,
      duckingDb: -6,
    });

    expect(mixed.sfxEventsMixed).toBe(2);
    expect(mixed.duckedFramesRatio).toBeGreaterThan(0.45);
    expect(mixed.duckedFramesRatio).toBeLessThan(0.55);
    expect(mixed.peakAbs).toBeLessThanOrEqual(0.95);

    const rmsRange = (buf: Float32Array, start: number, end: number) => {
      let s = 0;
      for (let i = start; i < end; i++) s += buf[i] * buf[i];
      return Math.sqrt(s / (end - start));
    };
    const silentVoiceMix = mixFlowAudioBuses({
      voiceoverPcm: new Float32Array(totalSamples),
      ambientPcm: ambient,
      sampleRate,
    });
    const unDuckedRms = rmsRange(silentVoiceMix.pcm, 0, Math.round(sampleRate * 0.2));
    const residual = new Float32Array(totalSamples);
    for (let i = 0; i < totalSamples; i++) {
      residual[i] = mixed.pcm[i] - 0.95 * Math.tanh(voice[i] / 0.95);
    }
    const duckedRms = rmsRange(residual, Math.round(sampleRate * 1.4), Math.round(sampleRate * 1.8));
    expect(duckedRms).toBeLessThan(unDuckedRms * 0.65);

    const overdriven = mixFlowAudioBuses({ voiceoverPcm: new Float32Array(1_024).fill(4.0), sampleRate });
    expect(overdriven.peakAbs).toBeLessThanOrEqual(0.95);
    expect(synthesizeFlowSfxBurst('ui_click', sampleRate).length).toBeGreaterThan(100);
    expect(synthesizeFlowSfxBurst('soft_whoosh', sampleRate).length).toBeGreaterThan(1_000);
    expect(dbToLinear(-6)).toBeCloseTo(0.5012, 3);
  });
});
