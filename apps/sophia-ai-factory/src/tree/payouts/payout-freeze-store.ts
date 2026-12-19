/**
 * Payout Freeze Kill-Switch Store
 *
 * Fail-closed operator control for immediately halting all outgoing affiliate
 * payout sweeps and dual-rail USDT batch disbursements.
 * D1 is the single authoritative source of truth; read errors fail closed
 * (`frozen: true, known: false`) so a degraded store can never release funds.
 *
 * Layer: tree/payouts (Domain Logic)
 * @module tree/payouts/payout-freeze-store
 */

import {
  getPlatformConfigStrict,
  setPlatformConfig,
  type PlatformConfigKey,
} from '@/seed/db/platform-config-repo';
import { logger } from '@/seed/utils/logger-utility';

const PAYOUT_FREEZE_D1_KEY: PlatformConfigKey = 'payout_freeze_active';

export interface PayoutFreezeState {
  /** `true` when explicitly frozen OR when authoritative D1 state cannot be read. */
  frozen: boolean;
  /** `false` when D1 read failed or returned an unrecognized value. */
  known: boolean;
  reason?: string;
}

/**
 * Reads the authoritative payout freeze state directly from D1.
 * Fails closed (`frozen: true, known: false`) on any infrastructure or value error.
 */
export async function getAuthoritativePayoutFreezeState(): Promise<PayoutFreezeState> {
  try {
    const val = await getPlatformConfigStrict(PAYOUT_FREEZE_D1_KEY);
    if (val === 'true') {
      return { frozen: true, known: true };
    }
    if (val === 'false' || val === null) {
      return { frozen: false, known: true };
    }
    logger.warn('[payout-freeze-store] Unexpected D1 payout_freeze_active value; failing closed', {
      valueLength: String(val).length,
    });
    return { frozen: true, known: false, reason: 'UNEXPECTED_CONFIG_VALUE' };
  } catch (err) {
    const reason = err instanceof Error ? err.message : String(err);
    logger.warn('[payout-freeze-store] Authoritative D1 read failed; failing closed', {
      error: reason,
    });
    return { frozen: true, known: false, reason };
  }
}

/**
 * Persists the payout freeze state durably in encrypted D1 platform_configs.
 */
export async function setPayoutFreezeState(
  frozen: boolean,
  updatedBy?: string,
): Promise<boolean> {
  return setPlatformConfig(PAYOUT_FREEZE_D1_KEY, frozen ? 'true' : 'false', updatedBy);
}
