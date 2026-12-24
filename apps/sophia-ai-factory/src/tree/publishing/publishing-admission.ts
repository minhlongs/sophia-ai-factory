/**
 * Canonical Publishing Admission Contract
 *
 * Single authoritative gate enforced immediately before any provider mutation
 * across scheduled, direct, campaign, fan-out, and fleet publishing paths.
 *
 * Layer: tree/publishing (Domain Logic)
 * @module tree/publishing/publishing-admission
 */

import {
  getPublishingQuiescenceState,
  type PublishingQuiescenceState,
} from './quiescence-store';

export type PublishingAdmissionDenyReason =
  | 'PUBLISHING_QUIESCENCE_ACTIVE'
  | 'PUBLISHING_QUIESCENCE_UNKNOWN';

export type PublishingAdmissionDecision =
  | { readonly allowed: true; readonly quiescence: PublishingQuiescenceState }
  | {
      readonly allowed: false;
      readonly reason: PublishingAdmissionDenyReason;
      readonly quiescence: PublishingQuiescenceState;
    };

/**
 * Evaluates whether a provider publishing operation is admitted right now.
 * Always reads authoritative D1 quiescence state and fails closed on unknown
 * or unreadable state.
 */
export async function evaluatePublishingAdmission(options?: {
  activeOperationsCount?: number;
}): Promise<PublishingAdmissionDecision> {
  const quiescence = await getPublishingQuiescenceState({
    authoritative: true,
    activeOperationsCount: options?.activeOperationsCount,
  });
  if (!quiescence.known || quiescence.status === 'unknown') {
    return {
      allowed: false,
      reason: 'PUBLISHING_QUIESCENCE_UNKNOWN',
      quiescence,
    };
  }
  if (quiescence.active || quiescence.status === 'active') {
    return {
      allowed: false,
      reason: 'PUBLISHING_QUIESCENCE_ACTIVE',
      quiescence,
    };
  }
  return { allowed: true, quiescence };
}
