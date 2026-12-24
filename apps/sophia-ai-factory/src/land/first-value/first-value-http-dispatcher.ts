/**
 * Pilot runtime gate and durable POST action dispatcher for /api/first-value.
 *
 * @module land/first-value/first-value-http-dispatcher
 */

import type { D1Database } from '@cloudflare/workers-types';
import type { NextResponse } from 'next/server';
import { getReviewById } from '@/tree/first-value/first-value-review-repo';
import type { FirstValueHttpDeps, FirstValueHttpUser } from './first-value-http-handler';
import { jsonPrivate, type FirstValuePostPayload } from './first-value-http-schemas';
import {
  handleCreateReview,
  handlePrivateExport,
  handleTransitionAction,
} from './first-value-http-review-actions';
import {
  handleAcceptPilotTerms,
  handleEditReview,
  handleSubmitFeedback,
} from './first-value-pilot-actions';
import {
  handleClearByokKey,
  handleSaveByokKey,
  handleSubmitSupportRequest,
} from './first-value-pilot-byok-support';
import {
  handleClearHeyGenByokKey,
  handleCreateAffiliateShortlink,
  handlePollHeyGenMp4,
  handleRecordBrowserMp4Export,
  handleRecordManualPublish,
  handleSaveHeyGenByokKey,
  handleSubmitHeyGenMp4,
} from './first-value-pilot-commercial';
import {
  handleApproveAffiliateCampaign,
  handleArchiveAffiliateOffer,
  handleEditAffiliateCampaign,
  handleExportAffiliateCampaign,
  handleGenerateAffiliateCampaign,
  handleSaveAffiliateOffer,
} from './pilot-affiliate-studio-actions';
import { handleRecordPartnerPerformance } from './pilot-affiliate-studio-revenue';

const PILOT_ONLY_ACTIONS: ReadonlySet<string> = new Set([
  'accept_pilot_terms',
  'submit_feedback',
  'submit_support_request',
  'create_affiliate_shortlink',
  'record_mp4_export',
  'submit_heygen_mp4',
  'poll_heygen_mp4',
  'record_manual_publish',
  'save_affiliate_offer',
  'archive_affiliate_offer',
  'generate_affiliate_campaign',
  'edit_affiliate_campaign',
  'approve_affiliate_campaign',
  'export_affiliate_campaign',
  'record_partner_performance',
]);

export function requiresPilotRuntime(payload: FirstValuePostPayload): boolean {
  if (PILOT_ONLY_ACTIONS.has(payload.action)) {
    return true;
  }
  if (payload.action === 'create_review' && payload.provenance === 'live_provider') {
    return true;
  }
  if (
    (payload.action === 'save_byok_key' || payload.action === 'clear_byok_key') &&
    payload.provider === 'heygen'
  ) {
    return true;
  }
  return false;
}

export function pilotRuntimeDisabledResponse(): NextResponse {
  return jsonPrivate(
    {
      code: 'PILOT_RUNTIME_DISABLED',
      error:
        'Pilot runtime is disabled in this environment. / Chế độ thử nghiệm Pilot đang tắt trong môi trường này.',
    },
    403,
  );
}

export async function dispatchDurableAction(
  d1: D1Database,
  user: FirstValueHttpUser,
  data: Exclude<FirstValuePostPayload, { action: 'cost_preview' | 'fixture_preview' }>,
  idempotencyHeader: string | null,
  deps: FirstValueHttpDeps,
): Promise<NextResponse> {
  const studioDeps = {
    env: deps.pilotEnv,
    lookupOpenRouterByokKey: deps.lookupOpenRouterByokKey,
    generateLiveAffiliateCampaign: deps.generateLiveAffiliateCampaign,
    nowMs: deps.nowMs,
  };

  switch (data.action) {
    case 'get_review': {
      const review = await getReviewById(d1, {
        artifactId: data.artifactId,
        orgId: data.orgId,
        userId: user.id,
      });
      if (!review) {
        return jsonPrivate({ code: 'ARTIFACT_NOT_FOUND', error: 'Review artifact not found' }, 404);
      }
      return jsonPrivate({ review, publicPublished: false, paidInferenceExecuted: false }, 200);
    }
    case 'accept_pilot_terms':
      return handleAcceptPilotTerms(d1, user, data, {
        env: deps.pilotEnv,
        nowMs: deps.nowMs,
      });
    case 'edit_review':
      return handleEditReview(d1, user, data, idempotencyHeader, {
        env: deps.pilotEnv,
        nowMs: deps.nowMs,
      });
    case 'submit_feedback':
      return handleSubmitFeedback(d1, user, data, {
        env: deps.pilotEnv,
        nowMs: deps.nowMs,
      });
    case 'save_byok_key':
      return data.provider === 'heygen'
        ? handleSaveHeyGenByokKey(d1, user, data, {
            env: deps.pilotEnv,
            probeHeyGenByokKey: deps.probeHeyGenByokKey,
            saveHeyGenByokKey: deps.saveHeyGenByokKey,
            nowMs: deps.nowMs,
          })
        : handleSaveByokKey(d1, user, data, {
            probeOpenRouterByokKey: deps.probeOpenRouterByokKey,
            saveOpenRouterByokKey: deps.saveOpenRouterByokKey,
            nowMs: deps.nowMs,
          });
    case 'clear_byok_key':
      return data.provider === 'heygen'
        ? handleClearHeyGenByokKey(d1, user, data, {
            env: deps.pilotEnv,
            clearHeyGenByokKey: deps.clearHeyGenByokKey,
            nowMs: deps.nowMs,
          })
        : handleClearByokKey(d1, user, data, {
            clearOpenRouterByokKey: deps.clearOpenRouterByokKey,
            nowMs: deps.nowMs,
          });
    case 'create_affiliate_shortlink':
      return handleCreateAffiliateShortlink(d1, user, data, {
        env: deps.pilotEnv,
        nowMs: deps.nowMs,
      });
    case 'record_mp4_export':
      return handleRecordBrowserMp4Export(d1, user, data, {
        env: deps.pilotEnv,
        nowMs: deps.nowMs,
      });
    case 'submit_heygen_mp4':
      return handleSubmitHeyGenMp4(d1, user, data, {
        env: deps.pilotEnv,
        nowMs: deps.nowMs,
        lookupHeyGenByokKey: deps.lookupHeyGenByokKey,
        submitHeyGenVideo: deps.submitHeyGenVideo,
      });
    case 'poll_heygen_mp4':
      return handlePollHeyGenMp4(d1, user, data, {
        env: deps.pilotEnv,
        nowMs: deps.nowMs,
        lookupHeyGenByokKey: deps.lookupHeyGenByokKey,
        fetchHeyGenVideoStatus: deps.fetchHeyGenVideoStatus,
      });
    case 'record_manual_publish':
      return handleRecordManualPublish(d1, user, data, {
        env: deps.pilotEnv,
        nowMs: deps.nowMs,
      });
    case 'submit_support_request':
      return handleSubmitSupportRequest(d1, user, data, {
        nowMs: deps.nowMs,
      });
    case 'save_affiliate_offer':
      return handleSaveAffiliateOffer(d1, user, data, studioDeps);
    case 'archive_affiliate_offer':
      return handleArchiveAffiliateOffer(d1, user, data, studioDeps);
    case 'generate_affiliate_campaign':
      return handleGenerateAffiliateCampaign(d1, user, data, idempotencyHeader, studioDeps);
    case 'edit_affiliate_campaign':
      return handleEditAffiliateCampaign(d1, user, data, idempotencyHeader, studioDeps);
    case 'approve_affiliate_campaign':
      return handleApproveAffiliateCampaign(d1, user, data, idempotencyHeader, studioDeps);
    case 'export_affiliate_campaign':
      return handleExportAffiliateCampaign(d1, user, data, idempotencyHeader, studioDeps);
    case 'record_partner_performance':
      return handleRecordPartnerPerformance(
        d1,
        user,
        data,
        deps.nowMs ? deps.nowMs() : Date.now(),
      );
    case 'create_review':
      return handleCreateReview(d1, user, data, idempotencyHeader, deps);
    case 'accept_review':
    case 'reject_review':
      return handleTransitionAction(d1, user, data, idempotencyHeader, deps);
    default:
      return handlePrivateExport(d1, user, data, idempotencyHeader, deps);
  }
}
