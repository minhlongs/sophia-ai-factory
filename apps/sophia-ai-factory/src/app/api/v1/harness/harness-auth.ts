import type { NextRequest } from 'next/server';
import { timingSafeEqual } from '@/seed/security/signature-primitives';

/**
 * Verify harness API authentication using constant-time comparison.
 * Fails closed when neither HARNESS_SECRET nor CRON_SECRET is configured.
 */
export function verifyHarnessAuth(req: NextRequest): boolean {
  const expectedSecret =
    process.env.HARNESS_SECRET?.trim() || process.env.CRON_SECRET?.trim() || '';
  if (!expectedSecret) {
    return false;
  }

  const authHeader = req.headers.get('Authorization');
  const bearerSecret = authHeader?.startsWith('Bearer ')
    ? authHeader.slice('Bearer '.length).trim()
    : '';
  const providedSecret = req.headers.get('x-harness-secret')?.trim() || bearerSecret;

  if (!providedSecret) {
    return false;
  }

  return timingSafeEqual(providedSecret, expectedSecret);
}
