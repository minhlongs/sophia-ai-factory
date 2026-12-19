/**
 * Inngest Function: videoGenerate
 *
 * Registered via `forest/inngest/functions/index.ts` (barrel re-export).
 * Event: 'video/generate.requested'
 */
import { inngest } from '@/seed/inngest/client';
import { logger } from '@/seed/utils/logger-utility';
import { muxVideoAudio } from '@/land/video/assembly/ffmpeg-muxer';
import { generateSubtitles } from '@/land/video/assembly/subtitle-generator';
import { composeFinalVideo } from '@/land/video/assembly/composer-ffmpeg';
import { checkVideoBudget } from '@/land/video/templates/cost-guardrail';
import type { VideoGenerateRequestedEvent } from '@/land/video/templates/types';
import { emitProgress, writeStageCheckpoint } from './video-generate-helpers';
import { executeTtsStep } from './video-generate-tts';
import { executeVisualStep } from './video-generate-poll';
import {
  createMuApiSpendAuthorizer,
  estimateMuApiCost,
  type MediaGenerationRequest,
  type MuApiFunding,
} from '@/tree/clients/muapi-media-client';
import { lookupUserApiKey } from '@/tree/byok/user-api-key-store';
import { getHeyGenKey } from '@/tree/credentials/get-provider-key';
import type { MediaType } from '@/tree/clients/muapi-media-types';
import {
  isMissionAlreadyProcessed,
  parseVideoInputStep,
  resolveRoutingStrategyStep,
  downloadAndUploadVideoStep,
  resolveMuxContext,
  writeMuxStageCheckpoint,
} from './video-generate-mux-step';
import {
  updateEngineMission,
  recordGalleryVideo,
  recordGenerationUsage,
} from './video-generate-finalize';

export const videoGenerate = inngest.createFunction(
  { id: 'video-generate', retries: 2, concurrency: { limit: 3 } },
  { event: 'video/generate.requested' },
  async ({ event, step }) => {
    const data = event.data as VideoGenerateRequestedEvent;

    if (await isMissionAlreadyProcessed(data.missionId)) {
      return { skipped: true, missionId: data.missionId };
    }

    // Budget enforcement: deny BEFORE any billable operation (TTS, visual generation, mux).
    // Fail closed if balance lookup fails.
    const budget = await checkVideoBudget(data.userId, 'path-a');
    if (!budget.allowed) {
      logger.warn('[videoGenerate] Job rejected — insufficient credits', {
        missionId: data.missionId, userId: data.userId,
        creditsRemaining: budget.creditsRemaining, estimatedCredits: budget.estimatedCredits,
      });
      await emitProgress(data.missionId, 'error', 0, budget.hint ?? 'Không đủ số dư / Insufficient credits.');
      return {
        skipped: true,
        missionId: data.missionId,
        reason: 'insufficient_credits',
        estimatedCredits: budget.estimatedCredits,
        creditsRemaining: budget.creditsRemaining,
      };
    }

    await emitProgress(data.missionId, 'tts', 5, 'Bắt đầu tạo video / Starting video generation pipeline');
    const { missionId, tenantId, userId, prompt, voiceoverText } = await step.run('parse-input', () =>
      parseVideoInputStep(data),
    );

    const routingStrategy = (await step.run('resolve-routing-strategy', () =>
      resolveRoutingStrategyStep(userId),
    )) as string;

    const audioR2Key = `video-jobs/${missionId}/audio.mp3`;
    const ttsResult = await step.run('generate-tts', () =>
      executeTtsStep({ userId, tenantId, missionId, audioR2Key, voiceoverText, routingStrategy }),
    );
    const audioDurationSec = ttsResult.durationSec;
    const ttsProvider = ttsResult.ttsProvider;
    const hasStandaloneAudio = ttsProvider !== 'integrated-visual-audio';
    await emitProgress(missionId, 'tts', 15, 'Giọng nói đã tổng hợp / TTS synthesis complete');
    await writeStageCheckpoint(missionId, 'generate_tts', 'completed', tenantId, {
      asset_manifest: {
        ...(hasStandaloneAudio ? { audioR2Key } : {}),
        brandKitApplied: false,
        assets: hasStandaloneAudio ? [{ type: 'audio', r2Key: audioR2Key, mimeType: 'audio/mpeg' }] : [],
      },
    });

    await emitProgress(missionId, 'visual', 25, 'Đang tạo video AI / AI video generation in progress');

    // Spend authorization gate: memoized in step.run so Inngest replays stay deterministic.
    // Fail closed if the grant cannot be established.
    const spendGrant = await step.run('authorize-visual-spend', async () => {
      const authorize = createMuApiSpendAuthorizer(userId, tenantId, missionId, 'muapi', {
        idempotencyKey: `video:generate:${userId}:${tenantId}:${missionId}`,
        resolvePrice: async (request: Readonly<MediaGenerationRequest>) => {
          const cost = await estimateMuApiCost(
            request.type as MediaType,
            request.model,
            request.duration,
            request,
          );
          return cost;
        },
      });
      const visualRequest: MediaGenerationRequest = {
        type: 'video',
        model: 'seedance-2.0',
        prompt,
        duration: 5,
        aspectRatio: '16:9',
      };
      const funding: MuApiFunding = { fund: 'byok', apiKey: '' };
      const grant = await authorize(visualRequest, funding);
      if (grant) return grant;

      // Customer BYOK visual providers (HeyGen / D-ID) are billed directly on the
      // customer's own provider account rather than MuAPI platform spend. Issue a
      // bounded BYOK grant only when a verified customer visual key is present.
      const heygenLookup = await lookupUserApiKey(userId, 'heygen');
      const hasHeygen =
        (heygenLookup.status === 'FOUND' && Boolean(heygenLookup.key.trim())) ||
        (heygenLookup.status === 'NOT_CONFIGURED' &&
          Boolean((await getHeyGenKey({ userId, fallbackToPlatform: false }))?.key?.trim()));
      const didLookup = !hasHeygen ? await lookupUserApiKey(userId, 'd-id') : null;
      const hasDid = didLookup?.status === 'FOUND' && Boolean(didLookup.key.trim());
      if (hasHeygen || hasDid) {
        return {
          estimatedUpperBoundUsd: 0.5,
          reservedCapUsd: 1.0,
          expiresAt: Date.now() + 15 * 60_000,
        };
      }
      return null;
    });
    if (!spendGrant) {
      await emitProgress(missionId, 'error', 0, 'Không đủ số dư / Cost authorization required.');
      return {
        skipped: true,
        missionId,
        reason: 'cost_authorization_required',
      };
    }

    // F09: Execute visual polling at top level so step.run and step.sleep are never nested.
    const sleepFn = (label: string, ms: number) => step.sleep(label, `${Math.ceil(ms / 1000)}s`);
    const runStepFn = <T>(label: string, fn: () => Promise<T>) => step.run(label, fn) as Promise<T>;
    const { finalVideoUrl, selectedVisualProvider, wanJobId } = await executeVisualStep({
      userId,
      tenantId,
      missionId,
      prompt,
      routingStrategy,
      sleep: sleepFn,
      runStep: runStepFn,
      spendGrant,
    });
    await writeStageCheckpoint(missionId, 'poll_video_ready', 'completed', tenantId, {
      asset_manifest: { audioR2Key, brandKitApplied: false, assets: [{ type: 'audio', r2Key: audioR2Key, mimeType: 'audio/mpeg' }, { type: 'video', r2Key: '', mimeType: 'video/mp4' }] },
      metadata: { provider: selectedVisualProvider, finalVideoUrl, wanJobId },
    });
    await emitProgress(missionId, 'visual', 40, 'Video AI đã tạo xong / AI video generation complete');

    const videoR2Key = `video-jobs/${missionId}/video.mp4`;
    await step.run('download-video', () => downloadAndUploadVideoStep(finalVideoUrl, videoR2Key));
    await writeStageCheckpoint(missionId, 'download_video', 'completed', tenantId, {
      asset_manifest: { audioR2Key, videoR2Key, brandKitApplied: false, assets: [{ type: 'audio', r2Key: audioR2Key, mimeType: 'audio/mpeg' }, { type: 'video', r2Key: videoR2Key, mimeType: 'video/mp4' }] },
    });

    const subtitleSrt = await step.run('generate-subtitles', async () => {
      if (ttsProvider === 'integrated-visual-audio') return '';
      try {
        const res = await generateSubtitles({ audioR2Key, jobId: missionId });
        return res.srt;
      } catch (err) {
        logger.error('[videoGenerate] Subtitle generation failed (non-fatal)', err instanceof Error ? err : new Error(String(err)));
        return '';
      }
    });

    await emitProgress(missionId, 'compose', 50, 'Đang ghép audio + video / Composing audio and video');
    const muxOutputKey = `video-jobs/${missionId}/final.mp4`;
    const AUDIO_INCLUDED_PROVIDERS = new Set(['heygen', 'd-id']);
    const muxed = await step.run('mux-audio-video', async () => {
      const ctx = await resolveMuxContext(userId, videoR2Key, audioR2Key);
      if (ctx.hasBrandKitLogo && hasStandaloneAudio) {
        const result = await composeFinalVideo({ jobId: missionId, tenantId, audioR2Key, visualR2Key: videoR2Key, subtitleSrt });
        const url = ctx.base ? `${ctx.base}/${result.finalR2Key}` : result.finalR2Key;
        logger.info('[videoGenerate] composeFinalVideo (brand kit) complete', { missionId, url });
        return { url, durationMs: (result.metadata?.durationSeconds ?? 0) * 1000, r2Key: result.finalR2Key };
      }
      // F14: HeyGen and D-ID already render complete audio+video MP4s; bypass redundant
      // CloudConvert muxing when no brand-kit overlay is requested.
      if (AUDIO_INCLUDED_PROVIDERS.has(selectedVisualProvider)) {
        logger.info('[videoGenerate] Bypassing redundant mux for audio+video visual provider', {
          missionId,
          provider: selectedVisualProvider,
          videoR2Key,
        });
        return { url: ctx.videoPublicUrl, durationMs: audioDurationSec * 1000, r2Key: videoR2Key };
      }
      const result = await muxVideoAudio({ videoUrl: ctx.videoPublicUrl, audioUrl: ctx.audioPublicUrl, outputKey: muxOutputKey });
      logger.info('[videoGenerate] mux-audio-video complete', { missionId, finalUrl: result.url, durationMs: result.durationMs });
      return { ...result, r2Key: muxOutputKey };
    });
    const finalR2Key = muxed.r2Key ?? muxOutputKey;
    const isAbsoluteUrl = typeof muxed.url === 'string' && /^https?:\/\//i.test(muxed.url);
    const playableVideoUrl = isAbsoluteUrl ? muxed.url : `/api/videos/${encodeURIComponent(missionId)}/url`;
    await emitProgress(missionId, 'compose', 70, 'Ghép hoàn tất / Composition complete');
    await writeMuxStageCheckpoint({
      missionId, tenantId, audioR2Key, videoR2Key, muxOutputKey: finalR2Key, finalUrl: playableVideoUrl, durationMs: muxed.durationMs,
    });

    await step.run('update-mission', () =>
      updateEngineMission({ missionId, muxedUrl: playableVideoUrl, audioDurationSec, wanJobId }),
    );
    await writeStageCheckpoint(missionId, 'update_mission', 'completed', tenantId, {
      render_report: { finalR2Key, finalUrl: playableVideoUrl, durationMs: muxed.durationMs, muxedAt: new Date().toISOString(), brandKitApplied: false },
    });

    await step.run('insert-videos-row', () =>
      recordGalleryVideo({ userId, missionId, videoUrl: playableVideoUrl, r2Key: finalR2Key }),
    );
    await emitProgress(missionId, 'publish', 80, 'Sẵn sàng xuất bản / Ready for publishing');
    await writeStageCheckpoint(missionId, 'emit_usage', 'completed', tenantId, {
      render_report: { finalR2Key, finalUrl: playableVideoUrl, durationMs: muxed.durationMs, muxedAt: new Date().toISOString(), brandKitApplied: false },
    });

    await step.run('emit-usage', () =>
      recordGenerationUsage({ missionId, ttsProvider, selectedVisualProvider, audioDurationSec }),
    );

    await emitProgress(missionId, 'complete', 100, 'Video đã tạo xong / Video generation complete');

    return { missionId, tenantId, userId, audioR2Key, videoR2Key, finalVideoUrl: playableVideoUrl, status: 'succeeded' };
  },
);
