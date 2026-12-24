/**
 * Email Domain Provisioning Helpers (Cloudflare Email Service)
 *
 * Legacy Resend API calls have been retired in favor of Cloudflare Email Service
 * (`npx wrangler email sending enable <domain>`). Preserves exported types and
 * deterministic DNS record generation for backward compatibility.
 *
 * @module tree/partners/resend/provision-domain-helpers
 */

import type {
  ResendDnsRecord,
  ProvisionResendDomainResult,
} from './types';
import { generateDkimPublicKey } from './domain-validator';

export type ResendRegion = 'us-east-1' | 'eu-west-1' | 'sa-east-1' | 'ap-northeast-1';

/**
 * Legacy Resend domain provisioning API call removed — Cloudflare Email Service
 * manages domain onboarding via `npx wrangler email sending enable <domain>`.
 * Returns null so callers fall back to deterministic Cloudflare-compatible DNS records.
 */
export async function requestResendDomainApi(
  _cleanDomain: string,
  _region: ResendRegion,
  _apiKey: string,
  _fetchImpl: typeof globalThis.fetch,
): Promise<ProvisionResendDomainResult | null> {
  return null;
}

export function buildDeterministicDomainRecords(
  cleanDomain: string,
  region: ResendRegion,
): ProvisionResendDomainResult {
  const domainId = `cf_email_dom_${cleanDomain.replace(/[^a-z0-9]/g, '_').slice(0, 24)}`;
  const dkimRecord: ResendDnsRecord = {
    record: 'DKIM',
    name: `resend._domainkey.${cleanDomain}`,
    type: 'TXT',
    value: `p=${generateDkimPublicKey(cleanDomain)}`,
    status: 'pending',
  };

  const spfMxRecord: ResendDnsRecord = {
    record: 'SPF',
    name: `bounces.${cleanDomain}`,
    type: 'MX',
    value: `route1.mx.cloudflare.net`,
    priority: 10,
    status: 'pending',
  };

  const spfTxtRecord: ResendDnsRecord = {
    record: 'SPF',
    name: `bounces.${cleanDomain}`,
    type: 'TXT',
    value: 'v=spf1 include:_spf.mx.cloudflare.net ~all',
    status: 'pending',
  };

  const records: ResendDnsRecord[] = [dkimRecord, spfMxRecord, spfTxtRecord];

  return {
    success: true,
    domainId,
    domainName: cleanDomain,
    status: 'pending',
    region,
    records,
    dnsRecords: records,
    dkimRecord,
    spfMxRecord,
    spfTxtRecord,
  };
}
