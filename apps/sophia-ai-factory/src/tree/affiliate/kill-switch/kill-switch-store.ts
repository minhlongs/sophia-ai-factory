/**
 * Affiliate Emergency Kill Switch Store
 *
 * Provides high-availability, tenant-isolated state management for immediately freezing
 * automated video production, syndication, and campaign scaling.
 *
 * Hierarchy:
 * 1. In-memory hot cache (instant response)
 * 2. Cloudflare KV namespace (edge replication)
 * 3. Encrypted Cloudflare D1 via platform-config-repo (durable tenant-scoped persistence)
 *
 * Layer: tree/affiliate/kill-switch (Domain Logic)
 * @module tree/affiliate/kill-switch/kill-switch-store
 */

import type { KVNamespace } from '@cloudflare/workers-types';
import {
  getPlatformConfigStrict,
  setPlatformConfig,
  type PlatformConfigKey,
} from '@/seed/db/platform-config-repo';
import { logger } from '@/seed/utils/logger-utility';

const inMemoryCache = new Map<string, { active: boolean; cachedAtMs: number }>();
const CACHE_TTL_MS = 10_000; // 10s local cache TTL

function getKv(): KVNamespace | null {
  const env = (globalThis as unknown as { __env?: Record<string, unknown> }).__env;
  if (env?.AFFILIATE_KV) return env.AFFILIATE_KV as KVNamespace;
  const g = (globalThis as Record<string, unknown>).__AFFILIATE_KV as KVNamespace | undefined;
  return g ?? null;
}

function resolveD1KillSwitchKey(tenantId: string): PlatformConfigKey {
  if (!tenantId || tenantId === 'default') {
    return 'affiliate_kill_switch_active';
  }
  return `affiliate_kill_switch_active:${tenantId}`;
}

async function readKillSwitchFromKv(tenantId: string): Promise<boolean | null> {
  const kv = getKv();
  if (!kv) return null;
  try {
    const kvVal = await kv.get(`affiliate:kill_switch:${tenantId}`);
    return kvVal !== null ? kvVal === 'true' : null;
  } catch (err) {
    logger.warn('[kill-switch-store] KV read failed, falling back to D1', {
      error: err instanceof Error ? err.message : String(err),
    });
    return null;
  }
}

async function isSingleKillSwitchActive(tenantId: string, strict = false): Promise<boolean> {
  const cacheKey = `kill_switch:${tenantId}`;
  const now = Date.now();

  const cached = inMemoryCache.get(cacheKey);
  if (cached && now - cached.cachedAtMs < CACHE_TTL_MS) {
    return cached.active;
  }

  const kvResult = await readKillSwitchFromKv(tenantId);
  if (kvResult !== null) {
    inMemoryCache.set(cacheKey, { active: kvResult, cachedAtMs: now });
    return kvResult;
  }

  try {
    const d1Key = resolveD1KillSwitchKey(tenantId);
    const configVal = await getPlatformConfigStrict(d1Key);
    const isActive = configVal === 'true';
    inMemoryCache.set(cacheKey, { active: isActive, cachedAtMs: now });
    return isActive;
  } catch (err) {
    logger.warn('[kill-switch-store] D1 read failed', {
      error: err instanceof Error ? err.message : String(err),
    });
    if (strict) throw err instanceof Error ? err : new Error(String(err));
    return false;
  }
}

export interface KillSwitchState {
  /** `true` also when the state could not be read — side effects fail closed. */
  active: boolean;
  /** `false` means the store/KV/D1 read failed; never present this as "off". */
  known: boolean;
  reason?: string;
}

/**
 * State-aware kill switch read for gates and UI. Unlike the boolean helper
 * below, a read error is surfaced as `{ active: true, known: false }` rather
 * than being silently converted into "not active".
 */
export async function getAffiliateKillSwitchState(tenantId = 'default'): Promise<KillSwitchState> {
  try {
    const active = await isAffiliateKillSwitchActive(tenantId, true);
    return { active, known: true };
  } catch (err) {
    return {
      active: true,
      known: false,
      reason: err instanceof Error ? err.message : String(err),
    };
  }
}

/**
 * Checks if the Affiliate Kill Switch is currently active for the given tenant.
 * Evaluates BOTH platform-wide ('default') AND tenant-specific switches.
 * If the platform-wide kill switch is engaged, all tenants are immediately frozen.
 */
export async function isAffiliateKillSwitchActive(tenantId = 'default', strict = false): Promise<boolean> {
  // 1. Always evaluate platform-wide switch first
  const platformGlobalActive = await isSingleKillSwitchActive('default', strict);
  if (platformGlobalActive) {
    return true;
  }

  // 2. If inspecting a specific tenant, evaluate their switch
  if (tenantId && tenantId !== 'default') {
    return isSingleKillSwitchActive(tenantId, strict);
  }

  return false;
}

/**
 * Sets the Affiliate Kill Switch status across in-memory cache, KV, and encrypted D1.
 */
export async function setAffiliateKillSwitch(
  active: boolean,
  tenantId = 'default',
  updatedBy?: string,
): Promise<boolean> {
  const cacheKey = `kill_switch:${tenantId}`;
  const now = Date.now();

  inMemoryCache.set(cacheKey, { active, cachedAtMs: now });

  const kv = getKv();
  if (kv) {
    try {
      await kv.put(`affiliate:kill_switch:${tenantId}`, active ? 'true' : 'false', {
        expirationTtl: 30 * 86400,
      });
    } catch (err) {
      logger.warn('[kill-switch-store] KV put failed', {
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }

  try {
    const d1Key = resolveD1KillSwitchKey(tenantId);
    const persisted = await setPlatformConfig(d1Key, active ? 'true' : 'false', updatedBy);
    if (persisted === false) {
      throw new Error('KILL_SWITCH_DURABLE_STORE_UNAVAILABLE');
    }
    inMemoryCache.set(cacheKey, { active, cachedAtMs: Date.now() });
  } catch (err) {
    inMemoryCache.delete(cacheKey);
    logger.error('[kill-switch-store] D1 persist failed', {
      error: err instanceof Error ? err.message : String(err),
    });
    throw err instanceof Error ? err : new Error(String(err));
  }

  return active;
}

/**
 * Auto-initializes a fresh workspace's kill-switch row to inactive (`'false'`)
 * ONLY when no tenant row exists yet and the platform-wide kill switch is not active.
 * Never overrides an explicitly active (`'true'`) kill switch and never masks D1 errors.
 */
export async function ensureWorkspaceKillSwitchInitialized(
  tenantId: string,
  updatedBy?: string,
): Promise<boolean> {
  if (!tenantId || tenantId === 'default') return false;
  try {
    const globalActive = await isSingleKillSwitchActive('default', true);
    if (globalActive) return false;

    const existingKv = await readKillSwitchFromKv(tenantId);
    if (existingKv !== null) return false;

    const d1Key = resolveD1KillSwitchKey(tenantId);
    const existing = await getPlatformConfigStrict(d1Key);
    if (existing !== null) return false;

    await setAffiliateKillSwitch(false, tenantId, updatedBy ?? 'auto_init');
    return true;
  } catch (err) {
    logger.warn('[kill-switch-store] auto-init skipped due to store error', {
      tenantId,
      error: err instanceof Error ? err.message : String(err),
    });
    return false;
  }
}

/**
 * Clears in-memory cache for deterministic testing.
 */
export function resetKillSwitchInMemoryCache(): void {
  inMemoryCache.clear();
}
