/**
 * Unit tests for Cloudflare KV fallback and seed Redis client graceful degradation.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { mockGetCloudflareContext } = vi.hoisted(() => ({
  mockGetCloudflareContext: vi.fn(),
}));

vi.mock('@opennextjs/cloudflare', () => ({
  getCloudflareContext: mockGetCloudflareContext,
}));

import { createCloudflareKvFallback } from '../cloudflare-kv-fallback';
import { getKvClient as getSeedKvClient, redis as seedRedis } from '@/seed/redis';
import { getKvClient as getCacheKvClient, redis as cacheRedis } from '@/seed/cache/redis';
import { getKvClient as getUtilKvClient, redis as utilRedis } from '@/seed/utils/redis-client';

describe('createCloudflareKvFallback', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetCloudflareContext.mockRejectedValue(new Error('no cf context'));
  });

  it('stores, reads JSON & raw strings, increments, expires, and deletes in in-memory fallback', async () => {
    const client = createCloudflareKvFallback();

    expect(await client.get('missing-key')).toBeNull();
    expect(await client.set('json-key', { ok: true }, { ex: 60 })).toBe('OK');
    expect(await client.get<{ ok: boolean }>('json-key')).toEqual({ ok: true });

    expect(await client.set('raw-key', 'plain-text')).toBe('OK');
    expect(await client.get('raw-key')).toBe('plain-text');

    expect(await client.incr('counter-key')).toBe(1);
    expect(await client.incr('counter-key')).toBe(2);

    // Preserves existing TTL when incrementing a rate-limit counter
    expect(await client.set('ttl-counter', '1', { ex: 60 })).toBe('OK');
    expect(await client.incr('ttl-counter')).toBe(2);
    expect(await client.get<number>('ttl-counter')).toBe(2);

    expect(await client.expire('missing-expire', 10)).toBe(0);
    expect(await client.expire('raw-key', 10)).toBe(1);

    // Expired key returns null
    expect(await client.set('expired-key', 'gone', { ex: -1 })).toBe('OK');
    expect(await client.get('expired-key')).toBeNull();

    expect(await client.del('json-key', 'raw-key', 'counter-key', 'ttl-counter', 'nonexistent')).toBe(4);
    expect(await client.get('json-key')).toBeNull();
  });

  it('uses Cloudflare KV_KV or EXPERIMENT_KV binding when available', async () => {
    const store = new Map<string, string>();
    const kvMock = {
      get: vi.fn(async (k: string) => store.get(k) ?? null),
      put: vi.fn(async (k: string, v: string) => {
        store.set(k, v);
      }),
      delete: vi.fn(async (k: string) => {
        store.delete(k);
      }),
    };
    mockGetCloudflareContext.mockResolvedValue({ env: { KV_KV: kvMock } });

    const client = createCloudflareKvFallback();
    expect(await client.get('absent')).toBeNull();
    expect(mockGetCloudflareContext).toHaveBeenCalledWith({ async: true });
    await client.set('cf-json', { count: 42 }, { ex: 30 });
    expect(kvMock.put).toHaveBeenCalledWith('cf-json', '{"count":42}', { expirationTtl: 60 });
    expect(await client.get<{ count: number }>('cf-json')).toEqual({ count: 42 });

    await client.set('cf-raw', 'not-json');
    expect(await client.get('cf-raw')).toBe('not-json');

    expect(await client.del('cf-json', 'cf-raw')).toBe(2);
    expect(kvMock.delete).toHaveBeenCalledTimes(2);
  });
});

describe('seed Redis wrappers degrade gracefully without Upstash env vars', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetCloudflareContext.mockRejectedValue(new Error('no cf context'));
    delete process.env.UPSTASH_REDIS_REST_URL;
    delete process.env.UPSTASH_REDIS_REST_TOKEN;
  });

  afterEach(() => {
    delete process.env.UPSTASH_REDIS_REST_URL;
    delete process.env.UPSTASH_REDIS_REST_TOKEN;
  });

  it('returns null from getKvClient when Upstash env vars are absent', () => {
    expect(getSeedKvClient()).toBeNull();
    expect(getCacheKvClient()).toBeNull();
    expect(getUtilKvClient()).toBeNull();
  });

  it('falls back to Cloudflare KV / memory without throwing on direct proxy access', async () => {
    await (cacheRedis as unknown as { set: (k: string, v: string) => Promise<string> }).set('k1', 'v1');
    expect(await (cacheRedis as unknown as { get: (k: string) => Promise<string | null> }).get('k1')).toBe('v1');

    await (utilRedis as unknown as { set: (k: string, v: string) => Promise<string> }).set('k2', 'v2');
    expect(await (utilRedis as unknown as { get: (k: string) => Promise<string | null> }).get('k2')).toBe('v2');

    await (seedRedis as unknown as { set: (k: string, v: string) => Promise<string> }).set('k3', 'v3');
    expect(await (seedRedis as unknown as { get: (k: string) => Promise<string | null> }).get('k3')).toBe('v3');
    expect((seedRedis as unknown as { then?: unknown }).then).toBeUndefined();
  });

  it('returns client from getKvClient when Upstash env vars are set', () => {
    process.env.UPSTASH_REDIS_REST_URL = 'https://example.upstash.io';
    process.env.UPSTASH_REDIS_REST_TOKEN = 'test-token';
    expect(getSeedKvClient()).not.toBeNull();
    expect(getCacheKvClient()).not.toBeNull();
    expect(getUtilKvClient()).not.toBeNull();
  });
});
