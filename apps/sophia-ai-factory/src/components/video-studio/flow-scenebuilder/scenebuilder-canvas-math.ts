/**
 * Sophia Flow SceneBuilder — Pure Canvas Math, Spring Zoom & Safe-Zone Word Wrapping.
 *
 * Isolates damped-spring focal camera math, `measureText`-based 840px safe-zone
 * karaoke wrapping (0% horizontal clipping), and semantic token palette resolution.
 *
 * @module components/video-studio/flow-scenebuilder/scenebuilder-canvas-math
 */

import { type HybridCanvasPalette } from '@/components/video-studio/hybrid-screen-recorder';
import {
  DEFAULT_SCENEBUILDER_DEMO_PLAYBACK_RATE,
  type KolCompositeMode,
  type KolDemoLayoutPreference,
  type SceneBuilderBeat,
  type SceneBuilderCaptionWord,
  type SceneBuilderFocalClick,
  type SceneBuilderProject,
} from './scenebuilder-types';

export const KARAOKE_SAFE_MAX_WIDTH = 840;
export const KARAOKE_SAFE_LEFT_X = 120;
export const TIKTOK_BOTTOM_SAFE_FLOOR = 340;

export interface SpringCameraState {
  readonly scale: number;
  readonly focusX: number;
  readonly focusY: number;
  readonly activeClick: SceneBuilderFocalClick | null;
  readonly pulseProgress: number;
}

export interface WrappedKaraokeLine {
  readonly words: readonly SceneBuilderCaptionWord[];
  readonly wordIndices: readonly number[];
  readonly totalWidth: number;
}

export interface SceneBuilderCanvasPalette extends HybridCanvasPalette {
  readonly surfaceElevated: string;
  readonly borderSubtle: string;
  readonly mutedText: string;
  readonly accentFill: string;
  readonly toastFill: string;
}

const EMPTY_FALLBACK_BEAT: SceneBuilderBeat = {
  id: 'fallback-beat',
  index: 1,
  startMs: 0,
  endMs: 1000,
  phase: 'hook',
  kolMode: 'fullscreen_cutback',
  stepTitle: 'Sophia Flow',
  screenCaption: '',
  scriptLine: '',
};

export function clampNum(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(Math.max(value, min), max);
}

function dampedSpringProgress(t: number): number {
  const clamped = clampNum(t, 0, 1);
  return 1 - Math.exp(-7 * clamped) * Math.cos(Math.PI * 0.5 * clamped);
}

export function computeSpringCameraState(
  clicks: readonly SceneBuilderFocalClick[],
  currentMs: number,
): SpringCameraState {
  const safeMs = Number.isFinite(currentMs) ? Math.max(0, currentMs) : 0;
  const rampInMs = 420;
  const rampOutMs = 480;

  let activeClick: SceneBuilderFocalClick | null = null;
  let weight = 0;
  let pulseProgress = 0;

  for (const click of clicks) {
    const start = click.timestampMs;
    const holdEnd = start + Math.max(300, click.holdMs);
    const totalEnd = holdEnd + rampOutMs;
    if (safeMs >= start && safeMs <= totalEnd) {
      activeClick = click;
      const elapsed = safeMs - start;
      pulseProgress = clampNum(elapsed / 650, 0, 1);
      if (elapsed <= rampInMs) {
        weight = dampedSpringProgress(elapsed / rampInMs);
      } else if (safeMs <= holdEnd) {
        weight = 1;
      } else {
        weight = 1 - dampedSpringProgress((safeMs - holdEnd) / rampOutMs);
      }
      break;
    }
  }

  if (!activeClick || weight <= 0.001) {
    return { scale: 1, focusX: 0.5, focusY: 0.5, activeClick: null, pulseProgress: 0 };
  }

  const targetScale = clampNum(activeClick.targetScale, 1, 2.2);
  return {
    scale: Number((1 + (targetScale - 1) * weight).toFixed(4)),
    focusX: Number((0.5 + (clampNum(activeClick.x, 0.1, 0.9) - 0.5) * weight).toFixed(4)),
    focusY: Number((0.5 + (clampNum(activeClick.y, 0.1, 0.9) - 0.5) * weight).toFixed(4)),
    activeClick,
    pulseProgress,
  };
}

export function resolveActiveBeat(
  project: SceneBuilderProject,
  currentMs: number,
): SceneBuilderBeat {
  if (project.beats.length === 0) return EMPTY_FALLBACK_BEAT;
  const safeMs = clampNum(currentMs, 0, project.durationMs);
  for (const beat of project.beats) {
    if (safeMs >= beat.startMs && safeMs < beat.endMs) return beat;
  }
  return project.beats[project.beats.length - 1] ?? EMPTY_FALLBACK_BEAT;
}

export function resolveEffectiveKolMode(
  beat: SceneBuilderBeat,
  layoutPreference: KolDemoLayoutPreference,
): KolCompositeMode {
  if (beat.phase === 'hook' || beat.phase === 'cta_toast') return 'fullscreen_cutback';
  return layoutPreference;
}

export function computeAcceleratedVideoTimeSec(
  timeMs: number,
  videoDurationSec: number,
  demoPlaybackRate: number = DEFAULT_SCENEBUILDER_DEMO_PLAYBACK_RATE,
): number {
  if (!Number.isFinite(videoDurationSec) || videoDurationSec <= 0) return 0;
  const safeMs = Number.isFinite(timeMs) ? Math.max(0, timeMs) : 0;
  const safeRate = Number.isFinite(demoPlaybackRate)
    ? clampNum(demoPlaybackRate, 0.5, 2.5)
    : DEFAULT_SCENEBUILDER_DEMO_PLAYBACK_RATE;
  return ((safeMs / 1000) * safeRate) % videoDurationSec;
}

export function wrapKaraokeWordsToSafeWidth(
  words: readonly SceneBuilderCaptionWord[],
  measureWidth: (text: string) => number,
  maxWidth = KARAOKE_SAFE_MAX_WIDTH,
  wordGap = 18,
): WrappedKaraokeLine[] {
  if (words.length === 0) return [];
  const safeMax = Math.max(120, maxWidth);
  const lines: WrappedKaraokeLine[] = [];

  let currentWords: SceneBuilderCaptionWord[] = [];
  let currentIndices: number[] = [];
  let currentWidth = 0;

  for (let i = 0; i < words.length; i += 1) {
    const entry = words[i]!;
    const measured = Math.min(safeMax, Math.max(1, measureWidth(entry.word)));
    const projected = currentWords.length === 0 ? measured : currentWidth + wordGap + measured;

    if (currentWords.length > 0 && projected > safeMax) {
      lines.push({ words: currentWords, wordIndices: currentIndices, totalWidth: currentWidth });
      currentWords = [entry];
      currentIndices = [i];
      currentWidth = measured;
    } else {
      currentWords.push(entry);
      currentIndices.push(i);
      currentWidth = projected;
    }
  }

  if (currentWords.length > 0) {
    lines.push({ words: currentWords, wordIndices: currentIndices, totalWidth: currentWidth });
  }
  return lines;
}

/**
 * Resolves Canvas2D colors from canonical `globals.css` semantic variables with
 * DS-MKT-01 Cinema Dark Room (default) / Executive Studio Ivory fallbacks.
 */
export function resolveScenePalette(element?: Element | null): SceneBuilderCanvasPalette {
  const docEl = typeof document !== 'undefined' ? document.documentElement : null;
  const target = element ?? docEl;
  const styles =
    target && typeof globalThis.getComputedStyle === 'function'
      ? globalThis.getComputedStyle(target)
      : null;
  const isLight = docEl ? !docEl.classList.contains('dark') && docEl.dataset.theme === 'light' : false;

  const readToken = (names: readonly string[], darkFallback: string, lightFallback: string): string => {
    for (const name of names) {
      const value = styles?.getPropertyValue(name).trim();
      if (value) return value;
    }
    return isLight ? lightFallback : darkFallback;
  };

  return {
    background: readToken(['--background', '--surface'], '#090A10', '#F8F9FC'),
    surfaceElevated: readToken(['--card', '--surface-container'], '#121319', '#FFFFFF'),
    borderSubtle: readToken(['--border'], '#272936', '#E2E8F0'),
    pipBorder: readToken(['--primary'], '#6366F1', '#4338CA'),
    captionBackdrop: readToken(['--card', '--surface-container-high'], '#1A1B22', '#ECEFF6'),
    captionText: readToken(['--foreground'], '#F8FAFC', '#0B0F19'),
    captionActiveText: readToken(['--accent'], '#F59E0B', '#B45309'),
    mutedText: readToken(['--muted-foreground'], '#94A3B8', '#475569'),
    accentFill: readToken(['--primary'], '#6366F1', '#4338CA'),
    toastFill: readToken(['--accent'], '#F59E0B', '#B45309'),
  };
}
