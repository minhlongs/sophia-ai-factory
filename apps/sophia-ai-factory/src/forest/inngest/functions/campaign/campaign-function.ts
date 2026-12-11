import { inngest } from '@/seed/inngest/client';
import { logger } from '@/seed/utils/logger-utility';
import { OPTION_A_PILOT_CONTRACT } from '@/seed/config/tiers/option-a-pilot-contract';
import { resolveUserTier } from '@/seed/db/resolve-user-tier';
import { SmartResumeEngine } from '@/tree/gateway/smart-resume-engine';
import { notifyUserByTelegram } from '@/tree/telegram/user-notifier';
import type { ScriptOutput } from '@/seed/ai/script-generator';
import type { CampaignCreatedEventData } from './types';
import { runGenerateScript, runGenerateVoiceover } from './step-prompt-runner';
import { runStartVideo, runPollVideo, runDistribution } from './asset-dispatcher';
import { runStepSafely } from './step-runner-helper';
import { runFinalizeCampaign, runFinalizeTextOnlyCampaign } from './campaign-finalizer';
import { handleCampaignFailure } from './campaign-error-handler';
import {
  checkCampaignIdempotency,
  enforceMidFlightTier,
  loadCampaignAffiliateOffer,
  resolveCampaignAbTitle,
} from './campaign-pipeline-steps';

const resumeEngine = new SmartResumeEngine();

export const generateCampaign = inngest.createFunction(
  { id: 'generate-campaign', retries: 3 },
  { event: 'campaign.created' },
  async ({ event, step }) => {
    const eventData = event.data as unknown as CampaignCreatedEventData;
    const { campaignId, userId, topic, audience, tier, resume, resumeFrom, abExperimentId } = eventData;
    const { updateCampaignStatus, markEngineMissionFailed } = await import('@/land/video/generation/generate-campaign-db');
    const { notifyRefundRequired, notifyProviderError } = await import('@/land/video/generation/generate-campaign-refund-notify');

    if (!resume && (await checkCampaignIdempotency(campaignId)).shouldSkip) {
      return { skipped: true, campaignId };
    }

    const updateStatus = (status: Parameters<typeof updateCampaignStatus>[1], progress: number, data?: Record<string, unknown>) =>
      updateCampaignStatus(campaignId, status, progress, data);
    const notifyUser = (message: string) => notifyUserByTelegram(userId, message);
    const stepOpts = { campaignId, markEngineMissionFailed, notifyUser };
    const checkpoint = async (name: Parameters<typeof resumeEngine.checkpoint>[1]) => { await resumeEngine.checkpoint(campaignId, name); };

    try {
      await runStepSafely(step, 'notify-start', async () => {
        try {
          await notifyUser(resume
            ? `🔄 **Sophia AI**: Resuming campaign for "${topic}" from ${resumeFrom} step...`
            : `🎬 **Sophia AI**: Starting campaign generation for "${topic}"...`);
        } catch (error) {
          logger.warn('[generateCampaign] Start notification failed', {
            campaignId,
            error: error instanceof Error ? error.message : String(error),
          });
        }
      }, stepOpts);

      const affiliateOffer = await step.run('load-affiliate-offer', async () => loadCampaignAffiliateOffer(campaignId));
      const script = await runStepSafely(step, 'generate-script', async () =>
        runGenerateScript({ campaignId, userId, topic, audience, tier, resume, resumeFrom, affiliateOffer, updateStatus, checkpoint, notifyRefundRequired, notifyProviderError }),
      stepOpts);

      const isTextOnly =
        eventData.deliveryMode === 'text_only' ||
        (tier === OPTION_A_PILOT_CONTRACT.tier &&
          !OPTION_A_PILOT_CONTRACT.videoRenderingIncluded &&
          !OPTION_A_PILOT_CONTRACT.publicSocialAutoPublishIncluded);

      if (isTextOnly) {
        await runStepSafely(step, 'finalize-text-only-campaign', async () =>
          runFinalizeTextOnlyCampaign({
            campaignId,
            userId,
            topic,
            script,
            updateStatus,
            notifyUser,
            resumeEngine,
          }),
        stepOpts);

        return {
          campaignId,
          status: 'completed' as const,
          deliveryMode: 'text_only' as const,
          script,
          videoUrl: null,
          publicPublished: false,
        };
      }

      await runStepSafely(step, 'generate-voiceover', async () =>
        runGenerateVoiceover({ campaignId, userId, tier, resume, resumeFrom, script, updateStatus, checkpoint, notifyRefundRequired, notifyProviderError, notifyUser }),
      stepOpts);

      const videoJobId = await runStepSafely(step, 'start-video-generation', async () =>
        runStartVideo({ campaignId, userId, tier, resume, resumeFrom, script: script as unknown as ScriptOutput, updateStatus, notifyUser, notifyRefundRequired, notifyProviderError }),
      stepOpts);

      const videoAssets = await runPollVideo({
        campaignId,
        userId,
        tier,
        resume,
        resumeFrom,
        videoJobId,
        topic,
        updateStatus,
        notifyUser,
        sleep: (label, ms) => step.sleep(label, `${Math.ceil(ms / 1000)}s`),
        runStep: <T>(label: string, fn: () => Promise<T>) => step.run(label, fn) as Promise<T>,
      });

      await runStepSafely(step, 'checkpoint-video-ready', async () => {
        await resumeEngine.checkpoint(campaignId, 'poll-video-status', { video_url: videoAssets.video_url, thumbnail_url: videoAssets.thumbnail_url });
      }, stepOpts);

      const currentTier = await step.run('validate-tier-mid-flight', async () => resolveUserTier(userId));
      await enforceMidFlightTier(campaignId, userId, tier, currentTier, (errorMsg) =>
        updateCampaignStatus(campaignId, 'failed', 0, { error_message: errorMsg }),
      );

      const campaignTitle = await step.run('resolve-ab-title', async () => resolveCampaignAbTitle(abExperimentId, topic, campaignId));
      const distributionResult = await runStepSafely(step, 'distribute-channels', async () => {
        const result = await runDistribution({ campaignId, userId, videoUrl: videoAssets.video_url, thumbnailUrl: videoAssets.thumbnail_url, title: campaignTitle, audience, tier, affiliateOffer, script });
        await resumeEngine.checkpoint(campaignId, 'distribute-channels', { allSucceeded: result.allSucceeded, channelCount: result.results.length });
        return result;
      }, stepOpts);

      await runStepSafely(step, 'finalize-campaign', async () =>
        runFinalizeCampaign({ campaignId, userId, topic, videoAssets, distributionResult, updateStatus, notifyUser, resumeEngine }),
      stepOpts);

      return { success: true, campaignId };
    } catch (err) {
      return handleCampaignFailure(err, { campaignId, topic, updateCampaignStatus, notifyUser });
    }
  },
);
