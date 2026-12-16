/**
 * Email OTP step-up challenge helpers for POST /api/auth/admin-challenge.
 *
 * Allows OTP-authenticated admins (without TOTP MFA) to complete ASVS V3.5.1
 * recent-auth step-up via a single-use 6-digit email OTP stored hashed as
 * `${hash}:${attempts}` in Better Auth's `verification` table.
 *
 * @module app/api/auth/admin-challenge/admin-challenge-otp
 */

import { NextResponse } from 'next/server';
import { createServerClient, getD1 } from '@/seed/db/client';
import { sendSeedEmail } from '@/seed/email/email-sender';
import {
  OTP_COOLDOWN_MS,
  OTP_IDENTIFIER_PREFIX,
  OTP_MAX_ATTEMPTS,
  OTP_TTL_SECONDS,
  buildAdminStepUpOtpHtml,
  constantTimeEqual,
  generateSixDigitOtp,
  hashAdminOtp,
  parseStoredOtpValue,
} from './admin-challenge-otp-crypto';

export { OTP_COOLDOWN_MS, OTP_IDENTIFIER_PREFIX, OTP_MAX_ATTEMPTS, OTP_TTL_SECONDS };

interface VerificationRow {
  id: string;
  value: string;
  expiresAt: string;
  createdAt?: string;
}

const jsonErr = (error: string, reason: string, status: number, headers?: HeadersInit) =>
  NextResponse.json({ error, reason }, { status, headers });

async function checkMfaDowngradeGuard(userId: string): Promise<NextResponse | null> {
  const db = createServerClient();
  const { data } = await db
    .from('mfa_secrets')
    .select('totp_enabled')
    .eq('user_id', userId)
    .single();
  if ((data as { totp_enabled: number } | null)?.totp_enabled === 1) {
    return jsonErr('TOTP MFA verification is required for this admin account', 'mfa_required', 403);
  }
  return null;
}

export async function issueAdminOtpChallenge(
  userId: string,
  email: string | null | undefined,
  secret: string,
): Promise<NextResponse> {
  if (!email) return jsonErr('Admin account has no email address', 'no_email', 400);
  const mfaGuard = await checkMfaDowngradeGuard(userId);
  if (mfaGuard) return mfaGuard;

  const d1 = await getD1();
  if (!d1) return jsonErr('Verification store unavailable', 'store_unavailable', 503);

  const identifier = `${OTP_IDENTIFIER_PREFIX}${userId}`;
  const nowMs = Date.now();
  const existing = await d1
    .prepare('SELECT id, createdAt FROM "verification" WHERE identifier = ? ORDER BY createdAt DESC LIMIT 1')
    .bind(identifier)
    .first<Pick<VerificationRow, 'id' | 'createdAt'>>();

  if (existing?.createdAt) {
    const elapsedMs = nowMs - Date.parse(existing.createdAt);
    if (Number.isFinite(elapsedMs) && elapsedMs >= 0 && elapsedMs < OTP_COOLDOWN_MS) {
      const retryAfterSeconds = Math.ceil((OTP_COOLDOWN_MS - elapsedMs) / 1000);
      return NextResponse.json(
        { error: 'Please wait before requesting another code', reason: 'otp_cooldown', retryAfterSeconds },
        { status: 429, headers: { 'Retry-After': String(retryAfterSeconds) } },
      );
    }
  }

  const otp = generateSixDigitOtp();
  const storedValue = `${await hashAdminOtp(userId, otp, secret)}:0`;
  const id = crypto.randomUUID();
  const nowIso = new Date(nowMs).toISOString();
  const expiresAt = new Date(nowMs + OTP_TTL_SECONDS * 1000).toISOString();

  const deleteStmt = d1.prepare('DELETE FROM "verification" WHERE identifier = ?').bind(identifier);
  const insertStmt = d1
    .prepare('INSERT INTO "verification" (id, identifier, value, expiresAt, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?)')
    .bind(id, identifier, storedValue, expiresAt, nowIso, nowIso);

  if (typeof d1.batch === 'function') {
    await d1.batch([deleteStmt, insertStmt]);
  } else {
    await deleteStmt.run();
    await insertStmt.run();
  }

  let delivered = false;
  try {
    const emailResult = await sendSeedEmail({
      to: email,
      subject: `${otp} is your Sophia AI admin security code · Mã bảo mật quản trị Sophia AI`,
      html: buildAdminStepUpOtpHtml(otp),
    });
    delivered = emailResult.success === true;
  } catch {
    delivered = false;
  }

  if (!delivered) {
    await d1.prepare('DELETE FROM "verification" WHERE id = ?').bind(id).run();
    return jsonErr('Email delivery unavailable', 'otp_delivery_failed', 503);
  }

  return NextResponse.json(
    { ok: true, action: 'send_otp', expiresInSeconds: OTP_TTL_SECONDS },
    { status: 200 },
  );
}

export async function verifyAdminOtpChallenge(
  userId: string,
  otpCode: string,
  secret: string,
): Promise<NextResponse | null> {
  const mfaGuard = await checkMfaDowngradeGuard(userId);
  if (mfaGuard) return mfaGuard;

  const d1 = await getD1();
  if (!d1) return jsonErr('Verification store unavailable', 'store_unavailable', 503);

  const identifier = `${OTP_IDENTIFIER_PREFIX}${userId}`;
  const row = await d1
    .prepare('SELECT id, value, expiresAt FROM "verification" WHERE identifier = ? ORDER BY createdAt DESC LIMIT 1')
    .bind(identifier)
    .first<VerificationRow>();

  if (!row) return jsonErr('No active OTP challenge found', 'no_otp_pending', 401);

  const expiresAtMs = Date.parse(row.expiresAt);
  if (!Number.isFinite(expiresAtMs) || expiresAtMs <= Date.now()) {
    await d1.prepare('DELETE FROM "verification" WHERE id = ?').bind(row.id).run();
    return jsonErr('OTP code expired', 'otp_expired', 401);
  }

  const { hash: storedHash, attempts } = parseStoredOtpValue(row.value);
  const expectedHash = await hashAdminOtp(userId, otpCode, secret);
  if (!constantTimeEqual(storedHash, expectedHash)) {
    const nextAttempts = attempts + 1;
    if (nextAttempts >= OTP_MAX_ATTEMPTS) {
      await d1.prepare('DELETE FROM "verification" WHERE id = ? AND identifier = ?').bind(row.id, identifier).run();
      return jsonErr('Too many invalid OTP attempts. Request a new code.', 'otp_max_attempts', 401);
    }
    await d1
      .prepare('UPDATE "verification" SET value = ?, updatedAt = ? WHERE id = ? AND identifier = ?')
      .bind(`${storedHash}:${nextAttempts}`, new Date().toISOString(), row.id, identifier)
      .run();
    return jsonErr('OTP code incorrect', 'wrong_otp', 401);
  }

  const consume = await d1
    .prepare('DELETE FROM "verification" WHERE id = ? AND identifier = ?')
    .bind(row.id, identifier)
    .run();
  if ((consume?.meta?.changes ?? 0) !== 1) {
    return jsonErr('OTP code already used', 'otp_already_used', 401);
  }

  return null;
}
