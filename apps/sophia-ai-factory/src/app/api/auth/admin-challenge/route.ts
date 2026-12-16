/**
 * POST /api/auth/admin-challenge
 *
 * Re-authentication challenge for admin sessions (ASVS V3.5.1 / F02).
 * Verifies the current admin user's password or MFA code and mints a
 * short-lived `admin_challenge_token` cookie (5-min TTL).
 *
 * Protected admin mutations call requireRecentAuth() to consume this token.
 *
 * @module app/api/auth/admin-challenge
 */

import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUserFromHeaders } from '@/seed/auth/better-auth-session';
import { isUserAdmin } from '@/seed/auth/is-user-admin';
import { getAdminSecret, mintAdminChallengeToken } from '@/seed/auth/require-admin';
import { createServerClient } from '@/seed/db/client';
import {
  CHALLENGE_MAX_AGE_SECONDS,
  BodySchema,
  verifyAdminPasswordChallenge,
  verifyAdminMfaChallenge,
} from './admin-challenge-helpers';
import {
  issueAdminOtpChallenge,
  verifyAdminOtpChallenge,
} from './admin-challenge-otp';

export const dynamic = 'force-dynamic';

async function verifyChallengeCredential(
  userId: string,
  secret: string,
  input: { password?: string; mfaCode?: string; otpCode?: string; email?: string | null },
): Promise<NextResponse | null> {
  if (input.password) {
    return verifyAdminPasswordChallenge(createServerClient(), userId, input.password);
  }
  if (input.mfaCode) {
    return verifyAdminMfaChallenge(createServerClient(), userId, input.mfaCode);
  }
  if (input.otpCode) {
    return verifyAdminOtpChallenge(userId, input.otpCode, secret, input.email);
  }
  return NextResponse.json(
    { error: 'Provide password, mfaCode, otpCode, or action=send_otp', reason: 'missing_input' },
    { status: 400 },
  );
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  // 1. Require active admin session verified against authoritative DB user_profiles.role
  const user = await getCurrentUserFromHeaders(request.headers);
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized', reason: 'no_session' }, { status: 401 });
  }
  let admin = false;
  try {
    admin = await isUserAdmin(user);
  } catch {
    return NextResponse.json(
      { error: 'Authentication service temporarily unavailable' },
      { status: 503 },
    );
  }
  if (!admin) {
    return NextResponse.json({ error: 'Forbidden', reason: 'not_admin' }, { status: 403 });
  }

  // 2. Parse body
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const parsed = BodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid input', details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const { action, password, mfaCode, otpCode } = parsed.data;
  const secret = getAdminSecret();
  if (!secret) {
    return NextResponse.json({ error: 'Server misconfiguration' }, { status: 500 });
  }

  // 2b. Request single-use email OTP step-up code for OTP-authenticated admins
  if (action === 'send_otp') {
    return issueAdminOtpChallenge(user.id, user.email, secret);
  }

  // 3. Verify password, TOTP MFA, or email OTP step-up credential
  const errRes = await verifyChallengeCredential(user.id, secret, {
    password,
    mfaCode,
    otpCode,
    email: user.email,
  });
  if (errRes) return errRes;

  // 4. Mint challenge token and set cookie
  const tokenValue = await mintAdminChallengeToken(user.id, secret);

  const response = NextResponse.json({ ok: true }, { status: 200 });
  response.cookies.set('admin_challenge_token', tokenValue, {
    httpOnly: true,
    secure: true,
    sameSite: 'strict',
    maxAge: CHALLENGE_MAX_AGE_SECONDS,
    path: '/',
  });

  return response;
}
