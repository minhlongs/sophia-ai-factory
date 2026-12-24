/**
 * Storyboard Generator
 *
 * Deterministically aligns script narration with blueprint scenes and computes millisecond timings.
 * Layer: tree (domain reusable storyboard calculation)
 * @module tree/video/prompts/storyboard-generator
 */

import type { VideoBlueprint, StoryboardSceneSpec } from '@/seed/config/video-blueprints/blueprint-types';
import type {
  HybridSceneGraph,
  HybridSceneSegment,
  WordCaptionTimestamp,
} from '@/seed/types/persona-profile';
import { alignWordsToSegment } from '../render/karaoke-caption-layout';

export interface CalculatedStoryboardScene {
  sceneIndex: number;
  name: string;
  startMs: number;
  endMs: number;
  durationMs: number;
  narrationText: string;
  visualPrompt: string;
  cameraMotion: string;
  sfxCue: string;
  overlayText: string;
  pacingDesc: string;
}

export interface StoryboardPlan {
  blueprintId: string;
  totalDurationMs: number;
  aspectRatio: string;
  scenes: CalculatedStoryboardScene[];
}

export interface HybridProofBeatInput {
  narration: string;
  headline?: string;
  zoomTarget?: { x: number; y: number; scale: number };
}

export interface BuildHybridSceneGraphParams {
  hookLine: string;
  proofBeats: HybridProofBeatInput[];
  payoffCta: string;
  totalDurationMs?: number;
}

const DEFAULT_HYBRID_DURATION_MS = 60_000;
const DEFAULT_HOOK_END_MS = 3_500;
const DEFAULT_PROOF_END_MS = 48_000;
const MIN_HYBRID_DURATION_MS = 6_000;

export function generateStoryboardFromBlueprint(
  blueprint: VideoBlueprint,
  narrationScenes: string[] = [],
): StoryboardPlan {
  const calculatedScenes: CalculatedStoryboardScene[] = blueprint.scenes.map((sceneSpec: StoryboardSceneSpec) => {
    const startMs = Math.round(sceneSpec.startSec * 1000);
    const endMs = Math.round(sceneSpec.endSec * 1000);
    const durationMs = endMs - startMs;
    const narrationText = narrationScenes[sceneSpec.sceneIndex] || '';

    return {
      sceneIndex: sceneSpec.sceneIndex,
      name: sceneSpec.name,
      startMs,
      endMs,
      durationMs,
      narrationText,
      visualPrompt: sceneSpec.visualPrompt,
      cameraMotion: sceneSpec.cameraMotion || 'Static Centered',
      sfxCue: sceneSpec.sfxCue || 'None',
      overlayText: sceneSpec.overlayText || '',
      pacingDesc: sceneSpec.pacingDesc,
    };
  });

  const totalDurationMs = blueprint.defaultDurationSec * 1000;

  return {
    blueprintId: blueprint.id,
    totalDurationMs,
    aspectRatio: blueprint.aspectRatio,
    scenes: calculatedScenes,
  };
}

/**
 * Builds a deterministic Hybrid 20/80 9:16 scene graph:
 * - 0-3500ms: `aroll_hook` (full-screen avatar, `showPipAvatar: false`)
 * - 3500-48000ms: `broll_ui_proof` beats (`showPipAvatar: true`, 2.5-3.5s cadence for ~13-18 beats)
 * - 48000-60000ms: `payoff_cta` (full-screen payoff + KOL Toolkit Hub CTA)
 */
export function buildHybridSceneGraph(params: BuildHybridSceneGraphParams): HybridSceneGraph {
  const totalDurationMs = Math.max(
    MIN_HYBRID_DURATION_MS,
    Math.round(params.totalDurationMs ?? DEFAULT_HYBRID_DURATION_MS),
  );

  const isDefaultDuration = totalDurationMs === DEFAULT_HYBRID_DURATION_MS;
  const hookEndMs = isDefaultDuration
    ? DEFAULT_HOOK_END_MS
    : Math.round(totalDurationMs * (DEFAULT_HOOK_END_MS / DEFAULT_HYBRID_DURATION_MS));
  const proofEndMs = isDefaultDuration
    ? DEFAULT_PROOF_END_MS
    : Math.round(totalDurationMs * (DEFAULT_PROOF_END_MS / DEFAULT_HYBRID_DURATION_MS));

  const segments: HybridSceneSegment[] = [
    {
      id: 'seg-hook',
      role: 'aroll_hook',
      startMs: 0,
      endMs: hookEndMs,
      narration: params.hookLine.trim(),
      showPipAvatar: false,
    },
  ];

  const proofWindowMs = Math.max(0, proofEndMs - hookEndMs);
  const beatCount = params.proofBeats.length;

  if (beatCount > 0 && proofWindowMs > 0) {
    let cursorMs = hookEndMs;
    for (let i = 0; i < beatCount; i += 1) {
      const beat = params.proofBeats[i]!;
      const isLast = i === beatCount - 1;
      const nextMs = isLast
        ? proofEndMs
        : hookEndMs + Math.round(((i + 1) / beatCount) * proofWindowMs);

      segments.push({
        id: `seg-proof-${i + 1}`,
        role: 'broll_ui_proof',
        startMs: cursorMs,
        endMs: nextMs,
        narration: beat.narration.trim(),
        overlayHeadline: beat.headline?.trim() || undefined,
        showPipAvatar: true,
        pipPosition: 'bottom-right',
        zoomTarget: beat.zoomTarget
          ? {
              x: Math.min(Math.max(beat.zoomTarget.x, 0), 1),
              y: Math.min(Math.max(beat.zoomTarget.y, 0), 1),
              scale: Math.min(Math.max(beat.zoomTarget.scale, 1), 2.5),
            }
          : undefined,
      });
      cursorMs = nextMs;
    }
  }

  segments.push({
    id: 'seg-payoff',
    role: 'payoff_cta',
    startMs: proofEndMs,
    endMs: totalDurationMs,
    narration: params.payoffCta.trim(),
    showPipAvatar: false,
  });

  const captions: WordCaptionTimestamp[] = [];
  let screenDurationMs = 0;

  for (const segment of segments) {
    if (segment.role === 'broll_ui_proof') {
      screenDurationMs += Math.max(0, segment.endMs - segment.startMs);
    }
    const aligned = alignWordsToSegment(segment.narration, segment.startMs, segment.endMs);
    captions.push(...aligned);
  }

  const screenRatioPct = Math.round((screenDurationMs / totalDurationMs) * 100);
  const avatarRatioPct = 100 - screenRatioPct;

  return {
    version: '1.0',
    aspectRatio: '9:16',
    totalDurationMs,
    avatarRatioPct,
    screenRatioPct,
    segments,
    captions,
  };
}
