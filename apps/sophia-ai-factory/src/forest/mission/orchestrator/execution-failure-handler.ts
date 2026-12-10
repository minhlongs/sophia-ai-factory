/**
 * Execution Failure & Cancellation Handler.
 *
 * Layer: forest (imports seed + tree only; zero land imports).
 *
 * @module forest/mission/orchestrator/execution-failure-handler
 */

import { logger } from '@/seed/utils/logger-utility';
import type { CreativeMissionStatus } from '@/seed/types/creative-economy';
import {
  clearTrackStatusCache,
  type MissionTrackStatus,
  type MultiTrackExecutionResult,
} from '@/tree/mission';
import { MissionError } from '@/tree/mission/types';
import { saveCheckpoint, transitionStatusCAS } from './checkpoint-cas';

function isExecutionCancelled(err: unknown, signal?: AbortSignal): boolean {
  return (
    (err instanceof MissionError && err.code === 'MISSION_CANCELLED') ||
    Boolean(signal?.aborted) ||
    (err instanceof Error && err.message.toLowerCase().includes("'cancelled'"))
  );
}

function formatExecutionError(err: unknown): string {
  if (err instanceof MissionError) {
    return `[${err.code}] ${err.message}`;
  }
  return err instanceof Error ? err.message : String(err);
}

function markRunningTracksStopped(
  trackStatus: MissionTrackStatus,
  terminalTrackState: 'cancelled' | 'failed',
): void {
  const keys: Array<keyof MissionTrackStatus> = ['script', 'audio', 'visual', 'video'];
  for (const key of keys) {
    if (trackStatus[key] === 'running') {
      trackStatus[key] = terminalTrackState;
    }
  }
}

async function persistFailureState(
  missionId: string,
  trackStatus: MissionTrackStatus,
  targetStatus: CreativeMissionStatus,
  targetPhase: string,
  checkpointCallback?: (trackStatus: MissionTrackStatus, phase: string) => Promise<void> | void,
): Promise<void> {
  try {
    await transitionStatusCAS(missionId, 'running', targetStatus, targetPhase);
  } catch {
    // Ignore CAS error if already modified out-of-band
  }

  try {
    await saveCheckpoint(missionId, trackStatus, targetPhase, ['running', targetStatus]);
  } catch {
    // Non-fatal
  }
  clearTrackStatusCache(missionId);

  if (checkpointCallback) {
    try {
      await checkpointCallback(trackStatus, targetPhase);
    } catch {
      // non-fatal
    }
  }
}

export async function handleExecutionFailure(params: {
  err: unknown;
  missionId: string;
  workspaceId: string;
  trackStatus: MissionTrackStatus;
  resultTracks: MultiTrackExecutionResult['tracks'];
  signal?: AbortSignal;
  checkpointCallback?: (trackStatus: MissionTrackStatus, phase: string) => Promise<void> | void;
}): Promise<MultiTrackExecutionResult> {
  const {
    err,
    missionId,
    workspaceId,
    trackStatus,
    resultTracks,
    signal,
    checkpointCallback,
  } = params;

  const isCancelled = isExecutionCancelled(err, signal);
  const error = formatExecutionError(err);
  const targetStatus: CreativeMissionStatus = isCancelled ? 'cancelled' : 'failed';
  const targetPhase = isCancelled ? 'cancelled' : 'failed';

  markRunningTracksStopped(trackStatus, isCancelled ? 'cancelled' : 'failed');

  logger.error('[MultiTrackOrchestrator] Multi-track execution failed', {
    missionId,
    trackStatus,
    isCancelled,
    error,
  });

  await persistFailureState(missionId, trackStatus, targetStatus, targetPhase, checkpointCallback);

  return {
    success: false,
    missionId,
    workspaceId,
    status: targetStatus,
    currentPhase: targetPhase,
    trackStatus,
    tracks: resultTracks,
    error,
  };
}
