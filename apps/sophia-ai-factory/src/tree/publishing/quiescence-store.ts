/**
 * Publishing Quiescence Store
 *
 * Non-destructive pause control for scheduled and direct publishing.
 * D1 is the single authoritative source of truth for all publishing admission
 * decisions. Isolate memory cache and Cloudflare KV may support presentation
 * and diagnostics only (`authoritative: false`), never authorize provider dispatch.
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

export type PublishingQuiescenceStatus = 'active' | 'inactive' | 'unknown';
export type PublishingQuiescencePhase = 'ACTIVE' | 'PAUSING' | 'QUIESCED' | 'UNKNOWN';

export interface PublishingQuiescenceState {
  active: boolean;
  known: boolean;
  status: PublishingQuiescenceStatus;
  source: 'd1' | 'kv' | 'memory' | 'error';
  phase: PublishingQuiescencePhase;
}

export interface GetPublishingQuiescenceOptions {
  /**
   * When true (default), bypasses isolate memory cache and KV and reads
   * directly from authoritative D1. Set to false ONLY for non-authoritative
   * presentation/diagnostics.
   */
  authoritative?: boolean;
  /**
   * Optional count of in-flight provider operations. When quiescence is active
   * and activeOperationsCount > 0, phase is reported as PAUSING instead of QUIESCED.
   */
  activeOperationsCount?: number;
}

function getKv(): KVNamespace | null {
  const env = (globalThis as unknown as { __env?: Record<string, unknown> }).__env;
  if (env?.AFFILIATE_KV) return env.AFFILIATE_KV as KVNamespace;
  const g = (globalThis as Record<string, unknown>).__AFFILIATE_KV as KVNamespace | undefined;
  return g ?? null;
}

function resolvePhase(
  status: PublishingQuiescenceStatus,
  activeOperationsCount = 0,
): PublishingQuiescencePhase {
  if (status === 'unknown') return 'UNKNOWN';
  if (status === 'inactive') return 'ACTIVE';
  return activeOperationsCount > 0 ? 'PAUSING' : 'QUIESCED';
}

/**
 * Reads the authoritative publishing quiescence state directly from D1.
 * Bypasses isolate memory cache and KV so stale caches can never authorize
 * provider dispatch.
 *
 * Semantics:
 * - `'true'` -> explicitly active (`known: true, status: 'active'`)
 * - `'false'` or `null` (absent record default) -> explicitly inactive (`known: true, status: 'inactive'`)
 * - any other value or D1 error -> fail closed (`known: false, status: 'unknown'`)
 */
export async function getAuthoritativePublishingQuiescenceState(
  options?: { activeOperationsCount?: number },
): Promise<PublishingQuiescenceState> {
  const activeOps = options?.activeOperationsCount ?? 0;
  try {
    const configVal = await getPlatformConfigStrict(QUIESCENCE_D1_KEY);
    if (configVal === 'true') {
      cachedState = { active: true, cachedAtMs: Date.now() };
      return {
        active: true,
        known: true,
        status: 'active',
        source: 'd1',
        phase: resolvePhase('active', activeOps),
      };
    }
    if (configVal === 'false' || configVal === null) {
      cachedState = { active: false, cachedAtMs: Date.now() };
      return {
        active: false,
        known: true,
        status: 'inactive',
        source: 'd1',
        phase: resolvePhase('inactive', activeOps),
      };
    }

    logger.warn('[quiescence-store] Unexpected D1 quiescence value; failing closed', {
      valueLength: String(configVal).length,
    });
    return {
      active: false,
      known: false,
      status: 'unknown',
      source: 'error',
      phase: 'UNKNOWN',
    };
  } catch (err) {
    logger.warn('[quiescence-store] Authoritative D1 read failed; failing closed', {
      error: err instanceof Error ? err.message : String(err),
    });
    return {
      active: false,
      known: false,
      status: 'unknown',
      source: 'error',
      phase: 'UNKNOWN',
    };
  }
}

async function readQuiescenceFromKv(
  now: number,
  activeOps: number,
): Promise<PublishingQuiescenceState | null> {
  const kv = getKv();
  if (!kv) return null;
  try {
    const kvVal = await kv.get(QUIESCENCE_KV_KEY);
    if (kvVal === 'true' || kvVal === 'false') {
      const active = kvVal === 'true';
      const status: PublishingQuiescenceStatus = active ? 'active' : 'inactive';
      cachedState = { active, cachedAtMs: now };
      return {
        active,
        known: true,
        status,
        source: 'kv',
        phase: resolvePhase(status, activeOps),
      };
    }
  } catch (err) {
    logger.warn('[quiescence-store] KV read failed, falling back to D1', {
      error: err instanceof Error ? err.message : String(err),
    });
  }
  return null;
}

/**
 * Reads the current publishing quiescence state.
 * Defaults to authoritative D1 reads (`authoritative: true`).
 * Pass `{ authoritative: false }` only for presentation/diagnostics.
 */
export async function getPublishingQuiescenceState(
  options?: GetPublishingQuiescenceOptions,
): Promise<PublishingQuiescenceState> {
  const authoritative = options?.authoritative ?? true;
  const activeOps = options?.activeOperationsCount ?? 0;

  if (authoritative) {
    return getAuthoritativePublishingQuiescenceState({ activeOperationsCount: activeOps });
  }

  const now = Date.now();
  if (cachedState && now - cachedState.cachedAtMs < CACHE_TTL_MS) {
    const status: PublishingQuiescenceStatus = cachedState.active ? 'active' : 'inactive';
    return {
      active: cachedState.active,
      known: true,
      status,
      source: 'memory',
      phase: resolvePhase(status, activeOps),
    };
  }

  const kvState = await readQuiescenceFromKv(now, activeOps);
  if (kvState) {
    return kvState;
  }

  return getAuthoritativePublishingQuiescenceState({ activeOperationsCount: activeOps });
}

/**
 * Persists the publishing quiescence state to authoritative D1 first,
 * then best-effort mirrors to KV and isolate memory cache for diagnostics.
 * Returns `false` if the durable D1 store is unavailable.
 */
export async function setPublishingQuiescenceState(
  active: boolean,
  updatedBy: string,
): Promise<boolean> {
  const serialized = active ? 'true' : 'false';

  try {
    const persisted = await setPlatformConfig(QUIESCENCE_D1_KEY, serialized, updatedBy);
    if (!persisted) {
      cachedState = null;
      return false;
    }
  } catch (err) {
    cachedState = null;
    logger.error('[quiescence-store] D1 persist failed', {
      error: err instanceof Error ? err.message : String(err),
    });
    return false;
  }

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

  cachedState = { active, cachedAtMs: Date.now() };
  return true;
}

/**
 * Clears in-memory cache for deterministic testing.
 */
export function resetPublishingQuiescenceInMemoryCache(): void {
  cachedState = null;
}
