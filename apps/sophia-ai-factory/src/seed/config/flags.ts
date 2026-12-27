import type { FeatureFlag } from "@/seed/types";
import { FEATURE_FLAGS, type FlagConfig } from "./flags-catalog";

export { FEATURE_FLAGS, type FlagConfig };

/**
 * Dynamic request-time check for PayOS VN payment method feature flag.
 * Avoids module-load freezing on Cloudflare Workers isolates before env population.
 */
export function isPayOsEnabled(): boolean {
  return process.env.FEATURE_PAYOS === 'true';
}

/**
 * Dynamic request-time check for public NOWPayments (USDT) retail solicitation.
 * Defaults to false (dormant standby) so public storefronts remain 100% Pure Fiat USD
 * KYB-clean while preserving all backend IPN webhook handlers intact.
 */
export function isNowPaymentsFeatureEnabled(): boolean {
  return process.env.FEATURE_NOWPAYMENTS === 'true';
}

/**
 * NOWPayments dormant-standby feature flag.
 * Kept for backwards compatibility; runtime callers must prefer `isNowPaymentsFeatureEnabled()`.
 */
export const FEATURE_NOWPAYMENTS = process.env.FEATURE_NOWPAYMENTS === 'true';

/**
 * Single-source standby guard for ALL Vietnam domestic payment & QR rails
 * (PayOS, VietQR, VN QR, NAPAS 247, VND bank transfer).
 * Defaults to false (dormant standby) until explicit founder unlock.
 */
export function isVnPaymentRailsEnabled(): boolean {
  return isPayOsEnabled();
}

/**
 * Dynamic request-time check for Track B2 Compliance Publish Gate (MOCK_ONLY).
 * Fail-closed default (`false`): avoids module-load freezing on Cloudflare Workers isolates.
 */
export function isB2CompliancePublishGateEnabled(): boolean {
  return process.env.FEATURE_B2_COMPLIANCE_PUBLISH_GATE === 'true';
}

/**
 * PayOS VN payment method feature flag.
 * Kept for backwards compatibility; runtime callers must prefer `isPayOsEnabled()`.
 */
export const FEATURE_PAYOS = process.env.FEATURE_PAYOS === 'true';

/**
 * Get feature flag value with environment variable override support
 * Usage: NEXT_PUBLIC_FEATURE_ADMIN_DASHBOARD=false
 */
export function getFeatureFlag(flag: FeatureFlag): boolean {
  const envKey = `NEXT_PUBLIC_FEATURE_${flag.toUpperCase().replace(/^ENABLE_/, "")}`;
  const envValue = process.env[envKey];

  if (envValue !== undefined) {
    return envValue === "true" || envValue === "1";
  }

  return FEATURE_FLAGS[flag]?.defaultEnabled ?? true;
}

/**
 * Get all feature flags with their current state
 */
export function getAllFeatureFlags(): Record<FeatureFlag, boolean> {
  const flags = {} as Record<FeatureFlag, boolean>;

  Object.keys(FEATURE_FLAGS).forEach((key) => {
    flags[key as FeatureFlag] = getFeatureFlag(key as FeatureFlag);
  });

  return flags;
}

/**
 * Get feature flag description
 */
export function getFeatureFlagDescription(flag: FeatureFlag): string {
  return FEATURE_FLAGS[flag]?.description ?? flag;
}
