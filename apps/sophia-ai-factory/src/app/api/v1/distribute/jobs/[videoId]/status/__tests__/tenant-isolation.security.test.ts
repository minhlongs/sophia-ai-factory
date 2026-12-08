/**
 * Cross-tenant isolation & contract tests for GET /api/v1/distribute/jobs/[videoId]/status
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({
  getCurrentUserFromHeaders: vi.fn(),
  prepare: vi.fn(),
}));

vi.mock('@/seed/auth/better-auth-session', () => ({
  getCurrentUserFromHeaders: mocks.getCurrentUserFromHeaders,
}));
vi.mock('@/seed/db/client', () => ({
  createServerClient: () => ({
    unwrap: () => ({ prepare: mocks.prepare }),
  }),
}));
vi.mock('@/forest/middleware/rate-limit-wrapper', () => ({
  withRateLimit: (handler: (req: NextRequest) => Promise<Response>) => handler,
}));
vi.mock('@/seed/utils/logger-utility', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));

import { GET } from '../route';

const VIDEO_ID = '550e8400-e29b-41d4-a716-446655440000';

describe('security: GET /api/v1/distribute/jobs/[videoId]/status', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('fails closed with 401 when unauthenticated', async () => {
    mocks.getCurrentUserFromHeaders.mockResolvedValue(null);
    const res = await GET(
      new NextRequest(`https://sophia.test/api/v1/distribute/jobs/${VIDEO_ID}/status`),
      { params: Promise.resolve({ videoId: VIDEO_ID }) },
    );
    expect(res.status).toBe(401);
  });

  it('rejects non-UUID videoId with 400', async () => {
    mocks.getCurrentUserFromHeaders.mockResolvedValue({ id: 'tenant-a' });
    const res = await GET(
      new NextRequest('https://sophia.test/api/v1/distribute/jobs/not-a-uuid/status'),
      { params: Promise.resolve({ videoId: 'not-a-uuid' }) },
    );
    expect(res.status).toBe(400);
  });

  it('blocks cross-tenant Tenant A from reading Tenant B video jobs (404)', async () => {
    mocks.getCurrentUserFromHeaders.mockResolvedValue({ id: 'tenant-a' });
    mocks.prepare.mockReturnValue({
      bind: () => ({
        first: vi.fn().mockResolvedValue({ user_id: 'tenant-b' }),
      }),
    });

    const res = await GET(
      new NextRequest(`https://sophia.test/api/v1/distribute/jobs/${VIDEO_ID}/status`),
      { params: Promise.resolve({ videoId: VIDEO_ID }) },
    );
    expect(res.status).toBe(404);
  });

  it('returns tenant-scoped jobs with redacted tokens and SQL errors', async () => {
    mocks.getCurrentUserFromHeaders.mockResolvedValue({ id: 'tenant-a' });
    mocks.prepare
      .mockReturnValueOnce({
        bind: () => ({
          first: vi.fn().mockResolvedValue({ user_id: 'tenant-a' }),
        }),
      })
      .mockReturnValueOnce({
        bind: () => ({
          all: vi.fn().mockResolvedValue({
            results: [
              {
                id: 'job-1',
                channel_id: 'ch-1',
                provider: 'youtube',
                status: 'failed',
                retry_count: 1,
                error: 'Upstream failed: Bearer secret-jwt-123 api_key=sk_live_999',
                updated_at: 1700000000,
              },
            ],
          }),
        }),
      });

    const res = await GET(
      new NextRequest(`https://sophia.test/api/v1/distribute/jobs/${VIDEO_ID}/status`),
      { params: Promise.resolve({ videoId: VIDEO_ID }) },
    );
    const body = await res.json() as { jobs: Array<{ lastError: string | null }> };

    expect(res.status).toBe(200);
    expect(body.jobs).toHaveLength(1);
    expect(body.jobs[0].lastError).not.toContain('secret-jwt-123');
    expect(body.jobs[0].lastError).not.toContain('sk_live_999');
  });

  it('returns sanitized 500 when D1 throws an unexpected error', async () => {
    mocks.getCurrentUserFromHeaders.mockResolvedValue({ id: 'tenant-a' });
    mocks.prepare.mockImplementation(() => {
      throw new Error('SQLITE_BUSY: database is locked');
    });

    const res = await GET(
      new NextRequest(`https://sophia.test/api/v1/distribute/jobs/${VIDEO_ID}/status`),
      { params: Promise.resolve({ videoId: VIDEO_ID }) },
    );
    const body = await res.json() as { error: string };

    expect(res.status).toBe(500);
    expect(body.error).toBe('Failed to retrieve job status');
    expect(JSON.stringify(body)).not.toContain('SQLITE_BUSY');
  });
});
