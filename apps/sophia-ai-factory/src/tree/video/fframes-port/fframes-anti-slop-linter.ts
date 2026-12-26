/**
 * FFrames Anti-Slop Design Linter
 *
 * Ported & adapted idiomatically to TypeScript from dmtrKovalenko/fframes v1.5.0 (MIT License).
 * Original project: https://github.com/dmtrKovalenko/fframes
 *
 * Layer: tree (pure TypeScript — zero Node child_process)
 * @module tree/video/fframes-port/fframes-anti-slop-linter
 */

export {
  compileAtomicSpokenSceneTimeline,
  evaluateFframesSpring,
  evaluateSpringEntrance,
  FFRAMES_SPRINGS,
  type AtomicSpokenSceneTimeline,
  type CompiledAtomicSpokenScene,
  type FframesSpringConfig,
  type FframesSpringEntranceOptions,
  type FframesSpringEntranceSample,
  type SpokenSceneClip,
} from './fframes-spring-and-timeline';

export type FframesAntiSlopCode =
  | 'BOTTOM_PROGRESS_BAR_SLOP'
  | 'ROBOTIC_SCENE_COUNTER_LABEL_SLOP'
  | 'EXCESSIVE_TEXT_DENSITY_SLOP'
  | 'READING_HOLD_TOO_SHORT'
  | 'ILLEGIBLE_FONT_SIZE'
  | 'LOW_WCAG_CONTRAST';

export interface FframesAntiSlopViolation {
  readonly sceneId: string;
  readonly code: FframesAntiSlopCode;
  readonly severity: 'error' | 'warning';
  readonly message: string;
}

export interface FframesSceneAuditInput {
  readonly sceneId: string;
  readonly durationSec: number;
  readonly headline?: string;
  readonly cornerLabel?: string;
  readonly bodyLines?: readonly string[];
  readonly hasBottomProgressBar?: boolean;
  readonly fontSizePx?: number;
  readonly foregroundHex?: string;
  readonly backgroundHex?: string;
}

export interface FframesAntiSlopAuditReport {
  readonly passed: boolean;
  readonly violations: readonly FframesAntiSlopViolation[];
  readonly summary: {
    readonly totalScenes: number;
    readonly errorCount: number;
    readonly warningCount: number;
  };
}

const ROBOTIC_COUNTER_PATTERNS: ReadonlyArray<{ readonly name: string; readonly regex: RegExp }> = [
  { name: 'chapter_counter', regex: /^\s*(?:CHAPTER|CH\.?)\s*#?\d+(?:\s*[:·/\-–—]\s*|\s+|$)/i },
  { name: 'scene_counter', regex: /^\s*(?:SCENE|PART|STEP|ACT|SLIDE)\s*#?\d+(?:\s*\/\s*\d+)?(?:\s*[:·/\-–—]\s*|\s+|$)/i },
  { name: 'numeric_separator_prefix', regex: /^\s*0?\d{1,2}\s*[·•|/—–\-:]\s*/ },
  { name: 'hash_prefix', regex: /^\s*#\d{1,2}\s+/ },
];

function countWords(text: string): number {
  const trimmed = text.trim();
  return trimmed ? trimmed.split(/\s+/).length : 0;
}

function parseHexRgb(hex: string): readonly [number, number, number] | null {
  const clean = hex.trim().replace(/^#/, '');
  const full = clean.length === 3 ? `${clean[0]}${clean[0]}${clean[1]}${clean[1]}${clean[2]}${clean[2]}` : clean;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) return null;
  return [
    parseInt(full.slice(0, 2), 16) / 255,
    parseInt(full.slice(2, 4), 16) / 255,
    parseInt(full.slice(4, 6), 16) / 255,
  ];
}

function relativeLuminance(rgb: readonly [number, number, number]): number {
  const linear = rgb.map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * linear[0]! + 0.7152 * linear[1]! + 0.0722 * linear[2]!;
}

export function computeWcagContrastRatio(foregroundHex: string, backgroundHex: string): number {
  const fg = parseHexRgb(foregroundHex);
  const bg = parseHexRgb(backgroundHex);
  if (!fg || !bg) return 1;
  const l1 = relativeLuminance(fg);
  const l2 = relativeLuminance(bg);
  return Math.round(((Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)) * 100) / 100;
}

export function computeMinReadingHoldSec(wordCount: number): number {
  return Math.round((Math.max(0, wordCount) / 3 + 1.0) * 100) / 100;
}

export function sanitizeSlopCornerLabel(label: string): {
  readonly cleaned: string;
  readonly wasSlop: boolean;
  readonly matchedPattern: string | null;
} {
  const trimmed = label.trim();
  for (const { name, regex } of ROBOTIC_COUNTER_PATTERNS) {
    if (regex.test(trimmed)) {
      const stripped = trimmed.replace(regex, '').trim();
      return {
        cleaned: stripped.split(/\s+/).filter(Boolean).slice(0, 6).join(' '),
        wasSlop: true,
        matchedPattern: name,
      };
    }
  }
  return { cleaned: trimmed, wasSlop: false, matchedPattern: null };
}

function auditSingleScene(
  scene: FframesSceneAuditInput,
  minFontPx: number,
  canvasWidth: number,
): FframesAntiSlopViolation[] {
  const out: FframesAntiSlopViolation[] = [];
  if (scene.hasBottomProgressBar) {
    out.push({
      sceneId: scene.sceneId,
      code: 'BOTTOM_PROGRESS_BAR_SLOP',
      severity: 'error',
      message: 'Bottom scene/video progress bars are banned; remove chrome clutter.',
    });
  }
  if (scene.cornerLabel) {
    const check = sanitizeSlopCornerLabel(scene.cornerLabel);
    if (check.wasSlop) {
      out.push({
        sceneId: scene.sceneId,
        code: 'ROBOTIC_SCENE_COUNTER_LABEL_SLOP',
        severity: 'error',
        message: `Robotic corner label "${scene.cornerLabel}" matched ${check.matchedPattern}; use a value-first headline <= 6 words.`,
      });
    }
  }
  const lines = scene.bodyLines ?? [];
  const headlineWords = scene.headline ? countWords(scene.headline) : 0;
  const totalWords = headlineWords + lines.reduce((sum, line) => sum + countWords(line), 0);
  if (lines.some((line) => countWords(line) > 8) || totalWords > 24 || headlineWords > 6) {
    out.push({
      sceneId: scene.sceneId,
      code: 'EXCESSIVE_TEXT_DENSITY_SLOP',
      severity: 'error',
      message: `Scene text exceeds density budget (headline=${headlineWords}/6 words, total=${totalWords}/24 words, maxLine=8 words).`,
    });
  }
  if (totalWords > 0 && scene.durationSec < computeMinReadingHoldSec(totalWords)) {
    out.push({
      sceneId: scene.sceneId,
      code: 'READING_HOLD_TOO_SHORT',
      severity: 'error',
      message: `Scene duration ${scene.durationSec}s is below minimum reading hold ${computeMinReadingHoldSec(totalWords)}s for ${totalWords} words.`,
    });
  }
  if (typeof scene.fontSizePx === 'number' && scene.fontSizePx < minFontPx) {
    out.push({
      sceneId: scene.sceneId,
      code: 'ILLEGIBLE_FONT_SIZE',
      severity: 'error',
      message: `Font size ${scene.fontSizePx}px is below ${minFontPx}px floor for ${canvasWidth}w canvas.`,
    });
  }
  if (scene.foregroundHex && scene.backgroundHex) {
    const ratio = computeWcagContrastRatio(scene.foregroundHex, scene.backgroundHex);
    if (ratio < 4.5) {
      out.push({
        sceneId: scene.sceneId,
        code: 'LOW_WCAG_CONTRAST',
        severity: 'error',
        message: `Contrast ratio ${ratio}:1 (${scene.foregroundHex} on ${scene.backgroundHex}) is below WCAG AA 4.5:1.`,
      });
    }
  }
  return out;
}

export function auditFframesAntiSlopScenePlan(
  scenes: readonly FframesSceneAuditInput[],
  canvasWidth: number,
): FframesAntiSlopAuditReport {
  const minFontPx = canvasWidth >= 2160 ? 56 : 28;
  const violations = scenes.flatMap((scene) => auditSingleScene(scene, minFontPx, canvasWidth));
  const errorCount = violations.filter((v) => v.severity === 'error').length;
  return {
    passed: errorCount === 0,
    violations,
    summary: { totalScenes: scenes.length, errorCount, warningCount: violations.length - errorCount },
  };
}
