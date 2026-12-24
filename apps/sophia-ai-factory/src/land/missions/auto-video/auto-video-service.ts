/**
 * Auto Video Mission Execution Service
 *
 * Layer: land
 *
 * @module land/missions/auto-video/auto-video-service
 */

import { getAffiliateKillSwitchState } from '@/tree/affiliate/kill-switch/kill-switch-store';
import {
  AutoVideoMissionError,
  type AutoVideoMissionInput,
  type AutoVideoMissionResult,
} from './types';
import { buildMissionScript, buildMissionDescription } from './prompt-builder';
import { submitMissionVideo, scheduleMissionPublish } from './mission-scheduler';
import {
  insertMissionRow,
  markMissionBlocked,
  markMissionFailed,
  markMissionInProgress,
  markMissionSucceeded,
} from './auto-video-persistence';

function resolveMissionStatus(
  video: AutoVideoMissionResult['video'],
  publish: AutoVideoMissionResult['publish'],
): {
  status: AutoVideoMissionResult['status'];
  blockReason?: AutoVideoMissionResult['blockReason'];
} {
  const publishIncomplete = Boolean(publish && ('skipped' in publish || 'failed' in publish));
  if (!video?.videoId) {
    return { status: 'blocked', blockReason: 'NO_BYOK' };
  }
  if (publishIncomplete) {
    return { status: 'blocked', blockReason: 'PUBLISH_FAILED' };
  }
  if (video.status !== 'completed') {
    // A submitted HeyGen job is a queued render, not a finished video.
    return { status: 'render_queued' };
  }
  return { status: 'succeeded' };
}

async function persistMissionOutcome(
  missionId: string,
  result: AutoVideoMissionResult,
): Promise<void> {
  if (result.status === 'succeeded') {
    await markMissionSucceeded(missionId, result);
  } else if (result.status === 'render_queued') {
    await markMissionInProgress(missionId, result);
  } else {
    await markMissionBlocked(missionId, result.blockReason ?? 'UNKNOWN', result);
  }
}

async function recordAndRethrowMissionError(
  err: unknown,
  missionId: string,
): Promise<never> {
  if (err instanceof AutoVideoMissionError) {
    if (err.missionId) {
      await markMissionFailed(err.missionId, err.code, err.message);
    }
    throw err;
  }
  const msg = err instanceof Error ? err.message : String(err);
  await markMissionFailed(missionId, 'PERSIST_FAILED', msg);
  throw new AutoVideoMissionError('PERSIST_FAILED', msg, missionId);
}

/** End-to-end autonomous mission. Persists progress; throws AutoVideoMissionError on any failure. */
export async function runAutoVideoMission(
  input: AutoVideoMissionInput,
): Promise<AutoVideoMissionResult> {
  if (!input.topic?.trim()) {
    throw new AutoVideoMissionError('EMPTY_TOPIC', 'topic is required');
  }

  const tenantId = input.tenantId ?? input.userId;

  // Fail closed: an unreadable halt state must not queue a mission.
  const killState = await getAffiliateKillSwitchState(tenantId);
  if (killState.active || !killState.known) {
    throw new AutoVideoMissionError(
      killState.known ? 'KILL_SWITCH_ACTIVE' : 'KILL_SWITCH_UNKNOWN',
      killState.known
        ? 'Affiliate emergency kill switch is active for this workspace'
        : 'Affiliate emergency kill switch state unreadable — failing closed',
    );
  }

  const missionId = await insertMissionRow(input.userId, input);
  const primaryLanguage = input.primaryLanguage ?? 'en';

  try {
    // Step 1 & 2: SEO script generation and optional translation
    const script = await buildMissionScript(input, missionId, primaryLanguage);

    // Step 3: Affiliate-enriched description
    const description = await buildMissionDescription(input, script.primary.body, missionId);

    // Step 4: Optional HeyGen video render submit
    const title = script.primary.suggestedTitles[0] ?? input.topic;
    const video = await submitMissionVideo(input, script.primary.body, title, missionId);

    // Step 5: Optional publish schedule. Caption keeps the approved affiliate
    // link from the description when one is present; a title alone is not a CTA.
    const caption = description.body.includes('http') ? `${title}\n\n${description.body}` : title;
    const publish = await scheduleMissionPublish(input, video, caption, missionId);

    const { status, blockReason } = resolveMissionStatus(video, publish);
    const result: AutoVideoMissionResult = {
      missionId,
      script,
      description,
      video,
      publish,
      status,
      ...(blockReason ? { blockReason } : {}),
    };

    await persistMissionOutcome(missionId, result);
    return result;
  } catch (err) {
    return recordAndRethrowMissionError(err, missionId);
  }
}
