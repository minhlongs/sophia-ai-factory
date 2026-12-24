/**
 * Track V3 HUD, Safe-Zone Karaoke & Sliding Overlay Primitives for Sophia Flow.
 *
 * Layer: seed/video/flow-nle (pure structural Canvas2D calls, zero DOM globals)
 * @module seed/video/flow-nle/flow-canvas-overlays
 */

import type { FlowOverlayCue } from './flow-project-ir';
import type { FlowKaraokeLayoutResult } from './flow-safe-karaoke-layout';
import { FLOW_SAFE_ZONE } from './flow-safe-karaoke-layout';
import { criticallyDampedSpring } from './flow-spring-camera';

export interface FlowDrawableMedia {
  readonly width: number;
  readonly height: number;
}

export interface FlowCanvas2DContext {
  fillStyle: string;
  strokeStyle: string;
  lineWidth: number;
  font: string;
  textAlign: 'left' | 'right' | 'center' | 'start' | 'end';
  textBaseline: 'top' | 'hanging' | 'middle' | 'alphabetic' | 'ideographic' | 'bottom';
  globalAlpha: number;
  shadowColor: string;
  shadowBlur: number;
  shadowOffsetY: number;
  save(): void;
  restore(): void;
  translate(x: number, y: number): void;
  scale(x: number, y: number): void;
  rotate?(angle: number): void;
  beginPath(): void;
  closePath(): void;
  moveTo(x: number, y: number): void;
  lineTo(x: number, y: number): void;
  arc(x: number, y: number, radius: number, startAngle: number, endAngle: number): void;
  quadraticCurveTo(cpx: number, cpy: number, x: number, y: number): void;
  rect(x: number, y: number, w: number, h: number): void;
  clip(): void;
  fill(): void;
  stroke(): void;
  fillRect(x: number, y: number, w: number, h: number): void;
  measureText(text: string): { readonly width: number };
  fillText(text: string, x: number, y: number, maxWidth?: number): void;
  drawImage(image: FlowDrawableMedia, dx: number, dy: number, dw: number, dh: number): void;
}

export const FLOW_PALETTE = {
  bgDark: '#090A10',
  surfaceCard: '#12141F',
  surfaceChrome: '#1A1D2E',
  borderSubtle: '#2A2F45',
  indigoPrimary: '#6366F1',
  amberAccent: '#F59E0B',
  emeraldSuccess: '#10B981',
  textPrimary: '#F8F9FC',
  textMuted: '#94A3B8',
  pillDark: 'rgba(9, 10, 16, 0.84)',
  glassOverlay: 'rgba(18, 20, 31, 0.90)',
} as const;

export function traceRoundedRect(
  ctx: FlowCanvas2DContext,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number,
): void {
  const r = Math.max(0, Math.min(radius, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export function drawTopBadgeAndKaraoke(
  ctx: FlowCanvas2DContext,
  badgeText: string,
  layout: FlowKaraokeLayoutResult,
): void {
  ctx.save();
  ctx.font = '700 28px "Google Sans Flex", sans-serif';
  const badgeW = Math.min(FLOW_SAFE_ZONE.maxWidth, ctx.measureText(badgeText).width + 56);
  const badgeX = layout.horizontalCenterX - badgeW / 2;
  traceRoundedRect(ctx, badgeX, FLOW_SAFE_ZONE.topBadgeY - 30, badgeW, 60, 30);
  ctx.fillStyle = FLOW_PALETTE.pillDark;
  ctx.fill();
  ctx.strokeStyle = FLOW_PALETTE.indigoPrimary;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = FLOW_PALETTE.textPrimary;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(badgeText, layout.horizontalCenterX, FLOW_SAFE_ZONE.topBadgeY, badgeW - 32);

  const fontSize = Math.round(50 * layout.fontScale);
  ctx.font = `800 ${fontSize}px "Google Sans Flex", sans-serif`;
  const lineHeight = Math.round(fontSize * 1.48);
  const startY = layout.anchorY - ((layout.lines.length - 1) * lineHeight) / 2;

  for (let li = 0; li < layout.lines.length; li++) {
    const line = layout.lines[li];
    const lineY = startY + li * lineHeight;
    let cursorX = layout.horizontalCenterX - line.totalWidthPx / 2;

    for (const w of line.words) {
      traceRoundedRect(ctx, cursorX, lineY - fontSize * 0.65, w.widthPx, fontSize * 1.3, 14);
      ctx.fillStyle = w.isActive ? FLOW_PALETTE.amberAccent : FLOW_PALETTE.pillDark;
      ctx.fill();
      ctx.fillStyle = w.isActive ? FLOW_PALETTE.bgDark : FLOW_PALETTE.textPrimary;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(w.word, cursorX + w.widthPx / 2, lineY, w.widthPx - 12);
      cursorX += w.widthPx + 14;
    }
  }
  ctx.restore();
}

export function drawSlidingOverlayCue(
  ctx: FlowCanvas2DContext,
  cue: FlowOverlayCue,
  atMs: number,
): void {
  if (atMs < cue.startMs || atMs > cue.endMs) return;
  const enterProgress = criticallyDampedSpring((atMs - cue.startMs) / 300);
  const slideOffsetX = (1 - enterProgress) * 140;
  const cardW = 820;
  const cardH = 148;
  const cardX = FLOW_SAFE_ZONE.left + (FLOW_SAFE_ZONE.maxWidth - cardW) / 2 + slideOffsetX;
  const cardY = cue.kind === 'roi_pricing_pill' ? 1460 : 1440;

  ctx.save();
  ctx.globalAlpha = enterProgress;
  traceRoundedRect(ctx, cardX, cardY, cardW, cardH, 24);
  ctx.fillStyle = FLOW_PALETTE.glassOverlay;
  ctx.fill();
  ctx.strokeStyle =
    cue.kind === 'cta_coupon_toast' ? FLOW_PALETTE.amberAccent : FLOW_PALETTE.emeraldSuccess;
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = '800 34px "Google Sans Flex", sans-serif';
  ctx.fillStyle = FLOW_PALETTE.textPrimary;
  ctx.fillText(cue.headline, cardX + 32, cardY + 54, cardW - 64);

  ctx.font = '500 25px "Google Sans Flex", sans-serif';
  ctx.fillStyle = FLOW_PALETTE.textMuted;
  ctx.fillText(cue.subline, cardX + 32, cardY + 104, cardW - 64);
  ctx.restore();
}
