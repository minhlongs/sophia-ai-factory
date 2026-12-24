/**
 * Handover Initial Tier Resolution Helper
 *
 * Normalizes a resolved subscription tier into a canonical uppercase Sophia tier
 * for customer handover provisioning, safely defaulting to 'BASIC' on empty,
 * invalid, or failing lookups.
 *
 * @module app/[locale]/dashboard/handover/handover-tier-helper
 */

export const VALID_HANDOVER_TIERS = ['BASIC', 'PREMIUM', 'ENTERPRISE', 'MASTER'] as const;

export type HandoverTier = (typeof VALID_HANDOVER_TIERS)[number];

const VALID_HANDOVER_TIER_SET: ReadonlySet<string> = new Set(VALID_HANDOVER_TIERS);

/**
 * Pure normalization of a resolved tier string into a canonical uppercase tier.
 * Defaults to 'BASIC' when null, undefined, blank, or unrecognized.
 */
export function resolveHandoverInitialTier(resolvedTier: string | null | undefined): HandoverTier {
  if (!resolvedTier) return 'BASIC';
  const normalized = resolvedTier.trim().toUpperCase();
  if (VALID_HANDOVER_TIER_SET.has(normalized)) {
    return normalized as HandoverTier;
  }
  return 'BASIC';
}

/**
 * Safely invokes a tier lookup function (e.g. `getUserTier`) for a user and
 * normalizes the result via `resolveHandoverInitialTier`, defaulting to 'BASIC'
 * if the lookup throws or returns an empty/unrecognized value.
 */
export async function loadHandoverInitialTier(
  userId: string,
  lookupTier: (id: string) => Promise<string | null | undefined>,
): Promise<HandoverTier> {
  if (!userId) return 'BASIC';
  try {
    const rawTier = await lookupTier(userId);
    return resolveHandoverInitialTier(rawTier);
  } catch {
    return 'BASIC';
  }
}
