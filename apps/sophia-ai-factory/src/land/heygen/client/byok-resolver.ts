import { lookupUserApiKey } from '@/tree/byok/user-api-key-store';
import { getHeyGenKey } from '@/tree/credentials/get-provider-key';
import { HeyGenClient } from './heygen-service';

/**
 * Returns a HeyGenClient resolved via customer BYOK.
 *
 * Resolution order (No-Tech / BYOK Doctrine — F14):
 *   1. userId provided → strictly user's stored HeyGen BYOK key:
 *      primary `user_api_keys` (lookupUserApiKey) with fallback to legacy
 *      `user_credentials` (getHeyGenKey with fallbackToPlatform: false) ONLY
 *      when primary returns NOT_CONFIGURED.
 *      NEVER falls back to operator HEYGEN_API_KEY; fails closed (returns null)
 *      on store/crypto errors so operator credits are never spent on customer jobs.
 *   2. no userId → internal/system path may use HEYGEN_API_KEY if set, else null.
 */
export async function getHeyGenClient(userId?: string): Promise<HeyGenClient | null> {
  if (userId) {
    const lookup = await lookupUserApiKey(userId, 'heygen');
    if (lookup.status === 'FOUND') {
      const apiKey = lookup.key.trim();
      if (!apiKey) return null;
      return new HeyGenClient(apiKey, 'BASIC', userId);
    }
    if (lookup.status !== 'NOT_CONFIGURED') {
      return null;
    }
    try {
      const legacy = await getHeyGenKey({ userId, fallbackToPlatform: false });
      const legacyKey = legacy?.key?.trim();
      if (!legacyKey) return null;
      return new HeyGenClient(legacyKey, 'BASIC', userId);
    } catch {
      return null;
    }
  }

  const envKey = process.env.HEYGEN_API_KEY?.trim() || null;
  if (!envKey) return null;
  return new HeyGenClient(envKey);
}
