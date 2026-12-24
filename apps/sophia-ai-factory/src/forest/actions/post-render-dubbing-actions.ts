/**
 * Server Action: 1-Click Post-Render AI Video Dubbing (12 Global Buyer Markets)
 *
 * Authenticates via `getCurrentUser()`, validates 1..4 target buyer markets with Zod,
 * builds deterministic market-isolated attribution slots via `buildLocalizedDubBatchPlan`,
 * and sequentially dispatches each market through `dispatchNicheVideoCampaignCore` so
 * every dubbed market receives its own `planId`, `approvalId`, and `/api/track/[id]` link.
 *
 * Layer: forest (Server Actions)
 * @module forest/actions/post-render-dubbing-actions
 */

'use server';

import { z } from 'zod';
import { getCurrentUser } from '@/seed/auth/better-auth-session';
import {
  GLOBAL_VIDEO_LOCALES,
  type GlobalVideoLocale,
} from '@/seed/i18n/global-video-languages';
import { logger } from '@/seed/utils/logger-utility';
import { toError } from '@/seed/utils/to-error';
import {
  buildLocalizedDubBatchPlan,
  MAX_DUB_BATCH_MARKETS,
} from '@/tree/video/post-render-dubbing';
import { dispatchNicheVideoCampaignCore } from './niche-video-dispatch-core';

const DispatchLocalizedVideoDubBatchSchema = z.object({
  basePlanId: z.string().trim().min(1).max(120),
  productName: z.string().trim().min(1).max(120),
  productUrl: z.string().trim().url().max(500),
  niche: z.enum(['saas_global', 'crypto_global']),
  affiliateCode: z.string().trim().min(1).max(80),
  vanityCoupon: z.string().trim().max(40).nullable().optional(),
  sourceLocale: z.enum(GLOBAL_VIDEO_LOCALES).default('vi'),
  targetLocales: z
    .array(z.enum(GLOBAL_VIDEO_LOCALES))
    .min(1)
    .max(MAX_DUB_BATCH_MARKETS)
    .readonly(),
  allowSourceRedub: z.boolean().optional(),
  speakerGender: z.enum(['male', 'female']).default('female'),
  personaId: z.string().trim().min(1).max(128).optional(),
  brollMode: z.enum(['standard_4beat', 'motion_pro_i2v']).default('standard_4beat'),
  blueprintId: z.string().trim().min(1).max(120).optional(),
  uiLocale: z.enum(['vi', 'en']).default('vi'),
});

export type DispatchLocalizedVideoDubBatchInput = z.input<
  typeof DispatchLocalizedVideoDubBatchSchema
>;

export interface LocalizedDubMarketDispatchItem {
  readonly targetLocale: GlobalVideoLocale;
  readonly subId: string;
  readonly success: boolean;
  readonly planId?: string;
  readonly approvalId?: string;
  readonly trackingLinkId?: string;
  readonly trackedUrl?: string;
  readonly code?: string;
  readonly error?: string;
}

export type DispatchLocalizedVideoDubBatchErrorCode =
  | 'UNAUTHORIZED'
  | 'INVALID_INPUT'
  | 'INVALID_BASE_PLAN'
  | 'INVALID_PRODUCT'
  | 'UNSAFE_PRODUCT_URL'
  | 'MISSING_AFFILIATE_CODE'
  | 'NO_TARGET_MARKETS'
  | 'TOO_MANY_TARGET_MARKETS'
  | 'DUB_BATCH_FAILED';

export type DispatchLocalizedVideoDubBatchResult =
  | {
      readonly success: true;
      readonly dispatchedCount: number;
      readonly failedCount: number;
      readonly totalEstimatedByokCostUsd: number;
      readonly results: readonly LocalizedDubMarketDispatchItem[];
    }
  | {
      readonly success: false;
      readonly code: DispatchLocalizedVideoDubBatchErrorCode;
      readonly error: string;
      readonly totalEstimatedByokCostUsd?: number;
      readonly results?: readonly LocalizedDubMarketDispatchItem[];
    };

type ValidatedDubBatchInput = z.output<typeof DispatchLocalizedVideoDubBatchSchema>;

async function dispatchSingleMarketSlot(params: {
  slot: {
    readonly targetLocale: GlobalVideoLocale;
    readonly subId: string;
    readonly campaignLocale: 'vi' | 'en';
    readonly kolVoiceDescriptor: string;
    readonly personaId?: string;
    readonly brollMode: 'standard_4beat' | 'motion_pro_i2v';
  };
  data: ValidatedDubBatchInput;
  blueprintId: string;
  userId: string;
}): Promise<LocalizedDubMarketDispatchItem> {
  const { slot, data, blueprintId, userId } = params;
  try {
    const dispatched = await dispatchNicheVideoCampaignCore({
      niche: data.niche,
      blueprintId,
      productName: data.productName,
      productUrl: data.productUrl,
      affiliateCode: data.affiliateCode,
      vanityCoupon: data.vanityCoupon ?? null,
      subId: slot.subId,
      videoLanguage: slot.targetLocale,
      locale: slot.campaignLocale,
      targetAudience: slot.kolVoiceDescriptor,
      ...(slot.personaId ? { personaId: slot.personaId } : {}),
      brollMode: slot.brollMode,
    });

    if (dispatched.success && dispatched.data) {
      return {
        targetLocale: slot.targetLocale,
        subId: slot.subId,
        success: true,
        planId: dispatched.data.planId,
        ...(dispatched.data.approvalId ? { approvalId: dispatched.data.approvalId } : {}),
        ...(dispatched.data.trackingLinkId
          ? { trackingLinkId: dispatched.data.trackingLinkId }
          : {}),
        trackedUrl: dispatched.data.trackedUrl,
      };
    }

    return {
      targetLocale: slot.targetLocale,
      subId: slot.subId,
      success: false,
      ...(dispatched.code ? { code: dispatched.code } : {}),
      error: dispatched.error ?? 'Failed to dispatch dubbed market campaign',
    };
  } catch (err: unknown) {
    const message = toError(err).message;
    logger.error('dispatchLocalizedVideoDubBatchAction slot failed', {
      userId,
      targetLocale: slot.targetLocale,
      subId: slot.subId,
      error: message,
    });
    return {
      targetLocale: slot.targetLocale,
      subId: slot.subId,
      success: false,
      code: 'DISPATCH_EXCEPTION',
      error: message,
    };
  }
}

export async function dispatchLocalizedVideoDubBatchAction(
  rawInput: DispatchLocalizedVideoDubBatchInput,
): Promise<DispatchLocalizedVideoDubBatchResult> {
  const user = await getCurrentUser();
  if (!user) {
    return {
      success: false,
      code: 'UNAUTHORIZED',
      error: 'Unauthorized: authentication required',
    };
  }

  const parsed = DispatchLocalizedVideoDubBatchSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      success: false,
      code: 'INVALID_INPUT',
      error: parsed.error.issues[0]?.message ?? 'Invalid localized dubbing batch input',
    };
  }

  const data = parsed.data;
  const planResult = buildLocalizedDubBatchPlan(data);
  if (!planResult.ok) {
    return {
      success: false,
      code: planResult.error.code,
      error: planResult.error.message,
    };
  }

  const plan = planResult.value;
  const results: LocalizedDubMarketDispatchItem[] = [];
  for (const slot of plan.slots) {
    results.push(
      await dispatchSingleMarketSlot({ slot, data, blueprintId: plan.blueprintId, userId: user.id }),
    );
  }

  const dispatchedCount = results.filter((item) => item.success).length;
  const failedCount = results.length - dispatchedCount;
  if (dispatchedCount === 0) {
    const defaultErr =
      data.uiLocale === 'vi'
        ? 'Không thể khởi chạy lệnh lồng tiếng cho các thị trường đã chọn.'
        : 'Failed to dispatch localized dubbing for the selected markets.';
    return {
      success: false,
      code: 'DUB_BATCH_FAILED',
      error: results[0]?.error ?? defaultErr,
      totalEstimatedByokCostUsd: plan.totalEstimatedByokCostUsd,
      results,
    };
  }

  return {
    success: true,
    dispatchedCount,
    failedCount,
    totalEstimatedByokCostUsd: plan.totalEstimatedByokCostUsd,
    results,
  };
}
