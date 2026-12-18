/**
 * Approve → continuation sender for CEO campaign approvals.
 *
 * Rebuilds the gate continuation event from the server-persisted dispatch
 * context (never from client input), re-verifies offer terms server-side, and
 * sends `niche.video.campaign.requested` with the approval binding. Only the
 * winner of the approve-CAS may call this; the consumer is idempotent on the
 * deterministic idempotency key, so a retried send replays instead of double-spending.
 *
 * Layer: tree/affiliate/approval
 * @module tree/affiliate/approval/approval-continuation
 */

import { DEFAULT_MAX_RENDER_COST_CENTS } from '@/seed/config/affiliate-budget-defaults';
import {
  resolveEstimatedVideoCostUsd,
  type SaasRenderMode,
} from '@/seed/finance/saas-payback-math';
import { inngest } from '@/seed/inngest/client';
import type { ChannelIntentType } from '@/seed/strategy/mieu-toan-types';
import { logger } from '@/seed/utils/logger-utility';
import {
  type ApprovalDispatchContext,
  type StoredCampaignApproval,
} from '@/tree/affiliate/approval/campaign-approval-repo';
import {
  parseCommissionUsdFromTerms,
  parsePayback90dCommissionUsdFromTerms,
} from '@/tree/affiliate/offers/commission-terms-parser';
import { verifyOfferEligibility } from '@/tree/affiliate/offers/offer-eligibility';

export type ContinuationErrorCode =
  | 'DISPATCH_CONTEXT_MISSING'
  | 'DISPATCH_CONTEXT_INVALID'
  | 'TERMS_UNVERIFIED'
  | 'CONTINUATION_SEND_FAILED';

export type ContinuationResult =
  | { ok: true }
  | { ok: false; code: ContinuationErrorCode; message: string };

function parseDispatch(approval: StoredCampaignApproval): ApprovalDispatchContext | null {
  if (!approval.dispatchJson) return null;
  try {
    const parsed = JSON.parse(approval.dispatchJson) as Partial<ApprovalDispatchContext>;
    if (
      typeof parsed.userId !== 'string' ||
      typeof parsed.blueprintId !== 'string' ||
      typeof parsed.productName !== 'string' ||
      typeof parsed.productUrl !== 'string' ||
      (parsed.niche !== 'saas_global' &&
        parsed.niche !== 'crypto_global' &&
        parsed.niche !== 'ecommerce_vn')
    ) {
      return null;
    }
    return parsed as ApprovalDispatchContext;
  } catch {
    return null;
  }
}

function deriveChannelIntent(hints: Array<string | null | undefined>): ChannelIntentType {
  const combined = hints.filter(Boolean).join(' ').toLowerCase();
  if (/(youtube|yt[_-]|search|seo|review|tutorial|comparison)/.test(combined)) {
    return 'SEARCH_HIGH_INTENT';
  }
  if (/(tiktok|tt[_-]|reels|instagram|ig[_-]|fyp|feed)/.test(combined)) {
    return 'FEED_COLD_FYP';
  }
  return 'PROBLEM_AWARE';
}

async function resolveOfferCommissionUsd(
  db: D1Database,
  tenantId: string,
  offerId: string,
  commissionTerms: string,
  dispatch: Pick<ApprovalDispatchContext, 'estimatedCommissionUsd' | 'productPriceUsd'>,
): Promise<number | undefined> {
  const fromDispatch = parseCommissionUsdFromTerms(commissionTerms, {
    estimatedCommissionUsd: dispatch.estimatedCommissionUsd,
    productPriceUsd: dispatch.productPriceUsd,
  });
  if (fromDispatch !== undefined) {
    return fromDispatch;
  }
  try {
    const row = await db
      .prepare(
        `SELECT commission_fixed_usd FROM affiliate_offers WHERE id = ? AND tenant_id IN (?, 'system') LIMIT 1`,
      )
      .bind(offerId, tenantId)
      .first<{ commission_fixed_usd?: number | null }>();
    if (
      typeof row?.commission_fixed_usd === 'number' &&
      Number.isFinite(row.commission_fixed_usd) &&
      row.commission_fixed_usd > 0
    ) {
      return row.commission_fixed_usd;
    }
  } catch {
    // Optional column may be absent in minimal test schemas.
  }
  return fromDispatch;
}

function resolveContinuationEconomics(
  dispatch: ApprovalDispatchContext & { niche: 'saas_global' | 'crypto_global' },
): {
  renderMode: SaasRenderMode | undefined;
  estimatedVideoCostUsd: number;
  channelIntent: ReturnType<typeof deriveChannelIntent>;
} {
  const renderMode: SaasRenderMode | undefined =
    dispatch.renderMode ??
    (dispatch.niche === 'saas_global' && dispatch.personaId
      ? 'TIER_1_5_HYBRID_20_80'
      : undefined);
  const baseCostUsd = (dispatch.maxRenderCostCents ?? DEFAULT_MAX_RENDER_COST_CENTS) / 100;
  const estimatedVideoCostUsd =
    typeof dispatch.estimatedVideoCostUsd === 'number' &&
    Number.isFinite(dispatch.estimatedVideoCostUsd) &&
    dispatch.estimatedVideoCostUsd >= 0
      ? dispatch.estimatedVideoCostUsd
      : resolveEstimatedVideoCostUsd(renderMode, baseCostUsd);
  const channelIntent =
    dispatch.channelIntent ??
    deriveChannelIntent([dispatch.targetAccount, dispatch.subId, dispatch.blueprintId]);
  return { renderMode, estimatedVideoCostUsd, channelIntent };
}

function buildOptionalContinuationFields(
  dispatch: ApprovalDispatchContext & { niche: 'saas_global' | 'crypto_global' },
) {
  return {
    ...(dispatch.targetAccount ? { targetAccount: dispatch.targetAccount } : {}),
    ...(dispatch.maxRenderCostCents !== undefined
      ? { maxRenderCostCents: dispatch.maxRenderCostCents }
      : {}),
    ...(dispatch.lockedWinningHook !== undefined
      ? { lockedWinningHook: dispatch.lockedWinningHook }
      : {}),
    ...(dispatch.proofCard !== undefined ? { proofCard: dispatch.proofCard } : {}),
    ...(dispatch.brollScreenR2Key !== undefined
      ? { brollScreenR2Key: dispatch.brollScreenR2Key }
      : {}),
    ...(dispatch.trackedUrl ? { trackedUrl: dispatch.trackedUrl } : {}),
    ...(dispatch.privacyStatus ? { privacyStatus: dispatch.privacyStatus } : {}),
    ...(dispatch.personaId ? { personaId: dispatch.personaId } : {}),
    ...(dispatch.aspectRatio ? { aspectRatio: dispatch.aspectRatio } : {}),
    ...(dispatch.estimatedCommissionUsd !== undefined
      ? { estimatedCommissionUsd: dispatch.estimatedCommissionUsd }
      : {}),
  };
}

function buildContinuationEventData(params: {
  tenantId: string;
  approval: StoredCampaignApproval;
  dispatch: ApprovalDispatchContext & { niche: 'saas_global' | 'crypto_global' };
  commissionUsd: number | undefined;
  payback90dCommissionUsd: number | undefined;
}) {
  const { tenantId, approval, dispatch, commissionUsd, payback90dCommissionUsd } = params;
  const { renderMode, estimatedVideoCostUsd, channelIntent } =
    resolveContinuationEconomics(dispatch);
  return {
    userId: dispatch.userId,
    tenantId,
    offerId: dispatch.offerId,
    termsVerified: true,
    approvalId: approval.id,
    approvalHash: approval.approvalPayloadHash,
    campaignId: approval.campaignId,
    ...(commissionUsd !== undefined ? { commissionUsd } : {}),
    ...(payback90dCommissionUsd !== undefined ? { payback90dCommissionUsd } : {}),
    ...(renderMode ? { renderMode } : {}),
    estimatedVideoCostUsd,
    channelIntent,
    idempotencyKey: dispatch.idempotencyKey ?? `${tenantId}:${approval.campaignId}`,
    niche: dispatch.niche,
    blueprintId: dispatch.blueprintId,
    productName: dispatch.productName,
    productUrl: dispatch.productUrl,
    targetAudience: dispatch.targetAudience,
    jurisdiction: dispatch.jurisdiction,
    affiliateCode: dispatch.affiliateCode,
    subId: dispatch.subId ?? null,
    vanityCoupon: dispatch.vanityCoupon ?? null,
    locale: dispatch.locale,
    ...buildOptionalContinuationFields(dispatch),
    ...(dispatch.productPriceUsd !== undefined
      ? { productPriceUsd: dispatch.productPriceUsd }
      : {}),
  };
}

export async function sendApprovalContinuation(
  db: D1Database,
  tenantId: string,
  approval: StoredCampaignApproval,
): Promise<ContinuationResult> {
  const dispatch = parseDispatch(approval);
  if (!dispatch) {
    return {
      ok: false,
      code: approval.dispatchJson ? 'DISPATCH_CONTEXT_INVALID' : 'DISPATCH_CONTEXT_MISSING',
      message: approval.dispatchJson
        ? `Approval ${approval.id} has a corrupt dispatch context and cannot continue`
        : `Approval ${approval.id} predates persisted dispatch context and cannot continue automatically`,
    };
  }

  // Pre-send re-verification: the gate requires termsVerified=true, and that
  // flag must be earned fresh — never copied from the original dispatch.
  if (
    !dispatch.offerId ||
    (dispatch.niche !== 'saas_global' && dispatch.niche !== 'crypto_global')
  ) {
    return {
      ok: false,
      code: 'TERMS_UNVERIFIED',
      message: dispatch.offerId
        ? `Niche ${dispatch.niche} is not served by the video dispatcher`
        : `Approval ${approval.id} has no bound offer; terms cannot be verified`,
    };
  }
  const eligibility = await verifyOfferEligibility(db, {
    tenantId,
    offerId: dispatch.offerId,
    productUrl: dispatch.productUrl,
    niche: dispatch.niche,
    jurisdiction: dispatch.jurisdiction,
  });
  if (!eligibility.ok) {
    logger.info('[campaign-approvals] Continuation blocked: offer terms unverified', {
      approvalId: approval.id,
      reason: eligibility.error,
    });
    return {
      ok: false,
      code: 'TERMS_UNVERIFIED',
      message: `Offer terms could not be re-verified (${eligibility.error})`,
    };
  }

  const commissionUsd = await resolveOfferCommissionUsd(
    db,
    tenantId,
    dispatch.offerId,
    eligibility.value.commissionTerms,
    dispatch,
  );
  const persistedPayback90d =
    typeof dispatch.payback90dCommissionUsd === 'number' &&
    Number.isFinite(dispatch.payback90dCommissionUsd) &&
    dispatch.payback90dCommissionUsd > 0
      ? dispatch.payback90dCommissionUsd
      : undefined;
  const payback90dCommissionUsd =
    persistedPayback90d ??
    parsePayback90dCommissionUsdFromTerms(eligibility.value.commissionTerms, {
      estimatedCommissionUsd: dispatch.estimatedCommissionUsd,
      productPriceUsd: dispatch.productPriceUsd,
    });

  try {
    await inngest.send({
      name: 'niche.video.campaign.requested',
      data: buildContinuationEventData({
        tenantId,
        approval,
        dispatch: { ...dispatch, niche: dispatch.niche },
        commissionUsd,
        payback90dCommissionUsd,
      }),
    });
  } catch (err) {
    logger.error('[campaign-approvals] Continuation send failed', {
      approvalId: approval.id,
      error: err instanceof Error ? err.message : String(err),
    });
    return {
      ok: false,
      code: 'CONTINUATION_SEND_FAILED',
      message: 'Approval recorded but the continuation event could not be sent; use Resume to retry',
    };
  }

  logger.info('[campaign-approvals] Continuation sent', {
    approvalId: approval.id,
    tenantId,
  });
  return { ok: true };
}
