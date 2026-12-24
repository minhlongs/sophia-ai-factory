/**
 * Validation schema, types, shared plan builder, and synchronous $0.00 CEO
 * approval draft staging for Niche Video Server Actions.
 *
 * Layer: forest (Server Actions helpers)
 * @module forest/actions/niche-video-action-helpers
 */

import { z } from 'zod';
import { DEFAULT_MAX_RENDER_COST_CENTS } from '@/seed/config/affiliate-budget-defaults';
import { GLOBAL_VIDEO_LOCALES } from '@/seed/i18n/global-video-languages';
import type { SaasRenderMode } from '@/seed/finance/saas-payback-math';
import type { ScriptProofCard } from '@/seed/inngest/events/pipeline-autonomous-events';
import { assertSafePublicHttpsUrl } from '@/seed/security/public-url-ssrf-guard';
import type { ChannelIntentType } from '@/seed/strategy/mieu-toan-types';
import { logger } from '@/seed/utils/logger-utility';
import {
  createCampaignApproval,
  type ApprovalDispatchContext,
} from '@/tree/affiliate/approval/campaign-approval-repo';
import {
  createNicheVideoCampaignPlan,
  type CreateNicheVideoCampaignInput,
  type NicheVideoCampaignPlan,
} from '@/tree/video/blueprints/niche-video-service';
import {
  synthesizeNicheScript,
  type SynthesizeScriptOptions,
} from '@/tree/video/render/niche-script-synthesizer';

const SAFE_BROLL_R2_KEY_PATTERN = /^[a-zA-Z0-9][a-zA-Z0-9._/-]{0,511}$/;

function hasEncodedTraversal(pathname: string): boolean {
  let decoded = pathname;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    return true;
  }
  return decoded.split('/').some((seg) => seg === '..');
}

function isSafeBrollAssetRef(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 2048) return false;
  if (trimmed.includes('..') || trimmed.includes('\\')) return false;
  const lower = trimmed.toLowerCase();
  if (
    lower.includes('%2e%2e') ||
    lower.startsWith('data:') ||
    lower.startsWith('javascript:') ||
    lower.startsWith('http://')
  ) {
    return false;
  }
  if (lower.startsWith('https://')) {
    try {
      const parsed = assertSafePublicHttpsUrl(trimmed);
      return !hasEncodedTraversal(parsed.pathname);
    } catch {
      return false;
    }
  }
  return SAFE_BROLL_R2_KEY_PATTERN.test(trimmed);
}

/**
 * Enforces tenant-scoped R2 key ownership (`tenants/${tenantId}/`) after tenant
 * resolution so a caller cannot reference another tenant's private R2 object.
 */
export function isTenantScopedBrollAssetRef(raw: string, tenantId: string): boolean {
  const trimmed = raw.trim();
  if (!isSafeBrollAssetRef(trimmed)) return false;
  if (trimmed.toLowerCase().startsWith('https://')) return true;
  const cleanTenant = tenantId.trim();
  if (!cleanTenant || cleanTenant === 'default' || cleanTenant === 'default-tenant') {
    return false;
  }
  return trimmed.startsWith(`tenants/${cleanTenant}/`);
}

const brollAssetRefSchema = z
  .string()
  .trim()
  .min(1, 'B-Roll asset reference cannot be empty')
  .refine(isSafeBrollAssetRef, {
    message: 'B-Roll asset must be a safe R2 key or https:// URL without path traversal',
  });

export const createNicheVideoCampaignSchema = z
  .object({
    niche: z.enum(['saas_global', 'crypto_global']),
    blueprintId: z.string().min(1, 'Blueprint ID is required'),
    productName: z.string().min(1, 'Product name is required'),
    productUrl: z
      .string()
      .url('Must be a valid product URL')
      .refine(
        (val) => {
          try {
            const proto = new URL(val).protocol;
            return proto === 'http:' || proto === 'https:';
          } catch {
            return false;
          }
        },
        { message: 'Product URL must use http or https protocol' },
      ),
    targetAudience: z.string().optional(),
    jurisdiction: z.string().optional().default('GLOBAL'),
    affiliateCode: z.string().trim().optional(),
    subId: z.string().nullable().optional(),
    vanityCoupon: z.string().nullable().optional(),
    locale: z.enum(['en', 'vi']).optional().default('en'),
    /** Native 12-language buyer locale for LLM script, MiniMax TTS, and Whisper subtitles. */
    videoLanguage: z.enum(GLOBAL_VIDEO_LOCALES).optional(),
    /** Id of the persisted offer this campaign promotes. Verification is server-side. */
    offerId: z.string().min(1).optional(),
    /** Sourced commission terms for self-serve workspace offer registration. */
    commissionTerms: z.string().min(1).max(300).optional(),
    /** Affiliate network slug (e.g. 'direct', 'partnerstack', 'impact'). */
    networkId: z.string().min(1).max(64).optional(),
    /** Approved channel/account id; bound into the approval payload hash. */
    targetAccount: z.string().min(1).optional(),
    /** Approved render budget cap in cents; the server clamps this to the tier cap. */
    maxRenderCostCents: z.number().int().min(0).max(200_000).optional(),
    /** Creator-declared estimated commission per conversion in USD (for percentage terms). */
    estimatedCommissionUsd: z.number().positive().max(100000).optional(),
    /** Creator-declared product price in USD used to compute percentage commission terms. */
    productPriceUsd: z.number().positive().max(1000000).optional(),
    /** YouTube publish privacy status once approved (defaults to 'public'). */
    privacyStatus: z.enum(['public', 'unlisted', 'private']).optional().default('public'),
    /** Optional KOL persona ID for strict custom avatar rendering. */
    personaId: z.string().min(1).max(128).optional(),
    /** Target video aspect ratio (e.g. '9:16' for Shorts/TikTok/Reels). */
    aspectRatio: z.enum(['9:16', '16:9', '1:1']).optional(),
    /** Optional R2 key or safe https:// URL for pre-recorded SaaS B-Roll screen capture. */
    brollScreenR2Key: brollAssetRefSchema.nullable().optional(),
    /** Alias for `brollScreenR2Key`; normalized into `brollScreenR2Key` after validation. */
    brollAssetUrl: brollAssetRefSchema.nullable().optional(),
    /** B-Roll visual quality tier: Auto-ROI Margin Guard, 4-beat fast (<= $0.45), or Motion Pro I2V (~$0.65-$0.95). */
    brollMode: z.enum(['auto_roi_tier', 'standard_4beat', 'motion_pro_i2v']).optional(),
    /** Talking-head A-Roll engine preference: auto HeyGen (with fal failover) or explicit 3-Key fal.ai economy mode. */
    talkingHeadMode: z.enum(['auto_heygen', 'fal_3key_economy']).optional(),
    /** Optional MMAudio v2 subtle desk/room ambience foley enrichment (`-22 dB`). */
    enableMmaudioFoley: z.boolean().optional(),
    /**
     * Campaign identity carried over from an adopted offer list, so a re-render
     * after editing an existing plan keeps its approval row and idempotency key
     * instead of orphaning the earlier draft. Absent on a brand-new plan.
     */
    campaignId: z.string().min(1).optional(),
  })
  .transform((data) => {
    const { brollAssetUrl, brollMode, ...rest } = data;
    const resolvedBrollScreenR2Key = data.brollScreenR2Key ?? brollAssetUrl;
    const normalizedBrollMode: 'standard_4beat' | 'motion_pro_i2v' | undefined =
      brollMode === 'auto_roi_tier' ? undefined : brollMode;
    return {
      ...rest,
      brollMode: normalizedBrollMode,
      ...(resolvedBrollScreenR2Key !== undefined
        ? { brollScreenR2Key: resolvedBrollScreenR2Key }
        : {}),
    };
  });

export type CreateNicheVideoCampaignActionInput = z.input<typeof createNicheVideoCampaignSchema>;
export type ValidatedNicheVideoActionInput = z.output<typeof createNicheVideoCampaignSchema>;

export interface NicheVideoActionResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
  code?: string;
}

export function validateAndBuildNichePlan(
  rawInput: CreateNicheVideoCampaignActionInput,
):
  | {
      ok: true;
      planInput: CreateNicheVideoCampaignInput;
      input: ValidatedNicheVideoActionInput;
      plan: NicheVideoCampaignPlan;
    }
  | { ok: false; response: NicheVideoActionResponse<never> } {
  const parsed = createNicheVideoCampaignSchema.safeParse(rawInput);
  if (!parsed.success) {
    const issue = parsed.error.issues[0]?.message ?? 'Invalid input data';
    return {
      ok: false,
      response: { success: false, error: issue, code: 'VALIDATION_ERROR' },
    };
  }

  const planInput = parsed.data as CreateNicheVideoCampaignInput;
  const planResult = createNicheVideoCampaignPlan(planInput);
  if (!planResult.ok) {
    return {
      ok: false,
      response: {
        success: false,
        error: planResult.error.message,
        code: planResult.error.code,
      },
    };
  }

  return { ok: true, planInput, input: parsed.data, plan: planResult.value };
}

function buildOptionalMediaDispatchExtras(
  input: ValidatedNicheVideoActionInput,
  resolvedBrollMode: ValidatedNicheVideoActionInput['brollMode'],
): Partial<ApprovalDispatchContext> {
  return {
    ...(input.personaId ? { personaId: input.personaId } : {}),
    ...(input.aspectRatio ? { aspectRatio: input.aspectRatio } : {}),
    ...(input.brollScreenR2Key !== undefined ? { brollScreenR2Key: input.brollScreenR2Key } : {}),
    ...(resolvedBrollMode ? { brollMode: resolvedBrollMode } : {}),
    ...(input.talkingHeadMode ? { talkingHeadMode: input.talkingHeadMode } : {}),
    ...(input.enableMmaudioFoley === true ? { enableMmaudioFoley: true } : {}),
    ...(input.videoLanguage ? { videoLanguage: input.videoLanguage } : {}),
  };
}

function buildOptionalApprovalDispatchExtras(params: {
  input: ValidatedNicheVideoActionInput;
  renderMode?: SaasRenderMode;
  payback90dCommissionUsd?: number;
  estimatedVideoCostUsd?: number;
  channelIntent?: ChannelIntentType;
  lockedWinningHook?: string | null;
  lockedScriptBody?: string;
  proofCard?: ScriptProofCard | null;
  effectiveBrollMode?: ValidatedNicheVideoActionInput['brollMode'];
}): Partial<ApprovalDispatchContext> {
  const {
    input,
    renderMode,
    payback90dCommissionUsd,
    estimatedVideoCostUsd,
    channelIntent,
    lockedWinningHook,
    lockedScriptBody,
    proofCard,
    effectiveBrollMode,
  } = params;
  const resolvedBrollMode = effectiveBrollMode ?? input.brollMode;
  return {
    ...(input.estimatedCommissionUsd !== undefined
      ? { estimatedCommissionUsd: input.estimatedCommissionUsd }
      : {}),
    ...(input.productPriceUsd !== undefined ? { productPriceUsd: input.productPriceUsd } : {}),
    ...(renderMode ? { renderMode } : {}),
    ...(payback90dCommissionUsd !== undefined ? { payback90dCommissionUsd } : {}),
    ...(estimatedVideoCostUsd !== undefined ? { estimatedVideoCostUsd } : {}),
    ...(channelIntent ? { channelIntent } : {}),
    ...(lockedWinningHook !== undefined ? { lockedWinningHook } : {}),
    ...(lockedScriptBody ? { lockedScriptBody } : {}),
    ...(proofCard !== undefined ? { proofCard } : {}),
    ...buildOptionalMediaDispatchExtras(input, resolvedBrollMode),
  };
}

/**
 * Synchronously stages a `pending_ceo` row in `agent_campaign_approvals` ($0.00)
 * when D1 is available, so the CEO Campaign Approval Queue displays the draft
 * immediately after `dispatchNicheVideoCampaignAction` returns.
 */
export async function stagePendingApprovalOnDispatch(params: {
  db: D1Database | null;
  userId: string;
  tenantId: string;
  resolvedOfferId: string | undefined;
  input: ValidatedNicheVideoActionInput;
  planInput: CreateNicheVideoCampaignInput;
  plan: NicheVideoCampaignPlan;
  scriptOptions?: SynthesizeScriptOptions;
  renderMode?: SaasRenderMode;
  payback90dCommissionUsd?: number;
  estimatedVideoCostUsd?: number;
  channelIntent?: ChannelIntentType;
  lockedWinningHook?: string | null;
  lockedScriptBody?: string;
  proofCard?: ScriptProofCard | null;
  effectiveBrollMode?: ValidatedNicheVideoActionInput['brollMode'];
}): Promise<string | undefined> {
  const { db, userId, tenantId, resolvedOfferId, input, planInput, plan, scriptOptions } = params;
  if (!db) return undefined;

  const scriptBody =
    params.lockedScriptBody?.trim() ||
    synthesizeNicheScript(plan, planInput.locale, scriptOptions).fullNarration;
  const approvalPayload = {
    scriptBody,
    affiliateTargetUrl: plan.trackedUrl || planInput.productUrl,
    jurisdiction: plan.compliance.jurisdiction || planInput.jurisdiction || 'UNKNOWN',
    disclosureText: plan.compliance.regulatoryRef || '#ad',
    maxRenderCostCents: input.maxRenderCostCents ?? DEFAULT_MAX_RENDER_COST_CENTS,
    ...(input.targetAccount ? { targetAccount: input.targetAccount } : {}),
  };
  const effectiveCampaignId = input.campaignId ?? plan.planId;
  const dispatch: ApprovalDispatchContext = {
    userId,
    offerId: resolvedOfferId,
    maxRenderCostCents: input.maxRenderCostCents,
    targetAccount: input.targetAccount,
    idempotencyKey: `${tenantId}:${effectiveCampaignId}`,
    niche: planInput.niche,
    blueprintId: planInput.blueprintId,
    productName: planInput.productName,
    productUrl: planInput.productUrl,
    targetAudience: planInput.targetAudience,
    jurisdiction: planInput.jurisdiction,
    affiliateCode: planInput.affiliateCode,
    subId: planInput.subId ?? null,
    vanityCoupon: planInput.vanityCoupon ?? null,
    locale: planInput.locale,
    trackedUrl: plan.trackedUrl,
    privacyStatus: input.privacyStatus,
    ...buildOptionalApprovalDispatchExtras(params),
  };

  try {
    const created = await createCampaignApproval(db, {
      tenantId,
      campaignId: effectiveCampaignId,
      niche: planInput.niche,
      jurisdiction: approvalPayload.jurisdiction,
      status: 'pending_ceo',
      payload: approvalPayload,
      dispatch,
    });
    if (created.ok) return created.value.id;
    logger.warn('stagePendingApprovalOnDispatch: approval row not persisted', {
      error: created.error.message,
    });
  } catch (err) {
    logger.warn('stagePendingApprovalOnDispatch: D1 approval insert unavailable', {
      error: err instanceof Error ? err.message : String(err),
    });
  }
  return undefined;
}
