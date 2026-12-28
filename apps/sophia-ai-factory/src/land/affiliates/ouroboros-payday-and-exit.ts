/**
 * Ouroboros Payday W-9 / W-8BEN Tax-Readiness Gate, Open-Exit Ledger Exporter
 * & HMAC-SHA256 Signed Outbound Partner Webhooks
 *
 * Clean-room Cloudflare Workers Edge implementation (Web Crypto API, zero Node
 * built-ins, zero AGPL-3.0 code). Enforces fail-closed tax compliance before
 * releasing partner payouts, guarantees zero lock-in via deterministic JSON +
 * formula-injection-safe RFC-4180 CSV exports, and signs outbound partner
 * webhooks with constant-time replay-protected HMAC-SHA256.
 *
 * Layer: land (may import sibling land modules, tree/*, and seed/*)
 * @module land/affiliates/ouroboros-payday-and-exit
 */

import {
  resolveTaxFormRequirement,
  type TaxFormType,
} from '@/land/compliance/tax-form-rules';
import type { AttributionModel } from '@/tree/affiliate/ouroboros-partner';

export type SubmittedPartnerTaxForm = 'W9' | 'W8BEN' | 'VN_SELF_DECLARATION';

export interface EvaluatePartnerPayoutTaxReadinessInput {
  readonly partnerId: string;
  readonly country: string;
  readonly submittedForms: readonly SubmittedPartnerTaxForm[];
  readonly amountCents: number;
}

export type PartnerPayoutTaxReadinessResult =
  | {
      readonly allowed: true;
      readonly partnerId: string;
      readonly country: string;
      readonly requiredForm: SubmittedPartnerTaxForm;
      readonly amountCents: number;
      readonly reason: { readonly vi: string; readonly en: string };
    }
  | {
      readonly allowed: false;
      readonly code: 'TAX_COUNTRY_UNKNOWN' | 'TAX_FORM_MISSING_BEFORE_PAYOUT';
      readonly partnerId: string;
      readonly country: string;
      readonly requiredForm: TaxFormType;
      readonly amountCents: number;
      readonly reason: { readonly vi: string; readonly en: string };
    };

export interface PortablePartnerLedgerRow {
  readonly entryId: string;
  readonly partnerId: string;
  readonly partnerCode: string;
  readonly invoiceId: string;
  readonly attributionModel: AttributionModel;
  readonly grossInvoiceCents: number;
  readonly buyerDiscountCents: number;
  readonly commissionCents: number;
  readonly escrowStatus: 'ESCROW_HOLD_30D' | 'ESCROW_FRAUD_REVIEW' | 'ELIGIBLE' | 'PAID';
  readonly taxFormStatus: 'VERIFIED' | 'MISSING' | 'UNKNOWN';
  readonly createdAtIso: string;
}

export interface PortablePartnerLedgerJsonExport {
  readonly schemaVersion: 'sophia.partner_ledger_exit.v1';
  readonly exportedAtIso: string;
  readonly totalRows: number;
  readonly totalCommissionCents: number;
  readonly rows: readonly PortablePartnerLedgerRow[];
}

export interface SignedOutboundPartnerWebhook {
  readonly headers: {
    readonly 'Content-Type': 'application/json';
    readonly 'X-Sophia-Partner-Timestamp': string;
    readonly 'X-Sophia-Partner-Signature': string;
  };
  readonly timestampSec: number;
  readonly rawBody: string;
}

export interface VerifyOutboundPartnerWebhookInput {
  readonly rawBody: string;
  readonly timestampHeader: string | null | undefined;
  readonly signatureHeader: string | null | undefined;
  readonly secret: string;
  readonly nowSec?: number;
  readonly maxSkewSec?: number;
}

export type VerifyOutboundPartnerWebhookResult =
  | { readonly ok: true; readonly timestampSec: number }
  | {
      readonly ok: false;
      readonly reason:
        | 'MISSING_HEADERS'
        | 'MISSING_SECRET'
        | 'INVALID_TIMESTAMP'
        | 'REPLAY_WINDOW_EXCEEDED'
        | 'INVALID_SIGNATURE_FORMAT'
        | 'SIGNATURE_MISMATCH';
    };

const WEBHOOK_DEFAULT_MAX_SKEW_SEC = 300;
const FORMULA_INJECTION_PREFIX_RE = /^[=+\-@\t\r\n]/;
const CSV_COLUMNS = [
  'entryId',
  'partnerId',
  'partnerCode',
  'invoiceId',
  'attributionModel',
  'grossInvoiceCents',
  'buyerDiscountCents',
  'commissionCents',
  'escrowStatus',
  'taxFormStatus',
  'createdAtIso',
] as const;

/**
 * Fail-closed payday tax-readiness gate. Blocks payouts if the partner's
 * country is unknown or the required form (`W9`, `W8BEN`, or
 * `VN_SELF_DECLARATION`) is not verified on file.
 */
export function evaluatePartnerPayoutTaxReadiness(
  params: EvaluatePartnerPayoutTaxReadinessInput,
): PartnerPayoutTaxReadinessResult {
  const requirement = resolveTaxFormRequirement({ country: params.country });
  const amountCents = Number.isFinite(params.amountCents)
    ? Math.max(0, Math.trunc(params.amountCents))
    : 0;

  if (requirement.formType === 'UNKNOWN') {
    return {
      allowed: false,
      code: 'TAX_COUNTRY_UNKNOWN',
      partnerId: params.partnerId,
      country: requirement.country,
      requiredForm: 'UNKNOWN',
      amountCents,
      reason: requirement.reason,
    };
  }

  if (!params.submittedForms.includes(requirement.formType)) {
    return {
      allowed: false,
      code: 'TAX_FORM_MISSING_BEFORE_PAYOUT',
      partnerId: params.partnerId,
      country: requirement.country,
      requiredForm: requirement.formType,
      amountCents,
      reason: requirement.reason,
    };
  }

  return {
    allowed: true,
    partnerId: params.partnerId,
    country: requirement.country,
    requiredForm: requirement.formType,
    amountCents,
    reason: requirement.reason,
  };
}

/**
 * Deterministic Open-Exit JSON export (`sophia.partner_ledger_exit.v1`).
 */
export function exportPortablePartnerLedgerJson(
  rows: readonly PortablePartnerLedgerRow[],
  exportedAtIso: string = new Date().toISOString(),
): PortablePartnerLedgerJsonExport {
  const totalCommissionCents = rows.reduce((sum, r) => sum + Math.trunc(r.commissionCents), 0);
  return {
    schemaVersion: 'sophia.partner_ledger_exit.v1',
    exportedAtIso,
    totalRows: rows.length,
    totalCommissionCents,
    rows,
  };
}

function escapeCsvCell(rawValue: string | number): string {
  const str = String(rawValue);
  const safe = FORMULA_INJECTION_PREFIX_RE.test(str) ? `'${str}` : str;
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

/**
 * RFC-4180 CSV export with spreadsheet formula-injection neutralization
 * (prefixes cells starting with `=`, `+`, `-`, `@`, `\t`, `\r` with `'`).
 */
export function exportPortablePartnerLedgerCsv(
  rows: readonly PortablePartnerLedgerRow[],
): string {
  const lines: string[] = [CSV_COLUMNS.join(',')];
  for (const row of rows) {
    lines.push(CSV_COLUMNS.map((col) => escapeCsvCell(row[col])).join(','));
  }
  return `${lines.join('\r\n')}\r\n`;
}

async function computeHmacSha256Hex(secret: string, message: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sigBuf = await crypto.subtle.sign('HMAC', key, enc.encode(message));
  return Array.from(new Uint8Array(sigBuf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function constantTimeHexEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

/**
 * Signs an outbound partner webhook payload using Web Crypto HMAC-SHA256 over
 * `${timestampSec}.${rawJsonBody}`.
 */
export async function signOutboundPartnerWebhook(params: {
  readonly payload: unknown;
  readonly secret: string;
  readonly timestampSec?: number;
}): Promise<SignedOutboundPartnerWebhook> {
  if (!params.secret || params.secret.trim().length === 0) {
    throw new Error('Webhook signing secret must be a non-empty string.');
  }
  const timestampSec = Math.trunc(params.timestampSec ?? Date.now() / 1000);
  const rawBody =
    typeof params.payload === 'string'
      ? params.payload
      : JSON.stringify(params.payload ?? null);
  const hex = await computeHmacSha256Hex(params.secret, `${timestampSec}.${rawBody}`);
  return {
    headers: {
      'Content-Type': 'application/json',
      'X-Sophia-Partner-Timestamp': String(timestampSec),
      'X-Sophia-Partner-Signature': `sha256=${hex}`,
    },
    timestampSec,
    rawBody,
  };
}

/**
 * Verifies an outbound partner webhook signature in constant time and enforces
 * the `+/- 300s` replay protection window.
 */
export async function verifyOutboundPartnerWebhook(
  params: VerifyOutboundPartnerWebhookInput,
): Promise<VerifyOutboundPartnerWebhookResult> {
  if (!params.secret || params.secret.trim().length === 0) {
    return { ok: false, reason: 'MISSING_SECRET' };
  }
  const tsRaw = params.timestampHeader?.trim() ?? '';
  const sigRaw = params.signatureHeader?.trim() ?? '';
  if (!tsRaw || !sigRaw) {
    return { ok: false, reason: 'MISSING_HEADERS' };
  }
  if (!/^\d+$/.test(tsRaw)) {
    return { ok: false, reason: 'INVALID_TIMESTAMP' };
  }
  const timestampSec = Number.parseInt(tsRaw, 10);
  const nowSec = Math.trunc(params.nowSec ?? Date.now() / 1000);
  const maxSkewSec = Math.max(1, Math.trunc(params.maxSkewSec ?? WEBHOOK_DEFAULT_MAX_SKEW_SEC));
  if (Math.abs(nowSec - timestampSec) > maxSkewSec) {
    return { ok: false, reason: 'REPLAY_WINDOW_EXCEEDED' };
  }
  if (!/^sha256=[0-9a-f]{64}$/i.test(sigRaw)) {
    return { ok: false, reason: 'INVALID_SIGNATURE_FORMAT' };
  }
  const expectedHex = await computeHmacSha256Hex(
    params.secret,
    `${timestampSec}.${params.rawBody}`,
  );
  const providedHex = sigRaw.slice('sha256='.length).toLowerCase();
  if (!constantTimeHexEqual(expectedHex, providedHex)) {
    return { ok: false, reason: 'SIGNATURE_MISMATCH' };
  }
  return { ok: true, timestampSec };
}
