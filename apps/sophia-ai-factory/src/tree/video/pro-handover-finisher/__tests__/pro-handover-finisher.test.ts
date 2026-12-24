import { describe, it, expect } from 'vitest';
import {
  buildHandoverProExportBundle,
  buildSrtDocument,
  computeMultiPlatformReframePreset,
  formatSrtTimestamp,
  PRO_ASPECT_DIMENSIONS,
  PRO_ASPECT_PRESET_LIST,
} from '../index';

const VALID_VIDEO_URL = 'https://v3.fal.media/files/monkey/demo-commercial-9x16.mp4';

describe('pro-handover-finisher: handover-nle-xml-builder', () => {
  it('formats SRT timestamps accurately including hours, minutes, seconds, and millis', () => {
    expect(formatSrtTimestamp(0)).toBe('00:00:00,000');
    expect(formatSrtTimestamp(-500)).toBe('00:00:00,000');
    expect(formatSrtTimestamp(Number.NaN)).toBe('00:00:00,000');
    expect(formatSrtTimestamp(3_723_456)).toBe('01:02:03,456');
  });

  it('returns empty string for empty SRT cues', () => {
    expect(buildSrtDocument([])).toBe('');
  });

  it('builds FCPXML 1.10, CapCut JSON, and UTF-8 SRT across all 4 aspect ratios', () => {
    const aspects = ['9:16', '16:9', '1:1', '4:5'] as const;

    for (const aspectRatio of aspects) {
      const expected = PRO_ASPECT_DIMENSIONS[aspectRatio];
      const bundle = buildHandoverProExportBundle({
        runId: 'run_wave15d',
        productName: 'Đặt Lịch CRM Pro!',
        videoUrl: VALID_VIDEO_URL,
        durationSec: 20,
        scriptText: 'Save ten hours weekly with automated AI booking workflows today',
        aspectRatio,
      });

      expect(bundle.width).toBe(expected.width);
      expect(bundle.height).toBe(expected.height);
      expect(bundle.durationMs).toBe(20_000);
      expect(bundle.fps).toBe(30);
      expect(bundle.subtitleCues.length).toBeGreaterThanOrEqual(2);

      // FCPXML 1.10 checks
      expect(bundle.fcpxml).toContain('<!DOCTYPE fcpxml>');
      expect(bundle.fcpxml).toContain('<fcpxml version="1.10">');
      expect(bundle.fcpxml).toContain(`width="${expected.width}" height="${expected.height}"`);
      expect(bundle.fcpxml).toContain(VALID_VIDEO_URL);

      // CapCut Draft JSON checks
      const parsedCapcut = JSON.parse(bundle.capcutDraftJson) as {
        canvas_config: { width: number; height: number };
        materials: { videos: Array<{ path: string }>; texts: Array<{ content: string }> };
      };
      expect(parsedCapcut.canvas_config.width).toBe(expected.width);
      expect(parsedCapcut.canvas_config.height).toBe(expected.height);
      expect(parsedCapcut.materials.videos[0]?.path).toBe(VALID_VIDEO_URL);
      expect(parsedCapcut.materials.texts.length).toBe(bundle.subtitleCues.length);

      // SRT checks
      expect(bundle.srt).toMatch(/^1\n\d{2}:\d{2}:\d{2},\d{3} --> \d{2}:\d{2}:\d{2},\d{3}\n/);

      // Slugified filenames
      const tag = aspectRatio.replace(':', 'x');
      expect(bundle.filenames.fcpxml).toBe(`dat-lich-crm-pro-${tag}.fcpxml`);
      expect(bundle.filenames.capcutJson).toBe(`dat-lich-crm-pro-${tag}-capcut-draft.json`);
      expect(bundle.filenames.srt).toBe(`dat-lich-crm-pro-${tag}.srt`);
    }
  });

  it('groups wordTimings into 3-4 word phrases (splitting 5 words cleanly into 3+2)', () => {
    const bundle = buildHandoverProExportBundle({
      runId: 'run_words',
      productName: 'Linear App',
      videoUrl: VALID_VIDEO_URL,
      wordTimings: [
        { word: 'Ship', startMs: 0, endMs: 300 },
        { word: 'faster', startMs: 300, endMs: 700 },
        { word: 'with', startMs: 700, endMs: 950 },
        { word: 'Linear', startMs: 950, endMs: 1400 },
        { word: 'today', startMs: 1400, endMs: 1900 },
        { word: '   ', startMs: 1900, endMs: 2000 },
      ],
    });

    expect(bundle.subtitleCues).toHaveLength(2);
    expect(bundle.subtitleCues[0]?.text).toBe('Ship faster with');
    expect(bundle.subtitleCues[0]?.startMs).toBe(0);
    expect(bundle.subtitleCues[0]?.durationMs).toBe(950);
    expect(bundle.subtitleCues[1]?.text).toBe('Linear today');
    expect(bundle.subtitleCues[1]?.startMs).toBe(950);
    expect(bundle.subtitleCues[1]?.durationMs).toBe(950);
    expect(bundle.srt).toContain('00:00:00,000 --> 00:00:00,950\nShip faster with');
    expect(bundle.srt).toContain('00:00:00,950 --> 00:00:01,900\nLinear today');
  });

  it('uses safe defaults when optional fields are blank or invalid and rejects non-https URLs', () => {
    const bundle = buildHandoverProExportBundle({
      runId: '   ',
      productName: '!!!',
      videoUrl: VALID_VIDEO_URL,
      durationSec: -10,
      fps: 0,
      wordTimings: [{ word: '   ', startMs: -1, endMs: -1 }],
    });

    expect(bundle.runId).toBe('run_default');
    expect(bundle.durationMs).toBe(24_000);
    expect(bundle.fps).toBe(30);
    expect(bundle.subtitleCues).toEqual([]);
    expect(bundle.srt).toBe('');
    expect(bundle.filenames.fcpxml).toBe('sophia-video-9x16.fcpxml');

    expect(() =>
      buildHandoverProExportBundle({
        runId: 'run_bad',
        productName: 'Bad',
        videoUrl: 'http://localhost:3000/video.mp4',
      }),
    ).toThrow(/INVALID_MEDIA_URL/);
  });
});

describe('pro-handover-finisher: multi-platform-reframe-presets', () => {
  it('exposes all 4 preset definitions', () => {
    expect(PRO_ASPECT_PRESET_LIST.map((p) => p.aspect)).toEqual(['9:16', '16:9', '1:1', '4:5']);
  });

  it('delegates 9:16 + split_60_40_ui_kol to computeDualZoneSplit9x16Layout', () => {
    const preset = computeMultiPlatformReframePreset({
      sourceWidth: 1920,
      sourceHeight: 1080,
      targetAspect: '9:16',
      layoutMode: 'split_60_40_ui_kol',
      uiFocalX: 0.5,
      uiFocalY: 0.4,
    });

    expect(preset.outputWidth).toBe(1080);
    expect(preset.outputHeight).toBe(1920);
    expect(preset.resolvedLayoutMode).toBe('split_60_40_ui_kol');
    expect(preset.dualZoneSplit).not.toBeNull();
    expect(preset.captionSafeBand).toEqual({
      centerY: 1152,
      topY: 1088,
      bottomY: 1216,
      maxWidthPx: 880,
    });
    expect(preset.ffmpegFilter).toContain('vstack=inputs=2');
    expect(preset.ffmpegFilter).toContain('scale=1080:1152');
    expect(preset.ffmpegFilter).toContain('scale=1080:768');
  });

  it('computes pixel-exact crops for 9:16 auto_speaker_center, 16:9, 1:1, and 4:5', () => {
    const cases = [
      { targetAspect: '9:16' as const, w: 1080, h: 1920 },
      { targetAspect: '16:9' as const, w: 1920, h: 1080 },
      { targetAspect: '1:1' as const, w: 1080, h: 1080 },
      { targetAspect: '4:5' as const, w: 1080, h: 1350 },
    ];

    for (const c of cases) {
      const preset = computeMultiPlatformReframePreset({
        sourceWidth: 1920,
        sourceHeight: 1080,
        targetAspect: c.targetAspect,
        layoutMode: 'auto_speaker_center',
      });

      expect(preset.outputWidth).toBe(c.w);
      expect(preset.outputHeight).toBe(c.h);
      expect(preset.dualZoneSplit).toBeNull();
      expect(preset.resolvedLayoutMode).toBe('auto_speaker_center');
      expect(preset.primarySourceCrop.x).toBeGreaterThanOrEqual(0);
      expect(preset.primarySourceCrop.y).toBeGreaterThanOrEqual(0);
      expect(preset.primarySourceCrop.x + preset.primarySourceCrop.width).toBeLessThanOrEqual(1920);
      expect(preset.primarySourceCrop.y + preset.primarySourceCrop.height).toBeLessThanOrEqual(1080);
      expect(preset.ffmpegFilter).toBe(
        `crop=${preset.primarySourceCrop.width}:${preset.primarySourceCrop.height}:${preset.primarySourceCrop.x}:${preset.primarySourceCrop.y},scale=${c.w}:${c.h}`,
      );
    }
  });

  it('handles portrait 9:16 source reframed to 16:9 landscape and clamps out-of-range focals', () => {
    const preset = computeMultiPlatformReframePreset({
      sourceWidth: 1080,
      sourceHeight: 1920,
      targetAspect: '16:9',
      layoutMode: 'split_60_40_ui_kol',
      uiFocalX: Number.NaN,
      uiFocalY: 2.5,
    });

    expect(preset.resolvedLayoutMode).toBe('auto_speaker_center');
    expect(preset.primarySourceCrop.width).toBe(1080);
    expect(preset.primarySourceCrop.height).toBe(608);
    expect(preset.primarySourceCrop.y + preset.primarySourceCrop.height).toBeLessThanOrEqual(1920);
  });

  it('throws RangeError on invalid source dimensions', () => {
    expect(() =>
      computeMultiPlatformReframePreset({
        sourceWidth: 100,
        sourceHeight: 1080,
        targetAspect: '9:16',
        layoutMode: 'auto_speaker_center',
      }),
    ).toThrow(RangeError);
  });
});
