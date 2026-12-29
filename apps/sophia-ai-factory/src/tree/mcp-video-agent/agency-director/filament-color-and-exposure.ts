/**
 * Wave 120 — Clean-Room Google Filament Split-Stream 3D `.cube` LUT Color Science
 * & Physical Camera EV100 / 180-Degree Shutter Auditor (`tree` layer)
 *
 * Clean-room Apache-2.0 port from `google/filament`
 * (commit `e617d5e7de692885c60b940c521f4a9c4eb25e39`, Apache License 2.0):
 * - `filament/src/ToneMapper.cpp:446-464` (Khronos PBR Neutral tone mapper)
 * - `filament/src/ColorGrading.h:326-437` & `ToneMapper.cpp:314-407` (Planckian WB, ASC-CDL, cinema highlight shoulder)
 * - `filament/src/Exposure.cpp:31-75` (Physical camera EV100, luminance/illuminance anchors)
 *
 * Pure TypeScript, zero external npm packages, zero `forest`/`land` imports.
 * @module tree/mcp-video-agent/agency-director/filament-color-and-exposure
 */

export type RgbTuple = readonly [number, number, number];

export type FilamentLutPreset =
  | 'saas_ui_pbr_neutral'
  | 'kol_cinema_rolloff'
  | 'khronos_pbr_neutral_3d';

export interface FilamentPbrNeutralOptions {
  readonly pedestalOffset?: boolean;
  readonly startCompression?: number;
  readonly desaturation?: number;
}

export interface FilamentCinemaKolGradeOptions {
  readonly temperature?: number;
  readonly tint?: number;
  readonly slope?: RgbTuple;
  readonly offset?: RgbTuple;
  readonly power?: RgbTuple;
  readonly highlightKnee?: number;
  readonly highlightCeiling?: number;
  readonly highlightSaturationGuard?: number;
}

export interface BuildAdobeCube3dLutInput {
  readonly title?: string;
  readonly size?: number;
  readonly preset: FilamentLutPreset;
}

export type PhysicalSceneLightingAnchor =
  | 'studio_softbox'
  | 'office_desk'
  | 'daylight_exterior'
  | 'window_daylight'
  | 'moody_neon_night';

export type PhysicalExposureVerdict =
  | 'OPTIMAL'
  | 'OVEREXPOSED_BLOWN_HIGHLIGHTS'
  | 'UNDEREXPOSED_CRUSHED_SHADOWS';

export interface PhysicalCameraAuditInput {
  readonly promptText?: string;
  readonly aperture?: number;
  readonly shutterSpeedSec?: number;
  readonly iso?: number;
  readonly fps?: number;
  readonly sceneLighting?: PhysicalSceneLightingAnchor;
}

export interface PhysicalCameraEv100AuditResult {
  readonly sceneLighting: PhysicalSceneLightingAnchor;
  readonly sceneTargetEv100: number;
  readonly sceneRangeEv100: readonly [number, number];
  readonly aperture: number;
  readonly shutterSpeedSec: number;
  readonly iso: number;
  readonly fps: number;
  readonly cameraEv100: number;
  readonly exposureMismatchStops: number;
  readonly exposureVerdict: PhysicalExposureVerdict;
  readonly shutterAngleDeg: number;
  readonly shutterRule180Compliant: boolean;
  readonly parsedFromPrompt: boolean;
  readonly warnings: readonly string[];
  readonly recommendedCameraSpec: string;
}

export interface FilamentSplitStreamColorPipelineSummary {
  readonly uiLutPreset: 'saas_ui_pbr_neutral';
  readonly kolLutPreset: 'kol_cinema_rolloff';
  readonly lutSize: number;
  readonly provenanceCommit: string;
  readonly license: 'Apache-2.0';
}

export const FILAMENT_PROVENANCE_COMMIT = 'e617d5e7de692885c60b940c521f4a9c4eb25e39';

export const DEFAULT_FILAMENT_COLOR_PIPELINE: FilamentSplitStreamColorPipelineSummary = {
  uiLutPreset: 'saas_ui_pbr_neutral',
  kolLutPreset: 'kol_cinema_rolloff',
  lutSize: 17,
  provenanceCommit: FILAMENT_PROVENANCE_COMMIT,
  license: 'Apache-2.0',
};

const SCENE_EV100_ANCHORS: Readonly<
  Record<PhysicalSceneLightingAnchor, { readonly target: number; readonly range: readonly [number, number] }>
> = {
  studio_softbox: { target: 8.5, range: [6.5, 10.5] },
  office_desk: { target: 8.0, range: [6.0, 10.0] },
  daylight_exterior: { target: 14.0, range: [12.0, 16.0] },
  window_daylight: { target: 11.5, range: [9.5, 13.5] },
  moody_neon_night: { target: 4.5, range: [2.5, 6.5] },
};

const STANDARD_F_STOPS = [1.4, 2.0, 2.8, 4.0, 5.6, 8.0, 11, 16, 22] as const;

function clamp(v: number, lo: number, hi: number): number {
  if (!Number.isFinite(v)) return lo;
  return Math.min(hi, Math.max(lo, v));
}

function clampNonNegative(v: number): number {
  return Number.isFinite(v) && v > 0 ? v : 0;
}

/**
 * Exact IEC 61966-2-1 sRGB EOTF (display sRGB -> open-domain linear >= 0).
 */
export function srgbToLinearChannel(channel: number): number {
  const v = clampNonNegative(channel);
  if (v <= 0.04045) return v / 12.92;
  return Math.pow((v + 0.055) / 1.055, 2.4);
}

/**
 * Exact IEC 61966-2-1 linear-to-sRGB OETF (clamped safely to `[0, 1]`).
 */
export function linearToSrgbChannel(channel: number): number {
  const v = clamp(channel, 0, 1);
  if (v <= 0.0031308) return clamp(v * 12.92, 0, 1);
  return clamp(1.055 * Math.pow(v, 1 / 2.4) - 0.055, 0, 1);
}

/**
 * Clean-room port of Google Filament `PBRNeutralToneMapper` (`filament/src/ToneMapper.cpp:446-464`).
 * Default 2D SaaS UI mode skips the 3D ambient-fog `0.04` pedestal subtraction so colors below
 * `startCompression` pass through 1:1 bit-exact with zero hue or chroma drift.
 */
export function applyFilamentPbrNeutralLinear(
  rgb: RgbTuple,
  options?: FilamentPbrNeutralOptions,
): RgbTuple {
  const startCompression = clamp(options?.startCompression ?? 0.8 - 0.04, 0.1, 1.0);
  const desaturation = Math.max(0, Number.isFinite(options?.desaturation) ? (options?.desaturation ?? 0.15) : 0.15);

  let r = clampNonNegative(rgb[0]);
  let g = clampNonNegative(rgb[1]);
  let b = clampNonNegative(rgb[2]);

  if (options?.pedestalOffset === true) {
    const x = Math.min(r, g, b);
    const offset = x < 0.08 ? x - 6.25 * x * x : 0.04;
    r = Math.max(0, r - offset);
    g = Math.max(0, g - offset);
    b = Math.max(0, b - offset);
  }

  const peak = Math.max(r, g, b);
  if (peak < startCompression || startCompression >= 1.0) {
    return [r, g, b];
  }

  const d = 1 - startCompression;
  const newPeak = 1 - (d * d) / (peak + d - startCompression);
  const scale = newPeak / peak;
  const sr = r * scale;
  const sg = g * scale;
  const sb = b * scale;

  const mixFactor = 1 - 1 / (desaturation * (peak - newPeak) + 1);
  return [
    sr + (newPeak - sr) * mixFactor,
    sg + (newPeak - sg) * mixFactor,
    sb + (newPeak - sb) * mixFactor,
  ];
}

/**
 * Clean-room port of Filament `ColorGrading.h:326-437` + `ToneMapper.cpp:314-407` cinema grade
 * tuned for AI Talking-Head KOL & B-roll streams: Planckian WB trim, ASC-CDL slope/offset/power,
 * C1-smooth highlight shoulder above linear knee `0.62`, and luma-anchored highlight saturation guard.
 */
export function applyFilamentCinemaKolGradeSrgb(
  srgb: RgbTuple,
  options?: FilamentCinemaKolGradeOptions,
): RgbTuple {
  const temperature = clamp(options?.temperature ?? -0.03, -1, 1);
  const tint = clamp(options?.tint ?? 0, -1, 1);
  const slope = options?.slope ?? ([1.01, 1.01, 1.015] as const);
  const offset = options?.offset ?? ([0, 0, 0] as const);
  const power = options?.power ?? ([1.02, 1.02, 1.01] as const);
  const knee = clamp(options?.highlightKnee ?? 0.62, 0.25, 0.92);
  const ceiling = clamp(options?.highlightCeiling ?? 0.965, knee + 0.04, 0.995);
  const satGuard = clamp(options?.highlightSaturationGuard ?? 0.96, 0.5, 1.0);

  let r = srgbToLinearChannel(srgb[0]);
  let g = srgbToLinearChannel(srgb[1]);
  let b = srgbToLinearChannel(srgb[2]);

  r *= 1 + temperature * 0.08 + tint * 0.02;
  g *= 1 - tint * 0.04;
  b *= 1 - temperature * 0.08 + tint * 0.02;

  r = Math.pow(clampNonNegative(r * slope[0] + offset[0]), Math.max(0.1, power[0]));
  g = Math.pow(clampNonNegative(g * slope[1] + offset[1]), Math.max(0.1, power[1]));
  b = Math.pow(clampNonNegative(b * slope[2] + offset[2]), Math.max(0.1, power[2]));

  const peak = Math.max(r, g, b);
  if (peak > knee) {
    const d = ceiling - knee;
    const excess = peak - knee;
    const newPeak = knee + (d * excess) / (excess + d);
    const scale = newPeak / peak;
    r *= scale;
    g *= scale;
    b *= scale;

    const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    const highlightMix = clamp(excess / d, 0, 1);
    const satFactor = 1 - (1 - satGuard) * highlightMix;
    r = Math.max(0, luma + (r - luma) * satFactor);
    g = Math.max(0, luma + (g - luma) * satFactor);
    b = Math.max(0, luma + (b - luma) * satFactor);
  }

  return [linearToSrgbChannel(r), linearToSrgbChannel(g), linearToSrgbChannel(b)];
}

/**
 * Generates an Adobe/Iridas `.cube` 1.0 3D LUT with Red changing fastest, Green second, Blue slowest
 * (required by FFmpeg `lut3d=interp=tetrahedral`).
 */
export function buildAdobeCube3dLut(input: BuildAdobeCube3dLutInput): string {
  const size = Math.round(clamp(input.size ?? 17, 9, 33));
  const safeTitle = (input.title ?? `Sophia Filament ${input.preset}`).replace(/["\r\n]+/g, ' ').trim();
  const lines: string[] = [
    `# Clean-room Apache-2.0 port of google/filament@${FILAMENT_PROVENANCE_COMMIT}`,
    `TITLE "${safeTitle}"`,
    `LUT_3D_SIZE ${size}`,
    'DOMAIN_MIN 0.0 0.0 0.0',
    'DOMAIN_MAX 1.0 1.0 1.0',
  ];

  const denom = size - 1;
  for (let bi = 0; bi < size; bi += 1) {
    const sb = bi / denom;
    for (let gi = 0; gi < size; gi += 1) {
      const sg = gi / denom;
      for (let ri = 0; ri < size; ri += 1) {
        const sr = ri / denom;
        let out: RgbTuple;
        if (input.preset === 'kol_cinema_rolloff') {
          out = applyFilamentCinemaKolGradeSrgb([sr, sg, sb]);
        } else if (input.preset === 'khronos_pbr_neutral_3d') {
          const lin = applyFilamentPbrNeutralLinear(
            [srgbToLinearChannel(sr), srgbToLinearChannel(sg), srgbToLinearChannel(sb)],
            { pedestalOffset: true },
          );
          out = [linearToSrgbChannel(lin[0]), linearToSrgbChannel(lin[1]), linearToSrgbChannel(lin[2])];
        } else {
          // Display-referred 2D SaaS UI Preservation Mode: 1:1 exact brand hex preservation
          // across all SDR [0, 1] UI colors with zero hue shift or zero-channel lift.
          const lin = applyFilamentPbrNeutralLinear(
            [srgbToLinearChannel(sr), srgbToLinearChannel(sg), srgbToLinearChannel(sb)],
            { pedestalOffset: false, startCompression: 1.0, desaturation: 0.15 },
          );
          out = [linearToSrgbChannel(lin[0]), linearToSrgbChannel(lin[1]), linearToSrgbChannel(lin[2])];
        }
        lines.push(`${out[0].toFixed(6)} ${out[1].toFixed(6)} ${out[2].toFixed(6)}`);
      }
    }
  }

  return `${lines.join('\n')}\n`;
}

/**
 * Clean-room port of `filament::Exposure::ev100(aperture, shutterSpeed, sensitivity)`.
 */
export function computeCameraEv100(aperture: number, shutterSpeedSec: number, iso: number): number {
  const safeAperture = Math.max(0.5, Number.isFinite(aperture) ? aperture : 2.8);
  const safeShutter = Math.max(1 / 16000, Number.isFinite(shutterSpeedSec) ? shutterSpeedSec : 1 / 60);
  const safeIso = Math.max(25, Number.isFinite(iso) ? iso : 200);
  return Math.log2(((safeAperture * safeAperture) / safeShutter) * (100 / safeIso));
}

/**
 * Clean-room port of `filament::Exposure::ev100FromLuminance(L)` (`K = 12.5 cd·s/m^2`).
 */
export function computeEv100FromLuminanceNit(luminanceNit: number): number {
  const safeNit = Math.max(0.001, Number.isFinite(luminanceNit) ? luminanceNit : 100);
  return Math.log2((safeNit * 100) / 12.5);
}

/**
 * Clean-room port of `filament::Exposure::ev100FromIlluminance(E)` (`C = 250 lux·s`).
 */
export function computeEv100FromIlluminanceLux(illuminanceLux: number): number {
  const safeLux = Math.max(0.01, Number.isFinite(illuminanceLux) ? illuminanceLux : 500);
  return Math.log2((safeLux * 100) / 250);
}

/**
 * Cinema 180-degree shutter rule (`t = 1 / (2 * fps)`).
 */
export function recommend180DegreeShutterSec(fps: number): number {
  const safeFps = Number.isFinite(fps) && fps > 0 ? fps : 30;
  return 1 / (2 * safeFps);
}

function inferSceneLightingFromPrompt(promptText: string): PhysicalSceneLightingAnchor {
  if (/\b(?:daylight\s+exterior|outdoor\s+sun|bright\s+sunlight|direct\s+sun|exterior\s+day|sunny\s+outdoor)\b/i.test(promptText)) {
    return 'daylight_exterior';
  }
  if (/\b(?:window\s+daylight|natural\s+window|side\s+window|daylight\s+window)\b/i.test(promptText)) {
    return 'window_daylight';
  }
  if (/\b(?:moody\s+neon|neon\s+night|night\s+street|low[\s-]?key\s+night|dark\s+neon)\b/i.test(promptText)) {
    return 'moody_neon_night';
  }
  if (/\b(?:softbox|studio\s+lighting|three[\s-]?point|key\s+light|ring\s+light|studio\s+softbox)\b/i.test(promptText)) {
    return 'studio_softbox';
  }
  return 'office_desk';
}

const NON_CAMERA_ISO_STANDARDS = new Set([9001, 14001, 27001, 27017, 27018, 42001]);

function parsePositiveNumber(raw: string | undefined): number | undefined {
  if (!raw) return undefined;
  const num = Number(raw);
  return Number.isFinite(num) && num > 0 ? num : undefined;
}

function parseCameraTokensFromPrompt(promptText: string): {
  readonly aperture?: number;
  readonly shutterSpeedSec?: number;
  readonly iso?: number;
  readonly fps?: number;
  readonly parsedAny: boolean;
} {
  const fMatch = /\bf\s*\/\s*(\d+(?:\.\d+)?)\b/i.exec(promptText);
  const fracShutterMatch =
    /(?:\bshutter\s*(?:speed)?\s*[:=]?\s*1\s*\/\s*(\d+(?:\.\d+)?)\b|\b1\s*\/\s*(\d+(?:\.\d+)?)\s*(?:s|sec|shutter)\b)/i.exec(
      promptText,
    );
  const decShutterMatch = /\bshutter\s*(?:speed)?\s*[:=]?\s*(0?\.\d+)\s*s?\b/i.exec(promptText);
  const isoMatch =
    /\biso\s*[-:=]?\s*(\d{2,5})\b(?!\s*(?:certified|compliant|compliance|standard))/i.exec(promptText);
  const fpsMatch = /\b(\d{2,3})\s*fps\b/i.exec(promptText);

  const aperture = parsePositiveNumber(fMatch?.[1]);
  const fracDenom = parsePositiveNumber(fracShutterMatch?.[1] ?? fracShutterMatch?.[2]);
  const shutterSpeedSec = fracDenom ? 1 / fracDenom : parsePositiveNumber(decShutterMatch?.[1]);
  const rawIso = parsePositiveNumber(isoMatch?.[1]);
  const iso = rawIso && !NON_CAMERA_ISO_STANDARDS.has(rawIso) ? rawIso : undefined;
  const fps = parsePositiveNumber(fpsMatch?.[1]);

  return {
    aperture,
    shutterSpeedSec,
    iso,
    fps,
    parsedAny: Boolean(aperture || shutterSpeedSec || iso || fps),
  };
}

function buildRecommendedCameraSpec(sceneLighting: PhysicalSceneLightingAnchor, fps: number): string {
  const targetEv = SCENE_EV100_ANCHORS[sceneLighting].target;
  const shutterSec = recommend180DegreeShutterSec(fps);
  const shutterDenom = Math.round(1 / shutterSec);
  const recIso = sceneLighting === 'daylight_exterior' ? 100 : sceneLighting === 'moody_neon_night' ? 800 : 200;

  let bestAperture: number = STANDARD_F_STOPS[2];
  let bestDelta = Number.POSITIVE_INFINITY;
  for (const fStop of STANDARD_F_STOPS) {
    const ev = computeCameraEv100(fStop, shutterSec, recIso);
    const delta = Math.abs(ev - targetEv);
    if (delta < bestDelta) {
      bestDelta = delta;
      bestAperture = fStop;
    }
  }
  const actualEv = computeCameraEv100(bestAperture, shutterSec, recIso);
  return `f/${bestAperture}, 1/${shutterDenom}s (180° @ ${fps}fps), ISO ${recIso} -> EV100 ${actualEv.toFixed(2)}`;
}

/**
 * Audits physical camera exposure (`EV100`) and cinema `180°` shutter compliance against
 * realistic scene luminance anchors. Accepts explicit numbers and/or prompt-extracted tokens.
 */
export function auditPhysicalCameraEv100AndShutter(
  input: PhysicalCameraAuditInput,
): PhysicalCameraEv100AuditResult {
  const promptText = input.promptText ?? '';
  const parsed = promptText ? parseCameraTokensFromPrompt(promptText) : { parsedAny: false };
  const sceneLighting = input.sceneLighting ?? inferSceneLightingFromPrompt(promptText);
  const anchor = SCENE_EV100_ANCHORS[sceneLighting];

  const fps = Math.round(clamp(input.fps ?? parsed.fps ?? 30, 12, 240));
  const rawShutter = input.shutterSpeedSec ?? parsed.shutterSpeedSec;
  const shutterSpeedSec =
    rawShutter !== undefined && Number.isFinite(rawShutter) && rawShutter > 0
      ? Math.max(1 / 16000, rawShutter)
      : recommend180DegreeShutterSec(fps);
  const rawAperture = input.aperture ?? parsed.aperture;
  const aperture =
    rawAperture !== undefined && Number.isFinite(rawAperture) && rawAperture > 0
      ? Math.max(0.5, rawAperture)
      : 2.8;
  const rawIso = input.iso ?? parsed.iso;
  const iso = rawIso !== undefined && Number.isFinite(rawIso) && rawIso > 0 ? Math.max(25, rawIso) : 200;

  const cameraEv100 = Number(computeCameraEv100(aperture, shutterSpeedSec, iso).toFixed(2));
  const exposureMismatchStops = Number((cameraEv100 - anchor.target).toFixed(2));

  let exposureVerdict: PhysicalExposureVerdict = 'OPTIMAL';
  const warnings: string[] = [];
  if (cameraEv100 < anchor.target - 2.0) {
    exposureVerdict = 'OVEREXPOSED_BLOWN_HIGHLIGHTS';
    warnings.push(
      `Camera EV100 ${cameraEv100} is ${Math.abs(exposureMismatchStops).toFixed(2)} stops below ${sceneLighting} target ${anchor.target} — risk of blown highlights.`,
    );
  } else if (cameraEv100 > anchor.target + 2.0) {
    exposureVerdict = 'UNDEREXPOSED_CRUSHED_SHADOWS';
    warnings.push(
      `Camera EV100 ${cameraEv100} is ${Math.abs(exposureMismatchStops).toFixed(2)} stops above ${sceneLighting} target ${anchor.target} — risk of crushed shadows.`,
    );
  }

  const shutterAngleDeg = Number((shutterSpeedSec * fps * 360).toFixed(1));
  const shutterRule180Compliant = shutterAngleDeg >= 150 && shutterAngleDeg <= 210;
  if (!shutterRule180Compliant) {
    warnings.push(
      `Shutter angle ${shutterAngleDeg}° at ${fps}fps deviates from the 180° cinema rule (150°..210°).`,
    );
  }

  return {
    sceneLighting,
    sceneTargetEv100: anchor.target,
    sceneRangeEv100: anchor.range,
    aperture,
    shutterSpeedSec,
    iso,
    fps,
    cameraEv100,
    exposureMismatchStops,
    exposureVerdict,
    shutterAngleDeg,
    shutterRule180Compliant,
    parsedFromPrompt: parsed.parsedAny,
    warnings,
    recommendedCameraSpec: buildRecommendedCameraSpec(sceneLighting, fps),
  };
}

export const SPLIT_DOMAIN_KOL_MICRO_GRAIN_VF = 'noise=c0s=3:c0f=t+u' as const;

export interface SplitDomainOpticalV2Spec {
  readonly schema: 'zai.split_domain_optical.v2';
  readonly kolAndBrollDomain: {
    readonly lutPreset: 'kol_cinema_rolloff';
    readonly lumaOnlyMicroGrainVf: typeof SPLIT_DOMAIN_KOL_MICRO_GRAIN_VF;
    readonly chromaGrainStrength: 0;
    readonly warmHighlightHalationShoulder: true;
  };
  readonly saasUiDomain: {
    readonly lutPreset: 'saas_ui_pbr_neutral';
    readonly uiDomainGrainStrength: 0;
    readonly brandHexMaxDeltaE: 1.5;
    readonly ambientBacklightHex: string;
    readonly brandMixRatio: number;
  };
}

function parseHexRgbTuple(
  rawHex: string,
  fallback: readonly [number, number, number],
): readonly [number, number, number] {
  const m = /^#?([0-9a-f]{6})$/i.exec(rawHex.trim());
  if (!m?.[1]) return fallback;
  const h = m[1];
  return [
    Number.parseInt(h.slice(0, 2), 16),
    Number.parseInt(h.slice(2, 4), 16),
    Number.parseInt(h.slice(4, 6), 16),
  ];
}

/**
 * Mixes `mixRatio` (default `12%`) of the SaaS brand hex into the dark studio base (`#0B1120`)
 * for Split-Domain Optical V2 ambient studio backlight matte behind floating 4K UI browser stages.
 */
export function deriveBrandAmbientBacklightHex(
  brandHex: string,
  studioBaseHex = '#0B1120',
  mixRatio = 0.12,
): string {
  const ratio = clamp(mixRatio, 0, 0.35);
  const [br, bg, bb] = parseHexRgbTuple(brandHex, [99, 102, 241]);
  const [sr, sg, sb] = parseHexRgbTuple(studioBaseHex, [11, 17, 32]);
  const r = Math.round(sr * (1 - ratio) + br * ratio);
  const g = Math.round(sg * (1 - ratio) + bg * ratio);
  const b = Math.round(sb * (1 - ratio) + bb * ratio);
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`.toUpperCase();
}

/**
 * Builds the Split-Domain Tech-Cinema Optical V2 specification:
 * - KOL A-roll & physical tech B-roll: `kol_cinema_rolloff` LUT + luma-only 35mm micro-grain
 *   (`noise=c0s=3:c0f=t+u`, 0 chroma noise) + warm highlight halation shoulder.
 * - Live SaaS UI: `saas_ui_pbr_neutral` LUT (`Delta-E <= 1.5`), strictly `0` grain, and `12%`
 *   Brand-Hex ambient studio backlight matte behind the browser stage.
 */
export function buildSplitDomainOpticalSpec(params?: {
  readonly brandHex?: string;
  readonly studioBaseHex?: string;
  readonly mixRatio?: number;
}): SplitDomainOpticalV2Spec {
  const mixRatio = clamp(params?.mixRatio ?? 0.12, 0, 0.35);
  const ambientBacklightHex = deriveBrandAmbientBacklightHex(
    params?.brandHex ?? '#6366F1',
    params?.studioBaseHex ?? '#0B1120',
    mixRatio,
  );
  return {
    schema: 'zai.split_domain_optical.v2',
    kolAndBrollDomain: {
      lutPreset: 'kol_cinema_rolloff',
      lumaOnlyMicroGrainVf: SPLIT_DOMAIN_KOL_MICRO_GRAIN_VF,
      chromaGrainStrength: 0,
      warmHighlightHalationShoulder: true,
    },
    saasUiDomain: {
      lutPreset: 'saas_ui_pbr_neutral',
      uiDomainGrainStrength: 0,
      brandHexMaxDeltaE: 1.5,
      ambientBacklightHex,
      brandMixRatio: mixRatio,
    },
  };
}
