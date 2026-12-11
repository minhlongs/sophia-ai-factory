/**
 * Pilot Affiliate Campaign mutation & export handlers:
 * - `handleEditAffiliateCampaign`
 * - `handleApproveAffiliateCampaign`
 * - `handleExportAffiliateCampaign`
 *
 * Preserves customer referral links, optimistic version locks, and explicit approval
 * gates prior to manual export.
 *
 * @module land/first-value/pilot-affiliate-campaign-mutations
 */

import type { D1Database } from '@cloudflare/workers-types';
import type { NextResponse } from 'next/server';
import {
  normalizeAndValidateCampaignPack,
  renderAffiliateCampaignMarkdown,
  resolveEffectiveContentLanguage,
  type AffiliateCampaignPack,
  type AffiliateOfferBrief,
} from '@/seed/ai/affiliate-campaign-prompt';
import {
  approvePilotAffiliateCampaign,
  getPilotAffiliateCampaignById,
  getPilotAffiliateOfferById,
  updatePilotAffiliateCampaignPack,
} from '@/tree/first-value/pilot-affiliate-studio-repo';
import {
  jsonPrivate,
  resolveIdempotencyKey,
  type FirstValuePostPayload,
} from './first-value-http-schemas';
import { safeRecordPilotEvent, type PilotLiveUser } from './first-value-pilot-actions';
import {
  toOfferBrief,
  type AffiliateStudioActionDeps,
} from './pilot-affiliate-campaign-live-helpers';

export async function handleEditAffiliateCampaign(
  d1: D1Database,
  user: PilotLiveUser,
  payload: Extract<FirstValuePostPayload, { action: 'edit_affiliate_campaign' }>,
  idempotencyHeader: string | null,
  deps: AffiliateStudioActionDeps,
): Promise<NextResponse> {
  const idem = resolveIdempotencyKey(idempotencyHeader, payload.idempotencyKey);
  if (!idem.ok) {
    return jsonPrivate({ code: 'INVALID_IDEMPOTENCY_KEY', error: idem.error }, 400);
  }

  const existing = await getPilotAffiliateCampaignById(d1, {
    campaignId: payload.campaignId,
    orgId: payload.orgId,
    userId: user.id,
  });
  if (!existing) {
    return jsonPrivate({ code: 'CAMPAIGN_NOT_FOUND', error: 'Campaign not found' }, 404);
  }

  const existingOffer = await getPilotAffiliateOfferById(d1, {
    offerId: existing.offerId,
    orgId: payload.orgId,
    userId: user.id,
  });

  const effectiveContentLanguage = resolveEffectiveContentLanguage({
    contentLanguage: payload.contentLanguage ?? payload.pack.contentLanguage,
    packContentLanguage: existing.pack.contentLanguage,
    locale: payload.locale,
    targetMarket: existing.targetMarket,
  });

  let validatedPack: AffiliateCampaignPack;
  try {
    validatedPack = normalizeAndValidateCampaignPack(payload.pack, {
      expectedReferralUrl: existing.referralUrl,
      officialWebsiteUrl: existingOffer?.officialWebsiteUrl,
      vertical: existing.vertical,
      targetMarket: existing.targetMarket,
      locale: effectiveContentLanguage,
    });
  } catch (err) {
    return jsonPrivate(
      {
        code: 'INVALID_CAMPAIGN_PACK',
        error: err instanceof Error ? err.message : 'Invalid campaign pack',
      },
      400,
    );
  }

  const nowIso = new Date(deps.nowMs ? deps.nowMs() : Date.now()).toISOString();
  const res = await updatePilotAffiliateCampaignPack(d1, {
    campaignId: existing.id,
    orgId: payload.orgId,
    userId: user.id,
    expectedVersion: payload.expectedVersion,
    pack: validatedPack,
    nowIso,
  });

  if (res.outcome === 'not_found') {
    return jsonPrivate({ code: 'CAMPAIGN_NOT_FOUND', error: 'Campaign not found' }, 404);
  }
  if (res.outcome === 'stale_version') {
    return jsonPrivate(
      { code: 'STALE_VERSION', error: 'Stale campaign version', currentVersion: res.currentVersion },
      409,
    );
  }
  if (res.outcome === 'already_finalized') {
    return jsonPrivate(
      {
        code: 'CAMPAIGN_ALREADY_APPROVED',
        error: 'Approved campaign cannot be modified',
        campaign: res.record,
      },
      409,
    );
  }

  await safeRecordPilotEvent(d1, {
    orgId: payload.orgId,
    userId: user.id,
    eventName: 'CAMPAIGN_EDITED',
    artifactId: res.record.id,
    metadata: { version: res.record.version },
    nowIso,
  });

  return jsonPrivate(
    { campaign: res.record, publicPublished: false, paidInferenceExecuted: false },
    200,
  );
}

export async function handleApproveAffiliateCampaign(
  d1: D1Database,
  user: PilotLiveUser,
  payload: Extract<FirstValuePostPayload, { action: 'approve_affiliate_campaign' }>,
  idempotencyHeader: string | null,
  deps: AffiliateStudioActionDeps,
): Promise<NextResponse> {
  const idem = resolveIdempotencyKey(idempotencyHeader, payload.idempotencyKey);
  if (!idem.ok) {
    return jsonPrivate({ code: 'INVALID_IDEMPOTENCY_KEY', error: idem.error }, 400);
  }

  const nowIso = new Date(deps.nowMs ? deps.nowMs() : Date.now()).toISOString();
  const res = await approvePilotAffiliateCampaign(d1, {
    campaignId: payload.campaignId,
    orgId: payload.orgId,
    userId: user.id,
    expectedVersion: payload.expectedVersion,
    nowIso,
  });

  if (res.outcome === 'not_found') {
    return jsonPrivate({ code: 'CAMPAIGN_NOT_FOUND', error: 'Campaign not found' }, 404);
  }
  if (res.outcome === 'stale_version') {
    return jsonPrivate(
      { code: 'STALE_VERSION', error: 'Stale campaign version', currentVersion: res.currentVersion },
      409,
    );
  }
  if (res.outcome === 'already_finalized') {
    return jsonPrivate(
      {
        code: 'CAMPAIGN_ALREADY_FINALIZED',
        error: 'Rejected campaign cannot be approved',
        campaign: res.record,
      },
      409,
    );
  }

  await safeRecordPilotEvent(d1, {
    orgId: payload.orgId,
    userId: user.id,
    eventName: 'CAMPAIGN_APPROVED',
    artifactId: res.record.id,
    nowIso,
  });

  return jsonPrivate(
    {
      campaign: res.record,
      idempotentReplay: res.outcome === 'already_approved',
      publicPublished: false,
      paidInferenceExecuted: false,
    },
    200,
  );
}

export async function handleExportAffiliateCampaign(
  d1: D1Database,
  user: PilotLiveUser,
  payload: Extract<FirstValuePostPayload, { action: 'export_affiliate_campaign' }>,
  idempotencyHeader: string | null,
  deps: AffiliateStudioActionDeps,
): Promise<NextResponse> {
  const idem = resolveIdempotencyKey(idempotencyHeader, payload.idempotencyKey);
  if (!idem.ok) {
    return jsonPrivate({ code: 'INVALID_IDEMPOTENCY_KEY', error: idem.error }, 400);
  }

  const campaign = await getPilotAffiliateCampaignById(d1, {
    campaignId: payload.campaignId,
    orgId: payload.orgId,
    userId: user.id,
  });
  if (!campaign) {
    return jsonPrivate({ code: 'CAMPAIGN_NOT_FOUND', error: 'Campaign not found' }, 404);
  }
  if (campaign.reviewState !== 'approved') {
    return jsonPrivate(
      {
        code: 'CAMPAIGN_NOT_APPROVED',
        error:
          'Please approve the campaign content before exporting the manual publish bundle. / Vui lòng duyệt nội dung chiến dịch trước khi xuất bộ nội dung đăng thủ công.',
      },
      409,
    );
  }

  const offer = await getPilotAffiliateOfferById(d1, {
    offerId: campaign.offerId,
    orgId: payload.orgId,
    userId: user.id,
  });
  const offerBrief: AffiliateOfferBrief = offer
    ? toOfferBrief(offer)
    : {
        vertical: campaign.vertical,
        productName: campaign.campaignName,
        officialWebsiteUrl: campaign.referralUrl,
        referralUrl: campaign.referralUrl,
        commissionTerms: 'See partner agreement',
        targetAudience: 'Target audience',
        targetMarket: campaign.targetMarket,
        productInfoSource: 'Customer offer brief',
      };

  const content =
    payload.format === 'markdown'
      ? renderAffiliateCampaignMarkdown({
          campaignId: campaign.id,
          orgId: campaign.orgId,
          version: campaign.version,
          provenance: campaign.provenance,
          provenanceLabel: campaign.provenanceLabel,
          reviewState: campaign.reviewState,
          offer: offerBrief,
          pack: campaign.pack,
        })
      : {
          campaignId: campaign.id,
          version: campaign.version,
          provenance: campaign.provenance,
          provenanceLabel: campaign.provenanceLabel,
          reviewState: campaign.reviewState,
          publicPublished: false,
          referralUrl: campaign.referralUrl,
          offer: offerBrief,
          pack: campaign.pack,
        };

  const nowIso = new Date(deps.nowMs ? deps.nowMs() : Date.now()).toISOString();
  await safeRecordPilotEvent(d1, {
    orgId: payload.orgId,
    userId: user.id,
    eventName: 'CAMPAIGN_EXPORTED',
    artifactId: campaign.id,
    metadata: { format: payload.format },
    nowIso,
  });

  return jsonPrivate(
    {
      export: {
        campaignId: campaign.id,
        orgId: campaign.orgId,
        version: campaign.version,
        provenance: campaign.provenance,
        provenanceLabel: campaign.provenanceLabel,
        reviewState: campaign.reviewState,
        referralUrl: campaign.referralUrl,
        publicPublished: false,
        cacheControl: 'private, no-store',
        format: payload.format,
        content,
      },
      publicPublished: false,
      paidInferenceExecuted: false,
    },
    200,
  );
}
