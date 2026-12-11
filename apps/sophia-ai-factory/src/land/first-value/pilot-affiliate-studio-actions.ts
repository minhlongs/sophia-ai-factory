/**
 * Pilot Affiliate Campaign Studio Actions (`save_affiliate_offer`, `archive_affiliate_offer`,
 * `generate_affiliate_campaign`, `edit_affiliate_campaign`, `approve_affiliate_campaign`,
 * `export_affiliate_campaign`).
 *
 * Enforces:
 * - Fail-closed Crypto jurisdiction compliance (`evaluateJurisdictionCompliance` — VN/SG/GLOBAL blocked).
 * - Customer BYOK OpenRouter encryption & atomic D1 quota/spend lock (`reservePilotGenerationSlot`).
 * - Exact customer referral link preservation across generation, edit, approval, and export.
 * - Zero auto-publishing, zero fabricated commissions, explicit AI provenance (`live_provider` vs `fixture_simulated`).
 *
 * @module land/first-value/pilot-affiliate-studio-actions
 */

import type { D1Database } from '@cloudflare/workers-types';
import type { NextResponse } from 'next/server';
import {
  resolveEffectiveContentLanguage,
  type AffiliateCampaignPack,
} from '@/seed/ai/affiliate-campaign-prompt';
import { resolvePilotRefererOrigin } from '@/seed/pilot/pilot-access-policy';
import { getProvenanceLabel } from '@/tree/first-value/first-value-contract';
import {
  archivePilotAffiliateOffer,
  findPilotCampaignByIdempotency,
  getPilotAffiliateOfferById,
  insertPilotAffiliateCampaign,
  insertPilotAffiliateOffer,
  sha256Hex,
} from '@/tree/first-value/pilot-affiliate-studio-repo';
import {
  clearPilotInFlightLock,
  getPilotQuotaStatus,
  reservePilotGenerationSlot,
} from '@/tree/first-value/pilot-state-repo';
import { evaluateJurisdictionCompliance } from '@/tree/video/compliance/jurisdiction-compliance-guard';
import {
  jsonPrivate,
  resolveIdempotencyKey,
  type FirstValuePostPayload,
} from './first-value-http-schemas';
import { safeRecordPilotEvent, type PilotLiveUser } from './first-value-pilot-actions';
import {
  handleLiveAffiliateCampaignFailure,
  handleSimulatedAffiliateCampaign,
  resolveLiveAffiliateCampaignAuth,
  toOfferBrief,
  type AffiliateStudioActionDeps,
} from './pilot-affiliate-campaign-live-helpers';
import {
  handleApproveAffiliateCampaign,
  handleEditAffiliateCampaign,
  handleExportAffiliateCampaign,
} from './pilot-affiliate-campaign-mutations';

export {
  handleEditAffiliateCampaign,
  handleApproveAffiliateCampaign,
  handleExportAffiliateCampaign,
  type AffiliateStudioActionDeps,
};

export async function handleSaveAffiliateOffer(
  d1: D1Database,
  user: PilotLiveUser,
  payload: Extract<FirstValuePostPayload, { action: 'save_affiliate_offer' }>,
  deps: AffiliateStudioActionDeps,
): Promise<NextResponse> {
  const niche = payload.vertical === 'crypto' ? 'crypto_global' : 'saas_global';
  const normalizedMarket = payload.targetMarket.trim().toUpperCase();
  const compliance = evaluateJurisdictionCompliance(niche, normalizedMarket);
  if (!compliance.isAllowed) {
    return jsonPrivate(
      {
        code: 'COMPLIANCE_JURISDICTION_BLOCKED',
        reason: compliance.reason ?? 'JURISDICTION_UNASSESSED_OR_BLOCKED',
        regulatoryRef: compliance.regulatoryRef ?? null,
        error:
          normalizedMarket === 'VN'
            ? 'Crypto affiliate promotion targeting Vietnam (VN) is prohibited by law (Decree 52/2024/ND-CP). Please choose an assessed permitted market (US, EU, JP) or SaaS vertical. / Quảng bá tài sản mã hóa nhắm tới thị trường Việt Nam (VN) bị cấm theo pháp luật. Vui lòng chọn thị trường hợp lệ (US, EU, JP) hoặc lĩnh vực SaaS.'
            : normalizedMarket === 'SG'
              ? 'Public retail crypto promotion targeting Singapore (SG) is prohibited under MAS Notice PSN08. / Quảng bá tiền mã hóa tới nhà đầu tư cá nhân tại Singapore (SG) bị cấm theo MAS Notice PSN08.'
              : 'Regulated Crypto Affiliate offers require an explicitly assessed target market (US, EU, or JP — never GLOBAL or unassessed). / Chiến dịch Crypto Affiliate bắt buộc chọn thị trường đã thẩm định pháp lý (US, EU hoặc JP — không dùng GLOBAL).',
      },
      422,
    );
  }

  const nowMs = deps.nowMs ? deps.nowMs() : Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const offer = await insertPilotAffiliateOffer(d1, {
    id: `poff_${crypto.randomUUID()}`,
    orgId: payload.orgId,
    userId: user.id,
    vertical: payload.vertical,
    productName: payload.productName.trim(),
    officialWebsiteUrl: payload.officialWebsiteUrl.trim(),
    referralUrl: payload.referralUrl.trim(),
    commissionTerms: payload.commissionTerms.trim(),
    targetAudience: payload.targetAudience.trim(),
    targetMarket: compliance.jurisdiction,
    productInfoSource: payload.productInfoSource.trim(),
    createdAtIso: nowIso,
  });

  await safeRecordPilotEvent(d1, {
    orgId: payload.orgId,
    userId: user.id,
    eventName: 'OFFER_CREATED',
    artifactId: offer.id,
    metadata: { vertical: offer.vertical, targetMarket: offer.targetMarket },
    nowIso,
  });

  return jsonPrivate({ offer, publicPublished: false, paidInferenceExecuted: false }, 201);
}

export async function handleArchiveAffiliateOffer(
  d1: D1Database,
  user: PilotLiveUser,
  payload: Extract<FirstValuePostPayload, { action: 'archive_affiliate_offer' }>,
  deps: AffiliateStudioActionDeps,
): Promise<NextResponse> {
  const nowIso = new Date(deps.nowMs ? deps.nowMs() : Date.now()).toISOString();
  const archived = await archivePilotAffiliateOffer(d1, {
    offerId: payload.offerId,
    orgId: payload.orgId,
    userId: user.id,
    nowIso,
  });
  if (!archived) {
    return jsonPrivate({ code: 'OFFER_NOT_FOUND', error: 'Affiliate offer not found' }, 404);
  }
  await safeRecordPilotEvent(d1, {
    orgId: payload.orgId,
    userId: user.id,
    eventName: 'OFFER_ARCHIVED',
    artifactId: payload.offerId,
    nowIso,
  });
  return jsonPrivate({ archived: true, offerId: payload.offerId }, 200);
}

export async function handleGenerateAffiliateCampaign(
  d1: D1Database,
  user: PilotLiveUser,
  payload: Extract<FirstValuePostPayload, { action: 'generate_affiliate_campaign' }>,
  idempotencyHeader: string | null,
  deps: AffiliateStudioActionDeps,
): Promise<NextResponse> {
  const idem = resolveIdempotencyKey(idempotencyHeader, payload.idempotencyKey);
  if (!idem.ok) {
    return jsonPrivate({ code: 'INVALID_IDEMPOTENCY_KEY', error: idem.error }, 400);
  }

  const offer = await getPilotAffiliateOfferById(d1, {
    offerId: payload.offerId,
    orgId: payload.orgId,
    userId: user.id,
  });
  if (!offer) {
    return jsonPrivate({ code: 'OFFER_NOT_FOUND', error: 'Affiliate offer not found' }, 404);
  }

  const env = deps.env ?? process.env;
  const nowMs = deps.nowMs ? deps.nowMs() : Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const effectiveContentLanguage = resolveEffectiveContentLanguage({
    contentLanguage: payload.contentLanguage,
    locale: payload.locale,
    targetMarket: offer.targetMarket,
  });
  const payloadHash = await sha256Hex(
    JSON.stringify({
      offerId: offer.id,
      referralUrl: offer.referralUrl,
      durationSec: payload.durationSec,
      locale: effectiveContentLanguage,
      contentLanguage: effectiveContentLanguage,
      provenance: payload.provenance,
    }),
  );

  // Explicit simulated stub branch (for zero-cost preview / automated E2E tests — NEVER labeled as live AI)
  if (payload.provenance === 'fixture_simulated') {
    return handleSimulatedAffiliateCampaign(d1, {
      user,
      payload,
      offer,
      idempotencyKey: idem.key,
      payloadHash,
      effectiveContentLanguage,
      env,
      nowIso,
    });
  }

  // Live Customer BYOK branch
  const auth = await resolveLiveAffiliateCampaignAuth(d1, user.id, payload.orgId, env, deps);
  if (!auth.ok) return auth.response;
  const { costConfig, apiKey, generateLiveAffiliateCampaign } = auth;

  const existing = await findPilotCampaignByIdempotency(d1, {
    orgId: payload.orgId,
    userId: user.id,
    idempotencyKey: idem.key,
  });
  if (existing) {
    if (existing.payloadHash !== payloadHash) {
      return jsonPrivate(
        { code: 'IDEMPOTENCY_PAYLOAD_CONFLICT', error: 'Idempotency key conflict' },
        409,
      );
    }
    const quota = await getPilotQuotaStatus(d1, {
      orgId: payload.orgId,
      userId: user.id,
      maxGenerations: costConfig.maxGenerations,
      maxEstimatedSpendMicroUsd: costConfig.maxEstimatedSpendMicroUsd,
    });
    return jsonPrivate(
      {
        campaign: existing,
        quota,
        idempotentReplay: true,
        publicPublished: false,
        paidInferenceExecuted: false,
      },
      200,
    );
  }

  const reservation = await reservePilotGenerationSlot(d1, {
    orgId: payload.orgId,
    userId: user.id,
    maxGenerations: costConfig.maxGenerations,
    cooldownMs: costConfig.cooldownMs,
    nowMs,
    maxEstimatedSpendMicroUsd: costConfig.maxEstimatedSpendMicroUsd,
    estimatedCostPerAttemptMicroUsd: costConfig.estimatedCostPerAttemptMicroUsd,
    inFlightLockMs: costConfig.inFlightLockMs,
  });

  if (reservation.outcome !== 'reserved') {
    const codeMap = {
      quota_exceeded: 'PILOT_QUOTA_EXCEEDED',
      spend_limit_exceeded: 'PILOT_SPEND_LIMIT_EXCEEDED',
      in_flight: 'PILOT_GENERATION_IN_PROGRESS',
      rate_limited: 'PILOT_RATE_LIMITED',
    } as const;
    return jsonPrivate(
      {
        code: codeMap[reservation.outcome],
        error: 'Pilot generation rate or budget limit reached. Please wait or contact support.',
        quota: reservation.quota,
      },
      429,
    );
  }

  let pack: AffiliateCampaignPack;
  try {
    pack = await generateLiveAffiliateCampaign({
      offer: toOfferBrief(offer),
      durationSec: payload.durationSec,
      locale: effectiveContentLanguage,
      userId: user.id,
      apiKey,
      model: costConfig.modelId,
      maxTokens: costConfig.maxOutputTokens,
      maxRetries: costConfig.maxRetries,
      timeoutMs: costConfig.timeoutMs,
      referer: resolvePilotRefererOrigin(env),
    });
  } catch (err) {
    return handleLiveAffiliateCampaignFailure(d1, {
      orgId: payload.orgId,
      userId: user.id,
      nowIso,
      costConfig,
      lockUntilMs: reservation.lockUntilMs,
      err,
    });
  }

  const saved = await insertPilotAffiliateCampaign(d1, {
    id: `pcmp_${crypto.randomUUID()}`,
    orgId: payload.orgId,
    userId: user.id,
    offerId: offer.id,
    idempotencyKey: idem.key,
    payloadHash,
    vertical: offer.vertical,
    campaignName: pack.campaignTitle,
    referralUrl: offer.referralUrl,
    targetMarket: offer.targetMarket,
    provenance: 'live_provider',
    provenanceLabel: getProvenanceLabel('live_provider'),
    pack,
    estimatedAiCostMicroUsd: costConfig.estimatedCostPerAttemptMicroUsd,
    nowIso,
  });

  await clearPilotInFlightLock(d1, {
    orgId: payload.orgId,
    userId: user.id,
    nowIso,
    expectedLockUntilMs: reservation.lockUntilMs,
  }).catch(() => {});

  if (saved.outcome === 'conflict') {
    return jsonPrivate(
      { code: 'IDEMPOTENCY_PAYLOAD_CONFLICT', error: 'Idempotency key conflict' },
      409,
    );
  }

  await safeRecordPilotEvent(d1, {
    orgId: payload.orgId,
    userId: user.id,
    eventName: 'CAMPAIGN_GENERATED',
    artifactId: saved.record.id,
    metadata: { vertical: offer.vertical, modelId: costConfig.modelId },
    nowIso,
  });

  return jsonPrivate(
    {
      campaign: saved.record,
      quota: reservation.quota,
      idempotentReplay: saved.outcome === 'replayed',
      publicPublished: false,
      paidInferenceExecuted: true,
    },
    saved.outcome === 'created' ? 201 : 200,
  );
}
