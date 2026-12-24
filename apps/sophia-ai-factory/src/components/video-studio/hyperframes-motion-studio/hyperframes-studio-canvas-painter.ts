/**
 * Sophia HyperFrames Motion Studio — Deterministic Vector Canvas2D Frame Painter.
 *
 * Delegates all 6 commercial SaaS motion blocks, seam transitions, and exact 6-decimal
 * truncated frame timing to the Apache-2.0 `@/seed/video/hyperframes-blocks` engine,
 * then overlays DS-MKT-01 studio HUD chrome (theme-aware tokens, vanity coupon badge,
 * and GEC Lab frame-cut markers) so `.tsx` files stay 100% hex-free.
 *
 * @module components/video-studio/hyperframes-motion-studio/hyperframes-studio-canvas-painter
 */

import {
  frameToTruncatedSeconds,
  paintHyperFramesMotionBlock,
  type HyperFramesBlockSpec,
  type HyperFramesCanvas2DLike,
  type HyperFramesPaintedTelemetry,
} from '@/seed/video/hyperframes-blocks';
import {
  getHyperFramesPresetById,
  resolveHyperFramesDimensions,
  type HyperFramesFrameCutMarker,
  type HyperFramesStudioConfig,
  type HyperFramesStudioPreset,
} from './hyperframes-studio-presets';

export type HyperFramesCanvas2DContext =
  | CanvasRenderingContext2D
  | OffscreenCanvasRenderingContext2D;

export const HYPERFRAMES_UI_FONT = '"Google Sans Flex", system-ui, -apple-system, sans-serif';
export const HYPERFRAMES_MONO_FONT = '"JetBrains Mono", ui-monospace, SFMono-Regular, monospace';
export const VIETNAMESE_LINE_HEIGHT_RATIO = 1.42;

export interface HyperFramesStudioPalette {
  readonly background: string;
  readonly surfaceElevated: string;
  readonly surfaceMuted: string;
  readonly borderSubtle: string;
  readonly foreground: string;
  readonly mutedForeground: string;
  readonly primary: string;
  readonly primaryForeground: string;
  readonly accent: string;
  readonly destructive: string;
}

export interface PaintHyperFramesOptions {
  readonly palette?: HyperFramesStudioPalette;
  readonly width?: number;
  readonly height?: number;
}

/**
 * Resolves Canvas2D colors from canonical `globals.css` semantic variables with
 * DS-MKT-01 Cinema Dark Room (default) / Executive Studio Ivory fallbacks.
 */
export function resolveHyperFramesStudioPalette(
  element?: Element | null,
): HyperFramesStudioPalette {
  const docEl = typeof document !== 'undefined' ? document.documentElement : null;
  const target = element ?? docEl;
  const styles =
    target && typeof globalThis.getComputedStyle === 'function'
      ? globalThis.getComputedStyle(target)
      : null;
  const isLight = docEl
    ? !docEl.classList.contains('dark') && docEl.dataset.theme === 'light'
    : false;

  const readToken = (
    names: readonly string[],
    darkFallback: string,
    lightFallback: string,
  ): string => {
    for (const name of names) {
      const value = styles?.getPropertyValue(name).trim();
      if (value) return value;
    }
    return isLight ? lightFallback : darkFallback;
  };

  return {
    background: readToken(['--background', '--surface'], '#090A10', '#F8F9FC'),
    surfaceElevated: readToken(['--card', '--surface-container'], '#121319', '#FFFFFF'),
    surfaceMuted: readToken(['--muted', '--surface-container-high'], '#1A1B22', '#ECEFF6'),
    borderSubtle: readToken(['--border'], '#272936', '#E2E8F0'),
    foreground: readToken(['--foreground'], '#F8FAFC', '#0B0F19'),
    mutedForeground: readToken(['--muted-foreground'], '#94A3B8', '#475569'),
    primary: readToken(['--primary'], '#6366F1', '#4338CA'),
    primaryForeground: readToken(['--primary-foreground', '--on-primary'], '#FFFFFF', '#FFFFFF'),
    accent: readToken(['--accent'], '#F59E0B', '#B45309'),
    destructive: readToken(['--destructive'], '#EF4444', '#DC2626'),
  };
}

function traceRoundedRect(
  ctx: HyperFramesCanvas2DContext,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function parseKpiMetricParts(rawMetric: string): {
  readonly value?: number;
  readonly prefix?: string;
  readonly suffix?: string;
} {
  const match = rawMetric.trim().match(/^([^0-9-]*)(-?[0-9][0-9.,]*)(.*)$/);
  if (!match) return {};
  const [, prefix, numText, suffix] = match;
  const parsed = Number(numText!.replace(/,/g, ''));
  if (!Number.isFinite(parsed)) return {};
  return {
    value: parsed,
    prefix: (prefix ?? '').slice(0, 16),
    suffix: (suffix ?? '').slice(0, 24),
  };
}

function toSeedCanvas2D(ctx: HyperFramesCanvas2DContext): HyperFramesCanvas2DLike {
  if (typeof (ctx as Partial<HyperFramesCanvas2DLike>).clip === 'function') {
    return ctx as unknown as HyperFramesCanvas2DLike;
  }
  return new Proxy(ctx as unknown as HyperFramesCanvas2DLike, {
    get(target, prop, receiver) {
      if (prop === 'clip') {
        return () => undefined;
      }
      const value = Reflect.get(target, prop, receiver);
      return typeof value === 'function' ? value.bind(target) : value;
    },
  });
}

function buildBlockSpec(
  config: HyperFramesStudioConfig,
  preset: HyperFramesStudioPreset,
  width: number,
  height: number,
  durationMs: number,
): HyperFramesBlockSpec {
  const metric = parseKpiMetricParts(config.kpiMetric);
  const coupon = (config.vanityCoupon.trim() || preset.vanityCoupon || 'SOPHIA30').slice(0, 40);
  const fallbackHeadline =
    config.locale === 'vi' ? preset.defaultHeadlineVi : preset.defaultHeadlineEn;
  const headline = (config.headline.trim() || fallbackHeadline).slice(0, 200);
  const subheadline = (
    config.locale === 'vi' ? preset.descriptionVi : preset.descriptionEn
  ).slice(0, 240);

  return {
    blockId: `studio-${preset.id}`,
    kind: config.presetId,
    aspectRatio: config.aspectRatio,
    width: Math.max(240, Math.min(3840, Math.round(width))),
    height: Math.max(240, Math.min(3840, Math.round(height))),
    fps: config.fps,
    durationMs,
    locale: config.locale,
    headline,
    subheadline,
    primaryMetricValue: metric.value,
    primaryMetricPrefix: metric.prefix,
    primaryMetricSuffix: metric.suffix,
    comparisonBeforeLabel:
      config.locale === 'vi' ? preset.beforeLabelVi : preset.beforeLabelEn,
    comparisonBeforeValue: preset.beforeRoiValue,
    comparisonAfterLabel: config.locale === 'vi' ? preset.afterLabelVi : preset.afterLabelEn,
    comparisonAfterValue: preset.afterRoiValue,
    couponCode: coupon,
    brandName: 'Sophia AI Factory',
    productUrl: 'aff.mekongmind.com',
    codeLines: [
      `$ hyperframes render --fps=${config.fps} --ratio=${config.aspectRatio}`,
      '> codec: avc1.42E028 (Browser GPU WebCodecs)',
      `> cogs: ${config.kpiMetric || '$0.00 COGS'} | coupon: ${coupon}`,
    ],
    enterTransition: config.seamTransition,
    exitTransition: config.seamTransition,
  };
}

function findActiveCutMarker(
  markers: readonly HyperFramesFrameCutMarker[] | undefined,
  atMs: number,
): HyperFramesFrameCutMarker | null {
  if (!markers || markers.length === 0) return null;
  const sec = atMs / 1000;
  for (const marker of markers) {
    if (Math.abs(marker.timeSec - sec) <= 0.12) {
      return marker;
    }
  }
  return null;
}

/**
 * Deterministically paints a single HyperFrames Motion Studio frame at `atMs` by
 * delegating block & seam-transition rendering to `@/seed/video/hyperframes-blocks`
 * and overlaying the studio HUD (truncated timestamp, vanity coupon, and cut markers).
 */
export function paintHyperFramesStudioFrame(
  ctx: HyperFramesCanvas2DContext,
  config: HyperFramesStudioConfig,
  atMs: number,
  options: PaintHyperFramesOptions = {},
): HyperFramesPaintedTelemetry {
  const dims = resolveHyperFramesDimensions(config.aspectRatio);
  const width = options.width ?? dims.width;
  const height = options.height ?? dims.height;
  const palette = options.palette ?? resolveHyperFramesStudioPalette();
  const preset = getHyperFramesPresetById(config.presetId);
  const durationMs = Math.max(1000, config.durationSec * 1000);
  const safeMs = Number.isFinite(atMs) ? Math.max(0, Math.min(durationMs, atMs)) : 0;

  const spec = buildBlockSpec(config, preset, width, height, durationMs);
  const telemetry = paintHyperFramesMotionBlock(toSeedCanvas2D(ctx), spec, safeMs);
  const canvasW = spec.width;
  const canvasH = spec.height;
  const hudLandscape = canvasW > canvasH;

  const truncatedSec = frameToTruncatedSeconds(telemetry.frameIndex, config.fps);
  const tsText = `${truncatedSec.toFixed(6)}s`;

  ctx.save();
  try {
    const padX = hudLandscape ? 72 : 56;
    const chromeY = hudLandscape ? 28 : 44;
    const chromeH = 56;
    const chromeW = Math.max(120, canvasW - padX * 2);

    // Top Studio Chrome Bar (theme-aware DS-MKT-01 surface tokens)
    traceRoundedRect(ctx, padX, chromeY, chromeW, chromeH, 16);
    ctx.fillStyle = palette.surfaceMuted;
    ctx.globalAlpha = 0.92;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.lineWidth = 2;
    ctx.strokeStyle = palette.borderSubtle;
    ctx.stroke();

    ctx.fillStyle = palette.accent;
    ctx.font = `600 22px ${HYPERFRAMES_MONO_FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(preset.badge, padX + 24, chromeY + chromeH / 2);

    ctx.fillStyle = palette.mutedForeground;
    ctx.font = `500 20px ${HYPERFRAMES_MONO_FONT}`;
    ctx.textAlign = 'right';
    ctx.fillText(
      `F${String(telemetry.frameIndex).padStart(3, '0')} · ${tsText} · ${config.fps}fps`,
      padX + chromeW - 24,
      chromeY + chromeH / 2,
    );
    ctx.textAlign = 'left';

    // Footer Vanity Coupon Pill & Optional GEC Lab Cut Marker Badge
    const footerH = 64;
    const footerY = canvasH - (hudLandscape ? 32 : 52) - footerH;
    const couponLabel = `CODE: ${(config.vanityCoupon.trim() || 'SOPHIA30').slice(0, 40)}`;
    const activeCut = findActiveCutMarker(config.customFrameCuts, safeMs);
    const cutPillW = activeCut ? Math.min(240, Math.floor(chromeW * 0.36)) : 0;
    const maxCouponW = activeCut ? Math.max(120, chromeW - cutPillW - 16) : chromeW;
    const couponPillW = Math.min(420, maxCouponW);
    traceRoundedRect(ctx, padX, footerY, couponPillW, footerH, 32);
    ctx.fillStyle = palette.primary;
    ctx.fill();
    ctx.fillStyle = palette.primaryForeground;
    ctx.font = `600 26px ${HYPERFRAMES_MONO_FONT}`;
    ctx.textBaseline = 'middle';
    ctx.fillText(couponLabel, padX + 28, footerY + footerH / 2, Math.max(40, couponPillW - 56));

    if (activeCut) {
      const cutPillX = padX + chromeW - cutPillW;
      traceRoundedRect(ctx, cutPillX, footerY + 4, cutPillW, 56, 28);
      ctx.fillStyle = palette.accent;
      ctx.fill();
      ctx.fillStyle = palette.background;
      ctx.font = `700 22px ${HYPERFRAMES_MONO_FONT}`;
      ctx.fillText(activeCut.label, cutPillX + 24, footerY + footerH / 2, Math.max(40, cutPillW - 48));
    }
  } finally {
    ctx.restore();
  }

  return telemetry;
}
