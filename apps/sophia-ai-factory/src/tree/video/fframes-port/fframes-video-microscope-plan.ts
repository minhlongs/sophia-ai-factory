/**
 * FFrames Agentic Video Microscope — Pure FFmpeg Argument Builder & Diagnostic Parser
 *
 * Ported & adapted idiomatically to TypeScript from dmtrKovalenko/fframes v1.5.0 (MIT License).
 * Original project: https://github.com/dmtrKovalenko/fframes
 *
 * Pure deterministic command/filter builder & stderr parser (zero node:child_process,
 * zero drawtext filter — macOS Homebrew ffmpeg compatible).
 *
 * Layer: tree (pure TypeScript — zero Node child_process)
 * @module tree/video/fframes-port/fframes-video-microscope-plan
 */

export interface MicroscopeStripRequest {
  readonly videoPath: string;
  readonly outputPattern: string;
  readonly startSec: number;
  readonly endSec: number;
  readonly frameCount?: number;
  readonly widthPx?: number;
}

export interface MicroscopeCropBox {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

export interface MicroscopeCropRequest {
  readonly videoPath: string;
  readonly outputPath: string;
  readonly timeSec: number;
  readonly videoWidth: number;
  readonly videoHeight: number;
  readonly crop: MicroscopeCropBox;
  readonly zoom?: number;
}

export interface MicroscopePopsRequest {
  readonly videoPath: string;
  readonly blackMinDurationSec?: number;
  readonly freezeMinDurationSec?: number;
  readonly scdetThreshold?: number;
}

export interface MicroscopeSceneRange {
  readonly sceneId: string;
  readonly startSec: number;
  readonly endSec: number;
}

export interface MicroscopePerSceneAudioRequest {
  readonly videoPath: string;
  readonly scene: MicroscopeSceneRange;
  readonly silenceNoiseDb?: number;
  readonly silenceMinDurationSec?: number;
}

export interface DetectedTimeInterval {
  readonly startSec: number;
  readonly endSec: number;
  readonly durationSec: number;
}

export interface DetectedSceneCut {
  readonly timeSec: number;
  readonly score: number;
}

export interface MicroscopePopsVerdict {
  readonly passed: boolean;
  readonly frameZeroBlackSlop: boolean;
  readonly frameZeroYavg: number | null;
  readonly unexpectedVisualPops: readonly DetectedSceneCut[];
  readonly blackIntervals: readonly DetectedTimeInterval[];
  readonly freezeIntervals: readonly DetectedTimeInterval[];
  readonly flags: readonly ('FRAME_ZERO_BLACK_SLOP' | 'UNEXPECTED_VISUAL_POP' | 'UNEXPECTED_FREEZE')[];
}

export interface MicroscopeSceneAudioDiagnostic {
  readonly sceneId: string;
  readonly startSec: number;
  readonly endSec: number;
  readonly integratedLufs: number | null;
  readonly truePeakDbtp: number | null;
  readonly silenceGaps: readonly DetectedTimeInterval[];
  readonly passed: boolean;
  readonly issues: readonly string[];
}

function clampInt(val: number, min: number, max: number): number {
  return Number.isFinite(val) ? Math.min(max, Math.max(min, Math.round(val))) : min;
}

function clampFloat(val: number, min: number, max: number): number {
  return Number.isFinite(val) ? Math.min(max, Math.max(min, val)) : min;
}

function round3(n: number): number {
  return Math.round(n * 1000) / 1000;
}

export function buildMicroscopeStripArgs(req: MicroscopeStripRequest): readonly string[] {
  const startSec = Math.max(0, Number.isFinite(req.startSec) ? req.startSec : 0);
  const endSec = Math.max(startSec + 0.1, Number.isFinite(req.endSec) ? req.endSec : startSec + 1.0);
  const durationSec = round3(endSec - startSec);
  const frameCount = clampInt(req.frameCount ?? 12, 1, 30);
  const widthPx = clampInt(req.widthPx ?? 480, 120, 1920);
  const fps = round3(frameCount / durationSec);
  return [
    '-hide_banner', '-nostats', '-ss', String(round3(startSec)), '-t', String(durationSec),
    '-i', req.videoPath, '-vf', `fps=${fps},scale=${widthPx}:-2:flags=lanczos`,
    '-frames:v', String(frameCount), '-y', req.outputPattern,
  ];
}

export function buildMicroscopeCropArgs(req: MicroscopeCropRequest): {
  readonly args: readonly string[];
  readonly clampedCrop: MicroscopeCropBox;
  readonly outputWidth: number;
  readonly outputHeight: number;
  readonly zoom: number;
} {
  const vw = Math.max(16, Math.round(req.videoWidth));
  const vh = Math.max(16, Math.round(req.videoHeight));
  const x = clampInt(req.crop.x, 0, vw - 2);
  const y = clampInt(req.crop.y, 0, vh - 2);
  const w = clampInt(req.crop.w, 2, vw - x);
  const h = clampInt(req.crop.h, 2, vh - y);
  const zoom = round3(clampFloat(req.zoom ?? 2, 1, 4));
  const outputWidth = Math.max(2, Math.round((w * zoom) / 2) * 2);
  const outputHeight = Math.max(2, Math.round((h * zoom) / 2) * 2);
  const timeSec = Math.max(0, Number.isFinite(req.timeSec) ? req.timeSec : 0);
  return {
    args: [
      '-hide_banner', '-nostats', '-ss', String(round3(timeSec)), '-i', req.videoPath,
      '-vf', `crop=${w}:${h}:${x}:${y},scale=${outputWidth}:${outputHeight}:flags=lanczos`,
      '-frames:v', '1', '-y', req.outputPath,
    ],
    clampedCrop: { x, y, w, h },
    outputWidth,
    outputHeight,
    zoom,
  };
}

export function buildMicroscopePopsArgs(req: MicroscopePopsRequest): readonly string[] {
  const blackMin = round3(clampFloat(req.blackMinDurationSec ?? 0.04, 0.01, 5));
  const freezeMin = round3(clampFloat(req.freezeMinDurationSec ?? 0.5, 0.1, 10));
  const scdetThresh = round3(clampFloat(req.scdetThreshold ?? 10, 1, 100));
  return [
    '-hide_banner', '-nostats', '-i', req.videoPath, '-vf',
    `blackdetect=d=${blackMin}:pix_th=0.10,freezedetect=n=-60dB:d=${freezeMin},scdet=t=${scdetThresh}`,
    '-f', 'null', '-',
  ];
}

export function buildFrameZeroLuminanceProbeArgs(videoPath: string): readonly string[] {
  return [
    '-hide_banner', '-nostats', '-i', videoPath, '-vf',
    'select=eq(n\\,0),signalstats,metadata=print:file=-',
    '-frames:v', '1', '-f', 'null', '-',
  ];
}

export function buildMicroscopePerSceneAudioArgs(req: MicroscopePerSceneAudioRequest): readonly string[] {
  const startSec = Math.max(0, req.scene.startSec);
  const durationSec = Math.max(0.1, round3(req.scene.endSec - startSec));
  const noiseDb = clampFloat(req.silenceNoiseDb ?? -40, -80, -10);
  const minSilenceSec = round3(clampFloat(req.silenceMinDurationSec ?? 0.6, 0.1, 10));
  return [
    '-hide_banner', '-nostats', '-ss', String(round3(startSec)), '-t', String(durationSec),
    '-i', req.videoPath, '-vn', '-af',
    `ebur128=peak=true,silencedetect=noise=${noiseDb}dB:d=${minSilenceSec}`,
    '-f', 'null', '-',
  ];
}

export function parseBlackDetectLog(stderr: string): readonly DetectedTimeInterval[] {
  const results: DetectedTimeInterval[] = [];
  const regex = /black_start:([\d.]+)\s+black_end:([\d.]+)\s+black_duration:([\d.]+)/g;
  let m: RegExpExecArray | null;
  while ((m = regex.exec(stderr)) !== null) {
    results.push({ startSec: Number(m[1]), endSec: Number(m[2]), durationSec: Number(m[3]) });
  }
  return results;
}

export function parseFreezeDetectLog(stderr: string): readonly DetectedTimeInterval[] {
  const results: DetectedTimeInterval[] = [];
  const regex = /freeze_start:\s*([\d.]+)[\s\S]*?freeze_duration:\s*([\d.]+)[\s\S]*?freeze_end:\s*([\d.]+)/g;
  let m: RegExpExecArray | null;
  while ((m = regex.exec(stderr)) !== null) {
    results.push({ startSec: Number(m[1]), durationSec: Number(m[2]), endSec: Number(m[3]) });
  }
  return results;
}

export function parseScdetLog(stderr: string): readonly DetectedSceneCut[] {
  const results: DetectedSceneCut[] = [];
  const regex = /lavfi\.scd\.score:\s*([\d.]+),\s*lavfi\.scd\.time:\s*([\d.]+)/g;
  let m: RegExpExecArray | null;
  while ((m = regex.exec(stderr)) !== null) {
    results.push({ score: Number(m[1]), timeSec: Number(m[2]) });
  }
  return results;
}

export function parseFrameZeroYavg(output: string): number | null {
  const match = /lavfi\.signalstats\.YAVG=([\d.]+)/.exec(output);
  if (!match) return null;
  const parsed = Number(match[1]);
  return Number.isFinite(parsed) ? round3(parsed) : null;
}

export function evaluateMicroscopePopsAndFrameZero(params: {
  readonly frameZeroYavg: number | null;
  readonly blackIntervals: readonly DetectedTimeInterval[];
  readonly freezeIntervals: readonly DetectedTimeInterval[];
  readonly sceneCuts: readonly DetectedSceneCut[];
  readonly expectedCutTimesSec?: readonly number[];
  readonly cutToleranceSec?: number;
}): MicroscopePopsVerdict {
  const tolerance = params.cutToleranceSec ?? 0.25;
  const expected = params.expectedCutTimesSec ?? [];
  const frameZeroBlackSlop =
    (params.frameZeroYavg !== null && params.frameZeroYavg < 20) ||
    params.blackIntervals.some((b) => b.startSec <= 0.04);
  const unexpectedVisualPops = params.sceneCuts.filter(
    (cut) => cut.timeSec > 0.05 && !expected.some((exp) => Math.abs(cut.timeSec - exp) <= tolerance),
  );
  const flags: Array<'FRAME_ZERO_BLACK_SLOP' | 'UNEXPECTED_VISUAL_POP' | 'UNEXPECTED_FREEZE'> = [];
  if (frameZeroBlackSlop) flags.push('FRAME_ZERO_BLACK_SLOP');
  if (unexpectedVisualPops.length > 0) flags.push('UNEXPECTED_VISUAL_POP');
  if (params.freezeIntervals.length > 0) flags.push('UNEXPECTED_FREEZE');
  return {
    passed: flags.length === 0,
    frameZeroBlackSlop,
    frameZeroYavg: params.frameZeroYavg,
    unexpectedVisualPops,
    blackIntervals: params.blackIntervals,
    freezeIntervals: params.freezeIntervals,
    flags,
  };
}

export function parsePerSceneAudioLog(
  stderr: string,
  scene: MicroscopeSceneRange,
  minSilenceSec = 0.6,
): MicroscopeSceneAudioDiagnostic {
  const lufsMatch = /Integrated loudness:[\s\S]*?I:\s*(-?[\d.]+)\s*LUFS/.exec(stderr);
  const peakMatch = /True peak:[\s\S]*?Peak:\s*(-?[\d.]+)\s*dBFS/.exec(stderr);
  const integratedLufs = lufsMatch ? Number(lufsMatch[1]) : null;
  const truePeakDbtp = peakMatch ? Number(peakMatch[1]) : null;
  const sceneDur = Math.max(0.1, round3(scene.endSec - scene.startSec));

  const silenceGaps: DetectedTimeInterval[] = [];
  const silenceRegex = /silence_start:\s*([\d.]+)|silence_end:\s*([\d.]+)\s*\|\s*silence_duration:\s*([\d.]+)/g;
  let openSilenceStart: number | null = null;
  let m: RegExpExecArray | null;
  while ((m = silenceRegex.exec(stderr)) !== null) {
    if (m[1] !== undefined) {
      openSilenceStart = Number(m[1]);
    } else if (m[2] !== undefined && m[3] !== undefined) {
      const endRel = Number(m[2]);
      const dur = Number(m[3]);
      silenceGaps.push({
        startSec: round3(scene.startSec + Math.max(0, endRel - dur)),
        endSec: round3(scene.startSec + endRel),
        durationSec: round3(dur),
      });
      openSilenceStart = null;
    }
  }
  if (openSilenceStart !== null && sceneDur - openSilenceStart >= minSilenceSec) {
    silenceGaps.push({
      startSec: round3(scene.startSec + openSilenceStart),
      endSec: round3(scene.endSec),
      durationSec: round3(sceneDur - openSilenceStart),
    });
  }

  const issues: string[] = [];
  if (truePeakDbtp !== null && truePeakDbtp >= -1.0) {
    issues.push(`TRUE_PEAK_CLIPPING: ${truePeakDbtp} dBTP >= -1.0 dBTP`);
  }
  if (integratedLufs !== null && integratedLufs < -40) {
    issues.push(`SCENE_AUDIO_DEAD: integrated loudness ${integratedLufs} LUFS < -40 LUFS`);
  }
  const deadAirGaps = silenceGaps.filter((g) => g.durationSec >= minSilenceSec);
  if (deadAirGaps.length > 0) {
    issues.push(`UNINTENDED_DEAD_AIR: ${deadAirGaps.length} gap(s) >= ${minSilenceSec}s`);
  }
  return {
    sceneId: scene.sceneId,
    startSec: scene.startSec,
    endSec: scene.endSec,
    integratedLufs,
    truePeakDbtp,
    silenceGaps,
    passed: issues.length === 0,
    issues,
  };
}
