/**
 * KOL Persona Production Custom Avatar Guard.
 *
 * Enforces zero public-stock avatar fallback in production mode so every
 * KOL channel renders exclusively with its own custom HeyGen avatar look ID.
 *
 * Layer: tree/video/persona (imports seed only)
 * @module tree/video/persona/persona-guard
 */

import { failure, success, type Result } from '@/seed/types/result';
import { FailureKind } from '@/seed/types/failure-kind';

/** Known HeyGen public stock / default fallback avatar look IDs forbidden in production. */
export const PUBLIC_STOCK_AVATAR_IDS: ReadonlySet<string> = new Set([
  'e0e84faea390465896db75a83be45085',
]);

export interface ProductionPersonaAvatarError {
  code: 'MISSING_CUSTOM_AVATAR';
  message: string;
  failureKind: FailureKind;
}

export interface AssertProductionPersonaAvatarParams {
  productionMode: boolean;
  avatarLookId?: string | null;
  personaId?: string | null;
}

/**
 * Returns true if the given avatar ID matches a known public stock fallback ID.
 */
export function isPublicStockAvatarId(avatarId: string): boolean {
  const normalized = avatarId.trim().toLowerCase();
  if (!normalized) return false;
  return PUBLIC_STOCK_AVATAR_IDS.has(normalized);
}

/**
 * Validates that a custom HeyGen avatar look ID is present and not a public stock
 * fallback whenever production mode is active (or a personaId is bound with
 * productionMode !== false).
 */
export function assertProductionPersonaAvatar(
  params: AssertProductionPersonaAvatarParams,
): Result<{ avatarLookId: string }, ProductionPersonaAvatarError> {
  const trimmedAvatarId = typeof params.avatarLookId === 'string' ? params.avatarLookId.trim() : '';
  const hasPersonaId = typeof params.personaId === 'string' && params.personaId.trim().length > 0;
  const enforced = params.productionMode === true || (hasPersonaId && params.productionMode !== false);

  if (!enforced) {
    return success({ avatarLookId: trimmedAvatarId });
  }

  if (!trimmedAvatarId) {
    return failure({
      code: 'MISSING_CUSTOM_AVATAR',
      message: 'Production KOL video generation requires a custom HeyGen avatar look ID; public stock fallback is forbidden.',
      failureKind: FailureKind.PROVIDER_CAPABILITY_FAILURE,
    });
  }

  if (isPublicStockAvatarId(trimmedAvatarId)) {
    return failure({
      code: 'MISSING_CUSTOM_AVATAR',
      message: `Avatar look ID "${trimmedAvatarId}" is a public stock fallback and cannot be used in production mode.`,
      failureKind: FailureKind.PROVIDER_CAPABILITY_FAILURE,
    });
  }

  return success({ avatarLookId: trimmedAvatarId });
}
