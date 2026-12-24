/**
 * 4-Track Canvas2D / OffscreenCanvas Frame Compositor for Sophia Flow NLE.
 *
 * Exact z-order per frame:
 *   1. Track V1 — Background Canvas (zoomed media or live SaaS browser step window + cursor)
 *   2. Track V2 — KOL Layer (spring-morphed fullscreen / PiP / split-screen with accent glow)
 *   3. Track V3 — Persistent Top Badge, Safe-Zone Karaoke Captions & Sliding ROI/CTA Overlays
 *
 * Layer: seed/video/flow-nle (structural Canvas2D, zero DOM globals)
 * @module seed/video/flow-nle/flow-canvas-renderer
 */

import type {
  FlowCanvasSegment,
  SophiaFlowProjectIR,
} from './flow-project-ir';
import type {
  FlowCanvas2DContext,
  FlowDrawableMedia,
} from './flow-canvas-overlays';
import {
  drawInteractiveSaasBrowserWindow,
  drawScreenStudioCursor,
} from './flow-canvas-browser';
import {
  FLOW_PALETTE,
  drawSlidingOverlayCue,
  drawTopBadgeAndKaraoke,
  traceRoundedRect,
} from './flow-canvas-overlays';
import {
  FLOW_SAFE_ZONE,
  layoutSafeKaraokeLines,
  type FlowKaraokeLayoutResult,
} from './flow-safe-karaoke-layout';
import {
  evaluateFlowCameraAndCursor,
  evaluateKolRectAtMs,
  type FlowCameraCursorState,
  type FlowKolRectState,
} from './flow-spring-camera';
import {
  evaluateHandheldMicroSway,
  evaluateJumpCutPunchIn,
  type HandheldMicroSwayState,
} from './flow-handheld-authenticity';

export interface FlowFrameMediaSources {
  readonly kolFrame?: FlowDrawableMedia | null;
  readonly canvasFrame?: FlowDrawableMedia | null;
  readonly stepScreenshots?: readonly (FlowDrawableMedia | null | undefined)[];
}

export interface FlowRenderedFrameTelemetry {
  readonly atMs: number;
  readonly activeCanvasKind: FlowCanvasSegment['kind'];
  readonly camera: FlowCameraCursorState;
  readonly kolRect: FlowKolRectState;
  readonly karaoke: FlowKaraokeLayoutResult;
  readonly activeOverlayKinds: readonly ('roi_pricing_pill' | 'cta_coupon_toast')[];
  readonly handheld?: { readonly sway: HandheldMicroSwayState; readonly punchInScale: number };
}

function findActiveCanvasSegment(
  segments: readonly FlowCanvasSegment[],
  atMs: number,
): FlowCanvasSegment {
  const found = segments.find((seg) => atMs >= seg.startMs && atMs < seg.endMs);
  if (found) return found;
  return atMs < segments[0].startMs ? segments[0] : segments[segments.length - 1];
}

function drawCoverImage(
  ctx: FlowCanvas2DContext,
  media: FlowDrawableMedia,
  x: number,
  y: number,
  w: number,
  h: number,
): void {
  if (media.width <= 0 || media.height <= 0 || w <= 0 || h <= 0) return;
  const srcRatio = media.width / media.height;
  const dstRatio = w / h;
  let drawW = w;
  let drawH = h;
  let drawX = x;
  let drawY = y;

  if (srcRatio > dstRatio) {
    drawW = h * srcRatio;
    drawX = x - (drawW - w) / 2;
  } else {
    drawH = w / srcRatio;
    drawY = y - (drawH - h) / 2;
  }
  ctx.drawImage(media, drawX, drawY, drawW, drawH);
}

function resolveHandheldState(
  ir: SophiaFlowProjectIR,
  safeMs: number,
): { readonly sway: HandheldMicroSwayState; readonly punchInScale: number } | undefined {
  const cfg = ir.handheldAuthenticity;
  if (!cfg?.enabled) return undefined;
  return {
    sway: evaluateHandheldMicroSway(safeMs, cfg.intensity ?? 1),
    punchInScale: evaluateJumpCutPunchIn(safeMs, cfg.punchInBoundariesMs ?? []),
  };
}

const HANDHELD_OVERSCAN_FLOOR = 1.015;

function applyHandheldCameraTransform(
  ctx: FlowCanvas2DContext,
  cx: number,
  cy: number,
  scale: number,
  sway?: HandheldMicroSwayState,
): void {
  const hasSway = Boolean(sway && (sway.dxPx !== 0 || sway.dyPx !== 0 || sway.rollRad !== 0));
  const effectiveScale = hasSway ? Math.max(scale, HANDHELD_OVERSCAN_FLOOR) : scale;
  ctx.translate(cx + (sway?.dxPx ?? 0), cy + (sway?.dyPx ?? 0));
  if (sway && sway.rollRad !== 0) ctx.rotate?.(sway.rollRad);
  ctx.scale(effectiveScale, effectiveScale);
  ctx.translate(-cx, -cy);
}

/**
 * Renders a single deterministic Sophia Flow video frame at `atMs` onto `ctx`.
 */
export function renderSophiaFlowFrame(
  ctx: FlowCanvas2DContext,
  ir: SophiaFlowProjectIR,
  atMs: number,
  media?: FlowFrameMediaSources,
): FlowRenderedFrameTelemetry {
  const safeMs = Math.max(0, Math.min(ir.durationMs, Number.isFinite(atMs) ? atMs : 0));
  const { width, height } = ir;
  const activeCanvas = findActiveCanvasSegment(ir.canvasTrack, safeMs);
  const camera = evaluateFlowCameraAndCursor(safeMs, activeCanvas.focalKeyframes ?? []);
  const kolRect = evaluateKolRectAtMs(safeMs, ir.kolTrack, width, height);
  const handheld = resolveHandheldState(ir, safeMs);

  // --- Track V1: Background Canvas + Camera Zoom + Guided Micro-Demo ---
  ctx.save();
  ctx.fillStyle = FLOW_PALETTE.bgDark;
  ctx.fillRect(0, 0, width, height);
  applyHandheldCameraTransform(
    ctx,
    camera.panNormX * width,
    camera.panNormY * height,
    camera.zoom * (handheld?.punchInScale ?? 1),
    handheld?.sway,
  );

  const stepIdx = activeCanvas.stepIndex ?? 0;
  const resolvedCanvasMedia = media?.canvasFrame ?? media?.stepScreenshots?.[stepIdx] ?? null;
  if (resolvedCanvasMedia) {
    drawCoverImage(ctx, resolvedCanvasMedia, 0, 0, width, height);
  } else if (activeCanvas.kind === 'guided_micro_demo') {
    drawInteractiveSaasBrowserWindow(ctx, ir.ingredients.productDemoSource, stepIdx, width, height);
  }
  if (activeCanvas.kind === 'guided_micro_demo') {
    drawScreenStudioCursor(
      ctx,
      camera.cursorNormX * width,
      camera.cursorNormY * height,
      camera.isClicking,
      camera.clickRippleProgress,
    );
  }
  ctx.restore();

  // --- Track V2: KOL Layer (Fullscreen / PiP / Split-Screen Morph) ---
  ctx.save();
  ctx.globalAlpha = kolRect.opacity;
  ctx.shadowColor = 'rgba(99, 102, 241, 0.45)';
  ctx.shadowBlur = kolRect.shadowBlur;
  traceRoundedRect(ctx, kolRect.x, kolRect.y, kolRect.w, kolRect.h, kolRect.borderRadius);
  ctx.fillStyle = FLOW_PALETTE.surfaceChrome;
  ctx.fill();
  ctx.clip();

  if (media?.kolFrame) {
    ctx.shadowBlur = 0;
    ctx.shadowColor = 'transparent';
    if (handheld && kolRect.mode === 'fullscreen') {
      applyHandheldCameraTransform(
        ctx,
        kolRect.x + kolRect.w / 2,
        kolRect.y + kolRect.h / 2,
        handheld.punchInScale,
        handheld.sway,
      );
    }
    drawCoverImage(ctx, media.kolFrame, kolRect.x, kolRect.y, kolRect.w, kolRect.h);
  }
  ctx.restore();

  if (kolRect.w < width || kolRect.h < height) {
    ctx.save();
    traceRoundedRect(ctx, kolRect.x, kolRect.y, kolRect.w, kolRect.h, kolRect.borderRadius);
    ctx.strokeStyle = FLOW_PALETTE.indigoPrimary;
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.restore();
  }

  // --- Track V3: HUD Top Badge, Safe-Zone Karaoke & Sliding Overlays ---
  ctx.font = '800 50px "Google Sans Flex", sans-serif';
  const karaoke = layoutSafeKaraokeLines(
    ir.captionWords,
    safeMs,
    (text) => ctx.measureText(text).width,
    FLOW_SAFE_ZONE.defaultMaxLineWidth,
    { kolMode: kolRect.mode },
  );
  drawTopBadgeAndKaraoke(ctx, ir.persistentTopBadge, karaoke);

  const activeOverlayKinds: ('roi_pricing_pill' | 'cta_coupon_toast')[] = [];
  for (const cue of ir.overlays) {
    const isFinalEnd = cue.endMs === ir.durationMs && safeMs === ir.durationMs;
    if (safeMs >= cue.startMs && (safeMs < cue.endMs || isFinalEnd)) {
      drawSlidingOverlayCue(ctx, cue, safeMs);
      activeOverlayKinds.push(cue.kind);
    }
  }

  return {
    atMs: safeMs,
    activeCanvasKind: activeCanvas.kind,
    camera,
    kolRect,
    karaoke,
    activeOverlayKinds,
    ...(handheld ? { handheld } : {}),
  };
}
