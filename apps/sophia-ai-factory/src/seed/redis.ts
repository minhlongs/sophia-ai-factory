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
  get(_target, prop) {
    if (prop === 'then') return undefined;
    return async (...args: unknown[]) => {
      const url = process.env.UPSTASH_REDIS_REST_URL;
      const token = process.env.UPSTASH_REDIS_REST_TOKEN;
      if (!url || !token) {
        const fn = Reflect.get(_cfFallback, prop, _cfFallback);
        return typeof fn === 'function' ? fn.apply(_cfFallback, args) : fn;
      }
      if (_client === null) {
        const Ctor = await loadUpstashRedis();
        _client = Ctor ? new Ctor({ url, token }) : _cfFallback;
      }
      const clientTarget = _client as Record<PropertyKey, unknown>;
      const fn = Reflect.get(clientTarget, prop, clientTarget);
      return typeof fn === 'function' ? fn.apply(clientTarget, args) : fn;
    };
  },
});

export function getKvClient() {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return null;
  return redis;
}
