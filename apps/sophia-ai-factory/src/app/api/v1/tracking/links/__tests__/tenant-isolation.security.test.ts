/**
 * Cross-tenant isolation & SSRF/validation tests for /api/v1/tracking/links/**
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({
  getCurrentUser: vi.fn(),
  createTrackingLink: vi.fn(),
  getTrackingLink: vi.fn(),
  from: vi.fn(),
}));

vi.mock('@/seed/auth/better-auth-session', () => ({
  getCurrentUser: mocks.getCurrentUser,
}));
vi.mock('@/land/tracking/edge-link', () => ({
  createTrackingLink: mocks.createTrackingLink,
  getTrackingLink: mocks.getTrackingLink,
}));
vi.mock('@/seed/db/client', () => ({
  createServerClient: () => ({ from: mocks.from }),
}));
vi.mock('@/forest/middleware/rate-limit-wrapper', () => ({
  withRateLimit: (handler: (req: NextRequest) => Promise<Response>) => handler,
}));
vi.mock('@/seed/utils/logger-utility', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));

import { GET as LIST, POST as CREATE } from '../route';
import { GET as GET_ONE, DELETE } from '../[id]/route';

describe('security: /api/v1/tracking/links/** tenant isolation & SSRF', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('fails closed with 401 when unauthenticated', async () => {
    mocks.getCurrentUser.mockResolvedValue(null);

    const listRes = await LIST(new NextRequest('https://sophia.test/api/v1/tracking/links'));
    const createRes = await CREATE(
      new NextRequest('https://sophia.test/api/v1/tracking/links', {
        method: 'POST',
        body: JSON.stringify({ destinationUrl: 'https://example.com/offer' }),
      }),
    );
    const oneRes = await GET_ONE(
      new NextRequest('https://sophia.test/api/v1/tracking/links/lnk_1'),
      { params: Promise.resolve({ id: 'lnk_1' }) },
    );
    const delRes = await DELETE(
      new NextRequest('https://sophia.test/api/v1/tracking/links/lnk_1', { method: 'DELETE' }),
      { params: Promise.resolve({ id: 'lnk_1' }) },
    );

    expect(listRes.status).toBe(401);
    expect(createRes.status).toBe(401);
    expect(oneRes.status).toBe(401);
    expect(delRes.status).toBe(401);
  });

  it('blocks private/metadata/javascript destination URLs with 422', async () => {
    mocks.getCurrentUser.mockResolvedValue({ id: 'tenant-a' });

    const badUrls = [
      'http://169.254.169.254/latest/meta-data',
      'http://127.0.0.1:8080/admin',
      'http://localhost/internal',
      'https://localhost./internal',
      'https://metadata.google.internal./computeMetadata/v1/',
      'https://[fe80::1]/',
      'https://[fc00::1]/',
      'https://100.64.0.1/',
      'https://0.0.0.1/',
      'javascript:alert(1)',
    ];

    for (const destinationUrl of badUrls) {
      const res = await CREATE(
        new NextRequest('https://sophia.test/api/v1/tracking/links', {
          method: 'POST',
          body: JSON.stringify({ destinationUrl }),
        }),
      );
      expect(res.status).toBe(422);
    }
    expect(mocks.createTrackingLink).not.toHaveBeenCalled();
  });

  it('prevents Tenant B from reading or deleting Tenant A tracking link (404)', async () => {
    mocks.getCurrentUser.mockResolvedValue({ id: 'tenant-b' });
    mocks.getTrackingLink.mockResolvedValue(null);

    const oneRes = await GET_ONE(
      new NextRequest('https://sophia.test/api/v1/tracking/links/lnk_a1'),
      { params: Promise.resolve({ id: 'lnk_a1' }) },
    );
    const delRes = await DELETE(
      new NextRequest('https://sophia.test/api/v1/tracking/links/lnk_a1', { method: 'DELETE' }),
      { params: Promise.resolve({ id: 'lnk_a1' }) },
    );

    expect(oneRes.status).toBe(404);
    expect(delRes.status).toBe(404);
    expect(mocks.getTrackingLink).toHaveBeenCalledWith('tenant-b', 'lnk_a1');
  });

  it('rejects malformed link id with 400 and sanitizes DB errors to 500', async () => {
    mocks.getCurrentUser.mockResolvedValue({ id: 'tenant-a' });

    const badIdRes = await GET_ONE(
      new NextRequest('https://sophia.test/api/v1/tracking/links/bad'),
      { params: Promise.resolve({ id: '../evil' }) },
    );
    expect(badIdRes.status).toBe(400);

    mocks.getTrackingLink.mockRejectedValue(new Error('SQLITE_ERROR: table locked'));
    const errRes = await GET_ONE(
      new NextRequest('https://sophia.test/api/v1/tracking/links/lnk_a1'),
      { params: Promise.resolve({ id: 'lnk_a1' }) },
    );
    const body = await errRes.json() as { error: string };
    expect(errRes.status).toBe(500);
    expect(body.error).toBe('Failed to fetch link');
    expect(JSON.stringify(body)).not.toContain('SQLITE_ERROR');
  });
});
