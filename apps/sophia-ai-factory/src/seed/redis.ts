/**
 * Seed Redis Client — optional Upstash Redis with native Cloudflare KV fallback.
 * Never throws in production when Upstash env vars are absent.
 *
 * @module seed/redis
 */

import { logger } from '@/seed/utils/logger-utility';
import { toError } from '@/seed/utils/to-error';
import {
  createCloudflareKvFallback,
  type CloudflareKvFallbackClient,
} from '@/seed/kv/cloudflare-kv-fallback';

let RedisCtor: (new (config: { url: string; token: string }) => unknown) | null = null;

async function loadUpstashRedis() {
  if (RedisCtor) return RedisCtor;
  try {
    const mod = await import('@upstash/redis');
    RedisCtor = mod.Redis as new (config: { url: string; token: string }) => unknown;
    return RedisCtor;
  } catch (e) {
    logger.warn('Redis: dynamic import failed — falling back to Cloudflare KV', toError(e));
    return null;
  }
}

let _client: unknown = null;
const _cfFallback: CloudflareKvFallbackClient = createCloudflareKvFallback();

export const redis = new Proxy({} as object, {
  async get(_target, prop, receiver) {
    const url = process.env.UPSTASH_REDIS_REST_URL;
    const token = process.env.UPSTASH_REDIS_REST_TOKEN;
    if (!url || !token) {
      return Reflect.get(_cfFallback, prop, _cfFallback);
    }
    if (_client === null) {
      const Ctor = await loadUpstashRedis();
      _client = Ctor ? new Ctor({ url, token }) : _cfFallback;
    }
    return Reflect.get(_client as Record<string, unknown>, prop, receiver);
  },
});

export function getKvClient() {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return null;
  return redis;
}
