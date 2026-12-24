/**
 * Enqueue Video Render Job Server Action
 *
 * Layer: land/video/queue-actions
 */

'use server';

import { z } from 'zod';
import { getCurrentUser } from '@/seed/auth/better-auth-session';
import { getD1 } from '@/seed/db/client';
import { getUserTier } from '@/seed/db/get-user-tier';
import { resolveOrgId } from '@/seed/auth/resolve-org-id';
import { enqueueJob } from '@/tree/queue/fair-share-gpu-scheduler';
import { isInvalidTenantId } from '@/tree/queue/scheduler/job-lookup-cancel';
import { logger } from '@/seed/utils/logger-utility';
import { resolveTierPriority } from './tier-priority';
import type {
  EnqueueVideoRenderJobInput,
  EnqueueVideoRenderJobResult,
} from './types';

const MAX_PAYLOAD_BYTES = 65_536;

const EnqueueVideoRenderJobSchema = z.object({
  subaccountId: z.string().trim().min(1).max(128).nullable().optional(),
  preferredProvider: z.enum(['fal', 'runpod', 'replicate', 'mekong']).optional(),
  payload: z.union([z.string().max(MAX_PAYLOAD_BYTES), z.record(z.string(), z.unknown())]),
});

const FORBIDDEN_TENANT_INPUT_KEYS = [
  'orgId',
  'org_id',
  'orgIdOverride',
  'tenantId',
  'tenant_id',
  'tenantIdOverride',
] as const;

function hasForbiddenTenantInputKey(input: unknown): boolean {
  if (!input || typeof input !== 'object') return false;
  const record = input as Record<string, unknown>;
  return FORBIDDEN_TENANT_INPUT_KEYS.some(
    (key) => Object.prototype.hasOwnProperty.call(record, key) && record[key] !== undefined,
  );
}

function attachPayloadOwner(
  payload: Record<string, unknown> | string,
  userId: string,
): Record<string, unknown> {
  if (typeof payload === 'string') {
    try {
      const parsed: unknown = JSON.parse(payload);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return { ...(parsed as Record<string, unknown>), requestedBy: userId };
      }
    } catch {
      // Plain string payload — wrap with owner metadata
    }
    return { rawPayload: payload, requestedBy: userId };
  }
  return { ...payload, requestedBy: userId };
}

/**
 * Enqueue a new video render job into the batch queue with automatic tier detection and lane assignment
 */
export async function enqueueVideoRenderJobAction(
  input: EnqueueVideoRenderJobInput,
): Promise<EnqueueVideoRenderJobResult> {
  try {
    if (hasForbiddenTenantInputKey(input)) {
      return { success: false, error: 'tenant_override_forbidden' };
    }

    const user = await getCurrentUser();
    if (!user) {
      return { success: false, error: 'unauthorized' };
    }

    const parsed = EnqueueVideoRenderJobSchema.safeParse(input);
    if (!parsed.success) {
      return { success: false, error: 'invalid_input' };
    }

    const serializedPayloadSize =
      typeof parsed.data.payload === 'string'
        ? parsed.data.payload.length
        : JSON.stringify(parsed.data.payload).length;
    if (serializedPayloadSize > MAX_PAYLOAD_BYTES) {
      return { success: false, error: 'payload_too_large' };
    }

    const d1 = await getD1();
    if (!d1) {
      return { success: false, error: 'database_unavailable' };
    }

    // Resolve tenant organization — require explicit authorized tenant context
    const orgId = await resolveOrgId(user.id, d1);
    if (isInvalidTenantId(orgId)) {
      return { success: false, error: 'tenant_required' };
    }
    const validOrgId = orgId!.trim();

    // Detect user's current subscription tier
    const tier = await getUserTier(user.id);
    const { lane, priorityScore } = resolveTierPriority(tier);

    const ownedPayload = attachPayloadOwner(parsed.data.payload, user.id);

    const job = await enqueueJob(d1, {
      orgId: validOrgId,
      subaccountId: parsed.data.subaccountId,
      tier,
      lane,
      priorityScore,
      payload: ownedPayload,
      preferredProvider: parsed.data.preferredProvider,
    });

    logger.info('[video-queue-actions] enqueueVideoRenderJobAction success', {
      jobId: job.id,
      orgId: validOrgId,
      tier,
      lane,
      priorityScore,
    });

    return { success: true, job };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    logger.error('[video-queue-actions] enqueueVideoRenderJobAction failed', { error: msg });
    return { success: false, error: 'internal_error' };
  }
}
