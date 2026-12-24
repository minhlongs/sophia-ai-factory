/**
 * Cryptographic & HTML helpers for admin email OTP step-up challenges.
 *
 * @module app/api/auth/admin-challenge/admin-challenge-otp-crypto
 */

import { escapeHtml } from '@/seed/security/input-sanitization-utilities';

export const OTP_TTL_SECONDS = 5 * 60; // 5 minutes
export const OTP_COOLDOWN_MS = 60 * 1000; // 60 seconds
export const OTP_MAX_ATTEMPTS = 5;
export const OTP_IDENTIFIER_PREFIX = 'admin-stepup:';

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

/** Parse `${hash}:${attempts}` stored in `verification.value`. */
export function parseStoredOtpValue(raw: string): { hash: string; attempts: number } {
  const colonIdx = raw.lastIndexOf(':');
  if (colonIdx === -1) {
    return { hash: raw, attempts: 0 };
  }
  const parsedAttempts = Number.parseInt(raw.slice(colonIdx + 1), 10);
  return {
    hash: raw.slice(0, colonIdx),
    attempts: Number.isFinite(parsedAttempts) && parsedAttempts >= 0 ? parsedAttempts : 0,
  };
}

export function buildAdminStepUpOtpHtml(otp: string): string {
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
