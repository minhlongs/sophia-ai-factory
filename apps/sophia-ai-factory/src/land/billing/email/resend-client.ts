/**
 * Billing Email Client — Cloudflare Email Service adapter
 *
 * Replaces the legacy Resend SDK singleton with native Cloudflare Email Service.
 * Keeps `EMAIL_TYPE` and a backward-compatible `getResend` export returning null
 * so existing callers don't break on import.
 *
 * @module land/billing/email/resend-client
 */

export {
  isCloudflareEmailConfigured,
  sendCloudflareEmail,
} from '@/seed/email/cloudflare-email-client';

/** @deprecated Legacy Resend SDK removed; use sendCloudflareEmail from @/seed/email/cloudflare-email-client. */
export function getResend(): null {
  return null;
}

export const EMAIL_TYPE = 'bundle_generating';
