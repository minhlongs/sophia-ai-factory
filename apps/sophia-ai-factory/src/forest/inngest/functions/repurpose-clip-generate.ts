import { inngest } from '@/seed/inngest/client';
import {
  updateRepurposeClipStatus,
  incrementRepurposeProgress,
  updateRepurposeJobStatus,
} from '@/seed/db/repositories/repurpose-jobs-repo';
import { logger } from '@/seed/utils/logger-utility';
import { getD1 } from '@/seed/db/client';
import { assertSafePublicHttpsUrl } from '@/seed/security/public-url-ssrf-guard';
import { generateSubtitles } from '@/land/video/assembly/subtitle-generator';
import { composeFinalVideo, applyBrandKit } from '@/land/video/assembly/composer-ffmpeg';

type D1Client = NonNullable<Awaited<ReturnType<typeof getD1>>>;

function isDirectUrlCandidate(value: string): boolean {
  return /^https?:\/\//i.test(value.trim());
}

async function resolveSourceVisualKey(
  db: D1Client,
  sourceVideoId: string,
  userId: string,
  eventVideoUrl: string,
): Promise<{ visualR2Key: string; directUrl: boolean }> {
  if (isDirectUrlCandidate(sourceVideoId)) {
    assertSafePublicHttpsUrl(sourceVideoId);
    return { visualR2Key: sourceVideoId.trim(), directUrl: true };
  }

  const video = await db
    .prepare('SELECT video_url, r2_key FROM videos WHERE id = ? AND user_id = ? LIMIT 1')
    .bind(sourceVideoId, userId)
    .first<{ video_url: string | null; r2_key: string | null }>();

  if (!video) {
    throw new Error(`Source video ${sourceVideoId} not found`);
  }

  const visualR2Key = video.r2_key || video.video_url || eventVideoUrl;
  if (!visualR2Key) {
    throw new Error(`No video key or URL found for video ${sourceVideoId}`);
  }

  if (isDirectUrlCandidate(visualR2Key)) {
    assertSafePublicHttpsUrl(visualR2Key);
    return { visualR2Key: visualR2Key.trim(), directUrl: false };
  }

  return { visualR2Key, directUrl: false };
}

async function fetchOptionalSubtitles(
  sourceVideoId: string,
  jobId: string,
  directUrl: boolean,
): Promise<string> {
  if (directUrl) return '';
  try {
    const subResult = await generateSubtitles({
      audioR2Key: `video-jobs/${sourceVideoId}/audio.mp3`,
      jobId,
    });
    return subResult.srt;
  } catch (err) {
    logger.error(
      '[repurpose-clip] Failed to generate subtitles (non-fatal)',
      err instanceof Error ? err : new Error(String(err)),
    );
    return '';
  }
}

async function syncParentJobCompletion(db: D1Client, jobId: string): Promise<void> {
  try {
    const progressStmt = db.prepare(
      'SELECT total_clips, completed_clips FROM repurpose_jobs WHERE id = ? LIMIT 1',
    );
    const progress = await progressStmt?.bind(jobId)?.first<{
      total_clips: number;
      completed_clips: number;
    }>();

    if (
      progress &&
      progress.total_clips > 0 &&
      progress.completed_clips >= progress.total_clips
    ) {
      await updateRepurposeJobStatus(jobId, 'completed');
      logger.info('[repurpose-clip] All clips done — parent job marked completed', {
        jobId,
        completedClips: progress.completed_clips,
        totalClips: progress.total_clips,
      });
    }
  } catch (err) {
    logger.warn('[repurpose-clip] Parent job completion check skipped', {
      jobId,
      error: err instanceof Error ? err.message : String(err),
    });
  }
}

export const repurposeClipGenerate = inngest.createFunction(
  { id: 'repurpose-clip-generate', retries: 2, concurrency: { limit: 3 } },
  { event: 'repurpose/clip.generate' },
  async ({ event, step }) => {
    const { clipId, jobId, videoUrl: eventVideoUrl, startMs, endMs, userId } = event.data;

    return await step.run('generate-clip', async () => {
      await updateRepurposeClipStatus(clipId, 'generating');

      const db = await getD1();
      if (!db) throw new Error('D1 database binding not available');

      const job = await db
        .prepare('SELECT source_video_id FROM repurpose_jobs WHERE id = ? AND user_id = ? LIMIT 1')
        .bind(jobId, userId)
        .first<{ source_video_id: string }>();

      if (!job) {
        throw new Error(`Repurpose job ${jobId} not found`);
      }

      const sourceVideoId = job.source_video_id;
      const { visualR2Key, directUrl } = await resolveSourceVisualKey(
        db,
        sourceVideoId,
        userId,
        eventVideoUrl,
      );

      logger.info('[repurpose-clip] Generating vertical clip', {
        clipId,
        jobId,
        sourceVideoId,
        visualR2Key,
        startMs,
        endMs,
      });

      const subtitleSrt = await fetchOptionalSubtitles(sourceVideoId, jobId, directUrl);

      const rawComposeInput = {
        jobId: clipId,
        tenantId: userId,
        visualR2Key,
        subtitleSrt: subtitleSrt || undefined,
        startSec: startMs / 1000,
        endSec: endMs / 1000,
        cropVertical: true,
        generateThumbnail: true,
        normalizeAudio: false,
      };

      const composeInput = await applyBrandKit(userId, rawComposeInput);
      const composeResult = await composeFinalVideo(composeInput);
      const outputVideoId = composeResult.finalR2Key;

      await updateRepurposeClipStatus(clipId, 'done', outputVideoId);
      await incrementRepurposeProgress(jobId);
      await syncParentJobCompletion(db, jobId);

      return { clipId, outputVideoId };
    });
  },
);
