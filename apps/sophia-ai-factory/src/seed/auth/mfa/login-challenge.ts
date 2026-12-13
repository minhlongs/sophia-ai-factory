/**
 * MFA Login Challenge helpers.
 *
 * After a successful password login, if the user has TOTP enabled:
 *   1. Call markSessionMfaPending() to record the session as unverified.
 *   2. Middleware checks isSessionMfaPending() on every protected request.
 *   3. On successful TOTP, call clearSessionMfaPending() to lift the gate.
 *
 * TTL: 10 minutes — if user doesn't complete MFA in that window the session
 * row expires and middleware will redirect to /auth/mfa-challenge again.
 */

import { createServerClient } from '@/seed/db/client';
import { toError } from '@/seed/utils/to-error';
import { logger } from '@/seed/utils/logger-utility';

const MFA_PENDING_TTL_SECONDS = 10 * 60; // 10 minutes

/** Shape of a row from mfa_secrets (only columns we care about here). */
interface MfaSecretsRow {
  totp_enabled: number;
}

/** Shape of a row from Better Auth user table (Migration 0480). */
interface UserTwoFactorRow {
  twoFactorEnabled?: number | boolean | null;
}

/** Shape of a row from mfa_pending_sessions. */
interface MfaPendingRow {
  session_id: string;
  expires_at: number;
}

/**
 * Returns whether the authenticated user has TOTP MFA enabled.
 * Checks Better Auth 2027 "user".twoFactorEnabled and legacy mfa_secrets.
 */
export async function requireMfaIfEnabled(
  userId: string,
): Promise<{ required: boolean }> {
  const db = createServerClient();

  try {
    const userResult = await db
      .from('user')
      .select('twoFactorEnabled')
      .eq('id', userId)
      .single();
    const userRow = userResult?.data as UserTwoFactorRow | null;
    if (userRow?.twoFactorEnabled === 1 || userRow?.twoFactorEnabled === true) {
      return { required: true };
    }
  } catch {
    // Fallback to mfa_secrets if user table query fails
  }

  const result = await db
    .from('mfa_secrets')
    .select('totp_enabled')
    .eq('user_id', userId)
    .single();

  const row = result.data as MfaSecretsRow | null;
  return { required: row?.totp_enabled === 1 };
}

/**
 * Marks the given session as MFA-pending with a 10-minute TTL.
 * Idempotent — safe to call multiple times (uses INSERT OR REPLACE).
 */
export async function markSessionMfaPending(sessionId: string): Promise<void> {
  const db = createServerClient();
  const now = Math.floor(Date.now() / 1000);
  const expiresAt = now + MFA_PENDING_TTL_SECONDS;

  // D1Client upsert: delete existing then insert
  await db.from('mfa_pending_sessions').delete().eq('session_id', sessionId);
  await db.from('mfa_pending_sessions').insert({
    session_id: sessionId,
    expires_at: expiresAt,
    created_at: now,
  });
}

/**
 * Clears MFA-pending status after successful TOTP verification.
 */
export async function clearSessionMfaPending(sessionId: string): Promise<void> {
  const db = createServerClient();
  await db.from('mfa_pending_sessions').delete().eq('session_id', sessionId);
}

/**
 * Returns true when session has a live (non-expired) MFA-pending record.
 * Middleware calls this on every protected request.
 */
export async function isSessionMfaPending(sessionId: string): Promise<boolean> {
 const db = createServerClient();
 const now = Math.floor(Date.now() / 1000);

 try {
  const result = await db
   .from('mfa_pending_sessions')
   .select('session_id, expires_at')
   .eq('session_id', sessionId)
   .single();

  const row = result.data as MfaPendingRow | null;
  if (!row) return false;

  // H1 fix (2026-07-01): Expired pending records mean MFA was required but
  // never completed. Fail-closed: enforce MFA by returning true, and delete
  // the session so the user is forced to re-authenticate. Previous behavior
  // (return false on expired) allowed MFA bypass by waiting 10 minutes.
  if (row.expires_at > now) return true; // Active MFA pending

  // MFA pending expired — user never completed MFA. Revoke underlying Better Auth
  // session FIRST, and only delete the pending record once revocation succeeds so
  // a subsequent request with the same cookie cannot bypass MFA.
  logger.warn('[MFA] MFA pending expired without verification — revoking session', { sessionId });
  try {
    const revokeResult = await db.from('session').delete().eq('id', sessionId);
    if (
      revokeResult &&
      typeof revokeResult === 'object' &&
      'error' in revokeResult &&
      revokeResult.error
    ) {
      logger.error(
        '[MFA] Failed to revoke expired session; retaining mfa_pending_sessions row',
        toError(revokeResult.error),
      );
      return true;
    }
    try {
      await db.from('mfa_pending_sessions').delete().eq('session_id', sessionId);
    } catch (cleanupErr) {
      logger.warn('[MFA] Failed to clean up expired mfa_pending_sessions row after session revocation', {
        sessionId,
        error: toError(cleanupErr).message,
      });
    }
  } catch (revokeErr) {
    logger.error(
      '[MFA] Failed to revoke expired session; retaining mfa_pending_sessions row',
      toError(revokeErr),
    );
  }
  return true; // Fail closed — force MFA verification
 } catch (dbErr) {
  // FIX 5: Fail-closed - on DB error, assume MFA is pending to prevent bypass
  logger.error('[MFA] isSessionMfaPending DB error, failing closed', toError(dbErr));
  return true;
 }
}
