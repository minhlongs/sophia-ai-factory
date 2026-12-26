import { describe, expect, it } from 'vitest';
import {
  buildFrameZeroLuminanceProbeArgs,
  buildMicroscopeCropArgs,
  buildMicroscopePerSceneAudioArgs,
  buildMicroscopePopsArgs,
  buildMicroscopeStripArgs,
  evaluateMicroscopePopsAndFrameZero,
  parseBlackDetectLog,
  parseFrameZeroYavg,
  parseFreezeDetectLog,
  parsePerSceneAudioLog,
  parseScdetLog,
} from '../fframes-video-microscope-plan';

describe('fframes-video-microscope-plan', () => {
  it('builds strip args without drawtext and respects frameCount/width bounds', () => {
    const args = buildMicroscopeStripArgs({
      videoPath: '/tmp/final.mp4',
      outputPattern: '/tmp/strip_%03d.png',
      startSec: 4.5,
      endSec: 5.5,
      frameCount: 12,
      widthPx: 480,
    });

    expect(args.join(' ')).not.toContain('drawtext');
    expect(args).toContain('-frames:v');
    expect(args).toContain('12');
    expect(args).toContain('fps=12,scale=480:-2:flags=lanczos');
  });

  it('clamps out-of-bounds crop boxes safely inside video dimensions and applies Lanczos zoom', () => {
    const plan = buildMicroscopeCropArgs({
      videoPath: '/tmp/4k.mp4',
      outputPath: '/tmp/crop.png',
      timeSec: 2.5,
      videoWidth: 3840,
      videoHeight: 2160,
      crop: { x: 3500, y: 2000, w: 800, h: 500 },
      zoom: 6,
    });

    expect(plan.clampedCrop).toEqual({ x: 3500, y: 2000, w: 340, h: 160 });
    expect(plan.zoom).toBe(4);
    expect(plan.outputWidth).toBe(1360);
    expect(plan.outputHeight).toBe(640);
    expect(plan.args.join(' ')).toContain('crop=340:160:3500:2000,scale=1360:640:flags=lanczos');
    expect(plan.args.join(' ')).not.toContain('drawtext');
  });

  it('parses pops/blackdetect/freezedetect/frame-0 logs and flags FRAME_ZERO_BLACK_SLOP & UNEXPECTED_VISUAL_POP', () => {
    const popsArgs = buildMicroscopePopsArgs({ videoPath: '/tmp/test.mp4' });
    expect(popsArgs.join(' ')).toContain('blackdetect=');
    expect(popsArgs.join(' ')).toContain('freezedetect=');
    expect(popsArgs.join(' ')).toContain('scdet=');

    const f0Args = buildFrameZeroLuminanceProbeArgs('/tmp/test.mp4');
    expect(f0Args.join(' ')).toContain('signalstats');

    const stderr = [
      '[blackdetect @ 0x1] black_start:0 black_end:0.35 black_duration:0.35',
      '[scdet @ 0x2] lavfi.scd.mafd: 14.2, lavfi.scd.score: 28.4, lavfi.scd.time: 3.000',
      '[scdet @ 0x2] lavfi.scd.mafd: 19.5, lavfi.scd.score: 42.1, lavfi.scd.time: 4.720',
      '[freezedetect @ 0x3] lavfi.freezedetect.freeze_start: 6.10\n[freezedetect @ 0x3] lavfi.freezedetect.freeze_duration: 0.90\n[freezedetect @ 0x3] lavfi.freezedetect.freeze_end: 7.00',
    ].join('\n');

    const yavg = parseFrameZeroYavg('lavfi.signalstats.YAVG=16.000');
    expect(yavg).toBe(16);

    const verdict = evaluateMicroscopePopsAndFrameZero({
      frameZeroYavg: yavg,
      blackIntervals: parseBlackDetectLog(stderr),
      freezeIntervals: parseFreezeDetectLog(stderr),
      sceneCuts: parseScdetLog(stderr),
      expectedCutTimesSec: [3.0],
      cutToleranceSec: 0.25,
    });

    expect(verdict.passed).toBe(false);
    expect(verdict.frameZeroBlackSlop).toBe(true);
    expect(verdict.unexpectedVisualPops).toHaveLength(1);
    expect(verdict.unexpectedVisualPops[0]?.timeSec).toBe(4.72);
    expect(verdict.flags).toEqual(['FRAME_ZERO_BLACK_SLOP', 'UNEXPECTED_VISUAL_POP', 'UNEXPECTED_FREEZE']);
  });

  it('builds per-scene audio args and flags silent dead-air scenes and true-peak clipping', () => {
    const scene = { sceneId: 'scene_2', startSec: 3.0, endSec: 7.0 };
    const args = buildMicroscopePerSceneAudioArgs({ videoPath: '/tmp/test.mp4', scene });
    expect(args.join(' ')).toContain('ebur128=peak=true,silencedetect=noise=-40dB:d=0.6');

    const badAudioStderr = [
      'Integrated loudness:',
      '  I:         -52.4 LUFS',
      'True peak:',
      '  Peak:      -0.3 dBFS',
      '[silencedetect @ 0x1] silence_start: 0.20',
      '[silencedetect @ 0x1] silence_end: 2.10 | silence_duration: 1.90',
    ].join('\n');

    const diag = parsePerSceneAudioLog(badAudioStderr, scene);
    expect(diag.passed).toBe(false);
    expect(diag.integratedLufs).toBe(-52.4);
    expect(diag.truePeakDbtp).toBe(-0.3);
    expect(diag.silenceGaps).toHaveLength(1);
    expect(diag.silenceGaps[0]?.startSec).toBe(3.2);
    expect(diag.issues.length).toBe(3);

    const goodAudioStderr = [
      'Integrated loudness:',
      '  I:         -16.2 LUFS',
      'True peak:',
      '  Peak:      -1.8 dBFS',
    ].join('\n');
    const goodDiag = parsePerSceneAudioLog(goodAudioStderr, scene);
    expect(goodDiag.passed).toBe(true);
    expect(goodDiag.issues).toHaveLength(0);

    // Trailing dead air at scene EOF (silence_start without silence_end)
    const trailingDeadAirStderr = [
      'Integrated loudness:',
      '  I:         -18.0 LUFS',
      'True peak:',
      '  Peak:      -2.1 dBFS',
      '[silencedetect @ 0x1] silence_start: 1.50',
    ].join('\n');
    const trailingDiag = parsePerSceneAudioLog(trailingDeadAirStderr, scene);
    expect(trailingDiag.passed).toBe(false);
    expect(trailingDiag.silenceGaps).toHaveLength(1);
    expect(trailingDiag.silenceGaps[0]?.startSec).toBe(4.5);
    expect(trailingDiag.silenceGaps[0]?.endSec).toBe(7.0);
    expect(trailingDiag.silenceGaps[0]?.durationSec).toBe(2.5);
  });
});
