/**
 * Sophia FAL-RTK — Canonical SHA-256 Payload Fingerprint & Bounded Dedup Cache
 *
 * Short-circuits identical stateless Flux portrait / B-Roll renders across retries
 * and 3-Arm Hook Bandit variants at $0.00.
 *
 * Security & Zero-Migration Invariants:
 * - Only caches verified HTTPS `*.fal.media` CDN output URLs (blocks SSRF / non-fal URLs).
 * - Bounded 256-entry in-memory LRU + optional D1 `tenant_settings` persistence
 *   (`namespace = 'fal_rtk_cache:' + rtkHash`, 12h TTL, ZERO `CREATE TABLE` SQL).
 *
 * Layer: tree (imports seed only)
 * @module tree/video/fal-rtk/fal-rtk-dedup-cache
 */

import type { D1Database } from '@/seed/db/client';
import type { FalRtkCacheEntry } from './fal-rtk-types';

export const FAL_RTK_CACHE_MAX_ENTRIES = 256;
export const FAL_RTK_CACHE_TTL_MS = 12 * 60 * 60 * 1000;
export const FAL_RTK_CACHE_NAMESPACE_PREFIX = 'fal_rtk_cache:';
export const FAL_RTK_DEFAULT_CACHE_TENANT_ID = '__global_fal_rtk_cache__';

const PRIVATE_HOST_PATTERN =
  /^(localhost|0\.|10\.|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.|127\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|192\.168\.|\[)/i;

export function isAllowedRtkCachedFalMediaUrl(rawUrl: string): boolean {
  const trimmed = rawUrl.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' || parsed.port !== '' || parsed.username || parsed.password) return false;
    const host = parsed.hostname.toLowerCase();
    if (!host || host.startsWith('.') || host.endsWith('.') || PRIVATE_HOST_PATTERN.test(host)) return false;
    return host === 'fal.media' || host.endsWith('.fal.media');
  } catch {
    return false;
  }
}

export function canonicalizeRtkPayload(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map((item) => canonicalizeRtkPayload(item)).join(',')}]`;
  const record = value as Record<string, unknown>;
  const keys = Object.keys(record).filter((k) => record[k] !== undefined).sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${canonicalizeRtkPayload(record[k])}`).join(',')}}`;
}

export async function computeFalRtkHash(
  modelId: string,
  compiledPayload: Record<string, unknown>,
): Promise<string> {
  const canonical = `${modelId.trim().toLowerCase()}::${canonicalizeRtkPayload(compiledPayload)}`;
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(canonical));
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export interface FalRtkCacheLookupOptions {
  readonly db?: D1Database | null;
  readonly tenantId?: string;
  readonly nowMs?: number;
}

export interface FalRtkCacheStoreOptions extends FalRtkCacheLookupOptions {
  readonly ttlMs?: number;
}

export class FalRtkDedupCache {
  private readonly lru = new Map<string, FalRtkCacheEntry>();
  private readonly maxEntries: number;

  constructor(maxEntries: number = FAL_RTK_CACHE_MAX_ENTRIES) {
    this.maxEntries = Math.max(1, maxEntries);
  }

  private writeLru(memKey: string, entry: FalRtkCacheEntry): void {
    if (this.lru.has(memKey)) {
      this.lru.delete(memKey);
    } else if (this.lru.size >= this.maxEntries) {
      const oldestKey = this.lru.keys().next().value;
      if (oldestKey !== undefined) this.lru.delete(oldestKey);
    }
    this.lru.set(memKey, entry);
  }

  async get(rtkHash: string, opts?: FalRtkCacheLookupOptions): Promise<FalRtkCacheEntry | null> {
    const cleanHash = rtkHash.trim().toLowerCase();
    if (!cleanHash) return null;
    const nowMs = opts?.nowMs ?? Date.now();
    const tenantId = opts?.tenantId?.trim() || FAL_RTK_DEFAULT_CACHE_TENANT_ID;
    const memKey = `${tenantId}::${cleanHash}`;

    const memHit = this.lru.get(memKey);
    if (memHit) {
      if (memHit.expiresAtMs > nowMs && isAllowedRtkCachedFalMediaUrl(memHit.mediaUrl)) {
        this.writeLru(memKey, memHit);
        return memHit;
      }
      this.lru.delete(memKey);
    }

    const db = opts?.db ?? null;
    if (!db) return null;
    try {
      const row = await db
        .prepare('SELECT value FROM tenant_settings WHERE tenant_id = ? AND namespace = ? LIMIT 1')
        .bind(tenantId, `${FAL_RTK_CACHE_NAMESPACE_PREFIX}${cleanHash}`)
        .first<{ value?: string | null }>();
      if (!row?.value) return null;
      const parsed = JSON.parse(row.value) as Partial<FalRtkCacheEntry>;
      if (
        typeof parsed.mediaUrl !== 'string' ||
        typeof parsed.modelId !== 'string' ||
        typeof parsed.rtkHash !== 'string' ||
        typeof parsed.expiresAtMs !== 'number' ||
        parsed.expiresAtMs <= nowMs ||
        !isAllowedRtkCachedFalMediaUrl(parsed.mediaUrl)
      ) {
        if (typeof parsed.expiresAtMs === 'number' && parsed.expiresAtMs <= nowMs) {
          await db
            .prepare('DELETE FROM tenant_settings WHERE tenant_id = ? AND namespace = ?')
            .bind(tenantId, `${FAL_RTK_CACHE_NAMESPACE_PREFIX}${cleanHash}`)
            .run();
        }
        return null;
      }
      const entry: FalRtkCacheEntry = {
        mediaUrl: parsed.mediaUrl,
        modelId: parsed.modelId,
        rtkHash: parsed.rtkHash,
        cachedAtMs: typeof parsed.cachedAtMs === 'number' ? parsed.cachedAtMs : nowMs,
        expiresAtMs: parsed.expiresAtMs,
      };
      this.writeLru(memKey, entry);
      return entry;
    } catch {
      return null;
    }
  }

  async set(
    input: { readonly rtkHash: string; readonly modelId: string; readonly mediaUrl: string },
    opts?: FalRtkCacheStoreOptions,
  ): Promise<boolean> {
    const cleanHash = input.rtkHash.trim().toLowerCase();
    if (!cleanHash || !isAllowedRtkCachedFalMediaUrl(input.mediaUrl)) return false;

    const nowMs = opts?.nowMs ?? Date.now();
    const tenantId = opts?.tenantId?.trim() || FAL_RTK_DEFAULT_CACHE_TENANT_ID;
    const entry: FalRtkCacheEntry = {
      mediaUrl: new URL(input.mediaUrl.trim()).toString(),
      modelId: input.modelId.trim(),
      rtkHash: cleanHash,
      cachedAtMs: nowMs,
      expiresAtMs: nowMs + (opts?.ttlMs ?? FAL_RTK_CACHE_TTL_MS),
    };
    this.writeLru(`${tenantId}::${cleanHash}`, entry);

    const db = opts?.db ?? null;
    if (db) {
      try {
        await db
          .prepare(
            `INSERT INTO tenant_settings (id, tenant_id, namespace, value, schema_version, updated_at)
             VALUES (?, ?, ?, ?, 1, CURRENT_TIMESTAMP)
             ON CONFLICT(tenant_id, namespace) DO UPDATE SET
               value = excluded.value,
               updated_at = CURRENT_TIMESTAMP`,
          )
          .bind(crypto.randomUUID(), tenantId, `${FAL_RTK_CACHE_NAMESPACE_PREFIX}${cleanHash}`, JSON.stringify(entry))
          .run();
      } catch {
        // Non-fatal cache write failure
      }
    }
    return true;
  }

  size(): number {
    return this.lru.size;
  }

  clear(): void {
    this.lru.clear();
  }
}
