import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

vi.mock('@/seed/security/rate-limiting-middleware', () => ({
  checkRateLimit: vi.fn().mockResolvedValue({
    success: true,
    reset: Date.now() + 60_000,
  }),
  getClientIdentifier: vi.fn().mockReturnValue('visitor-edge-ip'),
  RATE_LIMITS: {
    api: { maxRequests: 100, windowMs: 60_000 },
    auth: { maxRequests: 10, windowMs: 60_000 },
    webhook: { maxRequests: 1000, windowMs: 60_000 },
    discovery: { maxRequests: 50, windowMs: 60_000 },
  },
}));

vi.mock('@/forest/middleware/rate-limiter', () => ({
  checkAuthRateLimit: vi.fn().mockResolvedValue(null),
  checkAdminRateLimit: vi.fn().mockResolvedValue(null),
}));

vi.mock('@/seed/auth/better-auth-session', () => {
  class AuthSystemError extends Error {
    constructor(message: string, public readonly cause?: unknown) {
      super(message);
      this.name = 'AuthSystemError';
    }
  }
  return {
    AuthSystemError,
    getCurrentUserFromHeaders: vi.fn().mockResolvedValue(null),
  };
});

vi.mock('@/tree/usage-metering', () => ({
  emitUsageEvent: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/tree/signals/track', () => ({
  track: vi.fn(),
}));

import { getCurrentUserFromHeaders } from '@/seed/auth/better-auth-session';
import { proxy } from '../../middleware';

describe('Middleware public /api/track/[id] reachability', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it.each([
    '/api/track/Ab12Cd34',
    '/api/track/cometly',
    '/api/track/sophia-ai-factory',
  ])('allows anonymous GET %s through middleware without auth or geo rejection', async (path) => {
    const req = new NextRequest(`http://localhost${path}`, {
      method: 'GET',
      headers: {
        'cf-ipcountry': 'US',
        'cf-connecting-ip': '1.1.1.1',
      },
    });
    const res = await proxy(req);
    expect(res.status).not.toBe(401);
    expect(res.status).not.toBe(403);
    expect(getCurrentUserFromHeaders).not.toHaveBeenCalled();
  });

  it.each([
    '/api/track/a',
    '/api/track/Ab12Cd345',
    '/api/track/Ab12Cd34/extra',
    '/api/track/Ab12-d34',
  ])('rejects anonymous GET %s with 401', async (path) => {
    const req = new NextRequest(`http://localhost${path}`, {
      method: 'GET',
      headers: {
        'cf-ipcountry': 'US',
        'cf-connecting-ip': '1.1.1.1',
      },
    });
    const res = await proxy(req);
    expect(res.status).toBe(401);
    expect(getCurrentUserFromHeaders).toHaveBeenCalledTimes(1);
  });
});
