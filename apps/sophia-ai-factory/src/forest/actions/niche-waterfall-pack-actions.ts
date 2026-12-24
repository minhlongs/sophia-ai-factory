/**
 * Server Action Orchestrator for 1-Long (16:9 YouTube Pillar) +
 * 3-Short (9:16 Viral Hook Shorts H1/H2/H3) Conversion Waterfall Pack.
 *
 * Dispatches all 4 slots sequentially through `dispatchNicheVideoCampaignCore`
 * so D1 offer upserts and tracking-link minting never race on SQLite write locks.
 *
 * Layer: forest (Server Actions)
 * @module forest/actions/niche-waterfall-pack-actions
 */

'use server';

import { getCurrentUser } from '@/seed/auth/better-auth-session';
import { logger } from '@/seed/utils/logger-utility';
import { toError } from '@/seed/utils/to-error';
import {
  buildWaterfall1Long3ShortPlan,
  type WaterfallPackPlan,
  type WaterfallSlotSpec,
} from '@/tree/video/batch-matrix';
import type {
  CreateNicheVideoCampaignActionInput,
  NicheVideoActionResponse,
} from './niche-video-action-helpers';
import {
  dispatchNicheVideoCampaignCore,
  type NicheVideoDispatchResult,
} from './niche-video-dispatch-core';

export interface DispatchedWaterfallSlotItem {
  slotId: WaterfallSlotSpec['slotId'];
  role: WaterfallSlotSpec['role'];
  badge: string;
  title: string;
  aspectRatio: '16:9' | '9:16';
  blueprintId: string;
  subId: string;
  funnelRoleNote: string;
  planId: string;
  workspaceId?: string;
  approvalId?: string;
  trackingLinkId?: string;
  trackedUrl: string;
  dispatched: boolean;
}

export interface NicheWaterfallPackDispatchResult {
  primary: DispatchedWaterfallSlotItem;
  items: readonly DispatchedWaterfallSlotItem[];
  waterfallPlan: WaterfallPackPlan;
}

function buildSlotFailureResponse(
  slot: WaterfallSlotSpec,
  res: NicheVideoActionResponse<NicheVideoDispatchResult>,
  dispatchedSlots: readonly DispatchedWaterfallSlotItem[],
): NicheVideoActionResponse<NicheWaterfallPackDispatchResult> {
  const baseError = res.error ?? `Failed to dispatch waterfall slot ${slot.slotId}`;
  if (dispatchedSlots.length > 0) {
    logger.warn('dispatchNicheWaterfallPackAction: partial dispatch before slot failure', {
      dispatchedCount: dispatchedSlots.length,
      failedSlotId: slot.slotId,
      dispatchedPlanIds: dispatchedSlots.map((s) => s.planId),
      dispatchedApprovalIds: dispatchedSlots.map((s) => s.approvalId).filter(Boolean),
      code: res.code,
    });
  }
  const partialNote =
    dispatchedSlots.length > 0
      ? ` (${dispatchedSlots.length}/4 slots already staged in Approval Queue before ${slot.slotId} failed)`
      : '';
  return {
    success: false,
    error: `${baseError}${partialNote}`,
    code: res.code ?? 'WATERFALL_SLOT_DISPATCH_FAILED',
  };
}

function toDispatchedWaterfallSlotItem(
  slot: WaterfallSlotSpec,
  data: NicheVideoDispatchResult,
): DispatchedWaterfallSlotItem {
  return {
    slotId: slot.slotId,
    role: slot.role,
    badge: slot.badge,
    title: slot.title,
    aspectRatio: slot.aspectRatio,
    blueprintId: slot.blueprintId,
    subId: slot.subId,
    funnelRoleNote: slot.funnelRoleNote,
    planId: data.planId,
    ...(data.workspaceId ? { workspaceId: data.workspaceId } : {}),
    ...(data.approvalId ? { approvalId: data.approvalId } : {}),
    ...(data.trackingLinkId ? { trackingLinkId: data.trackingLinkId } : {}),
    trackedUrl: data.trackedUrl,
    dispatched: data.dispatched,
  };
}

export async function dispatchNicheWaterfallPackAction(
  rawInput: CreateNicheVideoCampaignActionInput,
): Promise<NicheVideoActionResponse<NicheWaterfallPackDispatchResult>> {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return {
        success: false,
        error: 'Unauthorized: authentication required',
        code: 'UNAUTHORIZED',
      };
    }

    if (
      !rawInput ||
      typeof rawInput !== 'object' ||
      (rawInput.niche !== 'saas_global' && rawInput.niche !== 'crypto_global')
    ) {
      return {
        success: false,
        error: 'Invalid niche: must be saas_global or crypto_global',
        code: 'VALIDATION_ERROR',
      };
    }

    const locale: 'vi' | 'en' = rawInput.locale === 'vi' ? 'vi' : 'en';
    const waterfallPlan = buildWaterfall1Long3ShortPlan({
      productName: rawInput.productName ?? '',
      productUrl: rawInput.productUrl ?? '',
      niche: rawInput.niche,
      baseSubId: rawInput.subId,
      vanityCoupon: rawInput.vanityCoupon,
      locale,
      brollMode: rawInput.brollMode,
    });

    const dispatchedSlots: DispatchedWaterfallSlotItem[] = [];

    for (const slot of waterfallPlan.slots) {
      const slotInput: CreateNicheVideoCampaignActionInput = {
        ...rawInput,
        aspectRatio: slot.aspectRatio,
        blueprintId: slot.blueprintId,
        subId: slot.subId,
        campaignId: undefined,
      };
      const res = await dispatchNicheVideoCampaignCore(slotInput);
      if (!res.success || !res.data) {
        return buildSlotFailureResponse(slot, res, dispatchedSlots);
      }
      dispatchedSlots.push(toDispatchedWaterfallSlotItem(slot, res.data));
    }

    return {
      success: true,
      data: {
        primary: dispatchedSlots[0],
        items: dispatchedSlots,
        waterfallPlan,
      },
    };
  } catch (err: unknown) {
    const error = toError(err);
    logger.error('dispatchNicheWaterfallPackAction failed', { error: error.message });
    return { success: false, error: error.message, code: 'INTERNAL_ERROR' };
  }
}
