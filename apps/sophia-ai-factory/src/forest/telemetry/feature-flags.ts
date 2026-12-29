/**
 * Server-side PostHog feature flag evaluation with EXPERIMENT_KV cache
 * RED-TEAM #9: 60s TTL caps PostHog /decide/ calls to 1/user/minute
 */

import { logger } from '@/seed/utils/logger-utility';
import { getErrorMessage } from '@/seed/utils/to-error';
import {
  POSTHOG_DECIDE_URL,
  CACHE_TTL_SECONDS,
  featureFlagL1Cache,
  clearFeatureFlagMemoryCacheForTests,
  getKv,
  getAllFlags,
} from './feature-flags-helpers';

export { getAllFlags, clearFeatureFlagMemoryCacheForTests };

async function readFlagFromKv(
  kv: KVNamespace,
  cacheKey: string,
): Promise<string | boolean | undefined> {
  try {
    const cached = await kv.get(cacheKey);
    if (cached === null) return undefined;
    try {
      return JSON.parse(cached) as string | boolean;
    } catch {
      return cached;
    }
  } catch (err) {
    logger.warn('[signals] KV get failed', {
      error: getErrorMessage(err),
    });
    return undefined;
  }
}

/**
 * Evaluate a single feature flag for a distinct_id.
 * Checks L1 isolate RAM cache (5m TTL) before EXPERIMENT_KV (60s TTL) and PostHog /decide/.
 * Returns the flag value (string/boolean) or null if not found.
 */
export async function flag(
  flagName: string,
  distinctId: string,
): Promise<string | boolean | null> {
  const cacheKey = `flag:${flagName}:${distinctId}`;

  // L1 isolate RAM hit (0 KV reads/writes)
  const memCached = featureFlagL1Cache.get(cacheKey);
  if (memCached !== undefined) {
    return memCached as string | boolean;
  }

  const kv = getKv();
  if (kv) {
    const kvCached = await readFlagFromKv(kv, cacheKey);
    if (kvCached !== undefined) {
      featureFlagL1Cache.set(cacheKey, kvCached);
      return kvCached;
    }
  }

  const apiKey = process.env.POSTHOG_PROJECT_KEY;
  if (!apiKey) {
    logger.warn('[signals] POSTHOG_PROJECT_KEY not set — flag returns null');
    return null;
  }

  // Cache miss: call PostHog /decide/
  let flagValue: string | boolean | null = null;
  try {
    const res = await fetch(POSTHOG_DECIDE_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ api_key: apiKey, distinct_id: distinctId }),
    });

    if (res.ok) {
      const data = (await res.json()) as { featureFlags?: Record<string, string | boolean> };
      flagValue = data.featureFlags?.[flagName] ?? null;
    } else {
      logger.warn('[signals] PostHog /decide/ non-OK', { status: res.status });
    }
  } catch (err) {
    logger.warn('[signals] PostHog /decide/ failed', {
      error: getErrorMessage(err),
    });
  }

  // Populate L1 RAM cache and L2 KV cache (fire-and-forget)
  if (flagValue !== null) {
    featureFlagL1Cache.set(cacheKey, flagValue);
    if (kv) {
      kv.put(cacheKey, JSON.stringify(flagValue), { expirationTtl: CACHE_TTL_SECONDS }).catch(
        () => {},
      );
    }
  }

  return flagValue;
}
