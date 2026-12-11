/**
 * Optional HeyGen BYOK key management & customer-funded MP4 avatar render/poll handlers
 * for the Private Beta First-Value Journey (/api/first-value).
 *
 * Enforces `(org_id, user_id)` ownership on `artifactId` and `shortCode`, derives
 * `referralUrl` server-side from `resolvePilotRefererOrigin`, and isolates circuit breakers per user.
 *
 * @module land/first-value/first-value-pilot-heygen
 */

import type { D1Database } from '@cloudflare/workers-types';
import type { NextResponse } from 'next/server';
import {
  isPilotInviteOnlyEnabled,
  PILOT_POLICY_VERSION,
  resolvePilotRefererOrigin,
  type PilotEnvSource,
} from '@/seed/pilot/pilot-access-policy';
import {
  recordFailure,
  recordSuccess,
  shouldAllowRequest,
} from '@/seed/security/circuit-breaker';
import { classifyHttpStatus, FailureKind } from '@/seed/types/failure-kind';
import { logger } from '@/seed/utils/logger-utility';
import { downloadAndStore } from '@/land/video/storage/video-storage-service';
import type { ProbeResult } from '@/tree/byok/provider-probe';
import { validateHeyGen } from '@/tree/byok/validators/provider-rules';
import { getReviewById } from '@/tree/first-value/first-value-review-repo';
import { getPilotAffiliateCampaignById } from '@/tree/first-value/pilot-affiliate-studio-repo';
import {
  getPilotAffiliateLinkByCodeForUser,
  getPilotMp4ExportByIdForUser,
  listPilotMp4Exports,
  recordPilotMp4Export,
  updatePilotMp4ExportStatus,
} from '@/tree/first-value/pilot-commercial-repo';
import { getPilotConsent } from '@/tree/first-value/pilot-state-repo';
import type { ScriptOutput } from '@/seed/ai/script-generator';

export async function resolveApprovedPilotScriptArtifact(
  d1: D1Database,
  args: { readonly artifactId: string; readonly orgId: string; readonly userId: string },
): Promise<
  | { readonly found: true; readonly approved: true; readonly artifactId: string; readonly script: ScriptOutput }
  | { readonly found: true; readonly approved: false }
  | { readonly found: false }
> {
  const review = await getReviewById(d1, args).catch(() => null);
  if (review) {
    if (review.reviewState !== 'accepted') {
      return { found: true, approved: false };
    }
    return { found: true, approved: true, artifactId: review.artifactId, script: review.script };
  }
  const campaign = await getPilotAffiliateCampaignById(d1, {
    campaignId: args.artifactId,
    orgId: args.orgId,
    userId: args.userId,
  }).catch(() => null);
  if (campaign) {
    if (campaign.reviewState !== 'approved') {
      return { found: true, approved: false };
    }
    return {
      found: true,
      approved: true,
      artifactId: campaign.id,
      script: campaign.pack.shortFormScript,
    };
  }
  return { found: false };
}
import { assertSafeHeyGenMediaUrl } from './pilot-heygen-byok-client';
import { jsonPrivate, type FirstValuePostPayload } from './first-value-http-schemas';
import { safeRecordPilotEvent, type PilotLiveUser } from './first-value-pilot-actions';

export async function enforcePilotCommercialConsentGuard(
  d1: D1Database,
  orgId: string,
  userId: string,
  env: PilotEnvSource = process.env,
): Promise<NextResponse | null> {
  if (!isPilotInviteOnlyEnabled(env)) {
    return null;
  }
  const consent = await getPilotConsent(d1, { orgId, userId }).catch(() => null);
  if (!consent || consent.policyVersion !== PILOT_POLICY_VERSION) {
    return jsonPrivate(
      {
        code: 'PILOT_CONSENT_REQUIRED',
        error:
          'Please accept the Private Beta terms & privacy notice before continuing. / Vui lòng đồng ý điều khoản & quyền riêng tư trước khi thao tác.',
      },
      403,
    );
  }
  return null;
}

export interface PilotCommercialDeps {
  readonly env?: PilotEnvSource;
  readonly nowMs?: () => number;
  readonly lookupHeyGenByokKey?: (userId: string) => Promise<string | null>;
  readonly probeHeyGenByokKey?: (apiKey: string) => Promise<ProbeResult>;
  readonly saveHeyGenByokKey?: (userId: string, apiKey: string) => Promise<void>;
  readonly clearHeyGenByokKey?: (userId: string) => Promise<void>;
  readonly submitHeyGenVideo?: (input: {
    readonly userId?: string;
    readonly apiKey: string;
    readonly script: string;
    readonly title: string;
  }) => Promise<{ readonly videoId: string }>;
  readonly fetchHeyGenVideoStatus?: (input: {
    readonly userId?: string;
    readonly apiKey: string;
    readonly videoId: string;
  }) => Promise<{
    readonly status: 'processing' | 'completed' | 'failed';
    readonly mediaUrl?: string;
    readonly durationSec?: number;
    readonly errorMessage?: string;
    readonly assetPending?: boolean;
    readonly warningCode?: string;
  }>;
}

function respondToFailedHeyGenProbe(probe: ProbeResult, userId: string): NextResponse {
  const isAuth = probe.httpStatus === 401 || probe.httpStatus === 403;
  const isCredit = probe.httpStatus === 402;
  if (!isAuth && !isCredit) {
    recordFailure('heygen-probe', probe.httpStatus ? classifyHttpStatus(probe.httpStatus) : FailureKind.TIMEOUT, userId);
  }
  return jsonPrivate(
    {
      code: isAuth ? 'BYOK_KEY_REJECTED' : isCredit ? 'BYOK_KEY_QUOTA_EXCEEDED' : 'BYOK_PROVIDER_UNREACHABLE',
      error: `${probe.message} / ${probe.message_vi}`,
    },
    isAuth || isCredit ? 422 : 502,
  );
}

export async function handleSaveHeyGenByokKey(
  d1: D1Database,
  user: PilotLiveUser,
  payload: Extract<FirstValuePostPayload, { action: 'save_byok_key' }>,
  deps: PilotCommercialDeps,
): Promise<NextResponse> {
  const consentBlocked = await enforcePilotCommercialConsentGuard(
    d1,
    payload.orgId,
    user.id,
    deps.env,
  );
  if (consentBlocked) return consentBlocked;

  if (!validateHeyGen(payload.apiKey).ok) {
    return jsonPrivate(
      { code: 'BYOK_INVALID_FORMAT', error: 'Invalid HeyGen API key format. / Định dạng khóa API HeyGen không hợp lệ.' },
      400,
    );
  }
  if (!deps.probeHeyGenByokKey || !deps.saveHeyGenByokKey) {
    return jsonPrivate({ code: 'BYOK_STORAGE_UNAVAILABLE', error: 'HeyGen BYOK storage unavailable' }, 503);
  }
  if (!shouldAllowRequest('heygen-probe', user.id)) {
    return jsonPrivate({ code: 'BYOK_PROBE_COOLDOWN', error: 'HeyGen verification cooling down, retry shortly.' }, 503);
  }

  const trimmedKey = payload.apiKey.trim();
  let probe: ProbeResult;
  try {
    probe = await deps.probeHeyGenByokKey(trimmedKey);
  } catch {
    recordFailure('heygen-probe', FailureKind.NETWORK, user.id);
    return jsonPrivate({ code: 'BYOK_PROVIDER_UNREACHABLE', error: 'Unable to verify key with HeyGen right now.' }, 502);
  }

  if (!probe.ok || !probe.valid) {
    return respondToFailedHeyGenProbe(probe, user.id);
  }

  recordSuccess('heygen-probe', user.id);
  try {
    await deps.saveHeyGenByokKey(user.id, trimmedKey);
  } catch {
    return jsonPrivate({ code: 'STORAGE_WRITE_FAILED', error: 'Failed to encrypt and save HeyGen BYOK key' }, 500);
  }

  const nowIso = new Date(deps.nowMs ? deps.nowMs() : Date.now()).toISOString();
  await safeRecordPilotEvent(d1, {
    orgId: payload.orgId,
    userId: user.id,
    eventName: 'HEYGEN_BYOK_SAVED',
    metadata: { provider: 'heygen', maskedKey: probe.maskedKey },
    nowIso,
  });
  return jsonPrivate(
    { heygenByokConfigured: true, byok: { provider: 'heygen', configured: true, verified: true, maskedKey: probe.maskedKey }, publicPublished: false, paidInferenceExecuted: false },
    200,
  );
}

export async function handleClearHeyGenByokKey(
  d1: D1Database,
  user: PilotLiveUser,
  payload: Extract<FirstValuePostPayload, { action: 'clear_byok_key' }>,
  deps: PilotCommercialDeps,
): Promise<NextResponse> {
  if (!deps.clearHeyGenByokKey) {
    return jsonPrivate({ code: 'BYOK_STORAGE_UNAVAILABLE', error: 'HeyGen BYOK storage unavailable' }, 503);
  }
  try {
    await deps.clearHeyGenByokKey(user.id);
  } catch {
    return jsonPrivate({ code: 'STORAGE_WRITE_FAILED', error: 'Failed to clear HeyGen BYOK key' }, 500);
  }
  const nowIso = new Date(deps.nowMs ? deps.nowMs() : Date.now()).toISOString();
  await safeRecordPilotEvent(d1, {
    orgId: payload.orgId,
    userId: user.id,
    eventName: 'HEYGEN_BYOK_CLEARED',
    metadata: { provider: 'heygen' },
    nowIso,
  });
  return jsonPrivate({ heygenByokConfigured: false, byok: { provider: 'heygen', configured: false }, publicPublished: false, paidInferenceExecuted: false }, 200);
}

export async function handleSubmitHeyGenMp4(
  d1: D1Database,
  user: PilotLiveUser,
  payload: Extract<FirstValuePostPayload, { action: 'submit_heygen_mp4' }>,
  deps: PilotCommercialDeps,
): Promise<NextResponse> {
  const consentBlocked = await enforcePilotCommercialConsentGuard(
    d1,
    payload.orgId,
    user.id,
    deps.env,
  );
  if (consentBlocked) return consentBlocked;

  const baseOrigin = resolvePilotRefererOrigin(deps.env ?? process.env);
  const ownedLink = await getPilotAffiliateLinkByCodeForUser(d1, {
    orgId: payload.orgId,
    userId: user.id,
    shortCode: payload.shortCode,
    baseOrigin,
  });
  if (!ownedLink) {
    return jsonPrivate({ code: 'SHORTLINK_NOT_FOUND', error: 'Create your pilot referral shortlink first' }, 404);
  }

  const resolved = await resolveApprovedPilotScriptArtifact(d1, {
    artifactId: payload.artifactId,
    orgId: payload.orgId,
    userId: user.id,
  });
  if (!resolved.found || !resolved.approved) {
    return jsonPrivate(
      {
        code: resolved.found ? 'SCRIPT_NOT_ACCEPTED' : 'ARTIFACT_NOT_FOUND',
        error: resolved.found ? 'Accept or approve the script first' : 'Review or campaign artifact not found',
      },
      resolved.found ? 409 : 404,
    );
  }

  // Deduplicate in-flight HeyGen renders on the same artifact so double-clicks never burn customer credits twice
  const existingExports = await listPilotMp4Exports(d1, { orgId: payload.orgId, userId: user.id });
  const inFlight = existingExports.find(
    (e) => e.artifactId === resolved.artifactId && e.renderMode === 'heygen_byok_mp4' && e.status === 'processing',
  );
  if (inFlight) {
    return jsonPrivate(
      { mp4Export: inFlight, inFlightDeduplicated: true, publicPublished: false, paidInferenceExecuted: false },
      200,
    );
  }

  const heygenKey = deps.lookupHeyGenByokKey ? await deps.lookupHeyGenByokKey(user.id) : null;
  if (!heygenKey || !deps.submitHeyGenVideo) {
    return jsonPrivate({ code: 'HEYGEN_BYOK_REQUIRED', error: 'Save your HeyGen BYOK key first or use 1-Key Browser MP4.' }, 422);
  }

  const nowIso = new Date(deps.nowMs ? deps.nowMs() : Date.now()).toISOString();
  const fullNarration = [...resolved.script.scenes.map((s) => s.narration), `${ownedLink.ctaText}. ${ownedLink.shortUrl}`].join(' ');
  await safeRecordPilotEvent(d1, {
    orgId: payload.orgId,
    userId: user.id,
    eventName: 'MP4_EXPORT_REQUESTED',
    artifactId: resolved.artifactId,
    metadata: { renderMode: 'heygen_byok_mp4', shortCode: ownedLink.shortCode },
    nowIso,
  });

  try {
    const submitted = await deps.submitHeyGenVideo({
      userId: user.id,
      apiKey: heygenKey,
      script: fullNarration.slice(0, 4000),
      title: resolved.script.title,
    });
    const mp4Export = await recordPilotMp4Export(d1, {
      orgId: payload.orgId,
      userId: user.id,
      artifactId: resolved.artifactId,
      renderMode: 'heygen_byok_mp4',
      heygenJobId: submitted.videoId,
      status: 'processing',
      ctaText: ownedLink.ctaText,
      shortCode: ownedLink.shortCode,
      referralUrl: ownedLink.shortUrl,
      nowIso,
    });
    return jsonPrivate({ mp4Export, publicPublished: false, paidInferenceExecuted: true }, 202);
  } catch {
    await safeRecordPilotEvent(d1, {
      orgId: payload.orgId,
      userId: user.id,
      eventName: 'MP4_EXPORT_FAILED',
      artifactId: resolved.artifactId,
      metadata: { renderMode: 'heygen_byok_mp4', errorCode: 'HEYGEN_SUBMIT_FAILED' },
      nowIso,
    });
    return jsonPrivate({ code: 'HEYGEN_SUBMIT_FAILED', error: 'HeyGen rejected the render request. Check your HeyGen credits/key or use 1-Key Browser MP4.' }, 502);
  }
}

function formatHeyGenFailureCode(rawMessage?: string): string {
  const cleaned = String(rawMessage ?? '')
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/(?:Bearer\s+|X-Api-Key[:=\s]+|sk-[a-zA-Z0-9_-]{8,}|hg_[a-zA-Z0-9_-]{8,})[^\s,;]*/gi, '[redacted]')
    .replace(
      /(?:api[_-]?key|access[_-]?token|auth[_-]?token|token|secret|signature|x-amz-signature|x-amz-credential)\s*[:=]\s*[^\s,;&]+/gi,
      '[redacted]',
    )
    .replace(/https?:\/\/[^\s,;]*[?&][^\s,;]*/gi, '[redacted]')
    .replace(/https?:\/\/[^\s,;]*(?:%3f|%26)[^\s,;]*/gi, '[redacted]')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 200);
  return cleaned ? `HEYGEN_RENDER_FAILED: ${cleaned}` : 'HEYGEN_RENDER_FAILED';
}

function buildPendingHeyGenPollResponse(
  target: NonNullable<Awaited<ReturnType<typeof getPilotMp4ExportByIdForUser>>>,
  statusRes: { readonly assetPending?: boolean; readonly warningCode?: string },
  nowIso: string,
  currentMs: number,
): NextResponse {
  if (statusRes.assetPending) {
    return jsonPrivate(
      {
        mp4Export: target,
        checkedAtIso: nowIso,
        assetPending: true,
        warningCode: statusRes.warningCode ?? 'HEYGEN_COMPLETED_ASSET_PENDING',
        publicPublished: false,
        paidInferenceExecuted: false,
      },
      200,
    );
  }
  const createdMs = Date.parse(target.createdAtIso);
  const HEYGEN_STALE_TIMEOUT_MS = 15 * 60 * 1000;
  if (Number.isFinite(createdMs) && currentMs - createdMs >= HEYGEN_STALE_TIMEOUT_MS) {
    return jsonPrivate(
      {
        mp4Export: target,
        checkedAtIso: nowIso,
        localTimeoutExceeded: true,
        warningCode: 'HEYGEN_LOCAL_POLL_TIMEOUT_15M',
        publicPublished: false,
        paidInferenceExecuted: false,
      },
      200,
    );
  }
  return jsonPrivate(
    { mp4Export: target, checkedAtIso: nowIso, publicPublished: false, paidInferenceExecuted: false },
    200,
  );
}

function mapHeyGenPollErrorResponse(err: unknown): NextResponse {
  const errMsg = err instanceof Error ? err.message : '';
  const errName = err instanceof Error ? err.name : '';
  if (errName === 'TimeoutError' || errName === 'AbortError' || /timeout|aborted/i.test(errMsg)) {
    return jsonPrivate(
      { code: 'HEYGEN_POLL_TIMEOUT', error: 'HeyGen status check timed out. Please retry shortly.' },
      504,
    );
  }
  if (errMsg === 'HEYGEN_STATUS_HTTP_429') {
    return jsonPrivate(
      { code: 'HEYGEN_RATE_LIMITED', error: 'HeyGen rate limit reached. Please wait a moment before checking again.' },
      429,
    );
  }
  if (errMsg === 'HEYGEN_STATUS_HTTP_401' || errMsg === 'HEYGEN_STATUS_HTTP_403') {
    return jsonPrivate(
      { code: 'HEYGEN_KEY_REJECTED', error: 'HeyGen rejected your API key. Please verify your HeyGen BYOK key.' },
      422,
    );
  }
  return jsonPrivate({ code: 'HEYGEN_POLL_FAILED', error: 'Unable to poll HeyGen status right now' }, 502);
}

async function mirrorPilotVideoBestEffort(
  safeMediaUrl: string,
  orgId: string,
  userId: string,
  exportId: string,
): Promise<string> {
  try {
    const stored = await downloadAndStore(
      safeMediaUrl,
      exportId,
      `pilot/${orgId}/${userId}/${exportId}.mp4`,
    );
    return stored.permanentUrl || safeMediaUrl;
  } catch (mirrorErr) {
    logger.error(
      '[FirstValuePilot] Best-effort R2 mirror failed — falling back to validated HeyGen URL',
      mirrorErr instanceof Error ? mirrorErr : undefined,
      { exportId, orgId, userId },
    );
    return safeMediaUrl;
  }
}

export async function handlePollHeyGenMp4(
  d1: D1Database,
  user: PilotLiveUser,
  payload: Extract<FirstValuePostPayload, { action: 'poll_heygen_mp4' }>,
  deps: PilotCommercialDeps,
): Promise<NextResponse> {
  const target = await getPilotMp4ExportByIdForUser(d1, {
    orgId: payload.orgId,
    userId: user.id,
    exportId: payload.exportId,
  });
  if (!target || !target.heygenJobId) {
    return jsonPrivate({ code: 'EXPORT_NOT_FOUND', error: 'HeyGen export job not found' }, 404);
  }
  if (target.status === 'completed' || target.status === 'failed') {
    return jsonPrivate({ mp4Export: target, publicPublished: false, paidInferenceExecuted: false }, 200);
  }

  const heygenKey = deps.lookupHeyGenByokKey ? await deps.lookupHeyGenByokKey(user.id) : null;
  if (!heygenKey || !deps.fetchHeyGenVideoStatus) {
    return jsonPrivate({ code: 'HEYGEN_BYOK_REQUIRED', error: 'HeyGen BYOK key required' }, 422);
  }

  const currentMs = deps.nowMs ? deps.nowMs() : Date.now();
  const nowIso = new Date(currentMs).toISOString();
  try {
    const statusRes = await deps.fetchHeyGenVideoStatus({
      userId: user.id,
      apiKey: heygenKey,
      videoId: target.heygenJobId,
    });
    if (statusRes.status === 'completed' && statusRes.mediaUrl) {
      const safeMediaUrl = assertSafeHeyGenMediaUrl(statusRes.mediaUrl).toString();
      const persistedVideoUrl = await mirrorPilotVideoBestEffort(
        safeMediaUrl,
        payload.orgId,
        user.id,
        target.id,
      );
      const updated = await updatePilotMp4ExportStatus(d1, {
        id: target.id,
        orgId: payload.orgId,
        userId: user.id,
        status: 'completed',
        providerVideoUrl: persistedVideoUrl,
        durationSec: statusRes.durationSec ?? null,
        nowIso,
      });
      await safeRecordPilotEvent(d1, {
        orgId: payload.orgId,
        userId: user.id,
        eventName: 'MP4_EXPORTED',
        artifactId: target.artifactId,
        metadata: { exportId: target.id, renderMode: 'heygen_byok_mp4' },
        nowIso,
      });
      return jsonPrivate({ mp4Export: updated ?? target, publicPublished: false, paidInferenceExecuted: false }, 200);
    }
    if (statusRes.status === 'failed') {
      const errorCode = formatHeyGenFailureCode(statusRes.errorMessage);
      const updated = await updatePilotMp4ExportStatus(d1, {
        id: target.id,
        orgId: payload.orgId,
        userId: user.id,
        status: 'failed',
        errorCode,
        nowIso,
      });
      await safeRecordPilotEvent(d1, {
        orgId: payload.orgId,
        userId: user.id,
        eventName: 'MP4_EXPORT_FAILED',
        artifactId: target.artifactId,
        metadata: { exportId: target.id, renderMode: 'heygen_byok_mp4', errorCode },
        nowIso,
      });
      return jsonPrivate(
        { mp4Export: updated ?? target, checkedAtIso: nowIso, publicPublished: false, paidInferenceExecuted: false },
        200,
      );
    }
    return buildPendingHeyGenPollResponse(target, statusRes, nowIso, currentMs);
  } catch (err) {
    return mapHeyGenPollErrorResponse(err);
  }
}
