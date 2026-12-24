/**
 * Durable Inngest Step Orchestrator for Sun Tzu `motion_pro_i2v` 4-Beat B-Roll.
 *
 * Orchestrates 4 independent async fal.ai beat jobs (2 Veo 3.1 Fast 1080p / Wan 2.2 720p
 * I2V clips + 2 single-visual-track PNG card clips) using durable `step.sleep('10s')`
 * polling, then merges all 4 MP4 clips via `merge-videos` and muxes the B-Roll voiceover
 * via `merge-audio-video` (`video_fill: 'freeze'`).
 *
 * Layer: forest (durable Inngest helper)
 * @module forest/inngest/functions/execution-render-broll-motion-steps
 */

import { isSafePublicHttpsUrl } from '@/seed/security/public-url-ssrf-guard';
import { synthesizePreDuckedCommercialBedWav } from '@/seed/video/flow-nle';
import { logger } from '@/seed/utils/logger-utility';
import { resolveFastAdaptivePollSleep } from '@/tree/video/flagship-2026-radar';
// eslint-disable-next-line no-restricted-imports -- forest→land orchestration per cross-layer-orchestration.md
import {
  COMMERCIAL_SMARTPHONE_FPS,
  pollFalComposeStatusOnce,
  submitFalMergeAudioVideoJob,
  submitFalMergeVideosJob,
  submitFalSingleCardVideoJob,
} from '@/land/video/assembly/ffmpeg/serverless-ffmpeg-composer';
// eslint-disable-next-line no-restricted-imports -- forest→land orchestration per cross-layer-orchestration.md
import { submitFalMultiAudioVideoMixJob } from '@/land/video/assembly/ffmpeg/fal-multi-audio-compose';
// eslint-disable-next-line no-restricted-imports -- forest→land orchestration: customer fal.storage staging (0 bytes Sophia R2)
import { stageCustomerMediaBytes } from '@/land/video/storage/byok-media-staging';
import {
  prepareSunTzu4BeatAssets,
  submitMotionProBeatJobs,
  type MotionProBeatJob,
  type SunTzuBrollDispatchMetadata,
} from './execution-render-broll-4beat';

const MAX_MOTION_BEAT_POLLS = 30;

export interface DurableMotionStep {
  run: <T>(name: string, fn: () => Promise<T>) => Promise<T>;
  sleep: (name: string, duration: string) => Promise<void>;
}

export type DurableFalPollOutcome =
  | { kind: 'completed'; outputVideoUrl: string }
  | { kind: 'failed'; reason: string }
  | { kind: 'timeout' };

export type DurableMotionBrollResult =
  | { kind: 'completed'; outputVideoUrl: string; brollAudioEmbedded: boolean }
  | { kind: 'failed'; reason: string };

async function fallbackBeatToSingleCard(
  beat: Extract<MotionProBeatJob, { kind: 'queued' }>,
  falApiKey: string,
): Promise<MotionProBeatJob> {
  const fallback = await submitFalSingleCardVideoJob({
    imageUrl: beat.imageUrl,
    durationSec: beat.durationSec,
    apiKey: falApiKey,
  });
  if (fallback.kind === 'completed') {
    return {
      index: beat.index,
      imageUrl: beat.imageUrl,
      durationSec: beat.durationSec,
      kind: 'completed',
      videoUrl: fallback.outputVideoUrl,
    };
  }
  if (fallback.kind === 'queued') {
    return {
      index: beat.index,
      imageUrl: beat.imageUrl,
      durationSec: beat.durationSec,
      kind: 'queued',
      statusUrl: fallback.statusUrl,
      responseUrl: fallback.responseUrl,
      isCardFallback: true,
    };
  }
  return {
    index: beat.index,
    imageUrl: beat.imageUrl,
    durationSec: beat.durationSec,
    kind: 'failed',
    reason: fallback.reason,
  };
}

async function pollSingleMotionBeat(
  beat: MotionProBeatJob,
  falApiKey: string,
): Promise<MotionProBeatJob> {
  if (beat.kind !== 'queued') return beat;
  try {
    const polled = await pollFalComposeStatusOnce(beat.statusUrl, beat.responseUrl, falApiKey);
    if (polled.status === 'COMPLETED') {
      return {
        index: beat.index,
        imageUrl: beat.imageUrl,
        durationSec: beat.durationSec,
        kind: 'completed',
        videoUrl: polled.outputVideoUrl,
      };
    }
    if (polled.status === 'IN_PROGRESS') {
      return { ...beat, responseUrl: polled.responseUrl };
    }
    logger.warn('motionProBroll: beat job failed during poll', {
      index: beat.index,
      isCardFallback: beat.isCardFallback,
      error: polled.error,
    });
    if (!beat.isCardFallback) {
      return fallbackBeatToSingleCard(beat, falApiKey);
    }
    return {
      index: beat.index,
      imageUrl: beat.imageUrl,
      durationSec: beat.durationSec,
      kind: 'failed',
      reason: polled.error,
    };
  } catch (err) {
    const reason = err instanceof Error ? err.message : String(err);
    logger.warn('motionProBroll: beat poll threw, applying card fallback if eligible', {
      index: beat.index,
      isCardFallback: beat.isCardFallback,
      error: reason,
    });
    if (!beat.isCardFallback) {
      return fallbackBeatToSingleCard(beat, falApiKey);
    }
    return {
      index: beat.index,
      imageUrl: beat.imageUrl,
      durationSec: beat.durationSec,
      kind: 'failed',
      reason,
    };
  }
}

async function pollAllMotionBeatsDurably(params: {
  renderStep: DurableMotionStep;
  initialBeats: MotionProBeatJob[];
  resolveFalKey: () => Promise<string | null>;
}): Promise<MotionProBeatJob[]> {
  let beats = params.initialBeats;
  for (let poll = 1; poll <= MAX_MOTION_BEAT_POLLS; poll += 1) {
    if (!beats.some((b) => b.kind === 'queued')) break;
    await params.renderStep.sleep(`await-motion-beats-${poll}`, resolveFastAdaptivePollSleep(poll));
    beats = await params.renderStep.run(`check-motion-beats-${poll}`, async () => {
      const falApiKey = await params.resolveFalKey();
      if (!falApiKey) {
        return beats.map((b) =>
          b.kind === 'queued'
            ? {
                index: b.index,
                imageUrl: b.imageUrl,
                durationSec: b.durationSec,
                kind: 'failed' as const,
                reason: 'FAL_API_KEY_MISSING',
              }
            : b,
        );
      }
      return Promise.all(beats.map((b) => pollSingleMotionBeat(b, falApiKey)));
    });
  }
  return beats;
}

async function resolveFalStepOutcome(
  submitted: Awaited<ReturnType<typeof submitFalMergeVideosJob>>,
  pollFalLoop: (
    statusUrl: string,
    responseUrl: string,
    stepPrefix: string,
  ) => Promise<DurableFalPollOutcome>,
  stepPrefix: string,
  timeoutDetail: string,
): Promise<{ ok: true; url: string } | { ok: false; reason: string }> {
  if (submitted.kind === 'degraded') return { ok: false, reason: submitted.reason };
  if (submitted.kind === 'completed') return { ok: true, url: submitted.outputVideoUrl };
  const polled = await pollFalLoop(submitted.statusUrl, submitted.responseUrl, stepPrefix);
  if (polled.kind === 'completed') return { ok: true, url: polled.outputVideoUrl };
  return { ok: false, reason: polled.kind === 'failed' ? polled.reason : timeoutDetail };
}

function computeBeatTransitionCutTimestampsMs(
  brollDurationSec: number,
  beatCount: number,
): number[] {
  const totalMs = Math.max(1_000, Math.round(brollDurationSec * 1_000));
  const cuts = Math.max(1, beatCount - 1);
  const stepMs = Math.round(totalMs / (cuts + 1));
  const timestamps: number[] = [];
  for (let i = 1; i <= cuts; i += 1) {
    timestamps.push(i * stepMs);
  }
  return timestamps;
}

async function synthesizeAndStagePreDuckedBgmUrl(params: {
  renderStep: DurableMotionStep;
  tenantId: string;
  runId: string;
  userId?: string;
  brollDurationSec: number;
  beatCount: number;
  resolveFalKey: () => Promise<string | null>;
}): Promise<string | undefined> {
  const { renderStep, tenantId, runId, userId, brollDurationSec, beatCount, resolveFalKey } = params;
  try {
    const staged = await renderStep.run('motion-pro-stage-preducked-bgm', async () => {
      const falApiKey = await resolveFalKey();
      const durationMs = Math.max(1_000, Math.round(brollDurationSec * 1_000));
      const transitionCutMs = computeBeatTransitionCutTimestampsMs(brollDurationSec, beatCount);
      const wavBytes = synthesizePreDuckedCommercialBedWav({
        durationMs,
        speechWindowsMs: [{ startMs: 0, endMs: durationMs }],
        transitionCutMs,
      });
      const result = await stageCustomerMediaBytes({
        userId: userId ?? null,
        tenantId,
        runId,
        filename: 'bgm-ducked-roomtone.wav',
        bytes: wavBytes,
        contentType: 'audio/wav',
        falApiKey,
      });
      return isSafePublicHttpsUrl(result.url) ? result.url : null;
    });
    return staged ?? undefined;
  } catch (err) {
    logger.warn('motionProBroll: pre-ducked WAV bed staging degraded, continuing with voiceover-only mux', {
      runId,
      error: err instanceof Error ? err.message : String(err),
    });
    return undefined;
  }
}

export async function runDurableMotionPro4BeatBroll(params: {
  renderStep: DurableMotionStep;
  tenantId: string;
  runId: string;
  scriptBody: string;
  brollDurationSec: number;
  voiceoverUrl?: string;
  maxRenderCostCents?: number;
  userId?: string;
  dispatchMeta?: SunTzuBrollDispatchMetadata;
  resolveFalKey: () => Promise<string | null>;
  pollFalLoop: (
    statusUrl: string,
    responseUrl: string,
    stepPrefix: string,
  ) => Promise<DurableFalPollOutcome>;
}): Promise<DurableMotionBrollResult> {
  const { renderStep, tenantId, runId, scriptBody, brollDurationSec, voiceoverUrl } = params;

  // Step A: Prepare 5 beat assets and submit async fal.ai beat jobs in parallel
  const initialBeats = await renderStep.run('motion-pro-submit-beats', async () => {
    const falApiKey = await params.resolveFalKey();
    if (!falApiKey) return { ok: false as const, reason: 'FAL_API_KEY_MISSING' };

    const prepared = await prepareSunTzu4BeatAssets({
      tenantId,
      runId,
      scriptBody,
      falApiKey,
      brollMode: 'motion_pro_i2v',
      maxRenderCostCents: params.maxRenderCostCents,
      userId: params.userId,
      dispatchMeta: params.dispatchMeta,
    });
    if (!prepared.ok) return prepared;

    const beats = await submitMotionProBeatJobs({
      resolvedBeats: prepared.resolvedBeats,
      brollDurationSec,
      falApiKey,
      runId,
      maxRenderCostCents: params.maxRenderCostCents,
      userId: params.userId,
      kolIngredientUrl: prepared.kolIngredientUrl,
      veo31NativeDialogue: params.dispatchMeta?.veo31NativeDialogue,
      productName: params.dispatchMeta?.productName,
      locale: params.dispatchMeta?.locale,
      aspectRatio: params.dispatchMeta?.aspectRatio,
    });
    return { ok: true as const, beats };
  });

  if (!initialBeats.ok) {
    return { kind: 'failed', reason: initialBeats.reason };
  }

  // Step B: Durable adaptive fast polling (3s -> 5s -> 8s) until every beat resolves
  const beats = await pollAllMotionBeatsDurably({
    renderStep,
    initialBeats: initialBeats.beats,
    resolveFalKey: params.resolveFalKey,
  });

  const completedBeats = beats
    .filter((b): b is Extract<MotionProBeatJob, { kind: 'completed' }> => b.kind === 'completed')
    .sort((a, b) => a.index - b.index);
  const orderedVideoUrls = completedBeats.map((b) => b.videoUrl);
  const completedVideoDurationSec = completedBeats.reduce((sum, b) => sum + b.durationSec, 0);

  if (orderedVideoUrls.length < 2) {
    return {
      kind: 'failed',
      reason: `MOTION_PRO_INSUFFICIENT_BEATS: only ${orderedVideoUrls.length} beat clips completed`,
    };
  }

  // Step C: Merge the beat MP4 clips in order via merge-videos (1080x1920 or 1920x1080 @ 30fps)
  const mergeResolution =
    params.dispatchMeta?.aspectRatio === '16:9'
      ? { width: 1920, height: 1080 }
      : { width: 1080, height: 1920 };
  const mergeSubmitted = await renderStep.run('motion-pro-merge-beats', async () => {
    const falApiKey = await params.resolveFalKey();
    if (!falApiKey) return { kind: 'degraded' as const, reason: 'FAL_API_KEY_MISSING' };
    return submitFalMergeVideosJob({
      videoUrls: orderedVideoUrls,
      falApiKey,
      targetFps: COMMERCIAL_SMARTPHONE_FPS,
      resolution: mergeResolution,
    });
  });

  const merged = await resolveFalStepOutcome(
    mergeSubmitted,
    params.pollFalLoop,
    'motion-pro-merge',
    'merge-videos timed out',
  );
  if (!merged.ok) {
    return { kind: 'failed', reason: `MOTION_PRO_MERGE_FAILED: ${merged.reason}` };
  }
  if (!voiceoverUrl) {
    return { kind: 'completed', outputVideoUrl: merged.url, brollAudioEmbedded: false };
  }

  const needsFreezeExtend = brollDurationSec > completedVideoDurationSec + 0.6;
  if (needsFreezeExtend) {
    logger.info(
      'motionProBroll: voiceover exceeds merged beat duration, using videoFill=freeze to preserve full CTA audio',
      { runId, brollDurationSec, completedVideoDurationSec },
    );
  }

  // Step D1: Pure-TS pre-ducked -20dB underscore + -42dB room-tone + -14dB transition SFX WAV
  // staged to customer fal.storage CDN (0 bytes Sophia R2, $0.00 cassetteai spend, < 15ms).
  // Skip 3-bus compose when audio exceeds merged video length because compose truncates at video end.
  const bgmUrl = needsFreezeExtend
    ? null
    : await synthesizeAndStagePreDuckedBgmUrl({
        renderStep,
        tenantId,
        runId,
        userId: params.userId,
        brollDurationSec,
        beatCount: orderedVideoUrls.length,
        resolveFalKey: params.resolveFalKey,
      });

  if (bgmUrl) {
    const multiMixSubmitted = await renderStep.run('motion-pro-mux-3bus-audio', async () => {
      const falApiKey = await params.resolveFalKey();
      if (!falApiKey) return { kind: 'degraded' as const, reason: 'FAL_API_KEY_MISSING' };
      return submitFalMultiAudioVideoMixJob({
        videoUrl: merged.url,
        voiceoverUrl,
        bgmUrl,
        totalDurationSec: brollDurationSec,
        apiKey: falApiKey,
        ...(params.userId ? { userId: params.userId } : {}),
      });
    });
    const multiMixed = await resolveFalStepOutcome(
      multiMixSubmitted,
      params.pollFalLoop,
      'motion-pro-3bus-mux',
      'multi-audio compose timed out',
    );
    if (multiMixed.ok) {
      return { kind: 'completed', outputVideoUrl: multiMixed.url, brollAudioEmbedded: true };
    }
    logger.warn('motionProBroll: 3-bus BGM compose degraded, falling back to voiceover-only mux', {
      runId,
      reason: multiMixed.reason,
    });
  }

  // Step D2: Fallback / standard voiceover-only mux via merge-audio-video with video_fill: 'freeze'
  const muxSubmitted = await renderStep.run('motion-pro-mux-audio', async () => {
    const falApiKey = await params.resolveFalKey();
    if (!falApiKey) return { kind: 'degraded' as const, reason: 'FAL_API_KEY_MISSING' };
    return submitFalMergeAudioVideoJob({
      videoUrl: merged.url,
      audioUrl: voiceoverUrl,
      videoFill: 'freeze',
      apiKey: falApiKey,
    });
  });

  const muxed = await resolveFalStepOutcome(
    muxSubmitted,
    params.pollFalLoop,
    'motion-pro-mux',
    'merge-audio-video timed out',
  );
  if (!muxed.ok) {
    return { kind: 'failed', reason: `MOTION_PRO_AUDIO_MUX_FAILED: ${muxed.reason}` };
  }
  return { kind: 'completed', outputVideoUrl: muxed.url, brollAudioEmbedded: true };
}
