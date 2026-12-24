/**
 * Optional Shotstack 4-Track Cloud HTML5 + PiP + BGM NLE Finisher (BYOK).
 *
 * When a customer connects their own Shotstack BYOK key, composites the lip-synced
 * A-Roll hook/CTA, moving SaaS demo B-Roll, PiP KOL overlay, animated HTML5 glass
 * lower-third Coupon/CTA Toast, and ducked BGM track completely server-side.
 *
 * Gracefully degrades (never throws) to standard fal.ai compose when unconfigured
 * or if Shotstack fails/times out.
 *
 * Layer: forest (durable Inngest helper)
 * @module forest/inngest/functions/execution-render-shotstack-finisher
 */

import { isSafePublicHttpsUrl } from '@/seed/security/public-url-ssrf-guard';
import { logger } from '@/seed/utils/logger-utility';
import { resolveOptionalProVideoByokBundle } from '@/tree/byok/pro-video-provider-catalog';
import {
  compileShotstackCommercialAdPayload,
  pollShotstackRenderOnce,
  submitShotstackRenderJob,
  type ShotstackCaptionCue,
} from '@/tree/video/cloud-nle-byok';

const MAX_SHOTSTACK_POLLS = 15;
const SHOTSTACK_POLL_SLEEP = '10s';

export interface ShotstackDurableStep {
  run: <T>(name: string, fn: () => Promise<T>) => Promise<T>;
  sleep: (name: string, duration: string) => Promise<void>;
}

export interface RunShotstackCloudNleFinisherParams {
  readonly renderStep: ShotstackDurableStep;
  readonly tenantId: string;
  readonly runId: string;
  readonly userId: string | null | undefined;
  readonly arollMediaUrl: string;
  readonly brollMediaUrl: string;
  readonly arollDurationSec: number;
  readonly brollDurationSec: number;
  readonly voiceoverUrl?: string;
  readonly bgmUrl?: string;
  readonly productName: string;
  readonly vanityCoupon?: string | null;
  readonly captionCues?: readonly ShotstackCaptionCue[];
  readonly locale?: 'en' | 'vi';
  readonly sandbox?: boolean;
}

export type ShotstackFinisherOutcome =
  | { readonly ok: true; readonly outputVideoUrl: string; readonly totalDurationSec: number }
  | { readonly ok: false; readonly reason: string };

async function pollShotstackRenderDurably(params: {
  renderStep: ShotstackDurableStep;
  tenantId: string;
  runId: string;
  userId: string;
  renderId: string;
  totalDurationSec: number;
  sandbox?: boolean;
}): Promise<ShotstackFinisherOutcome> {
  const { renderStep, tenantId, runId, userId, renderId, totalDurationSec, sandbox } = params;
  for (let poll = 1; poll <= MAX_SHOTSTACK_POLLS; poll += 1) {
    await renderStep.sleep(`await-shotstack-nle-${poll}`, SHOTSTACK_POLL_SLEEP);
    const checked = await renderStep.run(`check-shotstack-nle-${poll}`, async () => {
      const bundle = await resolveOptionalProVideoByokBundle({ userId, tenantId });
      if (bundle.cloudMultilayerNle?.provider !== 'shotstack') {
        return { kind: 'failed' as const, reason: 'SHOTSTACK_KEY_UNAVAILABLE' };
      }
      const polled = await pollShotstackRenderOnce({
        apiKey: bundle.cloudMultilayerNle.apiKey,
        renderId,
        sandbox,
        userId,
      });
      if (!polled.ok) return { kind: 'failed' as const, reason: polled.error.code };
      if (polled.value.status === 'done' && polled.value.videoUrl) {
        return { kind: 'done' as const, videoUrl: polled.value.videoUrl };
      }
      if (polled.value.status === 'failed') {
        return {
          kind: 'failed' as const,
          reason: polled.value.errorDetail ?? 'SHOTSTACK_RENDER_FAILED',
        };
      }
      return { kind: 'pending' as const };
    });

    if (checked.kind === 'done') {
      return { ok: true, outputVideoUrl: checked.videoUrl, totalDurationSec };
    }
    if (checked.kind === 'failed') {
      logger.warn('executionRenderShotstack: poll failed, falling back to fal compose', {
        runId,
        reason: checked.reason,
      });
      return { ok: false, reason: checked.reason };
    }
  }
  return { ok: false, reason: 'SHOTSTACK_POLL_TIMEOUT' };
}

/**
 * Best-effort 4-track Shotstack cloud NLE render using customer BYOK credentials.
 * Returns `{ ok: false, reason }` whenever Shotstack is not configured or fails,
 * allowing `execution-render-worker` to fall back cleanly to fal.ai compose.
 */
export async function tryRunShotstackCloudNleFinisher(
  params: RunShotstackCloudNleFinisherParams,
): Promise<ShotstackFinisherOutcome> {
  const cleanUserId = params.userId?.trim();
  if (!cleanUserId) {
    return { ok: false, reason: 'SHOTSTACK_USER_MISSING' };
  }
  if (!isSafePublicHttpsUrl(params.arollMediaUrl) || !isSafePublicHttpsUrl(params.brollMediaUrl)) {
    return { ok: false, reason: 'SHOTSTACK_MEDIA_URL_INVALID' };
  }

  const arollSec =
    Number.isFinite(params.arollDurationSec) && params.arollDurationSec > 0
      ? params.arollDurationSec
      : 8;
  const brollSec =
    Number.isFinite(params.brollDurationSec) && params.brollDurationSec > 0
      ? params.brollDurationSec
      : 16;
  const totalDurationSec = Math.round((arollSec + brollSec) * 100) / 100;
  const hookDurationSec = Math.max(2, Math.min(arollSec * 0.6, arollSec));
  const ctaDurationSec = Math.max(2, Math.min(3.5, Math.max(2, arollSec - hookDurationSec)));

  try {
    const submitted = await params.renderStep.run('shotstack-nle-submit', async () => {
      const bundle = await resolveOptionalProVideoByokBundle({
        userId: cleanUserId,
        tenantId: params.tenantId,
      });
      if (bundle.cloudMultilayerNle?.provider !== 'shotstack') {
        return { kind: 'not_configured' as const };
      }

      const payload = compileShotstackCommercialAdPayload({
        durationSec: totalDurationSec,
        hookArollUrl: params.arollMediaUrl,
        hookDurationSec,
        midDemoVideoUrl: params.brollMediaUrl,
        midPipKolVideoUrl: params.arollMediaUrl,
        ctaArollUrl: params.arollMediaUrl,
        ctaDurationSec,
        ...(params.voiceoverUrl && isSafePublicHttpsUrl(params.voiceoverUrl)
          ? { voiceoverUrl: params.voiceoverUrl }
          : {}),
        ...(params.bgmUrl && isSafePublicHttpsUrl(params.bgmUrl)
          ? { bgmUrl: params.bgmUrl }
          : {}),
        productName: params.productName,
        vanityCoupon: params.vanityCoupon ?? null,
        captionCues: params.captionCues,
        locale: params.locale === 'vi' ? 'vi' : 'en',
      });

      const res = await submitShotstackRenderJob({
        apiKey: bundle.cloudMultilayerNle.apiKey,
        payload,
        sandbox: params.sandbox,
        userId: cleanUserId,
      });
      if (!res.ok) {
        logger.warn('executionRenderShotstack: submit failed, falling back to fal compose', {
          runId: params.runId,
          code: res.error.code,
        });
        return { kind: 'failed' as const, reason: res.error.code };
      }
      return { kind: 'queued' as const, renderId: res.value.renderId };
    });

    if (submitted.kind === 'not_configured') {
      return { ok: false, reason: 'SHOTSTACK_NOT_CONFIGURED' };
    }
    if (submitted.kind === 'failed') {
      return { ok: false, reason: submitted.reason };
    }

    return await pollShotstackRenderDurably({
      renderStep: params.renderStep,
      tenantId: params.tenantId,
      runId: params.runId,
      userId: cleanUserId,
      renderId: submitted.renderId,
      totalDurationSec,
      sandbox: params.sandbox,
    });
  } catch (err) {
    const reason = err instanceof Error ? err.message : String(err);
    logger.warn('executionRenderShotstack: unexpected error, falling back to fal compose', {
      runId: params.runId,
      error: reason,
    });
    return { ok: false, reason };
  }
}
