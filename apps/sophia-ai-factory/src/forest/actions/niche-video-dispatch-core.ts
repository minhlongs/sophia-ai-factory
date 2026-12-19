/**
 * Shared Niche Video Campaign Dispatch Core
 *
 * Used by both `dispatchNicheVideoCampaignAction` (Server Action) and
 * `POST /api/niche-campaigns/dispatch` (REST API) so UI and live-proof
 * automation execute the exact same Miếu Toán, tracking-link minting,
 * CEO approval staging, and Inngest dispatch pipeline.
 *
 * Layer: forest (orchestration; one-way forest → land allowed)
 * @module forest/actions/niche-video-dispatch-core
 */

import { getCurrentUser } from '@/seed/auth/better-auth-session';
import { resolveOrgId } from '@/seed/auth/resolve-org-id';
import { hasWorkspaceRole } from '@/seed/auth/workspace-access';
import {
  DEFAULT_MAX_RENDER_COST_CENTS,
  PROPOSED_GATE1_VERTICAL_CAP_CENTS,
} from '@/seed/config/affiliate-budget-defaults';
import { createServerClient, getD1 } from '@/seed/db/client';
// eslint-disable-next-line no-restricted-imports -- forest→land orchestration: cached SaaS Proof Card extractor
import { getCachedOrExtractSaasProofCard } from '@/land/factory/url-to-revenue/saas-proof-card-cache';
import { inngest } from '@/seed/inngest/client';
import type { ScriptProofCard } from '@/seed/inngest/events/pipeline-autonomous-events';
import {
  resolveEstimatedVideoCostUsd,
  type SaasRenderMode,
} from '@/seed/finance/saas-payback-math';
import type { ChannelIntentType } from '@/seed/strategy/mieu-toan-types';
import { logger } from '@/seed/utils/logger-utility';
import { toError } from '@/seed/utils/to-error';
import { evaluateCumulativePilotBudget } from '@/tree/affiliate/execution/execution-budget-ledger';
import {
  parseCommissionUsdFromTerms,
  parsePayback90dCommissionUsdFromTerms,
} from '@/tree/affiliate/offers/commission-terms-parser';
import { verifyOfferEligibility } from '@/tree/affiliate/offers/offer-eligibility';
import { upsertWorkspaceVerifiedOffer } from '@/tree/affiliate/offers/workspace-offer-upsert';
import { buildNetworkTrackedUrl } from '@/tree/affiliates/subid-tracker';
import { resolvePersonaHookDirectiveForCampaign } from '@/tree/strategy/persona-hook-selector';
import { loadPersonaProfileById } from '@/tree/video/persona/persona-reader';
import {
  assertPersonaOfferFit,
  findAnchorStackMatch,
} from '@/tree/video/persona/persona-offer-fit';
import {
  createNicheVideoCampaignPlan,
  type CreateNicheVideoCampaignInput,
  type NicheVideoCampaignPlan,
} from '@/tree/video/blueprints/niche-video-service';
import { ensureCampaignTrackingLink } from '@/tree/affiliate/tracking/campaign-track-link';
import {
  isTenantScopedBrollAssetRef,
  stagePendingApprovalOnDispatch,
  validateAndBuildNichePlan,
  type CreateNicheVideoCampaignActionInput,
  type NicheVideoActionResponse,
  type ValidatedNicheVideoActionInput,
} from './niche-video-action-helpers';

export interface NicheVideoDispatchResult {
  planId: string;
  approvalId?: string;
  trackingLinkId?: string;
  trackedUrl: string;
  dispatched: boolean;
}

async function resolveDispatchContext(
  userId: string,
  niche: 'saas_global' | 'crypto_global',
  maxRenderCostCents: number | undefined,
): Promise<
  | { ok: true; db: D1Database | null; tenantId: string }
  | { ok: false; response: NicheVideoActionResponse<never> }
> {
  if (maxRenderCostCents !== undefined && maxRenderCostCents > PROPOSED_GATE1_VERTICAL_CAP_CENTS) {
    return {
      ok: false,
      response: {
        success: false,
        code: 'BUDGET_CAP_EXCEEDED',
        error: `Render budget (${maxRenderCostCents} cents) exceeds the proposed Gate 1 vertical ceiling of ${PROPOSED_GATE1_VERTICAL_CAP_CENTS} cents ($25.00)`,
      },
    };
  }
  const db = await getD1().catch(() => null);
  let tenantId: string;
  try {
    const orgId = await resolveOrgId(userId, db ?? createServerClient());
    tenantId = orgId ?? userId;
    const isAdmin =
      tenantId === userId || (db ? await hasWorkspaceRole(tenantId, userId, 'ADMIN', db) : false);
    if (!isAdmin) {
      return {
        ok: false,
        response: {
          success: false,
          error: 'Forbidden: Workspace Admin authorization required',
          code: 'FORBIDDEN',
        },
      };
    }
  } catch (err: unknown) {
    logger.error('Workspace resolution failed in dispatchNicheVideoCampaignCore', {
      error: toError(err).message,
    });
    return {
      ok: false,
      response: {
        success: false,
        error: 'Workspace resolution failed due to database error',
        code: 'WORKSPACE_RESOLUTION_FAILED',
      },
    };
  }
  if (db) {
    const budgetCheck = await evaluateCumulativePilotBudget(db, {
      tenantId,
      niche,
      requestedCostCents: maxRenderCostCents ?? DEFAULT_MAX_RENDER_COST_CENTS,
    });
    if (!budgetCheck.ok && budgetCheck.error.code === 'BUDGET_CAP_EXCEEDED') {
      return {
        ok: false,
        response: { success: false, code: 'BUDGET_CAP_EXCEEDED', error: budgetCheck.error.message },
      };
    }
  }
  return { ok: true, db, tenantId };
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

async function lookupFixedOfferCommissionUsd(
  db: D1Database,
  tenantId: string,
  offerId: string,
): Promise<number | undefined> {
  try {
    const row = await db
      .prepare(
        `SELECT commission_fixed_usd FROM affiliate_offers WHERE id = ? AND tenant_id IN (?, 'system') LIMIT 1`,
      )
      .bind(offerId, tenantId)
      .first<{ commission_fixed_usd?: number | null }>();
    const fixed = row?.commission_fixed_usd;
    return typeof fixed === 'number' && Number.isFinite(fixed) && fixed > 0 ? fixed : undefined;
  } catch {
    return undefined;
  }
}

async function resolveOfferForDispatch(
  db: D1Database | null,
  tenantId: string,
  input: ValidatedNicheVideoActionInput,
  planInput: CreateNicheVideoCampaignInput,
): Promise<{
  resolvedOfferId: string | undefined;
  termsVerified: boolean;
  commissionUsd: number | undefined;
  payback90dCommissionUsd: number | undefined;
}> {
  const commissionOpts = {
    estimatedCommissionUsd: input.estimatedCommissionUsd,
    productPriceUsd: input.productPriceUsd,
  };
  let resolvedOfferId = input.offerId;
  let termsVerified = false;
  let commissionUsd = parseCommissionUsdFromTerms(input.commissionTerms, commissionOpts);
  let payback90dCommissionUsd = parsePayback90dCommissionUsdFromTerms(
    input.commissionTerms,
    commissionOpts,
  );
  if (!db) return { resolvedOfferId, termsVerified, commissionUsd, payback90dCommissionUsd };
  try {
    if (input.commissionTerms?.trim()) {
      const upserted = await upsertWorkspaceVerifiedOffer(db, {
        tenantId,
        offerId: input.offerId,
        networkId: input.networkId,
        programName: planInput.productName,
        productUrl: planInput.productUrl,
        commissionTerms: input.commissionTerms,
        niche: input.niche,
        jurisdiction: planInput.jurisdiction,
      });
      if (upserted.ok) resolvedOfferId = upserted.value.offerId;
    }
    if (!resolvedOfferId) {
      return { resolvedOfferId, termsVerified, commissionUsd, payback90dCommissionUsd };
    }
    const eligibility = await verifyOfferEligibility(db, {
      tenantId,
      offerId: resolvedOfferId,
      productUrl: planInput.productUrl,
      niche: input.niche,
      jurisdiction: planInput.jurisdiction,
    });
    termsVerified = eligibility.ok;
    if (eligibility.ok && commissionUsd === undefined) {
      commissionUsd =
        parseCommissionUsdFromTerms(eligibility.value.commissionTerms, commissionOpts) ??
        (await lookupFixedOfferCommissionUsd(db, tenantId, resolvedOfferId));
    }
    if (eligibility.ok && payback90dCommissionUsd === undefined) {
      payback90dCommissionUsd = parsePayback90dCommissionUsdFromTerms(
        eligibility.value.commissionTerms,
        commissionOpts,
      );
    }
  } catch (err) {
    logger.warn('dispatchNicheVideoCampaignCore: offer verification unavailable', {
      error: err instanceof Error ? err.message : String(err),
    });
  }
  return { resolvedOfferId, termsVerified, commissionUsd, payback90dCommissionUsd };
}

async function mintAndBindTrackingLink(params: {
  db: D1Database | null;
  tenantId: string;
  userId: string;
  campaignId: string;
  requestOrigin?: string;
  planInput: CreateNicheVideoCampaignInput;
  plan: NicheVideoCampaignPlan;
}): Promise<{
  trackingLinkId?: string;
  planInput: CreateNicheVideoCampaignInput;
  plan: NicheVideoCampaignPlan;
}> {
  const { db, tenantId, userId, campaignId, requestOrigin, planInput, plan } = params;
  if (!db) return { planInput, plan };

  try {
    const minted = await ensureCampaignTrackingLink(db, {
      tenantId,
      campaignId,
      affiliateId: userId,
      origin: requestOrigin,
      buildDestinationUrl: (linkId) =>
        buildNetworkTrackedUrl({
          targetUrl: planInput.productUrl,
          affiliateCode: planInput.affiliateCode ?? '',
          subId: linkId,
          vanityCoupon: planInput.vanityCoupon,
        }),
    });
    const rebuiltInput: CreateNicheVideoCampaignInput = {
      ...planInput,
      subId: minted.linkId,
      trackedUrlOverride: minted.trackedUrl,
    };
    const rebuilt = createNicheVideoCampaignPlan(rebuiltInput);
    if (!rebuilt.ok) return { trackingLinkId: minted.linkId, planInput, plan };
    return {
      trackingLinkId: minted.linkId,
      planInput: rebuiltInput,
      plan: { ...rebuilt.value, planId: plan.planId },
    };
  } catch (trackErr) {
    logger.warn('dispatchNicheVideoCampaignCore: tracking_links mint skipped', {
      tenantId,
      campaignId,
      error: trackErr instanceof Error ? trackErr.message : String(trackErr),
    });
    return { planInput, plan };
  }
}

const PROOF_CARD_DISPATCH_TIMEOUT_MS = 3000;

async function extractProofCardBestEffort(
  db: D1Database | null,
  tenantId: string,
  niche: 'saas_global' | 'crypto_global',
  productUrl: string,
): Promise<ScriptProofCard | null> {
  if (niche !== 'saas_global') return null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const timeoutPromise = new Promise<null>((resolve) => {
      timer = setTimeout(() => resolve(null), PROOF_CARD_DISPATCH_TIMEOUT_MS);
    });
    const extractionPromise = getCachedOrExtractSaasProofCard({
      db,
      tenantId,
      productUrl,
      extractOptions: { timeoutMs: PROOF_CARD_DISPATCH_TIMEOUT_MS },
    })
      .then((res) => res.card)
      .catch((err) => {
        logger.warn('dispatchNicheVideoCampaignCore: proof card extraction skipped', {
          tenantId,
          error: err instanceof Error ? err.message : String(err),
        });
        return null;
      });
    const card = await Promise.race([extractionPromise, timeoutPromise]);
    if (!card) return null;
    const pricingTier = card.pricingSignals[0]?.trim() || undefined;
    const proofBullets = card.demoActionSteps
      .map((step) => step.trim())
      .filter((step) => step.length > 0);
    return {
      title: card.title,
      ...(pricingTier ? { pricingTier } : {}),
      proofBullets,
    };
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}

function buildNicheDispatchEventData(params: {
  userId: string;
  tenantId: string;
  resolvedOfferId: string | undefined;
  termsVerified: boolean;
  effectiveCampaignId: string;
  input: ValidatedNicheVideoActionInput;
  planInput: CreateNicheVideoCampaignInput;
  plan: NicheVideoCampaignPlan;
  commissionUsd: number | undefined;
  payback90dCommissionUsd: number | undefined;
  renderMode: SaasRenderMode | undefined;
  estimatedVideoCostUsd: number;
  channelIntent: ChannelIntentType;
  lockedWinningHook: string | null;
  proofCard: ScriptProofCard | null;
}) {
  const {
    userId,
    tenantId,
    resolvedOfferId,
    termsVerified,
    effectiveCampaignId,
    input,
    planInput,
    plan,
    commissionUsd,
    payback90dCommissionUsd,
    renderMode,
    estimatedVideoCostUsd,
    channelIntent,
    lockedWinningHook,
    proofCard,
  } = params;
  return {
    userId,
    tenantId,
    offerId: resolvedOfferId,
    termsVerified,
    campaignId: effectiveCampaignId,
    ...(input.targetAccount ? { targetAccount: input.targetAccount } : {}),
    ...(input.maxRenderCostCents !== undefined
      ? { maxRenderCostCents: input.maxRenderCostCents }
      : {}),
    ...(commissionUsd !== undefined ? { commissionUsd } : {}),
    ...(payback90dCommissionUsd !== undefined ? { payback90dCommissionUsd } : {}),
    ...(renderMode ? { renderMode } : {}),
    ...(input.estimatedCommissionUsd !== undefined
      ? { estimatedCommissionUsd: input.estimatedCommissionUsd }
      : {}),
    ...(input.productPriceUsd !== undefined ? { productPriceUsd: input.productPriceUsd } : {}),
    estimatedVideoCostUsd,
    channelIntent,
    lockedWinningHook,
    ...(proofCard ? { proofCard } : {}),
    idempotencyKey: `${tenantId}:${effectiveCampaignId}`,
    niche: planInput.niche,
    blueprintId: planInput.blueprintId,
    productName: planInput.productName,
    productUrl: planInput.productUrl,
    targetAudience: planInput.targetAudience,
    jurisdiction: planInput.jurisdiction,
    affiliateCode: planInput.affiliateCode,
    subId: planInput.subId,
    vanityCoupon: planInput.vanityCoupon,
    locale: planInput.locale,
    trackedUrl: plan.trackedUrl,
    privacyStatus: input.privacyStatus,
    ...(input.personaId ? { personaId: input.personaId } : {}),
    ...(input.aspectRatio ? { aspectRatio: input.aspectRatio } : {}),
    ...(input.brollScreenR2Key !== undefined ? { brollScreenR2Key: input.brollScreenR2Key } : {}),
  };
}

async function resolvePersonaFitAndHydrate(params: {
  db: D1Database | null;
  tenantId: string;
  input: ValidatedNicheVideoActionInput;
  planInput: CreateNicheVideoCampaignInput;
}): Promise<
  | {
      ok: true;
      input: ValidatedNicheVideoActionInput;
      planInput: CreateNicheVideoCampaignInput;
      persona: Awaited<ReturnType<typeof loadPersonaProfileById>>;
    }
  | { ok: false; response: NicheVideoActionResponse<never> }
> {
  const { db, tenantId, input, planInput } = params;
  if (!db || !input.personaId) {
    return { ok: true, input, planInput, persona: null };
  }
  const persona = await loadPersonaProfileById(db, tenantId, input.personaId).catch(() => null);
  if (!persona) {
    return { ok: true, input, planInput, persona: null };
  }
  const fit = assertPersonaOfferFit(persona, planInput.niche);
  if (!fit.ok) {
    return {
      ok: false,
      response: { success: false, code: fit.code, error: fit.reason },
    };
  }
  const anchor = findAnchorStackMatch(persona, {
    offerId: input.offerId,
    productName: planInput.productName,
    productUrl: planInput.productUrl,
  });
  if (!anchor) {
    return { ok: true, input, planInput, persona };
  }
  const hydratedInput: ValidatedNicheVideoActionInput = {
    ...input,
    commissionTerms:
      input.commissionTerms ??
      (anchor.recurringPct ? `${anchor.recurringPct}% recurring 12 months` : undefined),
    networkId: input.networkId ?? anchor.network,
  };
  const hydratedPlanInput: CreateNicheVideoCampaignInput = {
    ...planInput,
    vanityCoupon: planInput.vanityCoupon ?? anchor.vanityCoupon,
  };
  return { ok: true, input: hydratedInput, planInput: hydratedPlanInput, persona };
}

export async function dispatchNicheVideoCampaignCore(
  rawInput: CreateNicheVideoCampaignActionInput,
  opts?: { requestOrigin?: string },
): Promise<NicheVideoActionResponse<NicheVideoDispatchResult>> {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return { success: false, error: 'Unauthorized: authentication required', code: 'UNAUTHORIZED' };
    }

    const built = validateAndBuildNichePlan(rawInput);
    if (!built.ok) return built.response;

    const ctx = await resolveDispatchContext(
      user.id,
      built.planInput.niche,
      built.input.maxRenderCostCents,
    );
    if (!ctx.ok) return ctx.response;
    const { db, tenantId } = ctx;

    const personaFit = await resolvePersonaFitAndHydrate({
      db,
      tenantId,
      input: built.input,
      planInput: built.planInput,
    });
    if (!personaFit.ok) return personaFit.response;
    const { input } = personaFit;

    const { resolvedOfferId, termsVerified, commissionUsd, payback90dCommissionUsd } =
      await resolveOfferForDispatch(
        db,
        tenantId,
        input,
        personaFit.planInput,
      );
    const effectiveCampaignId = input.campaignId ?? built.plan.planId;

    // Mint or reuse an idempotent first-party tracking_links row BEFORE staging
    // CEO approval so approvalPayloadHash binds the canonical `/api/track/{id}` URL.
    const { trackingLinkId, planInput, plan } = await mintAndBindTrackingLink({
      db,
      tenantId,
      userId: user.id,
      campaignId: effectiveCampaignId,
      requestOrigin: opts?.requestOrigin,
      planInput: personaFit.planInput,
      plan: built.plan,
    });

    if (input.brollScreenR2Key && !isTenantScopedBrollAssetRef(input.brollScreenR2Key, tenantId)) {
      return {
        success: false,
        error: 'BROLL_KEY_OUTSIDE_TENANT_SCOPE: B-Roll R2 key must be scoped to your workspace',
      };
    }

    const renderMode: SaasRenderMode | undefined =
      planInput.niche === 'saas_global' && input.personaId
        ? 'TIER_1_5_HYBRID_20_80'
        : undefined;
    const baseCostUsd = (input.maxRenderCostCents ?? DEFAULT_MAX_RENDER_COST_CENTS) / 100;
    const estimatedVideoCostUsd = resolveEstimatedVideoCostUsd(renderMode, baseCostUsd);
    const channelIntent = deriveChannelIntent([
      input.targetAccount,
      planInput.subId,
      planInput.blueprintId,
    ]);
    const [hookDirective, proofCard] = await Promise.all([
      personaFit.persona
        ? resolvePersonaHookDirectiveForCampaign(
            db,
            tenantId,
            personaFit.persona.id,
            effectiveCampaignId,
          )
        : Promise.resolve(null),
      extractProofCardBestEffort(db, tenantId, planInput.niche, planInput.productUrl),
    ]);
    const lockedWinningHook = hookDirective?.winningHook ?? null;
    const approvalId = await stagePendingApprovalOnDispatch({
      db,
      userId: user.id,
      tenantId,
      resolvedOfferId,
      input,
      planInput,
      plan,
      renderMode,
      payback90dCommissionUsd,
      estimatedVideoCostUsd,
      channelIntent,
      lockedWinningHook,
      proofCard,
      scriptOptions: {
        ...(personaFit.persona
          ? {
              persona: {
                displayName: personaFit.persona.displayName,
                contrarianThesis: personaFit.persona.contrarianThesis,
              },
            }
          : {}),
        ...(lockedWinningHook ? { winningHook: lockedWinningHook } : {}),
        ...(proofCard ? { proofCard } : {}),
        hybridFormat: renderMode === 'TIER_1_5_HYBRID_20_80' || Boolean(personaFit.persona),
      },
    });

    await inngest.send({
      name: 'niche.video.campaign.requested',
      data: buildNicheDispatchEventData({
        userId: user.id,
        tenantId,
        resolvedOfferId,
        termsVerified,
        effectiveCampaignId,
        input,
        planInput,
        plan,
        commissionUsd,
        payback90dCommissionUsd,
        renderMode,
        estimatedVideoCostUsd,
        channelIntent,
        lockedWinningHook,
        proofCard,
      }),
    });

    return {
      success: true,
      data: {
        planId: effectiveCampaignId,
        ...(approvalId ? { approvalId } : {}),
        ...(trackingLinkId ? { trackingLinkId } : {}),
        trackedUrl: plan.trackedUrl,
        dispatched: true,
      },
    };
  } catch (err: unknown) {
    const error = toError(err);
    logger.error('dispatchNicheVideoCampaignCore failed', { error: error.message });
    return { success: false, error: error.message, code: 'INTERNAL_ERROR' };
  }
}
