/**
 * Redis client — foundational utility (seed layer).
 *
 * All layers (seed, tree, forest, land) can import from here.
 * Degrades gracefully to native Cloudflare KV (`KV_KV` / `EXPERIMENT_KV`) or
 * in-memory fallback when Upstash env vars are absent — zero required external Redis SaaS.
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
  get(_target, prop, receiver) {
    if (!_redis) {
      _redis = createRedis();
    }
    if (!_redis) {
      return Reflect.get(_cfFallback, prop, _cfFallback);
    }
    return Reflect.get(_redis, prop, receiver);
  },
});

/**
 * Returns the Upstash Redis client when configured, or null when running 100% Cloudflare-native.
 */
export function getKvClient(): Redis | null {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return null;
  return redis;
}
