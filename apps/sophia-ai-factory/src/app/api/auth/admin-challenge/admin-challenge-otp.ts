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
import { getCloudflareContext } from '@opennextjs/cloudflare';
import { createServerClient, getD1 } from '@/seed/db/client';
import { sendSeedEmail } from '@/seed/email/email-sender';
import { notifyAdminOtpLockout } from '@/tree/telegram/telegram-admin-notifier';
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

export const OTP_HOURLY_MAX_FAILURES = 10;
export const OTP_HOURLY_WINDOW_MS = 60 * 60 * 1000;
const OTP_FAIL_KEY_PREFIX = 'admin-stepup-fail:';
const OTP_CAS_MAX_TRIES = 3;

type D1Binding = NonNullable<Awaited<ReturnType<typeof getD1>>>;

interface VerificationRow {
  id: string;
  value: string;
  expiresAt: string;
  createdAt?: string;
}

interface FailureCounterRow {
  value: string;
  expiresAt: string;
}

const jsonErr = (error: string, reason: string, status: number, headers?: HeadersInit) =>
  NextResponse.json({ error, reason }, { status, headers });

function maskEmail(email?: string | null): string | undefined {
  if (!email) return undefined;
  const at = email.indexOf('@');
  if (at <= 0) return undefined;
  const local = email.slice(0, at);
  const domain = email.slice(at + 1);
  if (!domain) return undefined;
  const prefix = local.length <= 2 ? local[0] : local.slice(0, 2);
  return `${prefix}***@${domain}`;
}

function buildHourlyLockoutResponse(lockedUntilIso: string, nowMs: number): NextResponse {
  const lockedUntilMs = Date.parse(lockedUntilIso);
  const retryAfterSeconds = Number.isFinite(lockedUntilMs)
    ? Math.max(1, Math.ceil((lockedUntilMs - nowMs) / 1000))
    : Math.ceil(OTP_HOURLY_WINDOW_MS / 1000);
  return NextResponse.json(
    {
      error: 'Too many failed OTP attempts. Please try again later.',
      reason: 'otp_hourly_lockout',
      retryAfterSeconds,
    },
    { status: 429, headers: { 'Retry-After': String(retryAfterSeconds) } },
  );
}

/**
 * Read-only check against the per-user hourly failure counter stored in the
 * existing `verification` table. Blocks both issuing and verifying OTPs once
 * the hourly threshold is reached.
 */
async function checkHourlyOtpLockout(
  d1: D1Binding,
  userId: string,
  nowMs: number,
): Promise<NextResponse | null> {
  const failKey = `${OTP_FAIL_KEY_PREFIX}${userId}`;
  const nowIso = new Date(nowMs).toISOString();
  const row = await d1
    .prepare('SELECT value, expiresAt FROM "verification" WHERE id = ?')
    .bind(failKey)
    .first<FailureCounterRow>();

  if (row && row.expiresAt > nowIso && Number(row.value) >= OTP_HOURLY_MAX_FAILURES) {
    return buildHourlyLockoutResponse(row.expiresAt, nowMs);
  }
  return null;
}

async function scheduleLockoutAlert(work: Promise<unknown>): Promise<void> {
  const safeWork = work.catch(() => {});
  try {
    const { ctx } = await getCloudflareContext({ async: true });
    if (ctx && typeof ctx.waitUntil === 'function') {
      ctx.waitUntil(safeWork);
    }
  } catch {
    // No Cloudflare execution context outside workerd; alert already dispatched best-effort.
  }
}

async function recordHourlyOtpFailure(
  d1: D1Binding,
  userId: string,
  email: string | null | undefined,
  nowMs: number,
): Promise<{ count: number; lockedUntilIso: string }> {
  const failKey = `${OTP_FAIL_KEY_PREFIX}${userId}`;
  const nowIso = new Date(nowMs).toISOString();
  const windowExpiresIso = new Date(nowMs + OTP_HOURLY_WINDOW_MS).toISOString();

  const row = await d1
    .prepare(
      'INSERT INTO "verification" (id, identifier, value, expiresAt, createdAt, updatedAt) ' +
        "VALUES (?1, ?1, '1', ?2, ?3, ?3) " +
        'ON CONFLICT(id) DO UPDATE SET ' +
        "value = CASE WHEN expiresAt <= excluded.createdAt THEN '1' ELSE CAST(CAST(value AS INTEGER) + 1 AS TEXT) END, " +
        'expiresAt = CASE WHEN expiresAt <= excluded.createdAt THEN excluded.expiresAt ELSE expiresAt END, ' +
        'updatedAt = excluded.updatedAt ' +
        'RETURNING value, expiresAt',
    )
    .bind(failKey, windowExpiresIso, nowIso)
    .first<FailureCounterRow>();

  const count = Number(row?.value ?? 0);
  const lockedUntilIso = row?.expiresAt ?? windowExpiresIso;

  if (count === OTP_HOURLY_MAX_FAILURES) {
    try {
      await scheduleLockoutAlert(
        notifyAdminOtpLockout({
          userId,
          maskedEmail: maskEmail(email),
          failedAttempts: count,
          lockedUntilIso,
        }),
      );
    } catch {
      // Alert delivery failures must never block or surface in auth responses.
    }
  }

  return { count, lockedUntilIso };
}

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

  const nowMs = Date.now();
  const lockout = await checkHourlyOtpLockout(d1, userId, nowMs);
  if (lockout) return lockout;

  const identifier = `${OTP_IDENTIFIER_PREFIX}${userId}`;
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

type SlotReservation =
  | { ok: true; rowId: string; storedHash: string; nextAttempts: number }
  | { ok: false; response: NextResponse };

/**
 * Reserve an attempt slot via CAS before comparing hashes so concurrent
 * requests cannot bypass the per-OTP attempt cap.
 */
async function reserveOtpAttemptSlot(
  d1: D1Binding,
  identifier: string,
): Promise<SlotReservation> {
  for (let casTry = 0; casTry < OTP_CAS_MAX_TRIES; casTry++) {
    const row = await d1
      .prepare('SELECT id, value, expiresAt FROM "verification" WHERE identifier = ? ORDER BY createdAt DESC LIMIT 1')
      .bind(identifier)
      .first<VerificationRow>();

    if (!row) return { ok: false, response: jsonErr('No active OTP challenge found', 'no_otp_pending', 401) };

    const checkNowMs = Date.now();
    const expiresAtMs = Date.parse(row.expiresAt);
    if (!Number.isFinite(expiresAtMs) || expiresAtMs <= checkNowMs) {
      await d1.prepare('DELETE FROM "verification" WHERE id = ?').bind(row.id).run();
      return { ok: false, response: jsonErr('OTP code expired', 'otp_expired', 401) };
    }

    const { hash: storedHash, attempts } = parseStoredOtpValue(row.value);
    if (attempts >= OTP_MAX_ATTEMPTS) {
      await d1.prepare('DELETE FROM "verification" WHERE id = ? AND identifier = ?').bind(row.id, identifier).run();
      return { ok: false, response: jsonErr('Too many invalid OTP attempts. Request a new code.', 'otp_max_attempts', 401) };
    }

    const nextAttempts = attempts + 1;
    const casRes = await d1
      .prepare('UPDATE "verification" SET value = ?, updatedAt = ? WHERE id = ? AND identifier = ? AND value = ?')
      .bind(`${storedHash}:${nextAttempts}`, new Date(checkNowMs).toISOString(), row.id, identifier, row.value)
      .run();

    if ((casRes?.meta?.changes ?? 0) === 1) {
      return { ok: true, rowId: row.id, storedHash, nextAttempts };
    }
  }

  return {
    ok: false,
    response: jsonErr('Concurrent OTP verification in progress. Please retry.', 'otp_concurrent_attempt', 429),
  };
}

export async function verifyAdminOtpChallenge(
  userId: string,
  otpCode: string,
  secret: string,
  email?: string | null,
): Promise<NextResponse | null> {
  const mfaGuard = await checkMfaDowngradeGuard(userId);
  if (mfaGuard) return mfaGuard;

  const d1 = await getD1();
  if (!d1) return jsonErr('Verification store unavailable', 'store_unavailable', 503);

  const lockout = await checkHourlyOtpLockout(d1, userId, Date.now());
  if (lockout) return lockout;

  const identifier = `${OTP_IDENTIFIER_PREFIX}${userId}`;
  const slot = await reserveOtpAttemptSlot(d1, identifier);
  if (!slot.ok) return slot.response;

  const expectedHash = await hashAdminOtp(userId, otpCode, secret);
  if (!constantTimeEqual(slot.storedHash, expectedHash)) {
    const maxedOut = slot.nextAttempts >= OTP_MAX_ATTEMPTS;
    if (maxedOut) {
      await d1.prepare('DELETE FROM "verification" WHERE id = ? AND identifier = ?').bind(slot.rowId, identifier).run();
    }

    const failNowMs = Date.now();
    const { count, lockedUntilIso } = await recordHourlyOtpFailure(d1, userId, email, failNowMs);
    if (count >= OTP_HOURLY_MAX_FAILURES) {
      return buildHourlyLockoutResponse(lockedUntilIso, failNowMs);
    }

    return maxedOut
      ? jsonErr('Too many invalid OTP attempts. Request a new code.', 'otp_max_attempts', 401)
      : jsonErr('OTP code incorrect', 'wrong_otp', 401);
  }

  const consume = await d1
    .prepare('DELETE FROM "verification" WHERE id = ? AND identifier = ?')
    .bind(slot.rowId, identifier)
    .run();
  if ((consume?.meta?.changes ?? 0) !== 1) {
    return jsonErr('OTP code already used', 'otp_already_used', 401);
  }

  return null;
}
