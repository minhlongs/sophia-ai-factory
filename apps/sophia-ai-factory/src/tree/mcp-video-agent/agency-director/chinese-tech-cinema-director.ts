/**
 * Wave 126 — Chinese Industrial Tech-Cinema Director × SaaS DNA Engine (`tree` layer)
 *
 * Clean-room commercial-safe TypeScript implementation with explicit attribution:
 * - `HKUDS/ViMax` (MIT License): Dependency-aware multi-candidate keyframe/crop DOP scorer
 *   (`K=3`) and single-stem partial re-shoot (`局部重拍`) planning.
 * - `memoryoffish/film-director-skill-plugin` (MIT License): 8-verb Cinema Cut IR (`切镜`),
 *   foveal centroid match-cut alignment (`delta <= 0.18`), and 4-stem cinema soundstage separation.
 * - `GuanYixuan/pyJianYingDraft` (Apache-2.0 License): Jianying/CapCut Cubic-Bezier Montage
 *   Velocity Curve (`曲线变速`: `2.15x` travel -> `0.94x` Bullet-Time ROI dwell) & Keynote Depth
 *   `Hero Metric Slam` spring scale (`1.16x -> 1.00x`).
 *
 * License Firewall: ZERO Tencent-Hunyuan code/weights, ZERO bundled CC BY-NC-4.0 MMAudio weights,
 * ZERO AGPL-3.0 code, ZERO external npm dependencies beyond `zod`.
 *
 * Layer: tree (imports `zod` only; zero `forest`/`land` imports)
 * @module tree/mcp-video-agent/agency-director/chinese-tech-cinema-director
 */

import { z } from 'zod';

export const CHINESE_TECH_CINEMA_SCHEMA_VERSION = 'zai.chinese_tech_cinema.v1' as const;

export const CHINESE_TECH_CINEMA_TRANSITION_VERBS = [
  'hard_backbeat_cut',
  'push_through_zoom',
  'directional_mask_wipe',
  'j_cut_audio_prelap',
  'centroid_match_cut',
  'flf2v_screen_portal_push',
  'jianying_velocity_whip',
  'glass_card_occlusion_wipe',
  'anamorphic_specular_flash',
  'liubai_silence_drop_cut',
  'l_cut_visual_prelap',
] as const;

export const ChineseTechCinemaTransitionVerbSchema = z.enum(CHINESE_TECH_CINEMA_TRANSITION_VERBS);
export type ChineseTechCinemaTransitionVerb = z.infer<typeof ChineseTechCinemaTransitionVerbSchema>;

export const DEFAULT_MATCH_CUT_MAX_DELTA = 0.18;
export const LIUBAI_PRE_RISER_DURATION_SEC = 0.42;
export const LIUBAI_SILENCE_DROP_DURATION_SEC = 0.28;
export const LIUBAI_SILENCE_DROP_PRE_LEAD_SEC = 0.04;
export const LIUBAI_SILENCE_FLOOR_DB = -54;
export const KEYNOTE_SLAM_START_SCALE = 1.16;
export const KEYNOTE_SLAM_FRAMES = 6;

export interface NormalizedFocalPoint {
  readonly x: number;
  readonly y: number;
  readonly label?: string;
}

export interface CentroidMatchCutAlignmentResult {
  readonly aligned: boolean;
  readonly verb: 'centroid_match_cut';
  readonly exitFocal: NormalizedFocalPoint;
  readonly incomingFocal: NormalizedFocalPoint;
  readonly delta: number;
  readonly maxDelta: number;
  readonly matchedLandmarkIndex: number | null;
  readonly synthesizedCropAnchor: boolean;
}

export interface SciFiSlopLintResult {
  readonly originalPrompt: string;
  readonly cleanedPrompt: string;
  readonly strippedSlopTokens: readonly string[];
  readonly wasRewritten: boolean;
  readonly unstrippedSciFiSlopCount: number;
}

export interface CinemaDopCandidate {
  readonly candidateId: string;
  readonly eyeLineVectorScore: number;
  readonly negativeSpaceCalloutScore: number;
  readonly colorTempContinuityScore: number;
  readonly focalSharpnessScore: number;
  readonly assetUrl?: string;
}

export interface ScoredCinemaDopCandidate extends CinemaDopCandidate {
  readonly compositeScore: number;
}

export interface ViMaxCandidateSelectionResult {
  readonly winner: ScoredCinemaDopCandidate;
  readonly winnerIndex: number;
  readonly ranked: readonly ScoredCinemaDopCandidate[];
  readonly candidateCount: number;
  readonly rejectedCount: number;
}

export type JianyingVelocityCurvePreset = 'montage_snap' | 'bullet_time_roi' | 'linear_neutral';

export interface LiubaiSilenceDropWindow {
  readonly heroMetricSec: number;
  readonly preRiserStartSec: number;
  readonly preRiserEndSec: number;
  readonly dropStartSec: number;
  readonly dropEndSec: number;
  readonly preRiserDurationSec: number;
  readonly silenceDropDurationSec: number;
  readonly floorDb: number;
}

export interface CinemaFourStemSoundstageSpec {
  readonly dialogueStem: 'sm7b_broadcast_voice';
  readonly bgmStem: 'studio_118bpm_ducked_with_liubai';
  readonly foleyStem: 'fal_mmaudio_v2_or_procedural';
  readonly sfxAccentStem: 'event_locked_pre_riser_and_pop';
}

export const DEFAULT_CINEMA_FOUR_STEM_SOUNDSTAGE: CinemaFourStemSoundstageSpec = {
  dialogueStem: 'sm7b_broadcast_voice',
  bgmStem: 'studio_118bpm_ducked_with_liubai',
  foleyStem: 'fal_mmaudio_v2_or_procedural',
  sfxAccentStem: 'event_locked_pre_riser_and_pop',
};

const SCIFI_SLOP_RULES: ReadonlyArray<{
  readonly token: string;
  readonly pattern: RegExp;
  readonly replacement: string;
}> = [
  {
    token: 'floating hologram',
    pattern: /\bfloating\s+hologram(?:s|ic)?\b/gi,
    replacement: 'crisp calibrated 4K matte display on brushed anodized aluminum stand',
  },
  {
    token: 'glowing brain',
    pattern: /\bglowing\s+(?:ai\s+)?brain(?:s)?\b/gi,
    replacement: 'macro anodized aluminum workstation hardware in 5400K key light',
  },
  {
    token: 'matrix code',
    pattern: /\bmatrix\s+(?:falling\s+)?code\b/gi,
    replacement: 'clean optical glass prism reflections over a matte dark studio desk',
  },
  {
    token: 'cyberpunk grid',
    pattern: /\bcyberpunk\s+(?:neon\s+)?grid(?:s)?\b/gi,
    replacement: 'architectural brushed aluminum studio desk with soft 5400K daylight rim light',
  },
  {
    token: 'sci-fi hud',
    pattern: /\bsci[- ]?fi\s+hud(?:s)?\b/gi,
    replacement: 'tactile mechanical keyboard and calibrated studio monitor edge',
  },
  {
    token: 'holographic interface',
    pattern: /\bholographic\s+(?:ui|interface|dashboard|screen)s?\b/gi,
    replacement: 'anti-glare glass monitor bezel reflecting subtle neutral studio light',
  },
  {
    token: 'neon cyberpunk',
    pattern: /\bneon\s+cyberpunk\b/gi,
    replacement: 'editorial 5400K daylight minimalist hardware studio',
  },
];

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

function round4(value: number): number {
  return Math.round(value * 10_000) / 10_000;
}

/**
 * Computes normalized Euclidean foveal distance between two focal centroids in `[0, 1]^2`.
 */
export function computeCentroidMatchCutDelta(
  a: NormalizedFocalPoint,
  b: NormalizedFocalPoint,
): number {
  const ax = clamp(a.x, 0, 1);
  const ay = clamp(a.y, 0, 1);
  const bx = clamp(b.x, 0, 1);
  const by = clamp(b.y, 0, 1);
  return round4(Math.hypot(ax - bx, ay - by));
}

/**
 * Aligns an incoming SaaS UI shot's opening focal anchor within `maxDelta` (default `0.18`)
 * of the outgoing KOL/B-roll exit focal centroid to prevent foveal jump whiplash.
 */
export function alignIncomingShotToMatchCutCentroid(
  exitFocal: NormalizedFocalPoint,
  candidateLandmarks: readonly NormalizedFocalPoint[],
  maxDelta = DEFAULT_MATCH_CUT_MAX_DELTA,
): CentroidMatchCutAlignmentResult {
  const safeExit: NormalizedFocalPoint = {
    x: round4(clamp(exitFocal.x, 0, 1)),
    y: round4(clamp(exitFocal.y, 0, 1)),
    ...(exitFocal.label ? { label: exitFocal.label } : {}),
  };
  const safeMaxDelta = clamp(maxDelta, 0.02, 0.5);

  let bestIdx: number | null = null;
  let bestDelta = Number.POSITIVE_INFINITY;
  let bestPoint: NormalizedFocalPoint | null = null;

  for (let i = 0; i < candidateLandmarks.length; i += 1) {
    const lm = candidateLandmarks[i];
    if (!lm) continue;
    const normalizedLm: NormalizedFocalPoint = {
      x: round4(clamp(lm.x, 0, 1)),
      y: round4(clamp(lm.y, 0, 1)),
      ...(lm.label ? { label: lm.label } : {}),
    };
    const d = computeCentroidMatchCutDelta(safeExit, normalizedLm);
    if (d < bestDelta) {
      bestDelta = d;
      bestIdx = i;
      bestPoint = normalizedLm;
    }
  }

  if (bestPoint && bestDelta <= safeMaxDelta) {
    return {
      aligned: true,
      verb: 'centroid_match_cut',
      exitFocal: safeExit,
      incomingFocal: bestPoint,
      delta: bestDelta,
      maxDelta: safeMaxDelta,
      matchedLandmarkIndex: bestIdx,
      synthesizedCropAnchor: false,
    };
  }

  // Pull the closest landmark (or exit point itself) onto the maxDelta boundary so foveal jump <= maxDelta
  if (bestPoint && bestDelta > 0) {
    const pullRatio = (safeMaxDelta * 0.92) / bestDelta;
    const pulled: NormalizedFocalPoint = {
      x: round4(clamp(safeExit.x + (bestPoint.x - safeExit.x) * pullRatio, 0.08, 0.92)),
      y: round4(clamp(safeExit.y + (bestPoint.y - safeExit.y) * pullRatio, 0.08, 0.92)),
      ...(bestPoint.label ? { label: bestPoint.label } : {}),
    };
    const finalDelta = computeCentroidMatchCutDelta(safeExit, pulled);
    return {
      aligned: finalDelta <= safeMaxDelta,
      verb: 'centroid_match_cut',
      exitFocal: safeExit,
      incomingFocal: pulled,
      delta: finalDelta,
      maxDelta: safeMaxDelta,
      matchedLandmarkIndex: bestIdx,
      synthesizedCropAnchor: true,
    };
  }

  return {
    aligned: true,
    verb: 'centroid_match_cut',
    exitFocal: safeExit,
    incomingFocal: { x: safeExit.x, y: safeExit.y, label: 'centroid_locked_crop' },
    delta: 0,
    maxDelta: safeMaxDelta,
    matchedLandmarkIndex: null,
    synthesizedCropAnchor: true,
  };
}

/**
 * Strips generic AI sci-fi slop tokens (`floating hologram`, `glowing brain`, `matrix code`,
 * `cyberpunk grid`, `sci-fi hud`) and rewrites prompts into tactile `MediaStorm`-style
 * physical tech cinema imagery.
 */
export function lintPhysicalTechCinemaBrollPrompt(rawPrompt: string): SciFiSlopLintResult {
  const originalPrompt = String(rawPrompt ?? '').trim();
  let cleaned = originalPrompt;
  const strippedSlopTokens: string[] = [];

  for (const rule of SCIFI_SLOP_RULES) {
    rule.pattern.lastIndex = 0;
    if (rule.pattern.test(cleaned)) {
      rule.pattern.lastIndex = 0;
      strippedSlopTokens.push(rule.token);
      cleaned = cleaned.replace(rule.pattern, rule.replacement);
    }
  }

  cleaned = cleaned.replace(/\s+/g, ' ').trim();
  if (strippedSlopTokens.length > 0 && !/no\s+hologram/i.test(cleaned)) {
    cleaned = `${cleaned}, tactile physical tech hardware in 5400K daylight, strictly NO floating holograms, NO sci-fi HUDs, NO glowing brains`;
  }

  let unstrippedSciFiSlopCount = 0;
  const positiveText = cleaned.replace(/strictly\s+no\s+[^.;]+/gi, '');
  for (const rule of SCIFI_SLOP_RULES) {
    rule.pattern.lastIndex = 0;
    if (rule.pattern.test(positiveText)) {
      unstrippedSciFiSlopCount += 1;
    }
  }

  return {
    originalPrompt,
    cleanedPrompt: cleaned,
    strippedSlopTokens,
    wasRewritten: strippedSlopTokens.length > 0,
    unstrippedSciFiSlopCount,
  };
}

/**
 * Clean-room MIT port of `HKUDS/ViMax` K=3 deterministic DOP candidate scorer.
 * Scores candidates across eye-line vector, negative space for callouts, color temperature
 * continuity, and focal sharpness, returning the deterministic winner.
 */
export function selectWinningCinemaCandidate(
  candidates: readonly CinemaDopCandidate[],
): ViMaxCandidateSelectionResult {
  if (candidates.length === 0) {
    throw new Error('VIMAX_CANDIDATES_EMPTY: at least 1 DOP candidate is required.');
  }

  const scored = candidates.map((c, idx) => {
    const eye = clamp(c.eyeLineVectorScore, 0, 1);
    const space = clamp(c.negativeSpaceCalloutScore, 0, 1);
    const temp = clamp(c.colorTempContinuityScore, 0, 1);
    const sharp = clamp(c.focalSharpnessScore, 0, 1);
    const compositeScore = round4(eye * 0.3 + space * 0.25 + temp * 0.2 + sharp * 0.25);
    return {
      idx,
      scoredCandidate: {
        ...c,
        eyeLineVectorScore: eye,
        negativeSpaceCalloutScore: space,
        colorTempContinuityScore: temp,
        focalSharpnessScore: sharp,
        compositeScore,
      },
    };
  });

  scored.sort(
    (a, b) => b.scoredCandidate.compositeScore - a.scoredCandidate.compositeScore || a.idx - b.idx,
  );

  const best = scored[0]!;
  return {
    winner: best.scoredCandidate,
    winnerIndex: best.idx,
    ranked: scored.map((s) => s.scoredCandidate),
    candidateCount: candidates.length,
    rejectedCount: Math.max(0, candidates.length - 1),
  };
}

function cubicBezier1d(t: number, p0: number, p1: number, p2: number, p3: number): number {
  const u = 1 - t;
  return u * u * u * p0 + 3 * u * u * t * p1 + 3 * u * t * t * p2 + t * t * t * p3;
}

/**
 * Clean-room Apache-2.0 port of Jianying/CapCut Cubic-Bezier Montage Velocity Curve (`曲线变速`).
 * - `'montage_snap'`: accelerates cleanly to `2.15x` peak travel speed during cursor/scroll traversal,
 *   then decelerates along a cubic Bezier shoulder into `0.94x` Bullet-Time ROI dwell.
 * - `'bullet_time_roi'`: `1.95x` entry -> `0.90x` deep ROI proof dwell.
 * - `'linear_neutral'`: constant `1.00x`.
 */
export function evaluateJianyingVelocityCurve(
  t01: number,
  preset: JianyingVelocityCurvePreset = 'montage_snap',
): number {
  const t = clamp(t01, 0, 1);
  if (preset === 'linear_neutral') return 1.0;

  const peakSpeed = preset === 'bullet_time_roi' ? 1.95 : 2.15;
  const dwellSpeed = preset === 'bullet_time_roi' ? 0.9 : 0.94;

  if (t < 0.16) {
    const u = t / 0.16;
    return round4(cubicBezier1d(u, 1.0, 1.15, peakSpeed * 0.96, peakSpeed));
  }
  if (t < 0.42) {
    const u = (t - 0.16) / 0.26;
    return round4(cubicBezier1d(u, peakSpeed, peakSpeed * 1.01, peakSpeed * 0.98, peakSpeed * 0.94));
  }
  if (t < 0.72) {
    const u = (t - 0.42) / 0.3;
    return round4(cubicBezier1d(u, peakSpeed * 0.94, 1.45, dwellSpeed * 1.04, dwellSpeed));
  }
  const u = (t - 0.72) / 0.28;
  return round4(cubicBezier1d(u, dwellSpeed, dwellSpeed, dwellSpeed, dwellSpeed));
}

/**
 * Integrates `evaluateJianyingVelocityCurve` over `[0, 1]` and normalizes so progress
 * stays strictly monotonic (`0 -> 1`) while preserving exact segment frame count.
 */
export function warpProgressWithJianyingVelocityCurve(
  t01: number,
  preset: JianyingVelocityCurvePreset = 'montage_snap',
  samples = 32,
): number {
  const t = clamp(t01, 0, 1);
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  if (preset === 'linear_neutral') return t;

  const n = Math.max(8, Math.round(samples));
  let totalArea = 0;
  let partialArea = 0;
  const dt = 1 / n;
  for (let i = 0; i < n; i += 1) {
    const x0 = i * dt;
    const x1 = (i + 1) * dt;
    const mid = (x0 + x1) * 0.5;
    const v = evaluateJianyingVelocityCurve(mid, preset);
    const slice = v * dt;
    totalArea += slice;
    if (x1 <= t) {
      partialArea += slice;
    } else if (x0 < t) {
      partialArea += v * (t - x0);
    }
  }
  return totalArea > 0 ? round4(clamp(partialArea / totalArea, 0, 1)) : t;
}

/**
 * Plans `0.42s` airy pre-riser + `0.28s` `-54 dB` `留白` (Acoustic Silence-Drop) windows
 * anchored around each hero metric reveal timestamp (`[t_hero - 0.04s, t_hero + 0.24s]`).
 */
export function planLiubaiSilenceDropWindows(
  heroMetricTimestampsSec: readonly number[],
  totalDurationSec: number,
): readonly LiubaiSilenceDropWindow[] {
  const safeTotal = Math.max(0.5, Number.isFinite(totalDurationSec) ? totalDurationSec : 0.5);
  const sorted = [...heroMetricTimestampsSec]
    .filter((t) => Number.isFinite(t) && t >= 0.48 && t <= safeTotal - 0.26)
    .sort((a, b) => a - b);

  const windows: LiubaiSilenceDropWindow[] = [];
  for (const heroSec of sorted) {
    const dropStartSec = round4(Math.max(0, heroSec - LIUBAI_SILENCE_DROP_PRE_LEAD_SEC));
    const dropEndSec = round4(Math.min(safeTotal, dropStartSec + LIUBAI_SILENCE_DROP_DURATION_SEC));
    const preRiserEndSec = dropStartSec;
    const preRiserStartSec = round4(Math.max(0, preRiserEndSec - LIUBAI_PRE_RISER_DURATION_SEC));

    const prev = windows[windows.length - 1];
    if (prev && preRiserStartSec < prev.dropEndSec + 0.2) {
      continue;
    }
    windows.push({
      heroMetricSec: round4(heroSec),
      preRiserStartSec,
      preRiserEndSec,
      dropStartSec,
      dropEndSec,
      preRiserDurationSec: round4(preRiserEndSec - preRiserStartSec),
      silenceDropDurationSec: round4(dropEndSec - dropStartSec),
      floorDb: LIUBAI_SILENCE_FLOOR_DB,
    });
  }
  return windows;
}

/**
 * Keynote Depth `Hero Metric Slam` spring scale (`1.16x -> 1.00x` over 6 frames).
 */
export function evaluateKeynoteHeroMetricSlamScale(
  frameOffset: number,
  totalFrames = KEYNOTE_SLAM_FRAMES,
): number {
  const safeTotal = Math.max(1, Math.round(totalFrames));
  const f = clamp(frameOffset, 0, safeTotal);
  if (f >= safeTotal) return 1.0;
  const u = f / safeTotal;
  const springEase = 1 - Math.pow(1 - u, 3);
  return round4(KEYNOTE_SLAM_START_SCALE - (KEYNOTE_SLAM_START_SCALE - 1.0) * springEase);
}
