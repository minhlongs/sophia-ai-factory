import { lookupUserApiKey } from '@/tree/byok/user-api-key-store';
import { HeyGenClient } from './heygen-service';

/**
 * Returns a HeyGenClient resolved via customer BYOK.
 *
 * Resolution order (No-Tech / BYOK Doctrine — F14):
 *   1. userId provided → strictly user's stored HeyGen BYOK key (lookupUserApiKey).
 *      NEVER falls back to operator HEYGEN_API_KEY; fails closed (returns null) if
 *      NOT_CONFIGURED or unreadable so operator credits are never spent on customer jobs.
 *   2. no userId → internal/system path may use HEYGEN_API_KEY if set, else null.
 */
export async function getHeyGenClient(userId?: string): Promise<HeyGenClient | null> {
  if (userId) {
    const lookup = await lookupUserApiKey(userId, 'heygen');
    if (lookup.status !== 'FOUND') {
      return null;
    }
    const apiKey = lookup.key.trim();
    if (!apiKey) return null;
    return new HeyGenClient(apiKey, 'BASIC', userId);
  }

  const envKey = process.env.HEYGEN_API_KEY?.trim() || null;
  if (!envKey) return null;
  return new HeyGenClient(envKey);
}
