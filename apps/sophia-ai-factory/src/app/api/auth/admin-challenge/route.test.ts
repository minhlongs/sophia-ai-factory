import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { NextRequest, NextResponse } from 'next/server';
import { requireRecentAuth } from '@/seed/auth/require-admin';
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

const TEST_SECRET = 'admin-challenge-route-test-secret-32-bytes';

function createInMemoryVerificationD1(rows: StoredVerification[]) {
  return {
    prepare(sql: string) {
      return {
        bind(...params: unknown[]) {
          return {
            async run() {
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
            },
            async first<T>() {
              if (sql.startsWith('SELECT id, value, expiresAt FROM "verification"')) {
                const identifier = String(params[0]);
                const matching = rows
                  .filter((r) => r.identifier === identifier)
                  .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
                return (matching[0] as T | undefined) ?? null;
              }
              throw new Error(`Unexpected SQL: ${sql}`);
            },
          };
        },
      };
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
    mocks.getD1.mockResolvedValue(createInMemoryVerificationD1(verificationRows));
    mocks.sendSeedEmail.mockResolvedValue({ success: true, messageId: 'msg-1' });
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

    // Stored value must be hashed, never plaintext OTP
    expect(verificationRows).toHaveLength(1);
    expect(verificationRows[0].value).not.toContain(otpCode);
    expect(verificationRows[0].value).toMatch(/^[0-9a-f]{64}$/);

    // Wrong OTP rejected without consuming the challenge
    const wrongOtp = otpCode === '000000' ? '999999' : '000000';
    const wrongRes = await POST(makeChallengeRequest({ otpCode: wrongOtp }));
    expect(wrongRes.status).toBe(401);
    expect(await wrongRes.json()).toMatchObject({ reason: 'wrong_otp' });
    expect(verificationRows).toHaveLength(1);

    // Valid OTP mints admin_challenge_token cookie and consumes row atomically
    const verifyRes = await POST(makeChallengeRequest({ otpCode }));
    expect(verifyRes.status).toBe(200);
    const token = extractCookieToken(verifyRes);
    expect(token).toBeTruthy();
    expect(verificationRows).toHaveLength(0);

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

  it('rolls back verification record and returns 503 when email delivery fails', async () => {
    mocks.sendSeedEmail.mockResolvedValueOnce({ success: false, error: 'SMTP down' });
    const res = await POST(makeChallengeRequest({ action: 'send_otp' }));
    expect(res.status).toBe(503);
    expect(await res.json()).toMatchObject({ reason: 'otp_delivery_failed' });
    expect(verificationRows).toHaveLength(0);
  });
});
