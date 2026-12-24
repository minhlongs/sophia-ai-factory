/**
 * Deterministic Canvas2D Painters for 6 Commercial SaaS Motion Blocks (9:16 & 16:9).
 *
 * Layer: seed/video/hyperframes-blocks (pure structural Canvas2D, zero DOM/Node/external deps)
 * @module seed/video/hyperframes-blocks/hyperframes-saas-blocks-painter
 */

import {
  HYPERFRAMES_FONT_FAMILIES,
  HYPERFRAMES_MIN_VIETNAMESE_LINE_HEIGHT_RATIO,
  HYPERFRAMES_PALETTE,
  type HyperFramesAspectRatio,
  type HyperFramesBlockSpec,
  type HyperFramesCanvas2DLike,
  type HyperFramesPaintedTelemetry,
  type HyperFramesSafeZone,
  type HyperFramesSeamTransitionKind,
} from './hyperframes-block-types';
import {
  applySeamTransitionToCanvas,
  clamp01,
  easeInOutCubic,
  easeOutExpo,
  evaluateCriticallyDampedSpring,
  evaluateSeamTransitionTransform,
  frameToTruncatedSeconds,
  msToExactFrameIndex,
} from './hyperframes-easing-and-seam-transitions';

const ENTER_TRANSITION_PORTION = 0.2;
const EXIT_TRANSITION_PORTION = 0.18;

interface PaintTracker {
  readonly fonts: Set<string>;
  readonly texts: string[];
  minLineHeightRatio: number;
}

export function computeHyperFramesSafeZone(
  width: number,
  height: number,
  aspectRatio: HyperFramesAspectRatio,
): HyperFramesSafeZone {
  const isPortrait = aspectRatio === '9:16';
  const topPx = Math.round(height * (isPortrait ? 0.1 : 0.08));
  const bottomPx = Math.round(height * (isPortrait ? 0.1 : 0.08));
  const leftPx = Math.round(width * (isPortrait ? 0.075 : 0.06));
  const rightPx = leftPx;
  return {
    topPx,
    bottomPx,
    leftPx,
    rightPx,
    contentWidthPx: Math.max(120, width - leftPx - rightPx),
    contentHeightPx: Math.max(120, height - topPx - bottomPx),
  };
}

export function computeSafeVietnameseLineHeightPx(fontSizePx: number): number {
  return Math.ceil(fontSizePx * HYPERFRAMES_MIN_VIETNAMESE_LINE_HEIGHT_RATIO);
}

function traceRoundedRect(
  ctx: HyperFramesCanvas2DLike,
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
  if (typeof ctx.quadraticCurveTo === 'function') {
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
  } else if (typeof ctx.arcTo === 'function') {
    ctx.arcTo(x + w, y, x + w, y + r, r);
    ctx.lineTo(x + w, y + h - r);
    ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
    ctx.lineTo(x + r, y + h);
    ctx.arcTo(x, y + h, x, y + h - r, r);
    ctx.lineTo(x, y + r);
    ctx.arcTo(x, y, x + r, y, r);
  } else {
    ctx.lineTo(x + w, y);
    ctx.lineTo(x + w, y + h);
    ctx.lineTo(x, y + h);
    ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function setTrackedFont(
  ctx: HyperFramesCanvas2DLike,
  tracker: PaintTracker,
  weight: number,
  fontSizePx: number,
  family: 'sans' | 'mono',
): number {
  const familyStr = HYPERFRAMES_FONT_FAMILIES[family];
  ctx.font = `${weight} ${fontSizePx}px ${familyStr}`;
  tracker.fonts.add(family === 'sans' ? 'Google Sans Flex' : 'JetBrains Mono');
  const lineHeightPx = computeSafeVietnameseLineHeightPx(fontSizePx);
  const ratio = lineHeightPx / fontSizePx;
  if (ratio < tracker.minLineHeightRatio) {
    tracker.minLineHeightRatio = ratio;
  }
  return lineHeightPx;
}

function drawTrackedText(
  ctx: HyperFramesCanvas2DLike,
  tracker: PaintTracker,
  text: string,
  x: number,
  y: number,
  maxWidth?: number,
): void {
  if (text.length === 0) return;
  ctx.fillText(text, x, y, maxWidth);
  tracker.texts.push(text);
}

function wrapTextLines(
  ctx: HyperFramesCanvas2DLike,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0 || maxLines <= 0) return [];
  const lines: string[] = [];
  let current = words[0];

  for (let i = 1; i < words.length; i++) {
    const candidate = `${current} ${words[i]}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else if (lines.length < maxLines - 1) {
      lines.push(current);
      current = words[i];
    } else {
      current = `${current}…`;
      break;
    }
  }
  lines.push(current);
  return lines;
}

function formatTabularMetric(
  value: number,
  prefix: string,
  suffix: string,
  locale: 'vi' | 'en',
): string {
  const rounded = Math.round(value);
  const formatted =
    locale === 'vi'
      ? rounded.toLocaleString('vi-VN')
      : rounded.toLocaleString('en-US');
  return `${prefix}${formatted}${suffix}`;
}

function paintBackdrop(
  ctx: HyperFramesCanvas2DLike,
  width: number,
  height: number,
  accentColor: string,
): void {
  ctx.fillStyle = HYPERFRAMES_PALETTE.bgCanvas;
  ctx.fillRect(0, 0, width, height);

  ctx.save();
  ctx.globalAlpha = 0.14;
  ctx.fillStyle = accentColor;
  ctx.fillRect(0, 0, width, Math.round(height * 0.012));
  ctx.restore();
}

function paintAppleMoneyCount(
  ctx: HyperFramesCanvas2DLike,
  spec: HyperFramesBlockSpec,
  zone: HyperFramesSafeZone,
  progress01: number,
  tracker: PaintTracker,
): void {
  const isPortrait = spec.aspectRatio === '9:16';
  const eased = easeOutExpo(clamp01(progress01 / 0.78));
  const targetVal = spec.primaryMetricValue ?? 12_450;
  const currentVal = targetVal * eased;
  const prefix = spec.primaryMetricPrefix ?? '$';
  const suffix = spec.primaryMetricSuffix ?? '/mo';
  const formattedMetric = formatTabularMetric(currentVal, prefix, suffix, spec.locale);

  const cardH = Math.round(zone.contentHeightPx * (isPortrait ? 0.52 : 0.72));
  const cardY = zone.topPx + Math.round((zone.contentHeightPx - cardH) / 2);
  traceRoundedRect(ctx, zone.leftPx, cardY, zone.contentWidthPx, cardH, 32);
  ctx.fillStyle = HYPERFRAMES_PALETTE.surfaceCard;
  ctx.fill();

  const pulseAlpha = progress01 > 0.72 ? 0.45 + 0.55 * Math.sin((progress01 - 0.72) * Math.PI * 3.5) : 0.35;
  ctx.strokeStyle = HYPERFRAMES_PALETTE.emeraldSuccess;
  ctx.lineWidth = 3;
  ctx.save();
  ctx.globalAlpha = clamp01(pulseAlpha);
  ctx.stroke();
  ctx.restore();

  const cx = zone.leftPx + zone.contentWidthPx / 2;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const brandLabel =
    spec.brandName ?? (spec.locale === 'vi' ? 'DOANH THU HOA HỒNG ĐÃ XÁC MINH' : 'VERIFIED AFFILIATE MRR');
  const badgeFont = isPortrait ? 24 : 26;
  setTrackedFont(ctx, tracker, 700, badgeFont, 'mono');
  ctx.fillStyle = HYPERFRAMES_PALETTE.emeraldSuccess;
  drawTrackedText(ctx, tracker, brandLabel, cx, cardY + Math.round(cardH * 0.18), zone.contentWidthPx - 64);

  const metricFont = isPortrait ? 92 : 112;
  const metricLineH = setTrackedFont(ctx, tracker, 800, metricFont, 'sans');
  ctx.fillStyle = HYPERFRAMES_PALETTE.textPrimary;
  drawTrackedText(ctx, tracker, formattedMetric, cx, cardY + Math.round(cardH * 0.46), zone.contentWidthPx - 64);

  const headFont = isPortrait ? 38 : 42;
  const headLineH = setTrackedFont(ctx, tracker, 700, headFont, 'sans');
  ctx.fillStyle = HYPERFRAMES_PALETTE.textSecondary;
  const lines = wrapTextLines(ctx, spec.headline, zone.contentWidthPx - 80, 2);
  const headStartY = cardY + Math.round(cardH * 0.46) + Math.round(metricLineH * 0.72);
  lines.forEach((line, idx) => {
    drawTrackedText(ctx, tracker, line, cx, headStartY + idx * headLineH, zone.contentWidthPx - 80);
  });

  if (spec.subheadline) {
    setTrackedFont(ctx, tracker, 500, isPortrait ? 26 : 28, 'sans');
    ctx.fillStyle = HYPERFRAMES_PALETTE.textMuted;
    drawTrackedText(ctx, tracker, spec.subheadline, cx, cardY + cardH - 48, zone.contentWidthPx - 80);
  }
}

function paintAppShowcase3D(
  ctx: HyperFramesCanvas2DLike,
  spec: HyperFramesBlockSpec,
  zone: HyperFramesSafeZone,
  progress01: number,
  tracker: PaintTracker,
): void {
  const isPortrait = spec.aspectRatio === '9:16';
  const spring = evaluateCriticallyDampedSpring(progress01);
  const cx = zone.leftPx + zone.contentWidthPx / 2;

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const headFont = isPortrait ? 44 : 48;
  const headLineH = setTrackedFont(ctx, tracker, 800, headFont, 'sans');
  ctx.fillStyle = HYPERFRAMES_PALETTE.textPrimary;
  const lines = wrapTextLines(ctx, spec.headline, zone.contentWidthPx - 32, 2);
  lines.forEach((line, idx) => {
    drawTrackedText(ctx, tracker, line, cx, zone.topPx + 42 + idx * headLineH, zone.contentWidthPx - 32);
  });

  const frameTop = zone.topPx + headLineH * lines.length + 48;
  const frameH = Math.round(zone.contentHeightPx * (isPortrait ? 0.56 : 0.68));
  const frameW = Math.round(zone.contentWidthPx * (0.9 + 0.06 * spring));
  const frameX = cx - frameW / 2;

  ctx.save();
  const tiltRad = (1 - spring) * 0.035;
  ctx.translate(cx, frameTop + frameH / 2);
  if (typeof ctx.rotate === 'function' && tiltRad !== 0) {
    ctx.rotate(tiltRad);
  }
  ctx.translate(-cx, -(frameTop + frameH / 2));

  traceRoundedRect(ctx, frameX, frameTop, frameW, frameH, 28);
  ctx.fillStyle = HYPERFRAMES_PALETTE.surfaceCard;
  ctx.fill();
  ctx.strokeStyle = HYPERFRAMES_PALETTE.indigoPrimary;
  ctx.lineWidth = 3;
  ctx.stroke();

  const barH = 58;
  traceRoundedRect(ctx, frameX + 16, frameTop + 16, frameW - 32, barH, 16);
  ctx.fillStyle = HYPERFRAMES_PALETTE.surfaceElevated;
  ctx.fill();

  setTrackedFont(ctx, tracker, 600, 22, 'mono');
  ctx.fillStyle = HYPERFRAMES_PALETTE.cyanAccent;
  ctx.textAlign = 'left';
  const urlText = spec.productUrl ?? 'https://aff.mekongmind.com/studio';
  drawTrackedText(ctx, tracker, urlText, frameX + 36, frameTop + 16 + barH / 2, frameW - 72);

  const pillY = frameTop + barH + 54;
  const pillW = Math.round((frameW - 84) / 2);
  const pillH = 92;
  const calloutLeft = spec.comparisonBeforeLabel ?? (spec.locale === 'vi' ? 'Không Cần Code' : 'Zero-Code Setup');
  const calloutRight = spec.comparisonAfterLabel ?? (spec.locale === 'vi' ? 'Xuất 60fps $0 COGS' : '60fps $0 COGS');

  [calloutLeft, calloutRight].forEach((label, idx) => {
    const px = frameX + 28 + idx * (pillW + 28);
    traceRoundedRect(ctx, px, pillY, pillW, pillH, 18);
    ctx.fillStyle = idx === 0 ? HYPERFRAMES_PALETTE.indigoSoft : HYPERFRAMES_PALETTE.emeraldGlow;
    ctx.fill();
    setTrackedFont(ctx, tracker, 700, isPortrait ? 24 : 26, 'sans');
    ctx.fillStyle = HYPERFRAMES_PALETTE.textPrimary;
    ctx.textAlign = 'center';
    drawTrackedText(ctx, tracker, label, px + pillW / 2, pillY + pillH / 2, pillW - 24);
  });

  const cursorX = frameX + frameW * (0.28 + 0.44 * easeInOutCubic(progress01));
  const cursorY = pillY + pillH + 64;
  traceRoundedRect(ctx, cursorX - 18, cursorY - 18, 36, 36, 18);
  ctx.fillStyle = HYPERFRAMES_PALETTE.amberHighlight;
  ctx.fill();
  ctx.restore();
}

function paintBarChartRaceRoi(
  ctx: HyperFramesCanvas2DLike,
  spec: HyperFramesBlockSpec,
  zone: HyperFramesSafeZone,
  progress01: number,
  tracker: PaintTracker,
): void {
  const isPortrait = spec.aspectRatio === '9:16';
  const grow = easeOutExpo(clamp01(progress01 / 0.8));
  const beforeLabel = spec.comparisonBeforeLabel ?? (spec.locale === 'vi' ? 'Thủ Công (8 giờ)' : 'Manual (8h)');
  const afterLabel = spec.comparisonAfterLabel ?? (spec.locale === 'vi' ? 'Sophia AI (45 giây)' : 'Sophia AI (45s)');
  const beforeVal = spec.comparisonBeforeValue ?? 480;
  const afterVal = spec.comparisonAfterValue ?? 45;
  const maxVal = Math.max(beforeVal, afterVal, 1);

  const cx = zone.leftPx + zone.contentWidthPx / 2;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const headFont = isPortrait ? 44 : 48;
  const headLineH = setTrackedFont(ctx, tracker, 800, headFont, 'sans');
  ctx.fillStyle = HYPERFRAMES_PALETTE.textPrimary;
  const lines = wrapTextLines(ctx, spec.headline, zone.contentWidthPx - 24, 2);
  lines.forEach((line, idx) => {
    drawTrackedText(ctx, tracker, line, cx, zone.topPx + 44 + idx * headLineH, zone.contentWidthPx - 24);
  });

  const panelY = zone.topPx + headLineH * lines.length + 52;
  const panelH = Math.round(zone.contentHeightPx * (isPortrait ? 0.56 : 0.66));
  traceRoundedRect(ctx, zone.leftPx, panelY, zone.contentWidthPx, panelH, 28);
  ctx.fillStyle = HYPERFRAMES_PALETTE.surfaceCard;
  ctx.fill();
  ctx.strokeStyle = HYPERFRAMES_PALETTE.borderSubtle;
  ctx.lineWidth = 2;
  ctx.stroke();

  const barMaxW = zone.contentWidthPx - 96;
  const barH = isPortrait ? 76 : 84;
  const rows = [
    { label: beforeLabel, value: beforeVal, color: HYPERFRAMES_PALETTE.crimsonMuted, y: panelY + Math.round(panelH * 0.28) },
    { label: afterLabel, value: afterVal, color: HYPERFRAMES_PALETTE.emeraldSuccess, y: panelY + Math.round(panelH * 0.66) },
  ];

  rows.forEach((row) => {
    setTrackedFont(ctx, tracker, 700, isPortrait ? 28 : 30, 'sans');
    ctx.fillStyle = HYPERFRAMES_PALETTE.textSecondary;
    ctx.textAlign = 'left';
    drawTrackedText(ctx, tracker, row.label, zone.leftPx + 48, row.y - 36, barMaxW);

    traceRoundedRect(ctx, zone.leftPx + 48, row.y, barMaxW, barH, 16);
    ctx.fillStyle = HYPERFRAMES_PALETTE.surfaceElevated;
    ctx.fill();

    const fillW = Math.max(24, Math.round((row.value / maxVal) * barMaxW * grow));
    traceRoundedRect(ctx, zone.leftPx + 48, row.y, fillW, barH, 16);
    ctx.fillStyle = row.color;
    ctx.fill();

    setTrackedFont(ctx, tracker, 700, 26, 'mono');
    ctx.fillStyle = HYPERFRAMES_PALETTE.textPrimary;
    ctx.textAlign = 'right';
    drawTrackedText(
      ctx,
      tracker,
      String(Math.round(row.value * grow)),
      zone.leftPx + 48 + barMaxW - 20,
      row.y + barH / 2,
      160,
    );
  });
}

function paintAiChatReveal(
  ctx: HyperFramesCanvas2DLike,
  spec: HyperFramesBlockSpec,
  zone: HyperFramesSafeZone,
  progress01: number,
  tracker: PaintTracker,
): void {
  const isPortrait = spec.aspectRatio === '9:16';
  const promptText = spec.headline;
  const answerText =
    spec.subheadline ??
    (spec.locale === 'vi'
      ? 'Đã tạo kịch bản 3 cảnh + mã ưu đãi & lịch đăng tự động.'
      : 'Generated 3-scene affiliate script + coupon badge & schedule.');

  const promptPhase = clamp01(progress01 / 0.45);
  const visibleChars = Math.max(1, Math.ceil(promptText.length * promptPhase));
  const typedPrompt = promptText.slice(0, visibleChars);

  const cardY = zone.topPx + Math.round(zone.contentHeightPx * 0.14);
  const promptH = isPortrait ? 190 : 160;
  traceRoundedRect(ctx, zone.leftPx, cardY, zone.contentWidthPx, promptH, 24);
  ctx.fillStyle = HYPERFRAMES_PALETTE.surfaceElevated;
  ctx.fill();
  ctx.strokeStyle = HYPERFRAMES_PALETTE.indigoPrimary;
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  setTrackedFont(ctx, tracker, 700, 22, 'mono');
  ctx.fillStyle = HYPERFRAMES_PALETTE.indigoPrimary;
  drawTrackedText(ctx, tracker, 'PROMPT >', zone.leftPx + 32, cardY + 42, zone.contentWidthPx - 64);

  const promptFont = isPortrait ? 32 : 36;
  const promptLineH = setTrackedFont(ctx, tracker, 700, promptFont, 'sans');
  ctx.fillStyle = HYPERFRAMES_PALETTE.textPrimary;
  const promptLines = wrapTextLines(ctx, typedPrompt, zone.contentWidthPx - 64, 2);
  promptLines.forEach((line, idx) => {
    drawTrackedText(ctx, tracker, line, zone.leftPx + 32, cardY + 96 + idx * promptLineH, zone.contentWidthPx - 64);
  });

  const revealPhase = clamp01((progress01 - 0.42) / 0.38);
  if (revealPhase > 0) {
    const spring = evaluateCriticallyDampedSpring(revealPhase);
    const outY = cardY + promptH + 36 + Math.round((1 - spring) * 44);
    const outH = isPortrait ? 240 : 200;
    ctx.save();
    ctx.globalAlpha = clamp01(ctx.globalAlpha * spring);
    traceRoundedRect(ctx, zone.leftPx, outY, zone.contentWidthPx, outH, 24);
    ctx.fillStyle = HYPERFRAMES_PALETTE.surfaceCard;
    ctx.fill();
    ctx.strokeStyle = HYPERFRAMES_PALETTE.emeraldSuccess;
    ctx.lineWidth = 3;
    ctx.stroke();

    setTrackedFont(ctx, tracker, 700, 22, 'mono');
    ctx.fillStyle = HYPERFRAMES_PALETTE.emeraldSuccess;
    drawTrackedText(ctx, tracker, 'SOPHIA OUTPUT', zone.leftPx + 32, outY + 42, zone.contentWidthPx - 64);

    const outLineH = setTrackedFont(ctx, tracker, 600, isPortrait ? 30 : 34, 'sans');
    ctx.fillStyle = HYPERFRAMES_PALETTE.textPrimary;
    const outLines = wrapTextLines(ctx, answerText, zone.contentWidthPx - 64, 3);
    outLines.forEach((line, idx) => {
      drawTrackedText(ctx, tracker, line, zone.leftPx + 32, outY + 96 + idx * outLineH, zone.contentWidthPx - 64);
    });
    ctx.restore();
  }
}

function paintCodeTerminal2026(
  ctx: HyperFramesCanvas2DLike,
  spec: HyperFramesBlockSpec,
  zone: HyperFramesSafeZone,
  progress01: number,
  tracker: PaintTracker,
): void {
  const isPortrait = spec.aspectRatio === '9:16';
  const lines =
    spec.codeLines && spec.codeLines.length > 0
      ? spec.codeLines
      : [
          '$ sophia render --preset=saas-roi --fps=60',
          '  [ok] 0 external telemetry · $0.00 server COGS',
          '  [done] exported 1080x1920 MP4 (WebCodecs GPU)',
        ];

  const termH = Math.round(zone.contentHeightPx * (isPortrait ? 0.56 : 0.72));
  const termY = zone.topPx + Math.round((zone.contentHeightPx - termH) / 2);
  traceRoundedRect(ctx, zone.leftPx, termY, zone.contentWidthPx, termH, 24);
  ctx.fillStyle = HYPERFRAMES_PALETTE.surfaceTerminal;
  ctx.fill();
  ctx.strokeStyle = HYPERFRAMES_PALETTE.borderSubtle;
  ctx.lineWidth = 2;
  ctx.stroke();

  const headerH = 54;
  const codeFont = isPortrait ? 24 : 26;
  const codeLineH = computeSafeVietnameseLineHeightPx(codeFont);
  const maxVisibleLines = Math.max(1, Math.floor((termH - headerH - 64) / codeLineH));
  const visibleLines = lines.slice(0, maxVisibleLines);

  ctx.save();
  try {
    traceRoundedRect(ctx, zone.leftPx, termY, zone.contentWidthPx, termH, 24);
    ctx.clip();

    ctx.fillStyle = HYPERFRAMES_PALETTE.surfaceElevated;
    ctx.fillRect(zone.leftPx, termY, zone.contentWidthPx, headerH);

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    setTrackedFont(ctx, tracker, 700, 22, 'mono');
    ctx.fillStyle = HYPERFRAMES_PALETTE.textMuted;
    drawTrackedText(ctx, tracker, spec.headline, zone.leftPx + 28, termY + headerH / 2, zone.contentWidthPx - 56);

    const totalChars = visibleLines.reduce((sum, l) => sum + l.length, 0);
    let remainingChars = Math.max(1, Math.ceil(totalChars * clamp01(progress01 / 0.85)));
    setTrackedFont(ctx, tracker, 500, codeFont, 'mono');

    visibleLines.forEach((line, idx) => {
      if (remainingChars <= 0) return;
      const slice = line.slice(0, remainingChars);
      remainingChars -= line.length;
      ctx.fillStyle = idx === 0 ? HYPERFRAMES_PALETTE.cyanAccent : HYPERFRAMES_PALETTE.textPrimary;
      drawTrackedText(
        ctx,
        tracker,
        slice,
        zone.leftPx + 32,
        termY + headerH + 46 + idx * codeLineH,
        zone.contentWidthPx - 64,
      );
    });
  } finally {
    ctx.restore();
  }

  if (progress01 >= 0.82) {
    const badgeW = 240;
    const badgeH = 44;
    const badgeX = zone.leftPx + zone.contentWidthPx - badgeW - 28;
    const badgeY = termY + termH - badgeH - 24;
    traceRoundedRect(ctx, badgeX, badgeY, badgeW, badgeH, 12);
    ctx.fillStyle = HYPERFRAMES_PALETTE.emeraldGlow;
    ctx.fill();
    setTrackedFont(ctx, tracker, 700, 20, 'mono');
    ctx.fillStyle = HYPERFRAMES_PALETTE.emeraldSuccess;
    ctx.textAlign = 'center';
    drawTrackedText(ctx, tracker, 'VERIFIED PASS', badgeX + badgeW / 2, badgeY + badgeH / 2, badgeW - 16);
  }
}

function paintKinetic3DCaptionOrbit(
  ctx: HyperFramesCanvas2DLike,
  spec: HyperFramesBlockSpec,
  zone: HyperFramesSafeZone,
  progress01: number,
  tracker: PaintTracker,
): void {
  const isPortrait = spec.aspectRatio === '9:16';
  const spring = evaluateCriticallyDampedSpring(clamp01(progress01 / 0.65));
  const cx = zone.leftPx + zone.contentWidthPx / 2;
  const cy = zone.topPx + zone.contentHeightPx * 0.44;

  ctx.save();
  const depthScale = 0.88 + 0.12 * spring;
  ctx.translate(cx, cy);
  ctx.scale(depthScale, depthScale);
  ctx.translate(-cx, -cy);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const headFont = isPortrait ? 56 : 64;
  const lineHeightPx = setTrackedFont(ctx, tracker, 800, headFont, 'sans');
  const lines = wrapTextLines(ctx, spec.headline, zone.contentWidthPx - 48, 3);
  const startY = cy - ((lines.length - 1) * lineHeightPx) / 2;
  ctx.fillStyle = HYPERFRAMES_PALETTE.textPrimary;
  lines.forEach((line, idx) => {
    drawTrackedText(ctx, tracker, line, cx, startY + idx * lineHeightPx, zone.contentWidthPx - 48);
  });
  ctx.restore();

  const coupon = spec.couponCode ?? 'SOPHIA30';
  const pillW = Math.min(zone.contentWidthPx - 64, isPortrait ? 460 : 520);
  const pillH = 84;
  const pillX = cx - pillW / 2;
  const pillY = zone.topPx + zone.contentHeightPx - pillH - 24;

  traceRoundedRect(ctx, pillX, pillY, pillW, pillH, 22);
  ctx.fillStyle = HYPERFRAMES_PALETTE.amberSoft;
  ctx.fill();
  ctx.strokeStyle = HYPERFRAMES_PALETTE.amberHighlight;
  ctx.lineWidth = 3;
  ctx.stroke();

  setTrackedFont(ctx, tracker, 800, 34, 'mono');
  ctx.fillStyle = HYPERFRAMES_PALETTE.amberHighlight;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  drawTrackedText(ctx, tracker, coupon, cx, pillY + pillH / 2, pillW - 32);
}

/**
 * Paints a deterministic frame of a HyperFrames SaaS Motion Block onto any structural
 * Canvas2D context and returns full telemetry for verification and debugging.
 */
export function paintHyperFramesMotionBlock(
  ctx: HyperFramesCanvas2DLike,
  spec: HyperFramesBlockSpec,
  atMs: number,
): HyperFramesPaintedTelemetry {
  const clampedMs = Math.max(0, Math.min(spec.durationMs, Number.isFinite(atMs) ? atMs : 0));
  const progress01 = clamp01(clampedMs / Math.max(1, spec.durationMs));
  const frameIndex = msToExactFrameIndex(clampedMs, spec.fps);
  const timestampSec = frameToTruncatedSeconds(frameIndex, spec.fps);
  const safeZone = computeHyperFramesSafeZone(spec.width, spec.height, spec.aspectRatio);

  const enterKind: HyperFramesSeamTransitionKind = spec.enterTransition ?? 'none';
  const exitKind: HyperFramesSeamTransitionKind = spec.exitTransition ?? 'none';

  let activeTransition: HyperFramesSeamTransitionKind = 'none';
  let transitionProgress = 1;
  if (enterKind !== 'none' && progress01 < ENTER_TRANSITION_PORTION) {
    activeTransition = enterKind;
    transitionProgress = clamp01(progress01 / ENTER_TRANSITION_PORTION);
  } else if (exitKind !== 'none' && progress01 > 1 - EXIT_TRANSITION_PORTION) {
    activeTransition = exitKind;
    transitionProgress = clamp01((1 - progress01) / EXIT_TRANSITION_PORTION);
  }

  const transform = evaluateSeamTransitionTransform(activeTransition, transitionProgress);
  const tracker: PaintTracker = {
    fonts: new Set<string>(),
    texts: [],
    minLineHeightRatio: Number.POSITIVE_INFINITY,
  };

  const paintProgress = transform.freezeFrameHold ? 0 : progress01;

  ctx.save();
  try {
    paintBackdrop(ctx, spec.width, spec.height, HYPERFRAMES_PALETTE.indigoPrimary);
    applySeamTransitionToCanvas(ctx, transform, spec.width, spec.height);

    switch (spec.kind) {
      case 'apple_money_count':
        paintAppleMoneyCount(ctx, spec, safeZone, paintProgress, tracker);
        break;
      case 'app_showcase_3d':
        paintAppShowcase3D(ctx, spec, safeZone, paintProgress, tracker);
        break;
      case 'bar_chart_race_roi':
        paintBarChartRaceRoi(ctx, spec, safeZone, paintProgress, tracker);
        break;
      case 'ai_chat_reveal':
        paintAiChatReveal(ctx, spec, safeZone, paintProgress, tracker);
        break;
      case 'code_terminal_2026':
        paintCodeTerminal2026(ctx, spec, safeZone, paintProgress, tracker);
        break;
      case 'kinetic_3d_caption_orbit':
        paintKinetic3DCaptionOrbit(ctx, spec, safeZone, paintProgress, tracker);
        break;
    }
  } finally {
    ctx.restore();
  }

  return {
    blockId: spec.blockId,
    kind: spec.kind,
    aspectRatio: spec.aspectRatio,
    locale: spec.locale,
    frameIndex,
    timestampSec,
    progress01: Number(progress01.toFixed(6)),
    activeTransition,
    chromaticOffsetPx: transform.chromaticOffsetPx,
    freezeFrameHold: transform.freezeFrameHold,
    fontFamiliesUsed: Array.from(tracker.fonts),
    minLineHeightRatio:
      tracker.minLineHeightRatio === Number.POSITIVE_INFINITY
        ? HYPERFRAMES_MIN_VIETNAMESE_LINE_HEIGHT_RATIO
        : Number(tracker.minLineHeightRatio.toFixed(4)),
    safeZone,
    paintedTextFragments: tracker.texts,
  };
}
