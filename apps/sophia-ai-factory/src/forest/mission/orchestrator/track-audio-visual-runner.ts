/**
 * Parallel Audio & Visual Execution Coordinator.
 *
 * Layer: forest (imports seed + tree only; zero land imports).
 *
 * @module forest/mission/orchestrator/track-audio-visual-runner
 */

import {
  type MissionTrackStatus,
  type MultiTrackAudioResult,
  type MultiTrackVisualResult,
  type ScriptScene,
} from '@/tree/mission';
import { MissionError } from '@/tree/mission/types';
import type { MultiTrackProviders } from '@/forest/ai/provider-factory';
import { runAudioTrack } from './track-audio';
import { runVisualTrack } from './track-visual';

function isAbortError(reason: unknown): boolean {
  return (
    (reason instanceof MissionError && reason.code === 'ABORTED') ||
    (reason instanceof Error && reason.message.toLowerCase().includes('cancelled'))
  );
}

function linkAbortController(signal?: AbortSignal): AbortController {
  const abortController = new AbortController();
  if (signal?.aborted) {
    abortController.abort(signal.reason);
  } else if (signal) {
    signal.addEventListener('abort', () => abortController.abort(signal?.reason), { once: true });
  }
  return abortController;
}

function resolveParallelTrackError(
  audioSettled: PromiseSettledResult<MultiTrackAudioResult>,
  visualSettled: PromiseSettledResult<MultiTrackVisualResult>,
  trackStatus: MissionTrackStatus,
): unknown {
  let rootErr: unknown;
  if (audioSettled.status === 'rejected' && visualSettled.status === 'rejected') {
    rootErr = !isAbortError(audioSettled.reason) ? audioSettled.reason : visualSettled.reason;
  } else if (audioSettled.status === 'rejected') {
    rootErr = audioSettled.reason;
  } else {
    rootErr = (visualSettled as PromiseRejectedResult).reason;
  }

  if (audioSettled.status === 'rejected' && trackStatus.audio === 'running') {
    trackStatus.audio = isAbortError(audioSettled.reason) ? 'cancelled' : 'failed';
  }
  if (visualSettled.status === 'rejected' && trackStatus.visual === 'running') {
    trackStatus.visual = isAbortError(visualSettled.reason) ? 'cancelled' : 'failed';
  }
  return rootErr;
}

export async function runAudioAndVisualTracks(params: {
  providers: MultiTrackProviders;
  scenes: ScriptScene[];
  fullNarration: string;
  creatorId: string;
  workspaceId: string;
  missionId: string;
  targetDuration: number;
  rawRatio?: string;
  voiceId?: string;
  voiceStyle?: string;
  trackStatus: MissionTrackStatus;
  signal?: AbortSignal;
}): Promise<{
  audioResult: MultiTrackAudioResult;
  visualResult: MultiTrackVisualResult;
}> {
  const {
    providers,
    scenes,
    fullNarration,
    creatorId,
    workspaceId,
    missionId,
    targetDuration,
    rawRatio,
    voiceId,
    voiceStyle,
    trackStatus,
    signal,
  } = params;

  const abortController = linkAbortController(signal);
  const { signal: parallelSignal } = abortController;

  const [audioSettled, visualSettled] = await Promise.allSettled([
    runAudioTrack({
      providers,
      fullNarration,
      creatorId,
      workspaceId,
      missionId,
      targetDuration,
      voiceId,
      voiceStyle,
      trackStatus,
      parallelSignal,
      abortController,
    }),
    runVisualTrack({
      providers,
      scenes,
      workspaceId,
      missionId,
      rawRatio,
      trackStatus,
      parallelSignal,
      abortController,
    }),
  ]);

  if (audioSettled.status === 'rejected' || visualSettled.status === 'rejected') {
    throw resolveParallelTrackError(audioSettled, visualSettled, trackStatus);
  }

  return {
    audioResult: audioSettled.value,
    visualResult: visualSettled.value,
  };
}
