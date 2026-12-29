/**
 * Bounded isolate-scoped in-memory TTL cache and KV write throttles.
 *
 * Eliminates high-frequency Cloudflare Workers KV write amplification (+$5.00/M writes)
 * by keeping hot short-TTL responses and heartbeats in isolate RAM ($0.00).
 *
 * @module seed/finops/isolate-ttl-cache
 */

interface CacheEntry<T> {
  readonly value: T;
  readonly expiresAtMs: number;
}

export class IsolateTtlCache<T> {
  private readonly store = new Map<string, CacheEntry<T>>();
  private readonly maxEntries: number;
  private readonly defaultTtlMs: number;

  constructor(maxEntries = 256, defaultTtlMs = 60_000) {
    this.maxEntries = Math.max(1, maxEntries);
    this.defaultTtlMs = Math.max(1_000, defaultTtlMs);
  }

  get(key: string, nowMs = Date.now()): T | undefined {
    const entry = this.store.get(key);
    if (!entry) return undefined;
    if (entry.expiresAtMs <= nowMs) {
      this.store.delete(key);
      return undefined;
    }
    return entry.value;
  }

  set(key: string, value: T, ttlMs = this.defaultTtlMs, nowMs = Date.now()): void {
    if (this.store.has(key)) {
      this.store.delete(key);
    } else if (this.store.size >= this.maxEntries) {
      const oldestKey = this.store.keys().next().value;
      if (oldestKey !== undefined) {
        this.store.delete(oldestKey);
      }
    }
    this.store.set(key, {
      value,
      expiresAtMs: nowMs + Math.max(1_000, ttlMs),
    });
  }

  delete(key: string): void {
    this.store.delete(key);
  }

  clear(): void {
    this.store.clear();
  }

  get size(): number {
    return this.store.size;
  }
}

export const MIN_DAEMON_POLL_KV_WRITE_INTERVAL_MS = 10 * 60 * 1000; // 10 minutes

let lastDaemonPollKvWriteMs = 0;

/**
 * Returns true if at least `minIntervalMs` (default 10 min) has elapsed since the
 * previous KV heartbeat write on this isolate, and records the new timestamp.
 */
export function shouldWriteDaemonPollHeartbeat(
  nowMs = Date.now(),
  minIntervalMs = MIN_DAEMON_POLL_KV_WRITE_INTERVAL_MS,
): boolean {
  if (lastDaemonPollKvWriteMs > 0 && nowMs - lastDaemonPollKvWriteMs < minIntervalMs) {
    return false;
  }
  lastDaemonPollKvWriteMs = nowMs;
  return true;
}

export function resetDaemonPollThrottleForTests(): void {
  lastDaemonPollKvWriteMs = 0;
}
