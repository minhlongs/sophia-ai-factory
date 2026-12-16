/**
 * Email OTP step-up challenge helpers for POST /api/auth/admin-challenge.
 *
 * Allows OTP-authenticated admins (who have no password credential and may not
 * have TOTP MFA enabled) to complete ASVS V3.5.1 recent-auth step-up using a
 * single-use 6-digit email OTP stored hashed in Better Auth's `verification` table.
 *
 * @module app/api/auth/admin-challenge/admin-challenge-otp
 */

import { NextResponse } from 'next/server';
import { getD1 } from '@/seed/db/client';
import { sendSeedEmail } from '@/seed/email/email-sender';
import { escapeHtml } from '@/seed/security/input-sanitization-utilities';

export const OTP_TTL_SECONDS = 5 * 60; // 5 minutes
export const OTP_IDENTIFIER_PREFIX = 'admin-stepup:';

interface VerificationRow {
  id: string;
  value: string;
  expiresAt: string;
}

/** Generate a cryptographically unbiased 6-digit numeric OTP. */
export function generateSixDigitOtp(): string {
  const maxUnbiased = Math.floor(0x1_0000_0000 / 1_000_000) * 1_000_000;
  const buf = new Uint32Array(1);
  let value = 0;
  do {
    crypto.getRandomValues(buf);
    value = buf[0];
  } while (value >= maxUnbiased);
  return String(value % 1_000_000).padStart(6, '0');
}

/** Compute HMAC-SHA-256 hex digest binding OTP to userId + server secret. */
export async function hashAdminOtp(
  userId: string,
  otp: string,
  secret: string,
): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const data = new TextEncoder().encode(`${OTP_IDENTIFIER_PREFIX}${userId}:${otp}`);
  const sig = await crypto.subtle.sign('HMAC', key, data);
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

/** Constant-time string comparison for fixed-length hex digests. */
export function constantTimeEqual(a: string, b: string): boolean {
  const enc = new TextEncoder();
  const bytesA = enc.encode(a);
  const bytesB = enc.encode(b);
  if (bytesA.length !== bytesB.length) {
    return false;
  }
  let diff = 0;
  for (let i = 0; i < bytesA.length; i++) {
    diff |= bytesA[i] ^ bytesB[i];
  }
  return diff === 0;
}

function buildAdminStepUpOtpHtml(otp: string): string {
  const safeOtp = escapeHtml(otp.trim());
  return `<!DOCTYPE html><html><head><meta charset="utf-8"></head>
<body style="font-family:-apple-system,sans-serif;line-height:1.6;max-width:600px;margin:0 auto;padding:24px;">
  <h2 style="color:#4338CA;margin-bottom:8px;">Sophia AI Factory — Admin Security Code</h2>
  <p>Use the 6-digit verification code below to confirm your admin action. This code is single-use and expires in <strong>5 minutes</strong>.</p>
  <div style="background:#F5F3FF;border:1px solid #DDD6FE;border-radius:12px;padding:18px 24px;text-align:center;margin:20px 0;">
    <span style="font-family:monospace;font-size:32px;font-weight:700;letter-spacing:8px;color:#312E81;">${safeOtp}</span>
  </div>
  <p style="font-size:13px;color:#666;">If you did not request this admin verification code, please secure your account immediately.</p>
  <hr style="border:none;border-top:1px solid #eee;margin:20px 0;" />
  <h3 style="color:#4338CA;margin-bottom:8px;">Mã xác thực quản trị 6 số — Sophia AI</h3>
  <p>Sử dụng mã 6 chữ số bên trên để xác nhận thao tác quản trị. Mã chỉ dùng một lần và có hiệu lực trong <strong>5 phút</strong>.</p>
  <p style="font-size:13px;color:#666;">Nếu bạn không yêu cầu mã xác thực này, vui lòng kiểm tra bảo mật tài khoản ngay.</p>
</body></html>`;
}

/**
 * Generate, store (HMAC-hashed), and email a single-use 6-digit OTP for admin step-up.
 */
export async function issueAdminOtpChallenge(
  userId: string,
  email: string | null | undefined,
  secret: string,
): Promise<NextResponse> {
  if (!email) {
    return NextResponse.json(
      { error: 'Admin account has no email address', reason: 'no_email' },
      { status: 400 },
    );
  }

  const d1 = await getD1();
  if (!d1) {
    return NextResponse.json(
      { error: 'Verification store unavailable', reason: 'store_unavailable' },
      { status: 503 },
    );
  }

  const otp = generateSixDigitOtp();
  const otpHash = await hashAdminOtp(userId, otp, secret);
  const identifier = `${OTP_IDENTIFIER_PREFIX}${userId}`;
  const id = crypto.randomUUID();
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const expiresAt = new Date(nowMs + OTP_TTL_SECONDS * 1000).toISOString();

  await d1
    .prepare('DELETE FROM "verification" WHERE identifier = ?')
    .bind(identifier)
    .run();

  await d1
    .prepare(
      'INSERT INTO "verification" (id, identifier, value, expiresAt, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?)',
    )
    .bind(id, identifier, otpHash, expiresAt, nowIso, nowIso)
    .run();

  const emailResult = await sendSeedEmail({
    to: email,
    subject: `${otp} is your Sophia AI admin security code · Mã bảo mật quản trị Sophia AI`,
    html: buildAdminStepUpOtpHtml(otp),
  });

  if (!emailResult.success) {
    await d1.prepare('DELETE FROM "verification" WHERE id = ?').bind(id).run();
    return NextResponse.json(
      { error: 'Email delivery unavailable', reason: 'otp_delivery_failed' },
      { status: 503 },
    );
  }

  return NextResponse.json(
    { ok: true, action: 'send_otp', expiresInSeconds: OTP_TTL_SECONDS },
    { status: 200 },
  );
}

/**
 * Verify and atomically consume a single-use 6-digit admin step-up email OTP.
 * Returns null on success, or an error NextResponse on failure.
 */
export async function verifyAdminOtpChallenge(
  userId: string,
  otpCode: string,
  secret: string,
): Promise<NextResponse | null> {
  const d1 = await getD1();
  if (!d1) {
    return NextResponse.json(
      { error: 'Verification store unavailable', reason: 'store_unavailable' },
      { status: 503 },
    );
  }

  const identifier = `${OTP_IDENTIFIER_PREFIX}${userId}`;
  const row = await d1
    .prepare(
      'SELECT id, value, expiresAt FROM "verification" WHERE identifier = ? ORDER BY createdAt DESC LIMIT 1',
    )
    .bind(identifier)
    .first<VerificationRow>();

  if (!row) {
    return NextResponse.json(
      { error: 'No active OTP challenge found', reason: 'no_otp_pending' },
      { status: 401 },
    );
  }

  const expiresAtMs = Date.parse(row.expiresAt);
  if (!Number.isFinite(expiresAtMs) || expiresAtMs <= Date.now()) {
    await d1.prepare('DELETE FROM "verification" WHERE id = ?').bind(row.id).run();
    return NextResponse.json(
      { error: 'OTP code expired', reason: 'otp_expired' },
      { status: 401 },
    );
  }

  const expectedHash = await hashAdminOtp(userId, otpCode, secret);
  if (!constantTimeEqual(row.value, expectedHash)) {
    return NextResponse.json(
      { error: 'OTP code incorrect', reason: 'wrong_otp' },
      { status: 401 },
    );
  }

  const consumeResult = await d1
    .prepare('DELETE FROM "verification" WHERE id = ? AND identifier = ?')
    .bind(row.id, identifier)
    .run();

  const changes = consumeResult?.meta?.changes ?? 0;
  if (changes !== 1) {
    return NextResponse.json(
      { error: 'OTP code already used', reason: 'otp_already_used' },
      { status: 401 },
    );
  }

  return null;
}
