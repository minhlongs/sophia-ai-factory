'use client';

/**
 * Clean-Room Hybrid 20/80 Screen Recorder, Canvas Compositor & WebCodecs MP4 Muxer.
 *
 * Captures SaaS UI via `getDisplayMedia` with normalized click logging, composites
 * spring-zoomed frames + circular PiP avatar + active karaoke captions onto Canvas2D,
 * and muxes encoded H.264 + AAC-LC tracks via `@/seed/video/pilot-mp4-muxer`.
 *
 * @module components/video-studio/hybrid-screen-recorder
 */

import type {
  CameraTransformFrame,
  SpringZoomClickEvent,
  WordCaptionTimestamp,
} from '@/seed/types/persona-profile';
import {
  muxAvc1AacMp4,
  type AacAudioSampleEntry,
  type Avc1SampleEntry,
} from '@/seed/video/pilot-mp4-muxer';
import { getActiveKaraokeWindow } from '@/tree/video/render/karaoke-caption-layout';

export interface StartScreenCaptureOptions {
  /** Optional element used to compute normalized click coordinates; defaults to viewport. */
  targetElement?: HTMLElement | null;
  /** Default zoom scale logged per click (default 1.65). */
  defaultScale?: number;
  /** Default zoom hold duration in ms logged per click (default 1200). */
  defaultHoldMs?: number;
  /** Desired capture frame rate (default 30). */
  frameRate?: number;
}

export interface ScreenCaptureSession {
  readonly stream: MediaStream;
  getClicks: () => SpringZoomClickEvent[];
  stop: () => void;
}

export interface HybridCanvasPalette {
  background: string;
  pipBorder: string;
  captionBackdrop: string;
  captionText: string;
  captionActiveText: string;
}

export interface RenderHybridFrameParams {
  source: CanvasImageSource;
  sourceWidth: number;
  sourceHeight: number;
  width: number;
  height: number;
  transform: CameraTransformFrame;
  pipAvatar?: CanvasImageSource | null;
  showPipAvatar?: boolean;
  pipPosition?: 'bottom-right' | 'bottom-left';
  pipDiameterRatio?: number;
  captions?: readonly WordCaptionTimestamp[];
  currentMs?: number;
  maxCaptionWords?: number;
  palette?: Partial<HybridCanvasPalette>;
  fontFamily?: string;
}

export interface HybridWebCodecsMuxInput {
  width: number;
  height: number;
  timescale?: number;
  spsNal: Uint8Array;
  ppsNal: Uint8Array;
  videoSamples: readonly Avc1SampleEntry[];
  audioSampleRate: number;
  audioChannelCount: number;
  audioSamples: readonly AacAudioSampleEntry[];
}

const DEFAULT_VIDEO_TIMESCALE = 90_000;

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(Math.max(value, min), max);
}

/**
 * Resolves canvas colors from design-system CSS variables with CSS system-color fallbacks.
 */
export function resolveHybridCanvasPalette(element?: Element | null): HybridCanvasPalette {
  const target =
    element ?? (typeof document !== 'undefined' ? document.documentElement : null);
  const styles =
    target && typeof globalThis.getComputedStyle === 'function'
      ? globalThis.getComputedStyle(target)
      : null;

  const readToken = (token: string, fallback: string): string => {
    const val = styles?.getPropertyValue(token).trim();
    return val || fallback;
  };

  return {
    background: readToken('--sophia-surface', 'Canvas'),
    pipBorder: readToken('--sophia-primary', 'Highlight'),
    captionBackdrop: readToken('--sophia-surface-elevated', 'Canvas'),
    captionText: readToken('--sophia-foreground', 'CanvasText'),
    captionActiveText: readToken('--sophia-accent', 'Highlight'),
  };
}

/**
 * Starts browser screen capture via `getDisplayMedia` and records normalized [0, 1]
 * click coordinates for clean-room spring-zoom playback.
 */
export async function startScreenCaptureWithClickLog(
  options: StartScreenCaptureOptions = {},
): Promise<ScreenCaptureSession> {
  if (
    typeof navigator === 'undefined' ||
    !navigator.mediaDevices ||
    typeof navigator.mediaDevices.getDisplayMedia !== 'function'
  ) {
    throw new Error('Browser does not support navigator.mediaDevices.getDisplayMedia');
  }

  const stream = await navigator.mediaDevices.getDisplayMedia({
    video: { frameRate: { ideal: options.frameRate ?? 30 } },
    audio: false,
  });

  const clicks: SpringZoomClickEvent[] = [];
  const startedAt = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const targetScale = clamp(options.defaultScale ?? 1.65, 1, 2.5);
  const holdMs = Math.max(0, options.defaultHoldMs ?? 1200);
  const listenerTarget: EventTarget | null =
    options.targetElement ?? (typeof globalThis.window !== 'undefined' ? globalThis.window : null);

  const onPointerDown = (event: Event): void => {
    const pointer = event as MouseEvent;
    if (typeof pointer.clientX !== 'number' || typeof pointer.clientY !== 'number') {
      return;
    }

    let normX = 0.5;
    let normY = 0.5;
    if (options.targetElement) {
      const rect = options.targetElement.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        normX = clamp((pointer.clientX - rect.left) / rect.width, 0, 1);
        normY = clamp((pointer.clientY - rect.top) / rect.height, 0, 1);
      }
    } else if (typeof globalThis.window !== 'undefined') {
      const vw = Math.max(1, globalThis.window.innerWidth);
      const vh = Math.max(1, globalThis.window.innerHeight);
      normX = clamp(pointer.clientX / vw, 0, 1);
      normY = clamp(pointer.clientY / vh, 0, 1);
    }

    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    clicks.push({
      timestampMs: Math.max(0, Math.round(now - startedAt)),
      x: Number(normX.toFixed(4)),
      y: Number(normY.toFixed(4)),
      targetScale,
      holdMs,
    });
  };

  listenerTarget?.addEventListener('pointerdown', onPointerDown);

  const stop = (): void => {
    listenerTarget?.removeEventListener('pointerdown', onPointerDown);
    for (const track of stream.getTracks()) {
      track.stop();
    }
  };

  return {
    stream,
    getClicks: () => [...clicks],
    stop,
  };
}

function drawPipAvatarOverlay(
  ctx: CanvasRenderingContext2D,
  params: {
    pipAvatar: CanvasImageSource;
    width: number;
    height: number;
    pipPosition: 'bottom-right' | 'bottom-left';
    pipDiameterRatio: number;
    borderColor: string;
  },
): void {
  const { pipAvatar, width, height, pipPosition, pipDiameterRatio, borderColor } = params;
  const diameter = Math.round(Math.min(width, height) * clamp(pipDiameterRatio, 0.12, 0.4));
  const radius = diameter / 2;
  const margin = Math.round(width * 0.05);
  const cx = pipPosition === 'bottom-left' ? margin + radius : width - margin - radius;
  const cy = height - margin - radius - Math.round(height * 0.08);

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.closePath();
  ctx.clip();
  ctx.drawImage(pipAvatar, cx - radius, cy - radius, diameter, diameter);
  ctx.restore();

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.lineWidth = Math.max(2, Math.round(diameter * 0.025));
  ctx.strokeStyle = borderColor;
  ctx.stroke();
  ctx.restore();
}

function drawKaraokeCaptionBar(
  ctx: CanvasRenderingContext2D,
  params: {
    captions: readonly WordCaptionTimestamp[];
    currentMs: number;
    maxCaptionWords: number;
    width: number;
    height: number;
    fontFamily: string;
    palette: HybridCanvasPalette;
  },
): void {
  const { captions, currentMs, maxCaptionWords, width, height, fontFamily, palette } = params;
  const activeWindow = getActiveKaraokeWindow(captions, currentMs, maxCaptionWords);
  if (activeWindow.words.length === 0) return;

  const fontSize = Math.max(18, Math.round(width * 0.05));
  ctx.font = `700 ${fontSize}px ${fontFamily}`;
  ctx.textBaseline = 'middle';

  const gap = Math.round(fontSize * 0.35);
  const widths = activeWindow.words.map((w) => ctx.measureText(w.word).width);
  const totalWidth =
    widths.reduce((sum, w) => sum + w, 0) + gap * Math.max(0, activeWindow.words.length - 1);
  const padX = Math.round(fontSize * 0.5);
  const padY = Math.round(fontSize * 0.35);
  const centerY = Math.round(height * 0.78);
  const boxX = Math.round((width - totalWidth) / 2) - padX;
  const boxY = centerY - Math.round(fontSize / 2) - padY;

  ctx.fillStyle = palette.captionBackdrop;
  ctx.fillRect(boxX, boxY, totalWidth + padX * 2, fontSize + padY * 2);

  let cursorX = Math.round((width - totalWidth) / 2);
  for (let i = 0; i < activeWindow.words.length; i += 1) {
    const entry = activeWindow.words[i]!;
    ctx.fillStyle =
      i === activeWindow.activeIndex ? palette.captionActiveText : palette.captionText;
    ctx.fillText(entry.word, cursorX, centerY);
    cursorX += widths[i]! + gap;
  }
}

/**
 * Renders a single Hybrid 20/80 frame: spring-zoomed SaaS UI canvas, optional
 * circular PiP avatar overlay, and active karaoke caption highlight.
 */
export function renderHybridFrameToCanvas(
  ctx: CanvasRenderingContext2D,
  params: RenderHybridFrameParams,
): void {
  const {
    source,
    sourceWidth,
    sourceHeight,
    width,
    height,
    transform,
    pipAvatar,
    showPipAvatar = false,
    pipPosition = 'bottom-right',
    pipDiameterRatio = 0.24,
    captions,
    currentMs,
    maxCaptionWords = 4,
    fontFamily = 'var(--font-sans), sans-serif',
  } = params;

  const palette: HybridCanvasPalette = { ...resolveHybridCanvasPalette(), ...params.palette };

  ctx.save();
  ctx.fillStyle = palette.background;
  ctx.fillRect(0, 0, width, height);

  if (sourceWidth > 0 && sourceHeight > 0) {
    const scale = clamp(transform.scale, 1, 2.5);
    const focusX = clamp(transform.focusX, 0, 1);
    const focusY = clamp(transform.focusY, 0, 1);

    const cropW = sourceWidth / scale;
    const cropH = sourceHeight / scale;
    const sx = clamp(focusX * sourceWidth - cropW / 2, 0, Math.max(0, sourceWidth - cropW));
    const sy = clamp(focusY * sourceHeight - cropH / 2, 0, Math.max(0, sourceHeight - cropH));

    ctx.drawImage(source, sx, sy, cropW, cropH, 0, 0, width, height);
  }

  if (showPipAvatar && pipAvatar) {
    drawPipAvatarOverlay(ctx, {
      pipAvatar,
      width,
      height,
      pipPosition,
      pipDiameterRatio,
      borderColor: palette.pipBorder,
    });
  }

  if (captions && captions.length > 0 && typeof currentMs === 'number') {
    drawKaraokeCaptionBar(ctx, {
      captions,
      currentMs,
      maxCaptionWords,
      width,
      height,
      fontFamily,
      palette,
    });
  }

  ctx.restore();
}

/**
 * Muxes WebCodecs-encoded H.264/AVC1 video chunks + AAC-LC audio samples into an
 * ISO BMFF MP4 buffer using the canonical `muxAvc1AacMp4` seed muxer.
 */
export function muxHybridWebCodecsMp4(params: HybridWebCodecsMuxInput): Uint8Array {
  if (params.width <= 0 || params.height <= 0) {
    throw new Error('muxHybridWebCodecsMp4 requires positive width and height');
  }
  if (params.spsNal.byteLength === 0 || params.ppsNal.byteLength === 0) {
    throw new Error('muxHybridWebCodecsMp4 requires non-empty SPS and PPS NAL units');
  }
  if (params.videoSamples.length === 0) {
    throw new Error('muxHybridWebCodecsMp4 requires at least one encoded video sample');
  }
  if (params.audioSamples.length === 0) {
    throw new Error('muxHybridWebCodecsMp4 requires at least one encoded AAC audio sample');
  }

  return muxAvc1AacMp4({
    width: params.width,
    height: params.height,
    timescale: params.timescale ?? DEFAULT_VIDEO_TIMESCALE,
    spsNal: params.spsNal,
    ppsNal: params.ppsNal,
    samples: params.videoSamples,
    audioSampleRate: params.audioSampleRate,
    audioChannelCount: params.audioChannelCount,
    audioSamples: params.audioSamples,
  });
}
