import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const mockGetCurrentUser = vi.hoisted(() => vi.fn());
const mockCheckAdmin = vi.hoisted(() => vi.fn());
const mockFetchCohortRetention = vi.hoisted(() => vi.fn());
const mockGetD1Database = vi.hoisted(() => vi.fn());
const mockFetchChurnTimeline = vi.hoisted(() => vi.fn());
const mockCalculateLTVByTier = vi.hoisted(() => vi.fn());

vi.mock('@/seed/auth/better-auth-session', () => ({
  getCurrentUser: mockGetCurrentUser,
}));

vi.mock('@/land/analytics/rbac', () => ({
  checkAdmin: mockCheckAdmin,
}));

vi.mock('@/land/analytics/cohort-calculator', () => ({
  fetchCohortRetention: mockFetchCohortRetention,
  getD1Database: mockGetD1Database,
}));

vi.mock('@/land/analytics/churn-calculator', () => ({
  fetchChurnTimeline: mockFetchChurnTimeline,
}));

vi.mock('@/land/analytics/ltv-calculator', () => ({
  calculateLTVByTier: mockCalculateLTVByTier,
}));

vi.mock('@/seed/utils/logger-utility', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

import { GET } from '../route';

function makeRequest(query: string): NextRequest {
  return new NextRequest(`http://localhost/api/analytics/cohorts${query}`);
}

describe('GET /api/analytics/cohorts', () => {
  const fakeDb = {} as unknown as D1Database;

  beforeEach(() => {
    vi.clearAllMocks();
    mockGetCurrentUser.mockResolvedValue({ id: 'admin-1' });
    mockCheckAdmin.mockResolvedValue(true);
    mockGetD1Database.mockReturnValue(fakeDb);
  });

  it('returns 401 when unauthenticated', async () => {
    mockGetCurrentUser.mockResolvedValueOnce(null);
    const res = await GET(makeRequest('?metric=retention'));
    expect(res.status).toBe(401);
  });

  it('returns 403 when user is not admin', async () => {
    mockCheckAdmin.mockResolvedValueOnce(false);
    const res = await GET(makeRequest('?metric=retention'));
    expect(res.status).toBe(403);
  });

  it('returns 400 when query params are invalid', async () => {
    const res = await GET(makeRequest('?metric=unknown'));
    expect(res.status).toBe(400);
  });

  it('returns cached retention matrix', async () => {
    mockFetchCohortRetention.mockResolvedValueOnce({ cohorts: [{ month: '2026-01', size: 10 }] });
    const res = await GET(makeRequest('?metric=retention&months=6&tier=PREMIUM'));
    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toBe('private, max-age=300');
    const body = (await res.json()) as { meta: unknown };
    expect(body.meta).toEqual({ metric: 'retention', months: 6, tier: 'PREMIUM' });
    expect(mockFetchCohortRetention).toHaveBeenCalledWith(fakeDb, 6);
  });

  it('returns cached churn timeline', async () => {
    mockFetchChurnTimeline.mockResolvedValueOnce({ points: [] });
    const res = await GET(makeRequest('?metric=churn&months=3'));
    expect(res.status).toBe(200);
    expect(mockFetchChurnTimeline).toHaveBeenCalledWith(fakeDb, 90);
    const body = (await res.json()) as { meta: unknown };
    expect(body.meta).toEqual({ metric: 'churn', months: 3, tier: null });
  });

  it('returns cached LTV with parsed valid CAC overrides and ignores invalid values', async () => {
    mockCalculateLTVByTier.mockResolvedValueOnce({ tiers: [] });
    const res = await GET(
      makeRequest('?metric=ltv&cac_BASIC=50&cac_PREMIUM=-5&cac_ENTERPRISE=abc&cac_MASTER=200.5'),
    );
    expect(res.status).toBe(200);
    expect(mockCalculateLTVByTier).toHaveBeenCalledWith(fakeDb, {
      BASIC: 50,
      MASTER: 200.5,
    });
  });

  it('passes undefined CAC overrides when none are provided', async () => {
    mockCalculateLTVByTier.mockResolvedValueOnce({ tiers: [] });
    const res = await GET(makeRequest('?metric=ltv'));
    expect(res.status).toBe(200);
    expect(mockCalculateLTVByTier).toHaveBeenCalledWith(fakeDb, undefined);
  });

  it('returns 500 when calculator throws', async () => {
    mockFetchCohortRetention.mockRejectedValueOnce(new Error('DB failure'));
    const res = await GET(makeRequest('?metric=retention'));
    expect(res.status).toBe(500);
  });
});
