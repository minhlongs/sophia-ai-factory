/**
 * Canonical Sophia Flow Multi-Track NLE Project IR & 21.5s 5-Beat Compiler.
 *
 * Layer: seed/video/flow-nle (pure deterministic compiler)
 * @module seed/video/flow-nle/flow-project-ir
 */

import {
  SophiaFlowProjectIRSchema,
  type FlowCaptionWord,
  type FlowFocalKeyframe,
  type FlowHandheldAuthenticity,
  type FlowProductDemoSource,
  type SophiaFlowIngredients,
  type SophiaFlowProjectIR,
} from './flow-project-ir-schemas';

export * from './flow-project-ir-schemas';

export const DEFAULT_SAAS_DEMO_PLAYBACK_RATE = 1.65;

export interface CompileDefaultFlowIRInput {
  readonly ingredients: SophiaFlowIngredients;
  readonly kolVideoUrl: string;
  readonly voiceoverUrl: string;
  readonly voiceoverDurationMs?: number;
  readonly veo31ContinuityUrl?: string;
  readonly ambientFoleyUrl?: string;
  readonly persistentTopBadge?: string;
  readonly preferredLayout?: 'pip_bottom_right' | 'split_bottom_40';
  readonly demoPlaybackRate?: number;
  readonly captionWords?: readonly FlowCaptionWord[];
  readonly roiHeadline?: string;
  readonly roiSubline?: string;
  readonly couponCode?: string;
  readonly ctaHeadline?: string;
  readonly ctaSubline?: string;
  readonly handheldAuthenticity?: FlowHandheldAuthenticity;
}

const CANONICAL_DURATION_MS = 21_500;

export function parseSophiaFlowProjectIR(input: unknown): SophiaFlowProjectIR {
  return SophiaFlowProjectIRSchema.parse(input);
}

function clampDurationMs(rawMs?: number): number {
  const base = Number.isFinite(rawMs) ? Math.round(rawMs as number) : CANONICAL_DURATION_MS;
  return Math.min(26_000, Math.max(18_000, base));
}

function scaleCut(canonicalMs: number, durationMs: number): number {
  return durationMs === CANONICAL_DURATION_MS
    ? canonicalMs
    : Math.round((canonicalMs / CANONICAL_DURATION_MS) * durationMs);
}

function resolveDemoMediaUrl(
  source: FlowProductDemoSource,
  stepIndex: 0 | 1 | 2,
): string | undefined {
  if (source.kind === 'screen_video') return source.videoUrl;
  return source.screenshots[stepIndex] ?? source.screenshots[0];
}

function buildCutKeyframes(
  source: FlowProductDemoSource,
  startMs: number,
  endMs: number,
  stepIndex: 0 | 1 | 2,
): readonly FlowFocalKeyframe[] {
  if (source.kind === 'screen_video') {
    const inWindow = source.focalClicks.filter((k) => k.atMs >= startMs && k.atMs < endMs);
    if (inWindow.length > 0) return inWindow;
  }
  const midMs = Math.round(startMs + (endMs - startMs) * 0.42);
  const targets: readonly [number, number, 'ui_click' | 'soft_whoosh', string][] = [
    [0.42, 0.34, 'soft_whoosh', 'Input'],
    [0.64, 0.52, 'ui_click', 'Action Click'],
    [0.5, 0.44, 'ui_click', 'Real Output'],
  ];
  const [normX, normY, sfx, label] = targets[stepIndex];
  return [{ atMs: midMs, normX, normY, zoom: 1.85, holdMs: 1200, label, sfx }];
}

/**
 * Compiles the canonical 5-Beat 21.5s Anti-Ad Micro-Demo Timeline IR.
 */
export function compileDefault21sAffiliateFlowIR(
  input: CompileDefaultFlowIRInput,
): SophiaFlowProjectIR {
  const durationMs = clampDurationMs(input.voiceoverDurationMs);
  const activeMode = input.preferredLayout ?? 'split_bottom_40';
  const demoPlaybackRate = input.demoPlaybackRate ?? DEFAULT_SAAS_DEMO_PLAYBACK_RATE;
  const s = (ms: number) => scaleCut(ms, durationMs);

  const b1FlashStart = s(1_800);
  const b1FlashEnd = s(2_500);
  const b1End = s(2_800);
  const b2End = s(6_200);
  const b3Cut1End = s(9_300);
  const b3Cut2End = s(12_400);
  const b3End = s(15_500);
  const b4End = s(18_500);

  const demoSrc = input.ingredients.productDemoSource;
  const productLabel = demoSrc.kind === 'interactive_steps' ? demoSrc.productName : 'Live Demo';
  const coupon = input.couponCode ?? 'SOPHIA30';

  const makeDemoCut = (startMs: number, endMs: number, stepIndex: 0 | 1 | 2) => ({
    startMs,
    endMs,
    kind: 'guided_micro_demo' as const,
    mediaUrl: resolveDemoMediaUrl(demoSrc, stepIndex),
    stepIndex,
    focalKeyframes: buildCutKeyframes(demoSrc, startMs, endMs, stepIndex),
    playbackRate: demoPlaybackRate,
  });

  const ir: SophiaFlowProjectIR = {
    version: '1.0',
    width: 1080,
    height: 1920,
    fps: 30,
    durationMs,
    persistentTopBadge: input.persistentTopBadge ?? `${productLabel} • 21s Proof`,
    ingredients: input.ingredients,
    kolTrack: [
      { startMs: 0, endMs: b1End, mode: 'fullscreen', videoUrl: input.kolVideoUrl },
      { startMs: b1End, endMs: b4End, mode: activeMode, videoUrl: input.kolVideoUrl },
      { startMs: b4End, endMs: durationMs, mode: 'fullscreen', videoUrl: input.kolVideoUrl },
    ],
    canvasTrack: [
      { startMs: 0, endMs: b1FlashStart, kind: 'kol_primary', mediaUrl: input.kolVideoUrl },
      {
        startMs: b1FlashStart,
        endMs: b1FlashEnd,
        kind: 'guided_micro_demo',
        mediaUrl: resolveDemoMediaUrl(demoSrc, 0),
        stepIndex: 0,
        focalKeyframes: [
          { atMs: b1FlashStart + 250, normX: 0.5, normY: 0.42, zoom: 1.45, holdMs: 400, sfx: 'soft_whoosh' },
        ],
        playbackRate: demoPlaybackRate,
      },
      { startMs: b1FlashEnd, endMs: b1End, kind: 'kol_primary', mediaUrl: input.kolVideoUrl },
      { startMs: b1End, endMs: b2End, kind: 'veo31_continuity', mediaUrl: input.veo31ContinuityUrl },
      makeDemoCut(b2End, b3Cut1End, 0),
      makeDemoCut(b3Cut1End, b3Cut2End, 1),
      makeDemoCut(b3Cut2End, b3End, 2),
      {
        startMs: b3End,
        endMs: b4End,
        kind: 'guided_micro_demo',
        mediaUrl: resolveDemoMediaUrl(demoSrc, 2),
        stepIndex: 2,
        focalKeyframes: [
          { atMs: b3End + 600, normX: 0.52, normY: 0.48, zoom: 1.35, holdMs: 1400, sfx: 'soft_whoosh' },
        ],
        playbackRate: demoPlaybackRate,
      },
      { startMs: b4End, endMs: durationMs, kind: 'kol_primary', mediaUrl: input.kolVideoUrl },
    ],
    captionWords: input.captionWords ?? [],
    overlays: [
      {
        kind: 'roi_pricing_pill',
        startMs: b3End,
        endMs: b4End,
        headline:
          input.roiHeadline ??
          (demoSrc.kind === 'interactive_steps' && demoSrc.pricingSignal
            ? demoSrc.pricingSignal
            : '3x Faster Workflow • Real Output'),
        subline: input.roiSubline ?? 'Measured live on real dashboard',
      },
      {
        kind: 'cta_coupon_toast',
        startMs: b4End,
        endMs: durationMs,
        headline: input.ctaHeadline ?? `Code: ${coupon} • Free Trial Pinned Below 👇`,
        subline: input.ctaSubline ?? 'Tap pinned link to start in 60 seconds',
        couponCode: coupon,
      },
    ],
    audio: {
      voiceoverUrl: input.voiceoverUrl,
      ambientFoleyUrl: input.ambientFoleyUrl,
      ambientGainDb: -24,
      sfxGainDb: -14,
    },
    ...(input.handheldAuthenticity ? { handheldAuthenticity: input.handheldAuthenticity } : {}),
  };

  return parseSophiaFlowProjectIR(ir);
}
