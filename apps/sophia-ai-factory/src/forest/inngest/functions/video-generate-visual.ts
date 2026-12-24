/**
 * Visual generation providers for the video pipeline.
 *
 * Each provider initiates a job and polls until completion.
 * Sleep is injected via callback so the module stays framework-agnostic.
 *
 * @module forest/inngest/functions/video-generate-visual
 */

import { logger } from '@/seed/utils/logger-utility';
import { DEFAULT_HEYGEN_AVATAR_ID, DEFAULT_HEYGEN_VOICE_ID } from '@/seed/ai/video-generator';
// eslint-disable-next-line no-restricted-imports -- forest→land orchestration: video generation service clients
import { getHeyGenClient } from '@/land/heygen/heygen-client';
import { POLL_INTERVAL_MS, POLL_MAX_ATTEMPTS } from './video-generate-helpers';
import {
  type VisualProviderResult,
  type SleepFn,
  type RunStepFn,
  pollDidVideo,
  pollWanVideo,
} from './video-generate-visual-providers';

export {
  type VisualProviderResult,
  type SleepFn,
  type RunStepFn,
  pollDidVideo,
  pollWanVideo,
};

const defaultRunStep: RunStepFn = (_label, fn) => fn();

// ── HeyGen ────────────────────────────────────────────────────────────────

export async function pollHeyGenVideo(
  userId: string,
  prompt: string,
  missionId: string,
  sleep: SleepFn,
  runStep: RunStepFn = defaultRunStep,
): Promise<VisualProviderResult> {
  const videoId = await runStep('heygen-submit', async () => {
    const heygenClient = await getHeyGenClient(userId);
    if (!heygenClient) return null;
    try {
      return await heygenClient.createVideo({
        avatarId: DEFAULT_HEYGEN_AVATAR_ID,
        voiceId: DEFAULT_HEYGEN_VOICE_ID,
        script: prompt,
        title: missionId,
      });
    } catch (err) {
      logger.warn('[videoGenerate] HeyGen creation error', { error: err });
      return null;
    }
  });

  if (!videoId) return { videoUrl: null, provider: 'heygen' };

  for (let attempt = 0; attempt < POLL_MAX_ATTEMPTS; attempt++) {
    await sleep(`heygen-poll-${attempt}`, POLL_INTERVAL_MS);
    const pollResult = await runStep(`heygen-poll-check-${attempt}`, async () => {
      const heygenClient = await getHeyGenClient(userId);
      if (!heygenClient) return { state: 'abort' as const };
      try {
        const status = await heygenClient.getVideoStatus(videoId);
        if (status.status === 'completed' && status.video_url) {
          return { state: 'done' as const, videoUrl: status.video_url };
        }
        if (status.status === 'failed') {
          logger.warn('[videoGenerate] HeyGen video failed', { videoId, error: status.error });
          return { state: 'abort' as const };
        }
        return { state: 'pending' as const };
      } catch (err) {
        logger.warn('[videoGenerate] HeyGen polling error', { error: err });
        return { state: 'abort' as const };
      }
    });

    if (pollResult.state === 'done') {
      return { videoUrl: pollResult.videoUrl, provider: 'heygen' };
    }
    if (pollResult.state === 'abort') break;
  }

  return { videoUrl: null, provider: 'heygen' };
}
