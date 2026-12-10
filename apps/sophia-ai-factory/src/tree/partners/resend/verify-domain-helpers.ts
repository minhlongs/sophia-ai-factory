/**
 * Email Domain Verification Helpers (Cloudflare Email Service)
 *
 * Legacy Resend domain verification API calls have been retired in favor of
 * Cloudflare Email Service (`npx wrangler email sending list`).
 *
 * @module tree/partners/resend/verify-domain-helpers
 */

import type {
  ResendDnsRecord,
  VerifyResendDomainOptions,
  VerifyResendDomainResult,
} from './types';

export function computeDkimAndSpfStatus(records: ResendDnsRecord[]): {
  dkimStatus: 'pending' | 'verified' | 'failed';
  spfStatus: 'pending' | 'verified' | 'failed';
} {
  const dkim = records.find((r) => r.record === 'DKIM');
  const spf = records.filter((r) => r.record === 'SPF');

  const dkimStatus: 'pending' | 'verified' | 'failed' = dkim?.status || 'pending';
  const spfStatus: 'pending' | 'verified' | 'failed' =
    spf.length > 0 && spf.every((r) => r.status === 'verified')
      ? 'verified'
      : spf.some((r) => r.status === 'failed')
        ? 'failed'
        : 'pending';

  return { dkimStatus, spfStatus };
}

/**
 * Legacy Resend domain verification API call removed — Cloudflare Email Service
 * verifies domains natively in Cloudflare DNS (`wrangler email sending enable <domain>`).
 */
export async function fetchResendDomainVerification(
  _cleanId: string,
  _apiKey: string,
  _fetchImpl: typeof fetch,
): Promise<VerifyResendDomainResult | null> {
  return null;
}

export function buildForceSuccessResult(cleanId: string): VerifyResendDomainResult {
  const records: ResendDnsRecord[] = [
    { record: 'DKIM', name: 'cf._domainkey', type: 'TXT', value: 'p=verified-key', status: 'verified' },
    {
      record: 'SPF', name: 'bounces', type: 'MX',
      value: 'route1.mx.cloudflare.net', priority: 10, status: 'verified',
    },
    {
      record: 'SPF', name: 'bounces', type: 'TXT',
      value: 'v=spf1 include:_spf.mx.cloudflare.net ~all', status: 'verified',
    },
  ];

  return {
    success: true,
    domainId: cleanId,
    status: 'verified',
    isVerified: true,
    dkimStatus: 'verified',
    spfStatus: 'verified',
    records,
  };
}

export function evaluateMockRecordsResult(
  cleanId: string,
  options: VerifyResendDomainOptions,
): VerifyResendDomainResult {
  const { dkimStatus, spfStatus } = computeDkimAndSpfStatus(options.mockRecords ?? []);
  const isVerified = Boolean(options.forceSuccess ?? (dkimStatus === 'verified' && spfStatus === 'verified'));

  return {
    success: true,
    domainId: cleanId,
    status: isVerified ? 'verified' : 'pending',
    isVerified,
    dkimStatus,
    spfStatus,
    records: options.mockRecords ?? [],
  };
}
