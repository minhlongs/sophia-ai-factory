/**
 * Unit tests for MFA login-challenge helpers.
 *
 * Coverage:
 *   1. requireMfaIfEnabled — returns required=false when no MFA row exists
 *   2. requireMfaIfEnabled — returns required=false when totp_enabled=0
 *   3. requireMfaIfEnabled — returns required=true when totp_enabled=1
 *   4. markSessionMfaPending — inserts a row with future expires_at
 *   5. isSessionMfaPending — returns true for live pending session
 *   6. isSessionMfaPending — returns true for expired row (fail-closed — H1 fix)
 *   7. isSessionMfaPending — returns false when no row exists
 *   8. clearSessionMfaPending — removes the row so subsequent check returns false
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

// ---- D1 client mock --------------------------------------------------------
// We mock the module so that createServerClient() returns a controllable stub.

const mockDb: {
  rows: Map<string, Record<string, unknown>>;
  mfaRows: Map<string, Record<string, unknown>>;
  userRows: Map<string, Record<string, unknown>>;
  sessionRows: Map<string, Record<string, unknown>>;
  deleteOrder: string[];
  failSessionDelete: boolean;
  sessionDeleteReturnsError: boolean;
} = {
  rows: new Map(),        // mfa_pending_sessions
  mfaRows: new Map(),     // mfa_secrets
  userRows: new Map(),    // user
  sessionRows: new Map(), // session (Better Auth)
  deleteOrder: [],
  failSessionDelete: false,
  sessionDeleteReturnsError: false,
};

// Patch delete to be awaitable
function makeDbStubV2() {
  return {
    from: (table: string) => ({
      select: (_cols: string) => ({
        eq: (_col: string, val: string) => ({
          single: async () => {
            if (table === 'user') {
              return { data: mockDb.userRows.get(val) ?? null };
            }
            if (table === 'mfa_secrets') {
              return { data: mockDb.mfaRows.get(val) ?? null };
            }
            return { data: mockDb.rows.get(val) ?? null };
          },
        }),
      }),
      insert: async (data: Record<string, unknown>) => {
        if (table === 'mfa_pending_sessions') {
          mockDb.rows.set(data.session_id as string, data);
        }
        return {};
      },
      delete: () => ({
        eq: async (_col: string, val: string) => {
          mockDb.deleteOrder.push(table);
          if (table === 'session') {
            if (mockDb.failSessionDelete) {
              throw new Error('D1 session delete failed');
            }
            if (mockDb.sessionDeleteReturnsError) {
              return { data: null, error: { message: 'D1 session delete error' } };
            }
            mockDb.sessionRows.delete(val);
          }
          if (table === 'mfa_pending_sessions') {
            mockDb.rows.delete(val);
          }
          return { data: [], error: null };
        },
      }),
    }),
  };
}

vi.mock('@/seed/db/client', () => ({
  getD1: vi.fn(),
  createServerClient: () => makeDbStubV2(),
}));

import {
  requireMfaIfEnabled,
  markSessionMfaPending,
  isSessionMfaPending,
  clearSessionMfaPending,
} from '@/seed/auth/mfa/login-challenge';

beforeEach(() => {
  mockDb.rows.clear();
  mockDb.mfaRows.clear();
  mockDb.userRows.clear();
  mockDb.sessionRows.clear();
  mockDb.deleteOrder = [];
  mockDb.failSessionDelete = false;
  mockDb.sessionDeleteReturnsError = false;
});

// ---------------------------------------------------------------------------

describe('requireMfaIfEnabled', () => {
  it('returns required=false when no mfa_secrets row exists', async () => {
    const result = await requireMfaIfEnabled('user-no-mfa');
    expect(result.required).toBe(false);
  });

  it('returns required=false when totp_enabled=0', async () => {
    mockDb.mfaRows.set('user-disabled', { totp_enabled: 0 });
    const result = await requireMfaIfEnabled('user-disabled');
    expect(result.required).toBe(false);
  });

  it('returns required=true when totp_enabled=1', async () => {
    mockDb.mfaRows.set('user-enabled', { totp_enabled: 1 });
    const result = await requireMfaIfEnabled('user-enabled');
    expect(result.required).toBe(true);
  });

  it('returns required=true when Better Auth user.twoFactorEnabled=1', async () => {
    mockDb.userRows.set('user-ba-2fa', { twoFactorEnabled: 1 });
    const result = await requireMfaIfEnabled('user-ba-2fa');
    expect(result.required).toBe(true);
  });
});

describe('markSessionMfaPending + isSessionMfaPending', () => {
  it('marks session as pending and isSessionMfaPending returns true', async () => {
    await markSessionMfaPending('sess-abc');
    const pending = await isSessionMfaPending('sess-abc');
    expect(pending).toBe(true);
  });

  it('returns true for expired row, revokes Better Auth session, and retains mfa_pending_sessions to block cookieCache replay (D1-01)', async () => {
    const pastExpiry = Math.floor(Date.now() / 1000) - 100;
    mockDb.sessionRows.set('sess-expired', { id: 'sess-expired', userId: 'user-1' });
    mockDb.rows.set('sess-expired', {
      session_id: 'sess-expired',
      expires_at: pastExpiry,
      created_at: pastExpiry - 600,
    });

    const pending = await isSessionMfaPending('sess-expired');
    expect(pending).toBe(true);
    expect(mockDb.deleteOrder).toEqual(['session']);
    expect(mockDb.sessionRows.has('sess-expired')).toBe(false);
    expect(mockDb.rows.has('sess-expired')).toBe(true);

    // Replayed Better Auth cookieCache session must still fail closed
    const replayPending = await isSessionMfaPending('sess-expired');
    expect(replayPending).toBe(true);
    expect(mockDb.rows.has('sess-expired')).toBe(true);
  });

  it('retains mfa_pending_sessions row and stays fail-closed when session revocation throws (D1-01)', async () => {
    const pastExpiry = Math.floor(Date.now() / 1000) - 100;
    mockDb.sessionRows.set('sess-revoke-throw', { id: 'sess-revoke-throw', userId: 'user-1' });
    mockDb.rows.set('sess-revoke-throw', {
      session_id: 'sess-revoke-throw',
      expires_at: pastExpiry,
      created_at: pastExpiry - 600,
    });
    mockDb.failSessionDelete = true;

    const first = await isSessionMfaPending('sess-revoke-throw');
    expect(first).toBe(true);
    expect(mockDb.deleteOrder).toEqual(['session']);
    expect(mockDb.rows.has('sess-revoke-throw')).toBe(true);

    // Subsequent request must still fail closed (no MFA bypass)
    const second = await isSessionMfaPending('sess-revoke-throw');
    expect(second).toBe(true);
  });

  it('retains mfa_pending_sessions row when session revocation returns a DB error (D1-01)', async () => {
    const pastExpiry = Math.floor(Date.now() / 1000) - 100;
    mockDb.sessionRows.set('sess-revoke-err', { id: 'sess-revoke-err', userId: 'user-1' });
    mockDb.rows.set('sess-revoke-err', {
      session_id: 'sess-revoke-err',
      expires_at: pastExpiry,
      created_at: pastExpiry - 600,
    });
    mockDb.sessionDeleteReturnsError = true;

    const pending = await isSessionMfaPending('sess-revoke-err');
    expect(pending).toBe(true);
    expect(mockDb.deleteOrder).toEqual(['session']);
    expect(mockDb.rows.has('sess-revoke-err')).toBe(true);
  });

  it('returns false when no row exists', async () => {
    const pending = await isSessionMfaPending('sess-nonexistent');
    expect(pending).toBe(false);
  });
});

describe('clearSessionMfaPending', () => {
  it('removes row so subsequent isSessionMfaPending returns false', async () => {
    await markSessionMfaPending('sess-clear');
    expect(await isSessionMfaPending('sess-clear')).toBe(true);
    await clearSessionMfaPending('sess-clear');
    expect(await isSessionMfaPending('sess-clear')).toBe(false);
  });
});
