/**
 * Procedural Interactive SaaS Browser Window & Screen-Studio Cursor Primitives.
 *
 * Layer: seed/video/flow-nle (structural Canvas2D, zero DOM globals)
 * @module seed/video/flow-nle/flow-canvas-browser
 */

import type { FlowProductDemoSource } from './flow-project-ir';
import { FLOW_PALETTE, traceRoundedRect, type FlowCanvas2DContext } from './flow-canvas-overlays';

export function drawInteractiveSaasBrowserWindow(
  ctx: FlowCanvas2DContext,
  source: FlowProductDemoSource,
  stepIndex: 0 | 1 | 2,
  width: number,
  height: number,
): void {
  const domain = source.kind === 'interactive_steps' ? source.domain : 'app.sophia.ai';
  const productName = source.kind === 'interactive_steps' ? source.productName : 'Live Workflow';
  const steps: readonly [string, string, string] =
    source.kind === 'interactive_steps'
      ? source.steps
      : ['1. Connect Input', '2. Run Automation', '3. Verified Output'];

  const winX = Math.round(width * 0.06);
  const winY = Math.round(height * 0.14);
  const winW = Math.round(width * 0.88);
  const winH = Math.round(height * 0.52);

  ctx.save();
  traceRoundedRect(ctx, winX, winY, winW, winH, 28);
  ctx.fillStyle = FLOW_PALETTE.surfaceCard;
  ctx.fill();
  ctx.strokeStyle = FLOW_PALETTE.borderSubtle;
  ctx.lineWidth = 3;
  ctx.stroke();

  // macOS window chrome header + traffic-light dots
  traceRoundedRect(ctx, winX, winY, winW, 68, 24);
  ctx.fillStyle = FLOW_PALETTE.surfaceChrome;
  ctx.fill();

  const dotColors = ['#EF4444', '#F59E0B', '#10B981'];
  for (let i = 0; i < dotColors.length; i++) {
    ctx.beginPath();
    ctx.arc(winX + 34 + i * 24, winY + 34, 7, 0, Math.PI * 2);
    ctx.fillStyle = dotColors[i];
    ctx.fill();
  }

  // Live domain bar
  traceRoundedRect(ctx, winX + 124, winY + 14, winW - 160, 40, 12);
  ctx.fillStyle = FLOW_PALETTE.bgDark;
  ctx.fill();
  ctx.font = '500 22px "JetBrains Mono", monospace';
  ctx.fillStyle = FLOW_PALETTE.textMuted;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`https://${domain}`, winX + 144, winY + 34, winW - 200);

  // Product header + 3 animated step cards
  ctx.font = '700 34px "Google Sans Flex", sans-serif';
  ctx.fillStyle = FLOW_PALETTE.textPrimary;
  ctx.fillText(productName, winX + 36, winY + 120, winW - 72);

  for (let i = 0; i < 3; i++) {
    const isActive = i === stepIndex;
    const rowY = winY + 180 + i * 240;
    traceRoundedRect(ctx, winX + 36, rowY, winW - 72, 196, 20);
    ctx.fillStyle = isActive ? 'rgba(99, 102, 241, 0.20)' : FLOW_PALETTE.surfaceChrome;
    ctx.fill();
    ctx.strokeStyle = isActive ? FLOW_PALETTE.indigoPrimary : FLOW_PALETTE.borderSubtle;
    ctx.lineWidth = isActive ? 4 : 2;
    ctx.stroke();

    ctx.font = '700 28px "Google Sans Flex", sans-serif';
    ctx.fillStyle = isActive ? FLOW_PALETTE.amberAccent : FLOW_PALETTE.textMuted;
    ctx.fillText(`STEP 0${i + 1}`, winX + 64, rowY + 54);

    ctx.font = '600 32px "Google Sans Flex", sans-serif';
    ctx.fillStyle = FLOW_PALETTE.textPrimary;
    ctx.fillText(steps[i], winX + 64, rowY + 122, winW - 140);
  }
  ctx.restore();
}

export function drawScreenStudioCursor(
  ctx: FlowCanvas2DContext,
  x: number,
  y: number,
  isClicking: boolean,
  clickRippleProgress: number,
): void {
  ctx.save();
  if (clickRippleProgress > 0 && clickRippleProgress < 1) {
    ctx.beginPath();
    ctx.arc(x, y, 14 + clickRippleProgress * 64, 0, Math.PI * 2);
    ctx.strokeStyle = FLOW_PALETTE.amberAccent;
    ctx.lineWidth = 4;
    ctx.globalAlpha = 1 - clickRippleProgress;
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  const pointerScale = isClicking ? 0.86 : 1;
  ctx.translate(x, y);
  ctx.scale(pointerScale, pointerScale);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, 44);
  ctx.lineTo(12, 33);
  ctx.lineTo(24, 48);
  ctx.lineTo(31, 43);
  ctx.lineTo(19, 28);
  ctx.lineTo(34, 26);
  ctx.closePath();
  ctx.fillStyle = FLOW_PALETTE.textPrimary;
  ctx.fill();
  ctx.strokeStyle = FLOW_PALETTE.bgDark;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.restore();
}
