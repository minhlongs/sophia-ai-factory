import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { NextRequest, NextResponse } from 'next/server';
import { requireRecentAuth } from '@/seed/auth/require-admin';
import * as otpCrypto from './admin-challenge-otp-crypto';
import { OTP_HOURLY_WINDOW_MS } from './admin-challenge-otp';
import { POST } from './route';

interface StoredVerification {
  id: string;
  identifier: string;
  value: string;
  expiresAt: string;
  createdAt: string;
  updatedAt: string;
}

const mocks = vi.hoisted(() => ({
  getCurrentUserFromHeaders: vi.fn(),
  isUserAdmin: vi.fn(),
  createServerClient: vi.fn(),
  getD1: vi.fn(),
  verifyPassword: vi.fn(),
  verifyTotp: vi.fn(),
  decryptToken: vi.fn(),
  sendSeedEmail: vi.fn(),
  notifyAdminOtpLockout: vi.fn(),
}));

vi.mock('@/seed/auth/better-auth-session', () => ({
  getCurrentUserFromHeaders: mocks.getCurrentUserFromHeaders,
}));

vi.mock('@/seed/auth/is-user-admin', () => ({
  isUserAdmin: mocks.isUserAdmin,
}));

vi.mock('@/seed/db/client', () => ({
  createServerClient: mocks.createServerClient,
  getD1: mocks.getD1,
}));

vi.mock('@/tree/crypto/password-hash', () => ({
  verifyPassword: mocks.verifyPassword,
}));

vi.mock('@/seed/auth/mfa/totp-service', () => ({
  verifyTotp: mocks.verifyTotp,
}));

vi.mock('@/seed/crypto/token-crypto', () => ({
  decryptToken: mocks.decryptToken,
}));

vi.mock('@/seed/email/email-sender', () => ({
  sendSeedEmail: mocks.sendSeedEmail,
}));

vi.mock('@/tree/telegram/telegram-admin-notifier', () => ({
  notifyAdminOtpLockout: mocks.notifyAdminOtpLockout,
}));

const TEST_SECRET = 'admin-challenge-route-test-secret-32-bytes';

function createInMemoryVerificationD1(rows: StoredVerification[]) {
  const prepare = (sql: string) => ({
    bind(...params: unknown[]) {
      const execRun = async () => {
        if (sql.startsWith('DELETE FROM "verification" WHERE identifier = ?')) {
          const identifier = String(params[0]);
          const before = rows.length;
          for (let i = rows.length - 1; i >= 0; i--) {
            if (rows[i].identifier === identifier) rows.splice(i, 1);
          }
          return { success: true, meta: { changes: before - rows.length } };
        }
        if (sql.startsWith('DELETE FROM "verification" WHERE id = ? AND identifier = ?')) {
          const [id, identifier] = params.map(String);
          const idx = rows.findIndex((r) => r.id === id && r.identifier === identifier);
          if (idx === -1) return { success: true, meta: { changes: 0 } };
          rows.splice(idx, 1);
          return { success: true, meta: { changes: 1 } };
        }
        if (sql.startsWith('DELETE FROM "verification" WHERE id = ?')) {
          const id = String(params[0]);
          const idx = rows.findIndex((r) => r.id === id);
          if (idx === -1) return { success: true, meta: { changes: 0 } };
          rows.splice(idx, 1);
          return { success: true, meta: { changes: 1 } };
        }
        if (sql.startsWith('UPDATE "verification" SET value = ?, updatedAt = ? WHERE id = ? AND identifier = ? AND value = ?')) {
          const [value, updatedAt, id, identifier, expectedValue] = params.map(String);
          const target = rows.find(
            (r) => r.id === id && r.identifier === identifier && r.value === expectedValue,
          );
          if (!target) return { success: true, meta: { changes: 0 } };
          target.value = value;
          target.updatedAt = updatedAt;
          return { success: true, meta: { changes: 1 } };
        }
        if (sql.startsWith('UPDATE "verification" SET value = ?, updatedAt = ?')) {
          const [value, updatedAt, id, identifier] = params.map(String);
          const target = rows.find((r) => r.id === id && r.identifier === identifier);
          if (!target) return { success: true, meta: { changes: 0 } };
          target.value = value;
          target.updatedAt = updatedAt;
          return { success: true, meta: { changes: 1 } };
        }
        if (sql.startsWith('INSERT INTO "verification"')) {
          rows.push({
            id: String(params[0]),
            identifier: String(params[1]),
            value: String(params[2]),
            expiresAt: String(params[3]),
            createdAt: String(params[4]),
            updatedAt: String(params[5]),
          });
          return { success: true, meta: { changes: 1 } };
        }
        throw new Error(`Unexpected SQL: ${sql}`);
      };
      return {
        run: execRun,
        async first<T>() {
          if (sql.startsWith('SELECT value, expiresAt FROM "verification" WHERE id = ?')) {
            const id = String(params[0]);
            const found = rows.find((r) => r.id === id);
            return found ? ({ value: found.value, expiresAt: found.expiresAt } as T) : null;
          }
          if (sql.includes('ON CONFLICT(id) DO UPDATE') && sql.includes('RETURNING')) {
            const [failKey, windowExpiresIso, nowIso] = params.map(String);
            const existing = rows.find((r) => r.id === failKey);
            if (!existing) {
              const inserted: StoredVerification = {
                id: failKey,
                identifier: failKey,
                value: '1',
                expiresAt: windowExpiresIso,
                createdAt: nowIso,
                updatedAt: nowIso,
              };
              rows.push(inserted);
              return { value: inserted.value, expiresAt: inserted.expiresAt } as T;
            }
            if (existing.expiresAt <= nowIso) {
              existing.value = '1';
              existing.expiresAt = windowExpiresIso;
              existing.updatedAt = nowIso;
            } else {
              existing.value = String(Number.parseInt(existing.value, 10) + 1);
              existing.updatedAt = nowIso;
            }
            return { value: existing.value, expiresAt: existing.expiresAt } as T;
          }
          if (
            sql.startsWith('SELECT id, value, expiresAt FROM "verification"') ||
            sql.startsWith('SELECT id, createdAt FROM "verification"')
          ) {
            const identifier = String(params[0]);
            const matching = rows
              .filter((r) => r.identifier === identifier)
              .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
            return matching[0] ? ({ ...matching[0] } as T) : null;
          }
          throw new Error(`Unexpected SQL: ${sql}`);
        },
      };
    },
  });

  return {
    prepare,
    async batch(stmts: Array<{ run: () => Promise<unknown> }>) {
      const results = [];
      for (const stmt of stmts) {
        results.push(await stmt.run());
      }
      return results;
    },
  };
}

function makeChallengeRequest(body: unknown): NextRequest {
  return new NextRequest('https://aff.mekongmind.com/api/auth/admin-challenge', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
}

function extractCookieToken(res: NextResponse): string | null {
  const raw = res.cookies?.get?.('admin_challenge_token') as string | { value?: string } | undefined;
  if (typeof raw === 'string' && raw.length > 0) return raw;
  if (raw && typeof raw === 'object' && typeof raw.value === 'string') return raw.value;
  const setCookieHeader = res.headers.get('set-cookie');
  if (!setCookieHeader) return null;
  const match = setCookieHeader.match(/admin_challenge_token=([^;]+)/);
  return match ? match[1] : null;
}

describe('POST /api/auth/admin-challenge', () => {
  let verificationRows: StoredVerification[];

  beforeEach(() => {
    vi.clearAllMocks();
    vi.unstubAllEnvs();
    vi.stubEnv('BETTER_AUTH_SECRET', TEST_SECRET);
    verificationRows = [];

    mocks.getCurrentUserFromHeaders.mockResolvedValue({
      id: 'admin-otp-1',
      email: 'founder@mekongmind.com',
      role: 'admin',
    });
    mocks.isUserAdmin.mockResolvedValue(true);
    mocks.createServerClient.mockReturnValue({
      from: () => ({
        select: () => ({
          eq: () => ({
            single: async () => ({ data: null, error: null }),
          }),
        }),
      }),
    });
    mocks.getD1.mockResolvedValue(createInMemoryVerificationD1(verificationRows));
    mocks.sendSeedEmail.mockResolvedValue({ success: true, messageId: 'msg-1' });
    mocks.notifyAdminOtpLockout.mockResolvedValue(undefined);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('rejects unauthenticated requests with 401 and non-admin requests with 403', async () => {
    mocks.getCurrentUserFromHeaders.mockResolvedValueOnce(null);
    const unauthRes = await POST(makeChallengeRequest({ action: 'send_otp' }));
    expect(unauthRes.status).toBe(401);

    mocks.isUserAdmin.mockResolvedValueOnce(false);
    const nonAdminRes = await POST(makeChallengeRequest({ action: 'send_otp' }));
    expect(nonAdminRes.status).toBe(403);
  });

  it('supports password verification (valid and invalid)', async () => {
    mocks.createServerClient.mockReturnValue({
      from: () => ({
        select: () => ({
          eq: () => ({
            eq: () => ({
              single: async () => ({ data: { password: 'hashed-password' }, error: null }),
            }),
          }),
        }),
      }),
    });

    mocks.verifyPassword.mockResolvedValueOnce(false);
    const badRes = await POST(makeChallengeRequest({ password: 'wrong' }));
    expect(badRes.status).toBe(401);
    expect(await badRes.json()).toMatchObject({ reason: 'wrong_password' });

    mocks.verifyPassword.mockResolvedValueOnce(true);
    const okRes = await POST(makeChallengeRequest({ password: 'correct' }));
    expect(okRes.status).toBe(200);
    const token = extractCookieToken(okRes);
    expect(token).toBeTruthy();
    const recent = await requireRecentAuth(
      new Request('https://aff.mekongmind.com/api/admin/geo-block', {
        headers: { cookie: `admin_challenge_token=${token}` },
      }),
      'admin-otp-1',
    );
    expect(recent).toEqual({ ok: true });
  });

  it('supports TOTP mfaCode verification (valid and invalid)', async () => {
    mocks.createServerClient.mockReturnValue({
      from: () => ({
        select: () => ({
          eq: () => ({
            single: async () => ({
              data: {
                totp_secret: 'JBSWY3DPEHPK3PXP',
                totp_secret_enc: null,
                totp_enabled: 1,
                is_encrypted: 0,
              },
              error: null,
            }),
          }),
        }),
      }),
    });

    mocks.verifyTotp.mockReturnValueOnce(false);
    const badRes = await POST(makeChallengeRequest({ mfaCode: '111111' }));
    expect(badRes.status).toBe(401);
    expect(await badRes.json()).toMatchObject({ reason: 'wrong_mfa' });

    mocks.verifyTotp.mockReturnValueOnce(true);
    const okRes = await POST(makeChallengeRequest({ mfaCode: '123456' }));
    expect(okRes.status).toBe(200);
    expect(extractCookieToken(okRes)).toBeTruthy();
  });

  it('issues an email OTP, stores only its HMAC hash, mints cookie on valid otpCode, and blocks replay', async () => {
    const sendRes = await POST(makeChallengeRequest({ action: 'send_otp' }));
    expect(sendRes.status).toBe(200);
    expect(await sendRes.json()).toEqual({
      ok: true,
      action: 'send_otp',
      expiresInSeconds: 300,
    });
    expect(mocks.sendSeedEmail).toHaveBeenCalledTimes(1);

    const sentSubject = String(mocks.sendSeedEmail.mock.calls[0]?.[0]?.subject ?? '');
    const otpMatch = sentSubject.match(/^(\d{6})\b/);
    expect(otpMatch).not.toBeNull();
    const otpCode = otpMatch![1];

    // Stored value must be hashed as `${hash}:0`, never plaintext OTP
    expect(verificationRows).toHaveLength(1);
    expect(verificationRows[0].value).not.toContain(otpCode);
    expect(verificationRows[0].value).toMatch(/^[0-9a-f]{64}:0$/);

    // Wrong OTP rejected and increments attempt counter without deleting OTP row yet
    const wrongOtp = otpCode === '000000' ? '999999' : '000000';
    const wrongRes = await POST(makeChallengeRequest({ otpCode: wrongOtp }));
    expect(wrongRes.status).toBe(401);
    expect(await wrongRes.json()).toMatchObject({ reason: 'wrong_otp' });
    const otpRowsAfterWrong = verificationRows.filter((r) => r.identifier.startsWith('admin-stepup:'));
    expect(otpRowsAfterWrong).toHaveLength(1);
    expect(otpRowsAfterWrong[0].value).toMatch(/^[0-9a-f]{64}:1$/);

    // Valid OTP mints admin_challenge_token cookie and consumes OTP row atomically
    const verifyRes = await POST(makeChallengeRequest({ otpCode }));
    expect(verifyRes.status).toBe(200);
    const token = extractCookieToken(verifyRes);
    expect(token).toBeTruthy();
    expect(verificationRows.filter((r) => r.identifier.startsWith('admin-stepup:'))).toHaveLength(0);

    const recent = await requireRecentAuth(
      new Request('https://aff.mekongmind.com/api/admin/geo-block', {
        headers: { cookie: `admin_challenge_token=${token}` },
      }),
      'admin-otp-1',
    );
    expect(recent).toEqual({ ok: true });

    // Replaying the same OTP fails
    const replayRes = await POST(makeChallengeRequest({ otpCode }));
    expect(replayRes.status).toBe(401);
    expect(await replayRes.json()).toMatchObject({ reason: 'no_otp_pending' });
  });

  it('rejects expired OTP and deletes the expired verification record', async () => {
    await POST(makeChallengeRequest({ action: 'send_otp' }));
    const sentSubject = String(mocks.sendSeedEmail.mock.calls[0]?.[0]?.subject ?? '');
    const otpCode = sentSubject.match(/^(\d{6})\b/)![1];

    // Expire the stored row
    verificationRows[0].expiresAt = new Date(Date.now() - 10_000).toISOString();

    const res = await POST(makeChallengeRequest({ otpCode }));
    expect(res.status).toBe(401);
    expect(await res.json()).toMatchObject({ reason: 'otp_expired' });
    expect(verificationRows).toHaveLength(0);
  });

  it('rolls back verification record and returns 503 when email delivery fails or throws', async () => {
    mocks.sendSeedEmail.mockResolvedValueOnce({ success: false, error: 'SMTP down' });
    const res = await POST(makeChallengeRequest({ action: 'send_otp' }));
    expect(res.status).toBe(503);
    expect(await res.json()).toMatchObject({ reason: 'otp_delivery_failed' });
    expect(verificationRows).toHaveLength(0);

    mocks.sendSeedEmail.mockRejectedValueOnce(new Error('Network timeout'));
    const throwRes = await POST(makeChallengeRequest({ action: 'send_otp' }));
    expect(throwRes.status).toBe(503);
    expect(await throwRes.json()).toMatchObject({ reason: 'otp_delivery_failed' });
    expect(verificationRows).toHaveLength(0);
  });

  it('enforces 60-second cooldown on send_otp and max 5 failed OTP attempts', async () => {
    const first = await POST(makeChallengeRequest({ action: 'send_otp' }));
    expect(first.status).toBe(200);

    const second = await POST(makeChallengeRequest({ action: 'send_otp' }));
    expect(second.status).toBe(429);
    expect(await second.json()).toMatchObject({ reason: 'otp_cooldown' });

    const sentSubject = String(mocks.sendSeedEmail.mock.calls[0]?.[0]?.subject ?? '');
    const otpCode = sentSubject.match(/^(\d{6})\b/)![1];
    const wrongOtp = otpCode === '000000' ? '999999' : '000000';

    for (let i = 1; i <= 4; i++) {
      const attempt = await POST(makeChallengeRequest({ otpCode: wrongOtp }));
      expect(attempt.status).toBe(401);
      expect(await attempt.json()).toMatchObject({ reason: 'wrong_otp' });
    }
    expect(verificationRows.filter((r) => r.identifier.startsWith('admin-stepup:'))).toHaveLength(1);

    // 5th invalid attempt invalidates and deletes the OTP row
    const fifth = await POST(makeChallengeRequest({ otpCode: wrongOtp }));
    expect(fifth.status).toBe(401);
    expect(await fifth.json()).toMatchObject({ reason: 'otp_max_attempts' });
    expect(verificationRows.filter((r) => r.identifier.startsWith('admin-stepup:'))).toHaveLength(0);
  });

  it('blocks MFA downgrade to email OTP when admin has TOTP enabled', async () => {
    mocks.createServerClient.mockReturnValue({
      from: () => ({
        select: () => ({
          eq: () => ({
            single: async () => ({ data: { totp_enabled: 1 }, error: null }),
          }),
        }),
      }),
    });

    const sendRes = await POST(makeChallengeRequest({ action: 'send_otp' }));
    expect(sendRes.status).toBe(403);
    expect(await sendRes.json()).toMatchObject({ reason: 'mfa_required' });
    expect(mocks.sendSeedEmail).not.toHaveBeenCalled();

    const verifyRes = await POST(makeChallengeRequest({ otpCode: '123456' }));
    expect(verifyRes.status).toBe(403);
    expect(await verifyRes.json()).toMatchObject({ reason: 'mfa_required' });
  });

  it('rejects mutually exclusive body fields and uses ADMIN_CHALLENGE_SECRET when set', async () => {
    const multiRes = await POST(makeChallengeRequest({ password: 'secret', otpCode: '123456' }));
    expect(multiRes.status).toBe(400);

    vi.stubEnv('ADMIN_CHALLENGE_SECRET', 'dedicated-admin-challenge-secret-32-bytes');
    await POST(makeChallengeRequest({ action: 'send_otp' }));
    const sentSubject = String(mocks.sendSeedEmail.mock.calls[0]?.[0]?.subject ?? '');
    const otpCode = sentSubject.match(/^(\d{6})\b/)![1];

    const verifyRes = await POST(makeChallengeRequest({ otpCode }));
    expect(verifyRes.status).toBe(200);
    const token = extractCookieToken(verifyRes);
    expect(token).toBeTruthy();

    const recent = await requireRecentAuth(
      new Request('https://aff.mekongmind.com/api/admin/geo-block', {
        headers: { cookie: `admin_challenge_token=${token}` },
      }),
      'admin-otp-1',
    );
    expect(recent).toEqual({ ok: true });
  });

  it('returns 400 no_email when admin has no email and 503 store_unavailable when D1 is missing', async () => {
    mocks.getCurrentUserFromHeaders.mockResolvedValueOnce({
      id: 'admin-no-email',
      email: '',
      role: 'admin',
    });
    const noEmailRes = await POST(makeChallengeRequest({ action: 'send_otp' }));
    expect(noEmailRes.status).toBe(400);
    expect(await noEmailRes.json()).toMatchObject({ reason: 'no_email' });

    mocks.getD1.mockResolvedValueOnce(null);
    const sendNoDb = await POST(makeChallengeRequest({ action: 'send_otp' }));
    expect(sendNoDb.status).toBe(503);
    expect(await sendNoDb.json()).toMatchObject({ reason: 'store_unavailable' });

    mocks.getD1.mockResolvedValueOnce(null);
    const verifyNoDb = await POST(makeChallengeRequest({ otpCode: '123456' }));
    expect(verifyNoDb.status).toBe(503);
    expect(await verifyNoDb.json()).toMatchObject({ reason: 'store_unavailable' });
  });

  it('falls back to sequential delete+insert when D1 binding has no batch method', async () => {
    const d1WithBatch = createInMemoryVerificationD1(verificationRows);
    mocks.getD1.mockResolvedValueOnce({ prepare: d1WithBatch.prepare });

    const res = await POST(makeChallengeRequest({ action: 'send_otp' }));
    expect(res.status).toBe(200);
    expect(verificationRows).toHaveLength(1);
  });

  it('caps concurrent OTP guesses at <= 5 constantTimeEqual comparisons via reserve-before-verify CAS', async () => {
    expect((await POST(makeChallengeRequest({ action: 'send_otp' }))).status).toBe(200);
    const otpCode = String(mocks.sendSeedEmail.mock.calls[0]?.[0]?.subject ?? '').match(/^(\d{6})\b/)![1];
    const wrongOtp = otpCode === '000000' ? '999999' : '000000';
    const compareSpy = vi.spyOn(otpCrypto, 'constantTimeEqual');

    const responses = await Promise.all(
      Array.from({ length: 20 }, () => POST(makeChallengeRequest({ otpCode: wrongOtp }))),
    );
    expect(compareSpy.mock.calls.length).toBeGreaterThanOrEqual(1);
    expect(compareSpy.mock.calls.length).toBeLessThanOrEqual(5);
    const bodies = await Promise.all(responses.map((r) => r.json() as Promise<{ reason?: string }>));
    expect(responses.every((r) => r.status === 401 || r.status === 429)).toBe(true);
    expect(bodies.some((b) => b.reason === 'otp_concurrent_attempt')).toBe(true);
    compareSpy.mockRestore();
  });

  it('enforces cross-resend hourly lockout after 10 failures, alerts once, and recovers after 1 hour', async () => {
    let nowMs = Date.parse('2026-12-16T12:00:00.000Z');
    const dateSpy = vi.spyOn(Date, 'now').mockImplementation(() => nowMs);
    try {
      expect((await POST(makeChallengeRequest({ action: 'send_otp' }))).status).toBe(200);
      const otp1 = String(mocks.sendSeedEmail.mock.calls[0]?.[0]?.subject ?? '').match(/^(\d{6})\b/)![1];
      const wrong1 = otp1 === '000000' ? '999999' : '000000';
      for (let i = 1; i <= 5; i++) {
        const res = await POST(makeChallengeRequest({ otpCode: wrong1 }));
        expect(res.status).toBe(401);
        expect(await res.json()).toMatchObject({ reason: i < 5 ? 'wrong_otp' : 'otp_max_attempts' });
      }
      expect(mocks.notifyAdminOtpLockout).not.toHaveBeenCalled();

      nowMs += 65_000;
      expect((await POST(makeChallengeRequest({ action: 'send_otp' }))).status).toBe(200);
      const otp2 = String(mocks.sendSeedEmail.mock.calls[1]?.[0]?.subject ?? '').match(/^(\d{6})\b/)![1];
      const wrong2 = otp2 === '111111' ? '888888' : '111111';
      for (let i = 6; i <= 9; i++) {
        expect((await POST(makeChallengeRequest({ otpCode: wrong2 }))).status).toBe(401);
      }

      const tenth = await POST(makeChallengeRequest({ otpCode: wrong2 }));
      expect(tenth.status).toBe(429);
      expect(tenth.headers.get('Retry-After')).toBeTruthy();
      expect(await tenth.json()).toMatchObject({ reason: 'otp_hourly_lockout' });
      expect(mocks.notifyAdminOtpLockout).toHaveBeenCalledTimes(1);
      expect(mocks.notifyAdminOtpLockout).toHaveBeenCalledWith(
        expect.objectContaining({ userId: 'admin-otp-1', maskedEmail: 'fo***@mekongmind.com', failedAttempts: 10 }),
      );

      nowMs += 65_000;
      const blockedSend = await POST(makeChallengeRequest({ action: 'send_otp' }));
      const blockedVerify = await POST(makeChallengeRequest({ otpCode: otp2 }));
      expect(blockedSend.status).toBe(429);
      expect(blockedVerify.status).toBe(429);
      expect(mocks.sendSeedEmail).toHaveBeenCalledTimes(2);
      expect(mocks.notifyAdminOtpLockout).toHaveBeenCalledTimes(1);

      // Lockout clears automatically once the 1-hour window expires
      nowMs += OTP_HOURLY_WINDOW_MS + 1000;
      const recoveredSend = await POST(makeChallengeRequest({ action: 'send_otp' }));
      expect(recoveredSend.status).toBe(200);
    } finally {
      dateSpy.mockRestore();
    }
  });
});
