/**
 * Additional Phase 4A hardening tests for POST /api/v1/campaigns/create:
 * - malformed JSON returns 400 (not 500)
 * - oversized script returns 400
 * - raw DB errors are sanitized (no SQL leak)
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

const mockFrom = vi.fn();
vi.mock('@/seed/db/client', () => ({
  getD1: vi.fn(),
  createServerClient: () => ({ from: mockFrom }),
}));
vi.mock('@/forest/middleware/rate-limit-wrapper', () => ({
  withRateLimit: (handler: (req: NextRequest) => Promise<Response>) => handler,
}));
vi.mock('@/land/campaigns/create-campaign-core', () => ({
  sendCampaignCreatedEvent: vi.fn().mockResolvedValue(undefined),
}));
vi.mock('@/seed/db/resolve-user-tier', () => ({
  resolveUserTier: vi.fn().mockResolvedValue('BASIC'),
}));
vi.mock('@/seed/utils/logger-utility', () => ({
  logger: {
    withRequestId: () => ({ info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() }),
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
    debug: vi.fn(),
  },
}));

import { POST } from '../route';

function setupValidKey(ownerId: string, failInsert = false) {
  mockFrom.mockImplementation((table: string) => {
    if (table === 'raas_licenses') {
      return {
        select: () => ({
          eq: () => ({
            single: () => ({
              data: { id: 'lic-1', is_revoked: 0, expires_at: null, user_id: ownerId },
              error: null,
            }),
          }),
        }),
      };
    }
    return {
      select: () => ({
        eq: () => ({
          gte: () => ({ data: [], error: null }),
        }),
      }),
      insert: () => ({
        select: () => ({
          single: () =>
            failInsert
              ? { data: null, error: { message: 'SQLITE_CONSTRAINT: UNIQUE failed' } }
              : { data: { id: 'camp-1' }, error: null },
        }),
      }),
    };
  });
}

describe('security: /api/v1/campaigns/create Phase 4A hardening', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns 400 on malformed JSON body instead of 500', async () => {
    setupValidKey('tenant-a');
    const req = new NextRequest('https://sophia.test/api/v1/campaigns/create', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer valid-key-a',
      },
      body: '{invalid-json',
    });

    const res = await POST(req);
    const json = await res.json() as { error: string };
    expect(res.status).toBe(400);
    expect(json.error).toBe('Invalid JSON body');
  });

  it('rejects oversized script (>20,000 chars) with 400', async () => {
    setupValidKey('tenant-a');
    const req = new NextRequest('https://sophia.test/api/v1/campaigns/create', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer valid-key-a',
      },
      body: JSON.stringify({ script: 'x'.repeat(20_001) }),
    });

    const res = await POST(req);
    expect(res.status).toBe(400);
  });

  it('sanitizes D1 insert errors without leaking SQLITE_CONSTRAINT details', async () => {
    setupValidKey('tenant-a', true);
    const req = new NextRequest('https://sophia.test/api/v1/campaigns/create', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer valid-key-a',
      },
      body: JSON.stringify({ script: 'Affiliate video pitch' }),
    });

    const res = await POST(req);
    const json = await res.json() as { error: string };
    expect(res.status).toBe(500);
    expect(json.error).toBe('Failed to create campaign record');
    expect(JSON.stringify(json)).not.toContain('SQLITE_CONSTRAINT');
  });
});
