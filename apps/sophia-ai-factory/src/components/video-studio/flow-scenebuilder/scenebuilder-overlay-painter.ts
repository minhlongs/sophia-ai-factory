/**
 * Sophia Flow SceneBuilder — Layer 2 KOL Card & Layer 3 Overlays Painter.
 *
 * Paints Consistent Single-KOL card, Persistent Top Context Pill, Floating ROI Pill,
 * Safe-Zone Word-Exact Karaoke (`maxWidth=840`, above bottom `340px`), and 3s Sliding Coupon Toast.
 *
 * @module components/video-studio/flow-scenebuilder/scenebuilder-overlay-painter
 */

import { getActiveKaraokeWindow } from '@/tree/video/render/karaoke-caption-layout';
import {
  KARAOKE_SAFE_MAX_WIDTH,
  TIKTOK_BOTTOM_SAFE_FLOOR,
  clampNum,
  resolveEffectiveKolMode,
  wrapKaraokeWordsToSafeWidth,
  type SceneBuilderCanvasPalette,
} from './scenebuilder-canvas-math';
import type { KolCompositeMode, SceneBuilderBeat, SceneBuilderProject } from './scenebuilder-types';

export type SceneCanvas2DContext = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

export const SCENE_UI_FONT = '"Google Sans Flex", system-ui, -apple-system, sans-serif';
export const SCENE_MONO_FONT = '"JetBrains Mono", ui-monospace, SFMono-Regular, monospace';
export const KARAOKE_MAX_WORDS_PER_WINDOW = 4;

/**
 * Computes the karaoke caption pill top Y position.
 * In `split_bottom_40`, centers the pill cleanly across the 60/40 horizontal seam
 * (`y = Math.round(height * 0.6)`) so both top SaaS click targets and bottom KOL face stay unobstructed.
 */
export function computeKaraokeBlockTopY(
  height: number,
  blockHeight: number,
  kolMode: KolCompositeMode,
): number {
  if (kolMode === 'split_bottom_40') {
    return Math.round(height * 0.6 - blockHeight / 2);
  }
  return height - TIKTOK_BOTTOM_SAFE_FLOOR - 24 - blockHeight;
}

export function traceRoundedRect(
  ctx: SceneCanvas2DContext,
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

export function drawKolIdentityCard(
  ctx: SceneCanvas2DContext,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number,
  project: SceneBuilderProject,
  beat: SceneBuilderBeat,
  palette: SceneBuilderCanvasPalette,
): void {
  ctx.save();
  traceRoundedRect(ctx, x, y, w, h, radius);
  ctx.fillStyle = palette.surfaceElevated;
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = palette.pipBorder;
  ctx.stroke();

  const cx = x + w / 2;
  const cy = y + h * 0.42;
  const avatarR = Math.min(w, h) * 0.22;
  ctx.beginPath();
  ctx.arc(cx, cy, avatarR, 0, Math.PI * 2);
  ctx.fillStyle = palette.accentFill;
  ctx.fill();

  ctx.fillStyle = palette.captionText;
  ctx.font = `700 ${Math.max(22, Math.round(avatarR * 0.52))}px ${SCENE_UI_FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const initials = project.ingredients.kolName
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0] ?? '')
    .join('')
    .toUpperCase();
  ctx.fillText(initials || 'MA', cx, cy);

  ctx.font = `700 ${Math.max(20, Math.round(Math.min(w, h) * 0.08))}px ${SCENE_UI_FONT}`;
  ctx.fillText(project.ingredients.kolName, cx, y + h * 0.74);

  ctx.fillStyle = palette.mutedText;
  ctx.font = `500 ${Math.max(16, Math.round(Math.min(w, h) * 0.055))}px ${SCENE_MONO_FONT}`;
  ctx.fillText(beat.phase.toUpperCase(), cx, y + h * 0.85);
  ctx.restore();
}

export function drawLayer3Overlays(
  ctx: SceneCanvas2DContext,
  project: SceneBuilderProject,
  beat: SceneBuilderBeat,
  currentMs: number,
  palette: SceneBuilderCanvasPalette,
): void {
  const { width, height } = project;

  ctx.save();
  ctx.font = `700 28px ${SCENE_UI_FONT}`;
  const pillText = project.topHookBadge.trim() || 'SOPHIA FLOW';
  const pillW = Math.min(width - 140, Math.max(280, ctx.measureText(pillText).width + 72));
  traceRoundedRect(ctx, (width - pillW) / 2, 92, pillW, 68, 34);
  ctx.fillStyle = palette.surfaceElevated;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = palette.accentFill;
  ctx.stroke();
  ctx.fillStyle = palette.captionText;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(pillText, width / 2, 126, pillW - 40);
  ctx.restore();

  if (beat.phase === 'roi_proof' && beat.roiBadge) {
    ctx.save();
    traceRoundedRect(ctx, 180, height - 640, width - 360, 74, 37);
    ctx.fillStyle = palette.accentFill;
    ctx.fill();
    ctx.fillStyle = palette.captionText;
    ctx.font = `700 30px ${SCENE_UI_FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(beat.roiBadge, width / 2, height - 603, width - 400);
    ctx.restore();
  }

  const effectiveKolMode = resolveEffectiveKolMode(beat, project.kolLayoutPreference);
  const activeWindow = getActiveKaraokeWindow(
    project.captions,
    currentMs,
    KARAOKE_MAX_WORDS_PER_WINDOW,
  );
  if (activeWindow.words.length > 0) {
    ctx.save();
    const lineHeight = 64;
    const wordGap = 18;
    ctx.font = `700 48px ${SCENE_UI_FONT}`;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';

    const lines = wrapKaraokeWordsToSafeWidth(
      activeWindow.words,
      (word) => ctx.measureText(word).width,
      KARAOKE_SAFE_MAX_WIDTH,
      wordGap,
    );
    const blockHeight = lines.length * lineHeight + 32;
    const blockTopY = computeKaraokeBlockTopY(height, blockHeight, effectiveKolMode);

    traceRoundedRect(ctx, 100, blockTopY, width - 200, blockHeight, 26);
    ctx.fillStyle = palette.captionBackdrop;
    ctx.fill();

    for (let rowIdx = 0; rowIdx < lines.length; rowIdx += 1) {
      const line = lines[rowIdx]!;
      let cursorX = (width - line.totalWidth) / 2;
      const centerY = blockTopY + 16 + rowIdx * lineHeight + lineHeight / 2;
      for (let colIdx = 0; colIdx < line.words.length; colIdx += 1) {
        const entry = line.words[colIdx]!;
        const globalIdx = line.wordIndices[colIdx]!;
        ctx.fillStyle =
          globalIdx === activeWindow.activeIndex ? palette.captionActiveText : palette.captionText;
        ctx.fillText(entry.word, cursorX, centerY, KARAOKE_SAFE_MAX_WIDTH);
        cursorX += ctx.measureText(entry.word).width + wordGap;
      }
    }
    ctx.restore();
  }

  if (beat.phase === 'cta_toast' && project.couponCode.trim()) {
    const progress = clampNum((currentMs - beat.startMs) / 450, 0, 1);
    const toastY = height - TIKTOK_BOTTOM_SAFE_FLOOR + 28 + Math.round((1 - progress) * 260);
    ctx.save();
    traceRoundedRect(ctx, 140, toastY, width - 280, 96, 28);
    ctx.fillStyle = palette.toastFill;
    ctx.fill();
    ctx.fillStyle = palette.background;
    ctx.font = `700 34px ${SCENE_MONO_FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`CODE: ${project.couponCode.trim().toUpperCase()}`, width / 2, toastY + 48, width - 320);
    ctx.restore();
  }
}
