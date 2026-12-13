/**
 * Tests: POST /api/v1/factory/url-to-revenue SSRF boundary validation
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

const { mockGetCurrentUser, mockStartUrlToRevenue } = vi.hoisted(() => ({
  mockGetCurrentUser: vi.fn(),
  mockStartUrlToRevenue: vi.fn(),
}));

vi.mock('@/seed/auth/better-auth-session', () => ({
  getCurrentUser: mockGetCurrentUser,
}));

vi.mock('@/land/factory/url-to-revenue', () => ({
  startUrlToRevenue: mockStartUrlToRevenue,
}));

vi.mock('@/forest/middleware/rate-limit-wrapper', () => ({
  withRateLimit: (handler: (req: NextRequest) => Promise<Response>) => handler,
}));

import { POST } from '../route';

function makePostRequest(body: unknown): NextRequest {
  return new NextRequest('https://sophia.example.com/api/v1/factory/url-to-revenue', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
}

describe('POST /api/v1/factory/url-to-revenue', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetCurrentUser.mockResolvedValue({ id: 'user-1', email: 'u@example.com' });
    mockStartUrlToRevenue.mockResolvedValue({
      jobId: 'job-123',
      status: 'queued',
      variants: [],
    });
  });

  it.each([
    'https://127.0.0.1/admin',
    'https://169.254.169.254/latest/meta-data/',
    'https://localhost/internal',
    'https://10.0.0.5/secret',
    'https://user:pass@example.com/product',
    'http://example.com/product',
  ])('returns 422 VALIDATION_ERROR for unsafe URL %s', async (unsafeUrl) => {
    const res = await POST(
      makePostRequest({
        url: unsafeUrl,
        channels: ['youtube'],
      }),
    );

    expect(res.status).toBe(422);
    expect(mockStartUrlToRevenue).not.toHaveBeenCalled();
  });

  it('returns 202 for a valid public HTTPS URL', async () => {
    const res = await POST(
      makePostRequest({
        url: 'https://shop.example.com/product/123',
        channels: ['youtube'],
      }),
    );

    expect(res.status).toBe(202);
    expect(mockStartUrlToRevenue).toHaveBeenCalledWith(
      expect.objectContaining({
        url: 'https://shop.example.com/product/123',
        tenantId: 'user-1',
        channels: ['youtube'],
      }),
    );
  });
});
