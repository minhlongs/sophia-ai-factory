/**
 * Server Actions for Niche Video Campaign Generation
 * Layer: forest (Server Actions)
 * @module forest/actions/niche-video-actions
 */

'use server';

import { getCurrentUser } from '@/seed/auth/better-auth-session';
import { logger } from '@/seed/utils/logger-utility';
import { toError } from '@/seed/utils/to-error';
import type { NicheVideoCampaignPlan } from '@/tree/video/blueprints/niche-video-service';
import {
  validateAndBuildNichePlan,
  type CreateNicheVideoCampaignActionInput,
  type NicheVideoActionResponse,
} from './niche-video-action-helpers';
import {
  dispatchNicheVideoCampaignCore,
  type NicheVideoDispatchResult,
} from './niche-video-dispatch-core';

export type {
  CreateNicheVideoCampaignActionInput,
  NicheVideoActionResponse,
} from './niche-video-action-helpers';
export type { NicheVideoDispatchResult } from './niche-video-dispatch-core';

export async function previewNicheVideoPlanAction(
  rawInput: CreateNicheVideoCampaignActionInput,
): Promise<NicheVideoActionResponse<NicheVideoCampaignPlan>> {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return { success: false, error: 'Unauthorized: authentication required', code: 'UNAUTHORIZED' };
    }
    const built = validateAndBuildNichePlan(rawInput);
    if (!built.ok) return built.response;
    return { success: true, data: built.plan };
  } catch (err: unknown) {
    const error = toError(err);
    logger.error('previewNicheVideoPlanAction failed', { error: error.message });
    return { success: false, error: error.message, code: 'INTERNAL_ERROR' };
  }
}

export async function dispatchNicheVideoCampaignAction(
  rawInput: CreateNicheVideoCampaignActionInput,
): Promise<NicheVideoActionResponse<NicheVideoDispatchResult>> {
  return dispatchNicheVideoCampaignCore(rawInput);
}
