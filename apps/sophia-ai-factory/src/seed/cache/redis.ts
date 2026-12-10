/**
 * Cache Redis Client — optional Upstash Redis with native Cloudflare KV fallback.
 * Degrades gracefully to Cloudflare KV (`KV_KV` / `EXPERIMENT_KV`) or in-memory Map
 * when Upstash env vars are absent.
 *
 * @module seed/cache/redis
 */

import { Redis } from '@upstash/redis';
import { createCloudflareKvFallback } from '@/seed/kv/cloudflare-kv-fallback';

let _redis: Redis | null = null;
const _cfFallback = createCloudflareKvFallback();

function createRedis(): Redis | null {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) {
    return null;
  }
  return new Redis({ url, token });
}

export const redis: Redis = new Proxy({} as Redis, {
  get(_target, prop) {
    if (prop === 'then') return undefined;
    if (!_redis) {
      _redis = createRedis();
    }
    if (!_redis) {
      const val = Reflect.get(_cfFallback, prop, _cfFallback);
      return typeof val === 'function' ? val.bind(_cfFallback) : val;
    }
    const val = Reflect.get(_redis, prop, _redis);
    return typeof val === 'function' ? val.bind(_redis) : val;
  },
});

/** Returns the Upstash Redis client when configured, or null to let callers use native Cloudflare KV / D1. */
export function getKvClient(): Redis | null {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return null;
  return redis;
}
