/**
 * Security & validation tests for GET /api/admin/video-render-benchmark.
 * Verifies fail-closed auth (isUserAdminWithRole OR CRON_SECRET, no dev bypass),
 * Zod query validation, and sanitized errors.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { GET } from '../route';

const mocks = vi.hoisted(() => ({
  getCurrentUser: vi.fn(),
  isUserAdminWithRole: vi.fn(),
  getD1: vi.fn(),
  computeVideoRenderBenchmark: vi.fn(),
}));

vi.mock('@/seed/auth/better-auth-session', () => ({
  getCurrentUser: mocks.getCurrentUser,
}));

vi.mock('@/seed/auth/is-user-admin', () => ({
  isUserAdminWithRole: mocks.isUserAdminWithRole,
}));

vi.mock('@/seed/db/client', () => ({
  getD1: mocks.getD1,
}));

vi.mock('@/land/analytics/video-render-benchmark', () => ({
  computeVideoRenderBenchmark: mocks.computeVideoRenderBenchmark,
}));

const SAMPLE_SUMMARY = {
  sample_size: 42,
  window_seconds: 3600,
  tier: 'ENTERPRISE',
  durations_seconds: { min: 12, p50: 45, p95: 110, p99: 150, max: 180, avg: 52.3 },
  low_confidence: false,
  promise_threshold_seconds: 180,
  render_stage_threshold_seconds: 120,
  percent_under_promise: 100,
  percent_under_render_stage: 95.2,
};

describe('GET /api/admin/video-render-benchmark security & validation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getCurrentUser.mockResolvedValue(null);
    mocks.isUserAdminWithRole.mockResolvedValue({ isAdmin: false, dbRole: 'user' });
    mocks.getD1.mockResolvedValue({ prepare: vi.fn() });
    mocks.computeVideoRenderBenchmark.mockResolvedValue(SAMPLE_SUMMARY);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('returns 401 when unauthenticated even when NODE_ENV is development', async () => {
    vi.stubEnv('NODE_ENV', 'development');
    const req = new Request('http://localhost/api/admin/video-render-benchmark');
    const res = await GET(req as never);
    expect(res.status).toBe(401);
  });

  it('returns 403 when authenticated user is not an admin', async () => {
    mocks.getCurrentUser.mockResolvedValue({ id: 'u1', email: 'user@acme.io', role: 'user' });
    mocks.isUserAdminWithRole.mockResolvedValue({ isAdmin: false, dbRole: 'user' });

    const req = new Request('http://localhost/api/admin/video-render-benchmark');
    const res = await GET(req as never);
    expect(res.status).toBe(403);
    expect(mocks.isUserAdminWithRole).toHaveBeenCalledOnce();
  });

  it('returns 200 when authenticated as platform admin via isUserAdminWithRole', async () => {
    mocks.getCurrentUser.mockResolvedValue({ id: 'admin1', email: 'admin@acme.io', role: 'admin' });
    mocks.isUserAdminWithRole.mockResolvedValue({ isAdmin: true, dbRole: 'admin' });

    const req = new Request(
      'http://localhost/api/admin/video-render-benchmark?window=3600&tier=ENTERPRISE',
    );
    const res = await GET(req as never);
    expect(res.status).toBe(200);
    const body = (await res.json()) as { ok: boolean; summary: typeof SAMPLE_SUMMARY };
    expect(body.ok).toBe(true);
    expect(body.summary.sample_size).toBe(42);
    expect(mocks.computeVideoRenderBenchmark).toHaveBeenCalledWith(expect.anything(), {
      windowSeconds: 3600,
      tier: 'ENTERPRISE',
    });
  });

  it('returns 200 when valid CRON_SECRET Bearer token is provided', async () => {
    vi.stubEnv('CRON_SECRET', 'cron-test-secret-xyz');
    const req = new Request('http://localhost/api/admin/video-render-benchmark', {
      headers: { authorization: 'Bearer cron-test-secret-xyz' },
    });
    const res = await GET(req as never);
    expect(res.status).toBe(200);
    expect(mocks.getCurrentUser).not.toHaveBeenCalled();
  });

  it('returns 401 when invalid CRON_SECRET Bearer token is provided and no session exists', async () => {
    vi.stubEnv('CRON_SECRET', 'cron-test-secret-xyz');
    const req = new Request('http://localhost/api/admin/video-render-benchmark', {
      headers: { authorization: 'Bearer wrong-secret' },
    });
    const res = await GET(req as never);
    expect(res.status).toBe(401);
  });

  it('returns 400 on invalid window or tier query params', async () => {
    mocks.getCurrentUser.mockResolvedValue({ id: 'admin1', email: 'admin@acme.io', role: 'admin' });
    mocks.isUserAdminWithRole.mockResolvedValue({ isAdmin: true, dbRole: 'admin' });

    for (const qs of ['window=abc', 'window=10', 'window=99999999', 'tier=INVALID']) {
      const req = new Request(`http://localhost/api/admin/video-render-benchmark?${qs}`);
      const res = await GET(req as never);
      expect(res.status).toBe(400);
    }
  });

  it('returns 503 when D1 binding is unavailable', async () => {
    mocks.getCurrentUser.mockResolvedValue({ id: 'admin1', email: 'admin@acme.io', role: 'admin' });
    mocks.isUserAdminWithRole.mockResolvedValue({ isAdmin: true, dbRole: 'admin' });
    mocks.getD1.mockResolvedValue(null);

    const req = new Request('http://localhost/api/admin/video-render-benchmark');
    const res = await GET(req as never);
    expect(res.status).toBe(503);
  });

  it('returns 500 with sanitized error when benchmark query throws', async () => {
    mocks.getCurrentUser.mockResolvedValue({ id: 'admin1', email: 'admin@acme.io', role: 'admin' });
    mocks.isUserAdminWithRole.mockResolvedValue({ isAdmin: true, dbRole: 'admin' });
    mocks.computeVideoRenderBenchmark.mockRejectedValue(
      new Error('SQLITE_ERROR: internal table schema leak'),
    );

    const req = new Request('http://localhost/api/admin/video-render-benchmark');
    const res = await GET(req as never);
    expect(res.status).toBe(500);
    const body = (await res.json()) as { error: string };
    expect(body.error).not.toContain('SQLITE_ERROR');
  });
});
