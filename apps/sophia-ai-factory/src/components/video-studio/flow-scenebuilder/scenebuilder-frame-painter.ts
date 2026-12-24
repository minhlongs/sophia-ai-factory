/**
 * Sophia Flow SceneBuilder — 1080×1920 Multi-Layer Canvas2D Frame Painter.
 *
 * Paints Layer 1 (Guided SaaS / Live Video + 1.85x Spring Zoom + Cursor Pulse)
 * and composes Layers 2 & 3 via `scenebuilder-overlay-painter`.
 *
 * @module components/video-studio/flow-scenebuilder/scenebuilder-frame-painter
 */

import {
  clampNum,
  computeSpringCameraState,
  resolveActiveBeat,
  resolveEffectiveKolMode,
  resolveScenePalette,
  type SceneBuilderCanvasPalette,
  type SpringCameraState,
} from './scenebuilder-canvas-math';
import {
  SCENE_MONO_FONT,
  SCENE_UI_FONT,
  drawKolIdentityCard,
  drawLayer3Overlays,
  traceRoundedRect,
  type SceneCanvas2DContext,
} from './scenebuilder-overlay-painter';
import type { KolCompositeMode, SceneBuilderBeat, SceneBuilderProject } from './scenebuilder-types';

export type { SceneCanvas2DContext } from './scenebuilder-overlay-painter';

export interface PaintSceneFrameOptions {
  readonly screenVideo?: HTMLVideoElement | null;
  readonly palette?: SceneBuilderCanvasPalette;
}

function drawGuidedSaasCanvas(
  ctx: SceneCanvas2DContext,
  project: SceneBuilderProject,
  beat: SceneBuilderBeat,
  camera: SpringCameraState,
  palette: SceneBuilderCanvasPalette,
  viewportH: number,
): void {
  const { width } = project;
  const padX = 72;
  const topY = 230;
  const boxW = width - padX * 2;
  const boxH = Math.max(420, viewportH - topY - 80);

  ctx.save();
  traceRoundedRect(ctx, padX, topY, boxW, boxH, 32);
  ctx.fillStyle = palette.surfaceElevated;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = palette.borderSubtle;
  ctx.stroke();

  ctx.fillStyle = palette.background;
  traceRoundedRect(ctx, padX + 20, topY + 20, boxW - 40, 56, 18);
  ctx.fill();
  ctx.fillStyle = palette.mutedText;
  ctx.font = `500 22px ${SCENE_MONO_FONT}`;
  ctx.textBaseline = 'middle';
  const domainHost = project.ingredients.productDomain || 'app.sophia-flow.local';
  ctx.fillText(
    `${domainHost} / ${project.ingredients.productName.toLowerCase().replace(/\s+/g, '-')}`,
    padX + 48,
    topY + 48,
  );

  ctx.fillStyle = palette.captionText;
  ctx.font = `700 36px ${SCENE_UI_FONT}`;
  ctx.fillText(beat.stepTitle, padX + 44, topY + 132);

  ctx.fillStyle = palette.mutedText;
  ctx.font = `500 26px ${SCENE_UI_FONT}`;
  ctx.fillText(beat.screenCaption, padX + 44, topY + 178);

  const cardY = topY + 228;
  const cardW = (boxW - 116) / 2;
  for (let i = 0; i < 2; i += 1) {
    const cx = padX + 44 + i * (cardW + 28);
    traceRoundedRect(ctx, cx, cardY, cardW, 180, 22);
    ctx.fillStyle = palette.background;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = i === 0 ? palette.accentFill : palette.borderSubtle;
    ctx.stroke();
    ctx.fillStyle = palette.captionText;
    ctx.font = `600 26px ${SCENE_UI_FONT}`;
    ctx.fillText(
      i === 0 ? `${beat.index}/${Math.max(1, project.beats.length)}` : project.ingredients.kolName,
      cx + 26,
      cardY + 62,
    );
    ctx.fillStyle = palette.mutedText;
    ctx.font = `500 22px ${SCENE_MONO_FONT}`;
    ctx.fillText(
      i === 0
        ? `${(beat.startMs / 1000).toFixed(1)}s–${(beat.endMs / 1000).toFixed(1)}s`
        : `${camera.scale.toFixed(2)}x ZOOM`,
      cx + 26,
      cardY + 114,
    );
  }

  const cursorX = width * camera.focusX;
  const cursorY = viewportH * camera.focusY;
  if (camera.activeClick) {
    const ringRadius = 18 + camera.pulseProgress * 58;
    ctx.beginPath();
    ctx.arc(cursorX, cursorY, ringRadius, 0, Math.PI * 2);
    ctx.lineWidth = 5;
    ctx.strokeStyle = palette.accentFill;
    ctx.globalAlpha = clampNum(1 - camera.pulseProgress, 0.15, 0.9);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  ctx.beginPath();
  ctx.moveTo(cursorX, cursorY);
  ctx.lineTo(cursorX + 26, cursorY + 38);
  ctx.lineTo(cursorX + 10, cursorY + 36);
  ctx.lineTo(cursorX + 4, cursorY + 52);
  ctx.closePath();
  ctx.fillStyle = palette.captionText;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = palette.accentFill;
  ctx.stroke();
  ctx.restore();
}

function drawLayer1Demo(
  ctx: SceneCanvas2DContext,
  project: SceneBuilderProject,
  beat: SceneBuilderBeat,
  camera: SpringCameraState,
  kolMode: KolCompositeMode,
  palette: SceneBuilderCanvasPalette,
  screenVideo?: HTMLVideoElement | null,
): void {
  const { width, height } = project;
  const viewportH = kolMode === 'split_bottom_40' ? Math.round(height * 0.6) : height;

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, width, viewportH);
  ctx.clip();

  const pivotX = width * camera.focusX;
  const pivotY = viewportH * camera.focusY;
  ctx.translate(pivotX, pivotY);
  ctx.scale(camera.scale, camera.scale);
  ctx.translate(-pivotX, -pivotY);

  const hasLiveVideo =
    screenVideo &&
    screenVideo.readyState >= 2 &&
    screenVideo.videoWidth > 0 &&
    screenVideo.videoHeight > 0;

  if (hasLiveVideo) {
    const scaleCover = Math.max(width / screenVideo.videoWidth, viewportH / screenVideo.videoHeight);
    const drawW = screenVideo.videoWidth * scaleCover;
    const drawH = screenVideo.videoHeight * scaleCover;
    ctx.drawImage(screenVideo, (width - drawW) / 2, (viewportH - drawH) / 2, drawW, drawH);
  } else {
    drawGuidedSaasCanvas(ctx, project, beat, camera, palette, viewportH);
  }
  ctx.restore();
}

export function paintSceneBuilderFrame(
  ctx: SceneCanvas2DContext,
  project: SceneBuilderProject,
  currentMs: number,
  options: PaintSceneFrameOptions = {},
): void {
  const palette = options.palette ?? resolveScenePalette();
  const beat = resolveActiveBeat(project, currentMs);
  const kolMode = resolveEffectiveKolMode(beat, project.kolLayoutPreference);
  const camera = computeSpringCameraState(project.focalClicks, currentMs);

  ctx.save();
  ctx.fillStyle = palette.background;
  ctx.fillRect(0, 0, project.width, project.height);

  if (kolMode !== 'fullscreen_cutback') {
    drawLayer1Demo(ctx, project, beat, camera, kolMode, palette, options.screenVideo);
  }
  if (kolMode === 'fullscreen_cutback') {
    drawKolIdentityCard(ctx, 56, 200, project.width - 112, project.height - 620, 36, project, beat, palette);
  } else if (kolMode === 'split_bottom_40') {
    const splitY = Math.round(project.height * 0.6);
    drawKolIdentityCard(ctx, 40, splitY + 16, project.width - 80, project.height - splitY - 56, 28, project, beat, palette);
  } else {
    drawKolIdentityCard(ctx, project.width - 310, project.height - 760, 260, 340, 32, project, beat, palette);
  }
  drawLayer3Overlays(ctx, project, beat, currentMs, palette);
  ctx.restore();
}
