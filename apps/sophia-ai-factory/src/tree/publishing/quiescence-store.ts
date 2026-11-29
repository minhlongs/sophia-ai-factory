/**
 * Publishing Quiescence Store
 *
 * Non-destructive pause control for scheduled publishing. When active,
 * the scheduler skips dispatching due jobs and pre-dispatch guards release
 * claims back to `scheduled` instead of marking jobs `failed`.
 *
 * Hierarchy:
 * 1. In-memory hot cache (10s TTL)
 * 2. Cloudflare KV namespace (edge replication, if bound)
 * 3. Encrypted Cloudflare D1 via platform-config-repo (durable persistence)
 *
 * Layer: tree/publishing (Domain Logic)
 * @module tree/publishing/quiescence-store
 */

import type { KVNamespace } from '@cloudflare/workers-types';
import {
  getPlatformConfigStrict,
  setPlatformConfig,
  type PlatformConfigKey,
} from '@/seed/db/platform-config-repo';
import { logger } from '@/seed/utils/logger-utility';

const QUIESCENCE_D1_KEY: PlatformConfigKey = 'publishing_quiescence_active';
const QUIESCENCE_KV_KEY = 'publishing:quiescence:active';
const CACHE_TTL_MS = 10_000;

let cachedState: { active: boolean; cachedAtMs: number } | null = null;

export interface PublishingQuiescenceState {
  active: boolean;
  known: boolean;
}

function getKv(): KVNamespace | null {
  const env = (globalThis as unknown as { __env?: Record<string, unknown> }).__env;
  if (env?.AFFILIATE_KV) return env.AFFILIATE_KV as KVNamespace;
  const g = (globalThis as Record<string, unknown>).__AFFILIATE_KV as KVNamespace | undefined;
  return g ?? null;
}

/**
 * Reads the current publishing quiescence state.
 * Returns `{ active: false, known: false }` if the backing store cannot be read.
 */
export async function getPublishingQuiescenceState(): Promise<PublishingQuiescenceState> {
  const now = Date.now();
  if (cachedState && now - cachedState.cachedAtMs < CACHE_TTL_MS) {
    return { active: cachedState.active, known: true };
  }

  const kv = getKv();
  if (kv) {
    try {
      const kvVal = await kv.get(QUIESCENCE_KV_KEY);
      if (kvVal !== null) {
        const active = kvVal === 'true';
        cachedState = { active, cachedAtMs: now };
        return { active, known: true };
      }
    } catch (err) {
      logger.warn('[quiescence-store] KV read failed, falling back to D1', {
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }

  try {
    const configVal = await getPlatformConfigStrict(QUIESCENCE_D1_KEY);
    const active = configVal === 'true';
    cachedState = { active, cachedAtMs: now };
    return { active, known: true };
  } catch (err) {
    logger.warn('[quiescence-store] D1 read failed', {
      error: err instanceof Error ? err.message : String(err),
    });
    return { active: false, known: false };
  }
}

/**
 * Persists the publishing quiescence state across in-memory cache, KV, and encrypted D1.
 * Returns `false` if the durable D1 store is unavailable.
 */
export async function setPublishingQuiescenceState(
  active: boolean,
  updatedBy: string,
): Promise<boolean> {
  const serialized = active ? 'true' : 'false';

  const kv = getKv();
  if (kv) {
    try {
      await kv.put(QUIESCENCE_KV_KEY, serialized, { expirationTtl: 30 * 86400 });
    } catch (err) {
      logger.warn('[quiescence-store] KV put failed', {
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }

  try {
    const persisted = await setPlatformConfig(QUIESCENCE_D1_KEY, serialized, updatedBy);
    if (!persisted) {
      cachedState = null;
      return false;
    }
    cachedState = { active, cachedAtMs: Date.now() };
    return true;
  } catch (err) {
    cachedState = null;
    logger.error('[quiescence-store] D1 persist failed', {
      error: err instanceof Error ? err.message : String(err),
    });
    return false;
  }
}

/**
 * Clears in-memory cache for deterministic testing.
 */
export function resetPublishingQuiescenceInMemoryCache(): void {
  cachedState = null;
}
