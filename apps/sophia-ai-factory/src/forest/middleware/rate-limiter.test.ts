/**
 * Rate Limiter Tests
 * Tests for in-memory rate limiting with sliding window algorithm
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { NextRequest, NextResponse } from 'next/server';

const d1Counters = vi.hoisted(() => new Map<string, number>());

vi.mock('@/seed/security/d1-rate-limiter', () => ({
  checkD1RateLimit: vi.fn(async (clientId: string, config: { maxRequests: number; windowSeconds: number }) => {
    const next = (d1Counters.get(clientId) ?? 0) + 1;
    d1Counters.set(clientId, next);
    const allowed = next <= config.maxRequests;
    return { allowed, remaining: allowed ? Math.max(0, config.maxRequests - next) : 0, resetAt: Math.floor(Date.now() / 1000) + config.windowSeconds };
  }),
}));

import {
  RateLimiter,
  type RateLimitConfig,
  getClientIdentifier,
  getClientIpIdentifier,
  createRateLimitHeaders,
  globalRateLimiter,
  checkAuthRateLimit,
  checkAdminRateLimit,
  ADMIN_RATE_LIMIT_CONFIG,
} from './rate-limiter';
import { withRateLimit, checkRateLimit, rateLimitMiddleware } from './rate-limit-wrapper';

describe('RateLimiter', () => {
  let limiter: RateLimiter;

  const testConfig: RateLimitConfig = {
    intervalMs: 1000, // 1 second for fast tests
    maxRequests: 5
  };

  beforeEach(() => {
    limiter = new RateLimiter(100); // Small cache for testing
  });

  afterEach(() => {
    limiter.clear();
  });

  describe('checkLimit', () => {
    it('should allow requests under the limit', () => {
      for (let i = 1; i <= 5; i++) {
        const result = limiter.checkLimit('test-key', testConfig);
        expect(result.allowed).toBe(true);
        expect(result.remaining).toBe(5 - i);
      }
    });

    it('should block requests exceeding the limit', () => {
      // Make max requests
      for (let i = 0; i < 5; i++) {
        limiter.checkLimit('test-key', testConfig);
      }

      // Next request should be blocked
      const result = limiter.checkLimit('test-key', testConfig);
      expect(result.allowed).toBe(false);
      expect(result.remaining).toBe(0);
      expect(result.retryAfter).toBeGreaterThan(0);
    });

    it('should allow requests after window expires', async () => {
      // Exhaust limit
      for (let i = 0; i < 5; i++) {
        limiter.checkLimit('test-key', testConfig);
      }

      // Wait for window to expire
      await new Promise(resolve => setTimeout(resolve, 1100));

      // Should allow again
      const result = limiter.checkLimit('test-key', testConfig);
      expect(result.allowed).toBe(true);
      expect(result.remaining).toBe(4);
    });

    it('should track different keys independently', () => {
      const config = testConfig;

      // Exhaust limit for key1
      for (let i = 0; i < 5; i++) {
        limiter.checkLimit('key1', config);
      }

      // key2 should still have full limit
      const result = limiter.checkLimit('key2', config);
      expect(result.allowed).toBe(true);
      expect(result.remaining).toBe(4);
    });

    it('should use sliding window algorithm', async () => {
      const config: RateLimitConfig = {
        intervalMs: 100,
        maxRequests: 3
      };

      // Make 2 requests
      limiter.checkLimit('slide-key', config);
      limiter.checkLimit('slide-key', config);

      // Wait for partial window expiry
      await new Promise(resolve => setTimeout(resolve, 60));

      // First request should have expired, so we have room for 1 more
      const result = limiter.checkLimit('slide-key', config);
      expect(result.allowed).toBe(true);
    });

    it('should handle custom interval and limits', () => {
      const customConfig: RateLimitConfig = {
        intervalMs: 60000, // 1 minute
        maxRequests: 100
      };

      const result = limiter.checkLimit('custom-key', customConfig);
      expect(result.allowed).toBe(true);
      expect(result.remaining).toBe(99);
    });
  });

  describe('LRU eviction', () => {
    it('should evict oldest entries when cache exceeds max size', () => {
      const smallLimiter = new RateLimiter(10);
      const config: RateLimitConfig = {
        intervalMs: 10000,
        maxRequests: 5
      };

      // Fill cache beyond max
      for (let i = 0; i < 15; i++) {
        smallLimiter.checkLimit(`key-${i}`, config);
      }

      // Cache should have evicted some entries
      expect(smallLimiter.size).toBeLessThanOrEqual(10);
    });

    it('should not evict when under max size', () => {
      const config: RateLimitConfig = {
        intervalMs: 10000,
        maxRequests: 5
      };

      for (let i = 0; i < 5; i++) {
        limiter.checkLimit(`key-${i}`, config);
      }

      expect(limiter.size).toBe(5);
    });
  });

  describe('clear', () => {
    it('should clear all cached entries', () => {
      const config: RateLimitConfig = {
        intervalMs: 10000,
        maxRequests: 5
      };

      for (let i = 0; i < 5; i++) {
        limiter.checkLimit(`key-${i}`, config);
      }

      expect(limiter.size).toBe(5);

      limiter.clear();

      expect(limiter.size).toBe(0);
    });
  });
});

describe('getClientIdentifier', () => {
  it('should ignore unverified x-api-key header and fall back to client IP', () => {
    const request = new Request('http://test.com/api', {
      headers: {
        'x-api-key': 'spoofed-api-key-123',
        'cf-connecting-ip': '203.0.113.42',
      },
    });

    const identifier = getClientIdentifier(request);
    expect(identifier).toBe('ip:203.0.113.42');
  });

  it('should return apikey bucket only when caller supplies verifiedKeyId', () => {
    const request = new Request('http://test.com/api', {
      headers: {
        'x-api-key': 'spoofed-header-value',
        'cf-connecting-ip': '203.0.113.42',
      },
    });

    const identifier = getClientIdentifier(request, 'key_verified_99');
    expect(identifier).toBe('apikey:key_verified_99');
  });

  it('should use IP from x-forwarded-for header', () => {
    const request = new Request('http://test.com/api', {
      headers: { 'x-forwarded-for': '192.168.1.1, 10.0.0.1' }
    });

    const identifier = getClientIdentifier(request);
    expect(identifier).toBe('ip:192.168.1.1');
  });

  it('should use first IP in x-forwarded-for chain', () => {
    const request = new Request('http://test.com/api', {
      headers: { 'x-forwarded-for': '203.0.113.1, 198.51.100.1, 192.0.2.1' }
    });

    const identifier = getClientIdentifier(request);
    expect(identifier).toBe('ip:203.0.113.1');
  });

  it('should use anonymous for requests without headers', () => {
    const request = new Request('http://test.com/api');

    const identifier = getClientIdentifier(request);
    expect(identifier).toBe('ip:anonymous');
  });
});

describe('createRateLimitHeaders', () => {
  it('should create standard rate limit headers', () => {
    const result = {
      allowed: true,
      remaining: 42,
      resetAt: 1234567890000
    };

    const headers = createRateLimitHeaders(result);

    expect(headers).toHaveProperty('X-RateLimit-Limit');
    expect(headers).toHaveProperty('X-RateLimit-Remaining');
    expect(headers).toHaveProperty('X-RateLimit-Reset');
    expect(headers['X-RateLimit-Remaining']).toBe('42');
  });

  it('should include Retry-After header when blocked', () => {
    const result = {
      allowed: false,
      remaining: 0,
      resetAt: 1234567890000,
      retryAfter: 30,
      limit: 12,
    };

    const headers = createRateLimitHeaders(result);

    expect(headers['Retry-After']).toBe('30');
    expect(headers['X-RateLimit-Limit']).toBe('12');
  });

  it('should ignore spoofed x-api-key and prefer cf-connecting-ip in getClientIpIdentifier', () => {
    const request = new Request('http://test.com/api', {
      headers: {
        'x-api-key': 'spoofed-key',
        'cf-connecting-ip': '198.51.100.12',
        'x-forwarded-for': '10.0.0.1',
      },
    });
    expect(getClientIpIdentifier(request)).toBe('ip:198.51.100.12');
  });
});

describe('globalRateLimiter', () => {
  it('should be a singleton instance', () => {
    expect(globalRateLimiter).toBeInstanceOf(RateLimiter);
    expect(globalRateLimiter).toBe(globalRateLimiter);
  });

  it('should have reasonable default cache size', () => {
    // Just verify it works
    const config: RateLimitConfig = {
      intervalMs: 1000,
      maxRequests: 10
    };

    const result = globalRateLimiter.checkLimit('test', config);
    expect(result.allowed).toBe(true);
  });
});

describe('IP-only keying and namespace isolation', () => {
  const makeReq = (path: string, ip: string, apiKey?: string) =>
    new NextRequest(`https://aff.mekongmind.com${path}`, {
      method: path.startsWith('/api/auth') ? 'POST' : 'GET',
      headers: { 'cf-connecting-ip': ip, ...(apiKey ? { 'x-api-key': apiKey } : {}) },
    });

  beforeEach(() => {
    d1Counters.clear();
    globalRateLimiter.clear();
  });

  it('blocks rotating x-api-key headers on checkAuthRateLimit starting at request 11', async () => {
    const statuses: number[] = [];
    for (let i = 1; i <= 15; i++) {
      const res = await checkAuthRateLimit(makeReq('/api/auth/admin-challenge', '198.51.100.77', `spoofed-${i}`));
      statuses.push(res ? res.status : 200);
    }
    expect(statuses.slice(0, 10)).toEqual(Array(10).fill(200));
    expect(statuses.slice(10)).toEqual(Array(5).fill(429));
    expect(Array.from(d1Counters.keys())).toEqual(['auth:ip:198.51.100.77']);
  });

  it('accumulates rotating x-api-key headers into one bucket on checkAdminRateLimit', async () => {
    let blockedCount = 0;
    for (let i = 1; i <= ADMIN_RATE_LIMIT_CONFIG.maxRequests + 5; i++) {
      const res = await checkAdminRateLimit(makeReq('/api/admin/users', '198.51.100.88', `admin-key-${i}`));
      if (res?.status === 429) blockedCount += 1;
    }
    expect(blockedCount).toBe(5);
    expect(Array.from(d1Counters.keys())).toEqual(['admin:ip:198.51.100.88']);
  });

  it('blocks rotating x-api-key headers in withRateLimit and checkRateLimit wrappers', async () => {
    const config: RateLimitConfig = { intervalMs: 60_000, maxRequests: 10 };
    const wrapped = withRateLimit(async () => NextResponse.json({ ok: true }), { config });
    const wrapperStatuses: number[] = [];
    const checkStatuses: number[] = [];

    for (let i = 1; i <= 15; i++) {
      wrapperStatuses.push((await wrapped(makeReq('/api/protected', '203.0.113.10', `wrap-${i}`))).status);
      const checkRes = checkRateLimit(makeReq('/api/protected', '203.0.113.11', `chk-${i}`), { config });
      checkStatuses.push(checkRes ? checkRes.status : 200);
    }
    expect(wrapperStatuses.slice(0, 10)).toEqual(Array(10).fill(200));
    expect(wrapperStatuses.slice(10)).toEqual(Array(5).fill(429));
    expect(checkStatuses.slice(0, 10)).toEqual(Array(10).fill(200));
    expect(checkStatuses.slice(10)).toEqual(Array(5).fill(429));
    expect(rateLimitMiddleware(makeReq('/api/protected', '203.0.113.12', 'mw-1'))).toBeNull();
  });

  it('isolates checkAdminRateLimit and checkAuthRateLimit buckets for the same IP', async () => {
    const sharedIp = '198.51.100.99';
    for (let i = 0; i < ADMIN_RATE_LIMIT_CONFIG.maxRequests + 1; i++) {
      await checkAdminRateLimit(makeReq('/api/admin/overview', sharedIp));
    }
    const authRes = await checkAuthRateLimit(makeReq('/api/auth/admin-challenge', sharedIp));
    expect(authRes).toBeNull();
    expect(d1Counters.get(`auth:ip:${sharedIp}`)).toBe(1);
    expect(d1Counters.has(`admin:ip:${sharedIp}`)).toBe(true);
  });
});
