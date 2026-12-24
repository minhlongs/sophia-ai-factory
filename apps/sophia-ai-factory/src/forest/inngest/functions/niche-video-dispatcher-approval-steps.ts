/**
 * Approval Payload, Step 2 Draft Persistence & Step 3 Side-Effect Gate
 * for the Niche Video Campaign Dispatcher.
 *
 * Layer: forest (reusable infrastructure orchestrator)
 * @module forest/inngest/functions/niche-video-dispatcher-approval-steps
 */

import {
  DEFAULT_MAX_RENDER_COST_CENTS,
  PROPOSED_GATE1_VERTICAL_CAP_CENTS,
} from '@/seed/config/affiliate-budget-defaults';
import { getD1 } from '@/seed/db/client';
import type { SaasRenderMode } from '@/seed/finance/saas-payback-math';
import type { GlobalVideoLocale } from '@/seed/i18n/global-video-languages';
import type { ScriptProofCard } from '@/seed/inngest/events/pipeline-autonomous-events';
import type { CampaignApprovalPayload } from '@/seed/security/approval-payload-hash';
import type { ChannelIntentType } from '@/seed/strategy/mieu-toan-types';
import { logger } from '@/seed/utils/logger-utility';
import {
  createCampaignApproval,
  verifyAndEnforceCampaignApprovalD1,
  type ApprovalDispatchContext,
} from '@/tree/affiliate/approval/campaign-approval-repo';
import {
  evaluateRenderGate,
  type ExecutionEvidence,
} from '@/tree/affiliate/execution';
import { getAffiliateKillSwitchState } from '@/tree/affiliate/kill-switch/kill-switch-store';
import { sendCampaignApprovalNotification } from '@/tree/telegram/telegram-campaign-approval-handler';
import { getChatIdByUserId } from '@/tree/telegram/user-mappings-service';
import type { NicheVideoCampaignPlan } from '@/tree/video/blueprints/niche-video-service';

/** Extended event data. Only the server action or approval continuation may set identity/approval fields. */
export interface NicheVideoDispatchData {
  userId: string;
  tenantId?: string;
  offerId?: string;
  /** True only after the offer's terms/jurisdiction were verified server-side. */
  termsVerified?: boolean;
  approvalId?: string;
  /** Stored SHA-256 hash of the approved payload, read from D1 by the producer. */
  approvalHash?: string;
  /** Stable campaignId from the draft/approval when resuming or replaying. */
  campaignId?: string;
  maxRenderCostCents?: number;
  targetAccount?: string;
  idempotencyKey?: string;
  niche: 'saas_global' | 'crypto_global';
  blueprintId: string;
  productName: string;
  productUrl: string;
  targetAudience?: string;
  jurisdiction?: string;
  draftMode?: boolean;
  affiliateCode?: string;
  subId?: string | null;
  vanityCoupon?: string | null;
  locale?: 'en' | 'vi';
  /** Native 12-language buyer locale for LLM script, MiniMax TTS, and Whisper subtitles. */
  videoLanguage?: GlobalVideoLocale;
  requiresApproval?: boolean;
  /** Creator-declared estimated commission in USD (for percentage terms). */
  estimatedCommissionUsd?: number;
  /** Creator-declared product price in USD (for percentage terms). */
  productPriceUsd?: number;
  /** Canonical `/api/track/{id}` URL minted at dispatch time. */
  trackedUrl?: string;
  /** Publish privacy status (defaults to 'public' once approved). */
  privacyStatus?: 'public' | 'unlisted' | 'private';
  /** Optional KOL persona ID bound to this campaign for strict custom avatar rendering. */
  personaId?: string;
  /** Target video aspect ratio (e.g. '9:16' for short-form KOL renders). */
  aspectRatio?: '9:16' | '16:9' | '1:1';
  /** Render mode selected at dispatch (e.g. 'TIER_1_5_HYBRID_20_80'). */
  renderMode?: SaasRenderMode;
  /** 90-day payback commission in USD for recurring SaaS offers. */
  payback90dCommissionUsd?: number;
  /** Estimated BYOK video render cost in USD for Miếu Toán ROI evaluation. */
  estimatedVideoCostUsd?: number;
  /** Channel intent classification for Miếu Toán & Hư Thực routing. */
  channelIntent?: ChannelIntentType;
  /** Winning hook locked during Phase 1 synthesis (`null` if none); reused in Phase 2. */
  lockedWinningHook?: string | null;
  /** Exact spoken UGC script locked during Phase 1 for deterministic Phase 2 hash parity. */
  lockedScriptBody?: string;
  /** Compact SaaS Proof Card extracted during Phase 1 for deterministic Phase 2 synthesis. */
  proofCard?: ScriptProofCard | null;
  /** Optional R2 key or safe https:// URL for pre-recorded SaaS B-Roll screen capture. */
  brollScreenR2Key?: string | null;
  /** B-Roll quality mode: standard 4-beat or Motion Pro I2V (Veo 3.1 1080p). */
  brollMode?: 'standard_4beat' | 'motion_pro_i2v';
  /** Optional HeyGen render adapter mode (`avatar_iv` default, or `hyperframes_agent` v3 fallback). */
  heygenMode?: 'avatar_iv' | 'hyperframes_agent';
  /** Talking-head A-Roll engine preference (`auto_heygen` default or `fal_3key_economy` zero-HeyGen mode). */
  talkingHeadMode?: 'auto_heygen' | 'fal_3key_economy';
  /** Optional MMAudio v2 subtle room/desk foley ambience enrichment (`-22 dB`). */
  enableMmaudioFoley?: boolean;
}

export function buildApprovalPayload(
  data: NicheVideoDispatchData,
  plan: NicheVideoCampaignPlan,
  scriptBody: string,
): CampaignApprovalPayload {
  return {
    scriptBody,
    affiliateTargetUrl: plan.trackedUrl || data.productUrl,
    jurisdiction: plan.compliance.jurisdiction || data.jurisdiction || 'UNKNOWN',
    disclosureText: plan.compliance.regulatoryRef || '#ad',
    maxRenderCostCents: data.maxRenderCostCents ?? DEFAULT_MAX_RENDER_COST_CENTS,
    ...(data.targetAccount ? { targetAccount: data.targetAccount } : {}),
  };
}

function buildOptionalDispatchMediaFields(
  data: NicheVideoDispatchData,
): Partial<ApprovalDispatchContext> {
  return {
    ...(data.trackedUrl ? { trackedUrl: data.trackedUrl } : {}),
    ...(data.privacyStatus ? { privacyStatus: data.privacyStatus } : {}),
    ...(data.personaId ? { personaId: data.personaId } : {}),
    ...(data.aspectRatio ? { aspectRatio: data.aspectRatio } : {}),
    ...(data.renderMode ? { renderMode: data.renderMode } : {}),
    ...(data.channelIntent ? { channelIntent: data.channelIntent } : {}),
    ...(data.lockedWinningHook !== undefined ? { lockedWinningHook: data.lockedWinningHook } : {}),
    ...(data.lockedScriptBody ? { lockedScriptBody: data.lockedScriptBody } : {}),
    ...(data.proofCard !== undefined ? { proofCard: data.proofCard } : {}),
    ...(data.brollScreenR2Key !== undefined ? { brollScreenR2Key: data.brollScreenR2Key } : {}),
    ...(data.brollMode ? { brollMode: data.brollMode } : {}),
    ...(data.heygenMode ? { heygenMode: data.heygenMode } : {}),
    ...(data.talkingHeadMode ? { talkingHeadMode: data.talkingHeadMode } : {}),
    ...(data.enableMmaudioFoley === true ? { enableMmaudioFoley: true } : {}),
    ...(data.videoLanguage ? { videoLanguage: data.videoLanguage } : {}),
  };
}

function buildDispatchContextFromData(data: NicheVideoDispatchData): ApprovalDispatchContext {
  return {
    userId: data.userId,
    offerId: data.offerId,
    maxRenderCostCents: data.maxRenderCostCents,
    targetAccount: data.targetAccount,
    idempotencyKey: data.idempotencyKey,
    niche: data.niche,
    blueprintId: data.blueprintId,
    productName: data.productName,
    productUrl: data.productUrl,
    targetAudience: data.targetAudience,
    jurisdiction: data.jurisdiction,
    affiliateCode: data.affiliateCode,
    subId: data.subId,
    vanityCoupon: data.vanityCoupon,
    locale: data.locale,
    ...(data.estimatedCommissionUsd !== undefined
      ? { estimatedCommissionUsd: data.estimatedCommissionUsd }
      : {}),
    ...(data.productPriceUsd !== undefined ? { productPriceUsd: data.productPriceUsd } : {}),
    ...(data.payback90dCommissionUsd !== undefined
      ? { payback90dCommissionUsd: data.payback90dCommissionUsd }
      : {}),
    ...(data.estimatedVideoCostUsd !== undefined
      ? { estimatedVideoCostUsd: data.estimatedVideoCostUsd }
      : {}),
    ...buildOptionalDispatchMediaFields(data),
  };
}

export async function persistCeoApprovalDraftStep(params: {
  data: NicheVideoDispatchData;
  tenantId: string;
  stableCampaignId: string;
  approvalPayload: CampaignApprovalPayload;
}): Promise<{ persisted: boolean; approvalId?: string; reason?: string }> {
  const { data, tenantId, stableCampaignId, approvalPayload } = params;
  if (!tenantId) return { persisted: false, reason: 'TENANT_REQUIRED' };
  const db = await getD1();
  if (!db) return { persisted: false, reason: 'DB_UNAVAILABLE' };

  const dispatch = buildDispatchContextFromData(data);
  const created = await createCampaignApproval(db, {
    tenantId,
    campaignId: stableCampaignId,
    niche: data.niche,
    jurisdiction: approvalPayload.jurisdiction,
    status: 'pending_ceo',
    payload: approvalPayload,
    dispatch,
  });
  if (!created.ok) {
    logger.warn('nicheVideoDispatcher: approval row could not be persisted', {
      error: created.error.message,
    });
    return { persisted: false, reason: created.error.code };
  }

  try {
    const chatId = await getChatIdByUserId(data.userId);
    if (chatId) {
      await sendCampaignApprovalNotification({
        chatId,
        approval: created.value,
        productName: data.productName,
        affiliateUrl: data.productUrl,
        budgetUsd: (data.maxRenderCostCents ?? DEFAULT_MAX_RENDER_COST_CENTS) / 100,
        locale: data.locale === 'vi' ? 'vi' : 'en',
      });
    }
  } catch (error) {
    logger.warn('nicheVideoDispatcher: approval telegram notify failed', {
      error: error instanceof Error ? error.message : String(error),
    });
  }

  return { persisted: true, approvalId: created.value.id };
}

export async function verifySideEffectGateStep(params: {
  data: NicheVideoDispatchData;
  tenantId: string;
  stableCampaignId: string;
  plan: NicheVideoCampaignPlan;
  approvalPayload: CampaignApprovalPayload;
  currentHash: string;
}): Promise<{ ok: true; nextState: string } | { ok: false; reason: string }> {
  const { data, tenantId, stableCampaignId, plan, approvalPayload, currentHash } = params;
  const killState = tenantId
    ? await getAffiliateKillSwitchState(tenantId)
    : { active: true, known: false, reason: 'TENANT_REQUIRED' };
  const killSwitchActive = killState.active || !killState.known;
  let storedHash = data.approvalHash ?? '';

  const db = await getD1();
  if (db && data.approvalId) {
    const verification = await verifyAndEnforceCampaignApprovalD1(
      db,
      tenantId,
      stableCampaignId,
      approvalPayload,
      killSwitchActive,
      { approvalId: data.approvalId },
    );
    if (!verification.ok) {
      return { ok: false, reason: verification.error.code };
    }
    storedHash = verification.value.verifiedHash;
  }

  const evidence: ExecutionEvidence = {
    tenantId,
    state: 'approval_pending',
    jurisdictionKnown: plan.compliance.isAllowed && Boolean(plan.compliance.jurisdiction),
    termsVerified: data.termsVerified === true,
    approval: {
      status: storedHash ? 'approved' : 'pending_ceo',
      currentHash,
      storedHash,
      nowMs: Date.now(),
    },
    killSwitchActive,
    reservedCostCents: data.maxRenderCostCents ?? DEFAULT_MAX_RENDER_COST_CENTS,
    maxCostCents: PROPOSED_GATE1_VERTICAL_CAP_CENTS,
    credentialsConnected: true,
    outcomeKnown: true,
  };
  const gate = evaluateRenderGate(evidence);
  if (!gate.ok) return { ok: false, reason: gate.error };
  return { ok: true, nextState: gate.value.nextState };
}
