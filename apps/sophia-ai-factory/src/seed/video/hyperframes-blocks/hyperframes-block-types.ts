/**
 * Clean-Room Apache-2.0 HyperFrames Commercial SaaS Motion Block IR & Structural Canvas2D Types.
 *
 * Layer: seed/video/hyperframes-blocks (pure types + Zod runtime validation, zero DOM/Node/external deps)
 * @module seed/video/hyperframes-blocks/hyperframes-block-types
 */

import { z } from 'zod';

export const HYPERFRAMES_BLOCK_KINDS = [
  'apple_money_count',
  'app_showcase_3d',
  'bar_chart_race_roi',
  'ai_chat_reveal',
  'code_terminal_2026',
  'kinetic_3d_caption_orbit',
] as const;

export const HyperFramesBlockKindSchema = z.enum(HYPERFRAMES_BLOCK_KINDS);
export type HyperFramesBlockKind = z.infer<typeof HyperFramesBlockKindSchema>;

export const HYPERFRAMES_SEAM_TRANSITION_KINDS = [
  'none',
  'camera_dolly_zoom',
  'beat_freeze_cut',
  'chromatic_radial_split',
  'whip_pan_blur',
  'avatar_match_cut',
] as const;

export const HyperFramesSeamTransitionKindSchema = z.enum(HYPERFRAMES_SEAM_TRANSITION_KINDS);
export type HyperFramesSeamTransitionKind = z.infer<typeof HyperFramesSeamTransitionKindSchema>;

export const HyperFramesAspectRatioSchema = z.enum(['9:16', '16:9']);
export type HyperFramesAspectRatio = z.infer<typeof HyperFramesAspectRatioSchema>;

export const HyperFramesLocaleSchema = z.enum(['vi', 'en']);
export type HyperFramesLocale = z.infer<typeof HyperFramesLocaleSchema>;

export const HyperFramesFpsSchema = z.union([z.literal(30), z.literal(60)]);
export type HyperFramesFps = z.infer<typeof HyperFramesFpsSchema>;

export const HyperFramesBlockSpecSchema = z.object({
  blockId: z.string().min(1).max(120),
  kind: HyperFramesBlockKindSchema,
  aspectRatio: HyperFramesAspectRatioSchema,
  width: z.number().int().min(240).max(3840),
  height: z.number().int().min(240).max(3840),
  fps: HyperFramesFpsSchema,
  durationMs: z.number().int().min(250).max(120_000),
  locale: HyperFramesLocaleSchema,
  headline: z.string().min(1).max(200),
  subheadline: z.string().max(240).optional(),
  primaryMetricValue: z.number().finite().optional(),
  primaryMetricPrefix: z.string().max(16).optional(),
  primaryMetricSuffix: z.string().max(24).optional(),
  comparisonBeforeLabel: z.string().max(80).optional(),
  comparisonBeforeValue: z.number().finite().nonnegative().optional(),
  comparisonAfterLabel: z.string().max(80).optional(),
  comparisonAfterValue: z.number().finite().nonnegative().optional(),
  couponCode: z.string().max(40).optional(),
  brandName: z.string().max(80).optional(),
  productUrl: z.string().max(160).optional(),
  codeLines: z.array(z.string().max(160)).max(24).readonly().optional(),
  enterTransition: HyperFramesSeamTransitionKindSchema.optional(),
  exitTransition: HyperFramesSeamTransitionKindSchema.optional(),
});

export type HyperFramesBlockSpec = z.infer<typeof HyperFramesBlockSpecSchema>;

export function parseHyperFramesBlockSpec(input: unknown): HyperFramesBlockSpec {
  return HyperFramesBlockSpecSchema.parse(input);
}

/**
 * Structural Canvas2D context interface compatible with browser CanvasRenderingContext2D,
 * OffscreenCanvasRenderingContext2D, and FlowCanvas2DContext (zero DOM globals required).
 */
export interface HyperFramesCanvas2DLike {
  fillStyle: string;
  strokeStyle: string;
  lineWidth: number;
  globalAlpha: number;
  font: string;
  textAlign: 'left' | 'right' | 'center' | 'start' | 'end';
  textBaseline: 'top' | 'hanging' | 'middle' | 'alphabetic' | 'ideographic' | 'bottom';
  save(): void;
  restore(): void;
  translate(x: number, y: number): void;
  scale(x: number, y: number): void;
  rotate?(angle: number): void;
  beginPath(): void;
  moveTo(x: number, y: number): void;
  lineTo(x: number, y: number): void;
  arcTo?(x1: number, y1: number, x2: number, y2: number, radius: number): void;
  quadraticCurveTo?(cpx: number, cpy: number, x: number, y: number): void;
  closePath(): void;
  fill(): void;
  stroke(): void;
  clip(): void;
  fillRect(x: number, y: number, w: number, h: number): void;
  strokeRect?(x: number, y: number, w: number, h: number): void;
  clearRect?(x: number, y: number, w: number, h: number): void;
  fillText(text: string, x: number, y: number, maxWidth?: number): void;
  measureText(text: string): { readonly width: number };
}

export interface HyperFramesSafeZone {
  readonly topPx: number;
  readonly bottomPx: number;
  readonly leftPx: number;
  readonly rightPx: number;
  readonly contentWidthPx: number;
  readonly contentHeightPx: number;
}

export interface HyperFramesPaintedTelemetry {
  readonly blockId: string;
  readonly kind: HyperFramesBlockKind;
  readonly aspectRatio: HyperFramesAspectRatio;
  readonly locale: HyperFramesLocale;
  readonly frameIndex: number;
  readonly timestampSec: number;
  readonly progress01: number;
  readonly activeTransition: HyperFramesSeamTransitionKind;
  readonly chromaticOffsetPx: number;
  readonly freezeFrameHold: boolean;
  readonly fontFamiliesUsed: readonly string[];
  readonly minLineHeightRatio: number;
  readonly safeZone: HyperFramesSafeZone;
  readonly paintedTextFragments: readonly string[];
}

export const HYPERFRAMES_FONT_FAMILIES = {
  sans: '"Google Sans Flex", sans-serif',
  mono: '"JetBrains Mono", monospace',
} as const;

export const HYPERFRAMES_MIN_VIETNAMESE_LINE_HEIGHT_RATIO = 1.4;

export const HYPERFRAMES_PALETTE = {
  bgCanvas: '#090A10',
  surfaceCard: '#12141F',
  surfaceElevated: '#1A1D2E',
  surfaceTerminal: '#0D101B',
  borderSubtle: '#2A2F45',
  indigoPrimary: '#6366F1',
  indigoSoft: 'rgba(99, 102, 241, 0.22)',
  emeraldSuccess: '#10B981',
  emeraldGlow: 'rgba(16, 185, 129, 0.24)',
  amberHighlight: '#F59E0B',
  amberSoft: 'rgba(245, 158, 11, 0.20)',
  crimsonMuted: '#F43F5E',
  cyanAccent: '#22D3EE',
  textPrimary: '#F8F9FC',
  textSecondary: '#CBD5E1',
  textMuted: '#94A3B8',
} as const;
