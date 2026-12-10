/**
 * Cloudflare KV Fallback Adapter (Seed Layer)
 *
 * Provides a lightweight Redis-compatible subset backed by Cloudflare KV
 * (`KV_KV` or `EXPERIMENT_KV`) with an in-memory Map fallback for local dev/tests.
 * Ensures zero hard dependency on external Redis SaaS in production.
 *
 * @module seed/kv/cloudflare-kv-fallback
 */

export interface CloudflareKvFallbackClient {
  get<T = string>(key: string): Promise<T | null>;
  set(key: string, value: unknown, opts?: { ex?: number }): Promise<'OK'>;
  del(...keys: string[]): Promise<number>;
  incr(key: string): Promise<number>;
  expire(key: string, ttlSeconds: number): Promise<number>;
}

const MAX_MEMORY_ENTRIES = 1000;
const memoryStore = new Map<string, { value: string; expiresAt: number | null }>();

function setMemoryEntry(key: string, value: string, expiresAt: number | null): void {
  if (!memoryStore.has(key) && memoryStore.size >= MAX_MEMORY_ENTRIES) {
    const now = Date.now();
    for (const [existingKey, existingEntry] of memoryStore) {
      if (existingEntry.expiresAt !== null && now > existingEntry.expiresAt) {
        memoryStore.delete(existingKey);
      }
    }
    if (memoryStore.size >= MAX_MEMORY_ENTRIES) {
      const oldestKey = memoryStore.keys().next().value;
      if (oldestKey !== undefined) {
        memoryStore.delete(oldestKey);
      }
    }
  }
  memoryStore.set(key, { value, expiresAt });
}

async function resolveCloudflareKv(): Promise<KVNamespace | null> {
  try {
    const { getCloudflareContext } = await import('@opennextjs/cloudflare');
    const ctx = await getCloudflareContext({ async: true });
    const env = ctx.env as Record<string, unknown> | undefined;
    const kv = (env?.KV_KV ?? env?.EXPERIMENT_KV) as KVNamespace | undefined;
    return kv && typeof kv.get === 'function' ? kv : null;
  } catch {
    return null;
  }
}

export function createCloudflareKvFallback(): CloudflareKvFallbackClient {
  return {
    async get<T = string>(key: string): Promise<T | null> {
      const kv = await resolveCloudflareKv();
      if (kv) {
        const raw = await kv.get(key);
        if (raw === null) return null;
        try {
          return JSON.parse(raw) as T;
        } catch {
          return raw as unknown as T;
        }
      }
      const entry = memoryStore.get(key);
      if (!entry) return null;
      if (entry.expiresAt !== null && Date.now() > entry.expiresAt) {
        memoryStore.delete(key);
        return null;
      }
      try {
        return JSON.parse(entry.value) as T;
      } catch {
        return entry.value as unknown as T;
      }
    },

    async set(key: string, value: unknown, opts?: { ex?: number }): Promise<'OK'> {
      const serialized = typeof value === 'string' ? value : JSON.stringify(value);
      const kv = await resolveCloudflareKv();
      if (kv) {
        await kv.put(key, serialized, opts?.ex ? { expirationTtl: Math.max(60, opts.ex) } : undefined);
        return 'OK';
      }
      const expiresAt = opts?.ex ? Date.now() + opts.ex * 1000 : null;
      setMemoryEntry(key, serialized, expiresAt);
      return 'OK';
    },

    async del(...keys: string[]): Promise<number> {
      const kv = await resolveCloudflareKv();
      let deleted = 0;
      for (const key of keys) {
        if (kv) {
          await kv.delete(key);
          deleted++;
        } else if (memoryStore.delete(key)) {
          deleted++;
        }
      }
      return deleted;
    },

    async incr(key: string): Promise<number> {
      const kv = await resolveCloudflareKv();
      if (kv) {
        // Note: Cloudflare KV does not expose remaining TTL on get(), so KV incr is non-atomic without TTL preservation.
        const current = await this.get<string | number>(key);
        const next = (Number(current) || 0) + 1;
        await kv.put(key, String(next));
        return next;
      }
      const existing = memoryStore.get(key);
      const isExpired = existing?.expiresAt !== null && existing !== undefined && Date.now() > existing.expiresAt;
      const currentNum = existing && !isExpired ? Number(existing.value) || 0 : 0;
      const next = currentNum + 1;
      const preservedExpiresAt = existing && !isExpired ? existing.expiresAt : null;
      setMemoryEntry(key, String(next), preservedExpiresAt);
      return next;
    },

    async expire(key: string, ttlSeconds: number): Promise<number> {
      const current = await this.get<unknown>(key);
      if (current === null) return 0;
      await this.set(key, current, { ex: ttlSeconds });
      return 1;
    },
  };
}
