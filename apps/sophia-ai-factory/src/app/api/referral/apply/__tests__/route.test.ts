import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockGetCurrentUserFromHeaders = vi.hoisted(() => vi.fn());
const mockCreateServerClient = vi.hoisted(() => vi.fn());

vi.mock('@/seed/auth/better-auth-session', () => ({
  getCurrentUserFromHeaders: mockGetCurrentUserFromHeaders,
}));

vi.mock('@/seed/db/client', () => ({
  createServerClient: mockCreateServerClient,
}));

vi.mock('@/seed/utils/logger-utility', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

import { POST } from '../route';

function makeRequest(body: unknown): Request {
  return new Request('http://localhost/api/referral/apply', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
}

interface MockDbOptions {
  referral?: {
    id: string;
    user_id: string;
    uses: number | null;
    max_uses: number | null;
    reward_amount: number | null;
  } | null;
  fetchError?: Error | null;
  existingProfile?: { settings: unknown } | null;
  updateError?: Error | null;
}

function buildMockDb(opts: MockDbOptions) {
  const profileUpdateMock = vi.fn().mockReturnValue({ eq: vi.fn().mockResolvedValue({ error: null }) });
  const profileInsertMock = vi.fn().mockResolvedValue({ error: null });

  const db = {
    from: vi.fn((table: string) => {
      if (table === 'referral_codes') {
        return {
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              single: vi.fn().mockResolvedValue({
                data: opts.referral ?? null,
                error: opts.fetchError ?? null,
              }),
            })),
          })),
          update: vi.fn(() => ({
            eq: vi.fn().mockResolvedValue({ error: opts.updateError ?? null }),
          })),
        };
      }
      return {
        select: vi.fn(() => ({
          eq: vi.fn(() => ({
            single: vi.fn().mockResolvedValue({
              data: opts.existingProfile ?? null,
              error: null,
            }),
          })),
        })),
        update: profileUpdateMock,
        insert: profileInsertMock,
      };
    }),
  };

  return { db, profileUpdateMock, profileInsertMock };
}

describe('POST /api/referral/apply', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetCurrentUserFromHeaders.mockResolvedValue({ id: 'user-2' });
  });

  it('returns 401 when unauthenticated', async () => {
    mockGetCurrentUserFromHeaders.mockResolvedValueOnce(null);
    const res = await POST(makeRequest({ code: 'REF10' }));
    expect(res.status).toBe(401);
  });

  it('returns 400 when code is missing or invalid', async () => {
    const res = await POST(makeRequest({ code: '' }));
    expect(res.status).toBe(400);
  });

  it('returns 404 when referral code is not found', async () => {
    const { db } = buildMockDb({ referral: null });
    mockCreateServerClient.mockReturnValueOnce(db);
    const res = await POST(makeRequest({ code: 'UNKNOWN' }));
    expect(res.status).toBe(404);
  });

  it('returns 400 on self-referral', async () => {
    const { db } = buildMockDb({
      referral: { id: 'r1', user_id: 'user-2', uses: 0, max_uses: 10, reward_amount: 5 },
    });
    mockCreateServerClient.mockReturnValueOnce(db);
    const res = await POST(makeRequest({ code: 'SELF' }));
    expect(res.status).toBe(400);
  });

  it('returns 410 when referral code reached max_uses', async () => {
    const { db } = buildMockDb({
      referral: { id: 'r1', user_id: 'user-1', uses: 5, max_uses: 5, reward_amount: 5 },
    });
    mockCreateServerClient.mockReturnValueOnce(db);
    const res = await POST(makeRequest({ code: 'MAXED' }));
    expect(res.status).toBe(410);
  });

  it('returns 409 when user already applied a referral code', async () => {
    const { db } = buildMockDb({
      referral: { id: 'r1', user_id: 'user-1', uses: 1, max_uses: null, reward_amount: 10 },
      existingProfile: { settings: JSON.stringify({ referred_by: 'someone-else' }) },
    });
    mockCreateServerClient.mockReturnValueOnce(db);
    const res = await POST(makeRequest({ code: 'DUP' }));
    expect(res.status).toBe(409);
  });

  it('returns 500 when incrementing usage counter fails', async () => {
    const { db } = buildMockDb({
      referral: { id: 'r1', user_id: 'user-1', uses: 0, max_uses: 10, reward_amount: 10 },
      existingProfile: null,
      updateError: new Error('update failed'),
    });
    mockCreateServerClient.mockReturnValueOnce(db);
    const res = await POST(makeRequest({ code: 'FAILUPD' }));
    expect(res.status).toBe(500);
  });

  it('inserts new user_profiles row when no profile exists and returns rewardAmount', async () => {
    const { db, profileInsertMock } = buildMockDb({
      referral: { id: 'r1', user_id: 'user-1', uses: null, max_uses: null, reward_amount: 25 },
      existingProfile: null,
    });
    mockCreateServerClient.mockReturnValueOnce(db);

    const res = await POST(makeRequest({ code: 'NEWUSER' }));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      success: true,
      message: 'Referral code applied successfully',
      rewardAmount: 25,
    });
    expect(profileInsertMock).toHaveBeenCalledTimes(1);
  });

  it('updates existing user_profiles row when profile has object settings', async () => {
    const { db, profileUpdateMock } = buildMockDb({
      referral: { id: 'r2', user_id: 'user-1', uses: 1, max_uses: 10, reward_amount: null },
      existingProfile: { settings: { theme: 'dark' } },
    });
    mockCreateServerClient.mockReturnValueOnce(db);

    const res = await POST(makeRequest({ code: 'EXISTING' }));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      success: true,
      message: 'Referral code applied successfully',
      rewardAmount: 0,
    });
    expect(profileUpdateMock).toHaveBeenCalledTimes(1);
  });

  it('returns 500 when an unexpected error is thrown', async () => {
    mockGetCurrentUserFromHeaders.mockRejectedValueOnce(new Error('auth crashed'));
    const res = await POST(makeRequest({ code: 'CRASH' }));
    expect(res.status).toBe(500);
  });
});
