/**
 * Pure mapper converting a NicheVideoCampaignPlan (and optional inline-edited
 * SophiaVideoTimeline + DispatchedHandoverContext) into a Sophia Flow
 * SceneBuilderProject for 60fps browser WebCodecs editing & export.
 *
 * @module components/video-studio/flow-scenebuilder/niche-plan-to-scenebuilder
 */

import type { SophiaVideoTimeline } from '@/seed/types/video-timeline-schema';
import type { NicheVideoCampaignPlan } from '@/tree/video/blueprints/niche-video-service';
import type { DispatchedHandoverContext } from '@/components/niche-studio/inline-handover-render-panel';
import {
  createStarterAffiliateFlowProject,
  rebuildProjectCaptions,
} from './scenebuilder-starter-project';
import type {
  KolCompositeMode,
  SceneBuilderBeat,
  SceneBuilderBeatPhase,
  SceneBuilderFocalClick,
  SceneBuilderLocale,
  SceneBuilderProject,
} from './scenebuilder-types';

export interface BuildSceneBuilderProjectFromNichePlanParams {
  readonly plan: NicheVideoCampaignPlan;
  readonly timeline?: SophiaVideoTimeline | null;
  readonly handover?: DispatchedHandoverContext | null;
  readonly locale: SceneBuilderLocale;
}

const MAX_FLOW_BEATS = 5;
const MIN_BEAT_DURATION_MS = 1000;

function extractHostnameSafe(rawUrl?: string | null): string | undefined {
  if (!rawUrl) return undefined;
  try {
    return new URL(rawUrl).hostname || undefined;
  } catch {
    return undefined;
  }
}

function resolveBeatPhaseAndMode(
  idx: number,
  total: number,
): { phase: SceneBuilderBeatPhase; kolMode: KolCompositeMode } {
  if (idx === 0) return { phase: 'hook', kolMode: 'fullscreen_cutback' };
  if (idx === total - 1) return { phase: 'cta_toast', kolMode: 'fullscreen_cutback' };
  if (idx === 1) return { phase: 'agitation', kolMode: 'split_bottom_40' };
  if (idx === total - 2 && total >= 4) return { phase: 'roi_proof', kolMode: 'split_bottom_40' };
  return { phase: 'micro_demo', kolMode: 'split_bottom_40' };
}

function buildBeatsFromTimeline(
  plan: NicheVideoCampaignPlan,
  timeline: SophiaVideoTimeline,
  productName: string,
  locale: SceneBuilderLocale,
): SceneBuilderBeat[] {
  const scenes = timeline.scenes.slice(0, MAX_FLOW_BEATS);
  const fps = timeline.fps || 30;
  const roiBadgeText = locale === 'vi' ? '$0.00 chi phí · 0B R2' : '$0.00 COGS · 0B R2';

  return scenes.map((scene, idx) => {
    const startSec = scene.startFrame / fps;
    const endSec = (scene.startFrame + scene.durationInFrames) / fps;
    const startMs = Math.round(startSec * 1000);
    const endMs = Math.max(startMs + MIN_BEAT_DURATION_MS, Math.round(endSec * 1000));
    const { phase, kolMode } = resolveBeatPhaseAndMode(idx, scenes.length);
    const fallbackScene = plan.storyboard.scenes[idx];

    const overlappingCaptions = timeline.captions
      .filter((c) => c.endSec > startSec && c.startSec < endSec)
      .map((c) => c.text.trim())
      .filter(Boolean)
      .join(' ');

    const stepTitle = scene.headline.trim() || fallbackScene?.name || productName;
    const screenCaption = scene.headline.trim() || fallbackScene?.overlayText || productName;
    const scriptLine =
      overlappingCaptions ||
      scene.subheadline?.trim() ||
      fallbackScene?.narrationText?.trim() ||
      stepTitle;

    return {
      id: `niche-beat-${idx + 1}-${phase}`,
      index: idx + 1,
      startMs,
      endMs,
      phase,
      kolMode,
      stepTitle,
      screenCaption,
      scriptLine,
      ...(phase === 'roi_proof' ? { roiBadge: roiBadgeText } : {}),
    };
  });
}

function buildBeatsFromStoryboard(
  plan: NicheVideoCampaignPlan,
  productName: string,
  locale: SceneBuilderLocale,
): SceneBuilderBeat[] {
  const scenes = plan.storyboard.scenes.slice(0, MAX_FLOW_BEATS);
  const roiBadgeText = locale === 'vi' ? '$0.00 chi phí · 0B R2' : '$0.00 COGS · 0B R2';
  let cursorMs = 0;

  return scenes.map((scene, idx) => {
    const durationMs = Math.max(MIN_BEAT_DURATION_MS, scene.durationMs || 4000);
    const startMs = cursorMs;
    const endMs = startMs + durationMs;
    cursorMs = endMs;
    const { phase, kolMode } = resolveBeatPhaseAndMode(idx, scenes.length);

    const stepTitle = (scene.overlayText || scene.name || productName).trim();
    const screenCaption = (scene.overlayText || scene.name || productName).trim();
    const scriptLine = (scene.narrationText || scene.overlayText || scene.name || productName).trim();

    return {
      id: `niche-beat-${idx + 1}-${phase}`,
      index: idx + 1,
      startMs,
      endMs,
      phase,
      kolMode,
      stepTitle,
      screenCaption,
      scriptLine,
      ...(phase === 'roi_proof' ? { roiBadge: roiBadgeText } : {}),
    };
  });
}

function scaleFocalClicks(
  starterClicks: readonly SceneBuilderFocalClick[],
  starterDurationMs: number,
  targetDurationMs: number,
): SceneBuilderFocalClick[] {
  const ratio = starterDurationMs > 0 ? targetDurationMs / starterDurationMs : 1;
  return starterClicks.map((click) => ({
    ...click,
    timestampMs: Math.min(
      Math.max(0, Math.round(click.timestampMs * ratio)),
      Math.max(0, targetDurationMs - 500),
    ),
  }));
}

export function buildSceneBuilderProjectFromNichePlan({
  plan,
  timeline,
  handover,
  locale,
}: BuildSceneBuilderProjectFromNichePlanParams): SceneBuilderProject {
  const starter = createStarterAffiliateFlowProject(locale);
  const productName = plan.productName.trim() || starter.ingredients.productName;
  const productDomain =
    extractHostnameSafe(handover?.productUrl) ?? extractHostnameSafe(plan.trackedUrl);
  const couponCode = handover?.vanityCoupon?.trim() || starter.couponCode;

  let beats: SceneBuilderBeat[];
  if (timeline && timeline.scenes.length > 0) {
    beats = buildBeatsFromTimeline(plan, timeline, productName, locale);
  } else if (plan.storyboard.scenes.length > 0) {
    beats = buildBeatsFromStoryboard(plan, productName, locale);
  } else {
    beats = starter.beats.map((b) => ({ ...b }));
  }

  const durationMs = Math.max(
    MIN_BEAT_DURATION_MS,
    beats[beats.length - 1]?.endMs ?? starter.durationMs,
  );
  const topHookBadge = beats[0]?.stepTitle.trim() || starter.topHookBadge;

  return {
    ...starter,
    id: `niche-${plan.planId}`,
    locale,
    durationMs,
    topHookBadge,
    couponCode,
    ingredients: {
      ...starter.ingredients,
      productName,
      ...(productDomain ? { productDomain } : {}),
    },
    beats,
    focalClicks: scaleFocalClicks(starter.focalClicks, starter.durationMs, durationMs),
    captions: rebuildProjectCaptions(beats),
  };
}
