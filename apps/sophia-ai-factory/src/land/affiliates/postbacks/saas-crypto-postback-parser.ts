/**
 * SaaS & Crypto Postback Parser
 *
 * Normalizes vendor-specific webhook payloads into unified postback events.
 * Zero speculative gross multipliers: grossAmountCents is 0 if not supplied by provider.
 * Distinct transaction identity (externalTxnId) vs status event identity (eventId).
 *
 * Layer: land/affiliates/postbacks (Business Workflow)
 * @module land/affiliates/postbacks/saas-crypto-postback-parser
 */

import type {
  ConversionEventType,
  DomainBReconciliationStatus,
  NormalizedPostbackEvent,
  SaasCryptoNetwork,
} from './saas-crypto-postback-types';
import {
  computeDeterministicTxFingerprint,
  parseBinance,
  parseBybit,
} from './crypto-exchange-postback-parser';

const RENEWAL_EVENT_NAMES = new Set([
  'renewal',
  'subscription.renewed',
  'invoice.paid',
  'recurring',
  'recurring_payment',
  'recurring.sale',
]);

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function pickStr(...values: unknown[]): string | null {
  for (const v of values) {
    if (typeof v === 'string' && v.trim().length > 0) return v.trim();
    if (typeof v === 'number' && Number.isFinite(v)) return String(v);
  }
  return null;
}

function toSafeCents(raw: unknown): number {
  if (raw === undefined || raw === null || raw === '') return 0;
  const n = Number(raw);
  return Number.isFinite(n) && n >= 0 ? Math.round(n) : 0;
}

function resolveSaasStatus(
  rawStatus: unknown,
  defaultStatus: DomainBReconciliationStatus,
): DomainBReconciliationStatus {
  const statusStr = String(rawStatus || '').toLowerCase();
  if (statusStr === 'reversed' || statusStr === 'refunded' || statusStr === 'voided') {
    return 'reversed';
  }
  if (statusStr === 'paid' || statusStr === 'paid_receipt') {
    return 'paid_receipt';
  }
  if (statusStr === 'pending' || statusStr === 'hold') {
    return 'pending';
  }
  if (statusStr === 'approved') {
    return 'approved';
  }
  return defaultStatus;
}

function isRenewalPayload(
  payload: Record<string, unknown>,
  nested?: Record<string, unknown>,
): boolean {
  const rawEvent = pickStr(
    payload.event,
    payload.event_type,
    payload.type,
    nested?.event,
    nested?.event_type,
    nested?.type,
  );
  if (rawEvent && RENEWAL_EVENT_NAMES.has(rawEvent.toLowerCase())) {
    return true;
  }
  if (
    payload.is_renewal === true ||
    nested?.is_renewal === true ||
    payload.billing_reason === 'subscription_cycle' ||
    nested?.billing_reason === 'subscription_cycle'
  ) {
    return true;
  }
  const cycle = Number(
    payload.billing_cycle ??
      nested?.billing_cycle ??
      payload.period_number ??
      nested?.period_number ??
      0,
  );
  return Number.isFinite(cycle) && cycle > 1;
}

function resolveInvoiceOrCycleToken(
  invoiceId: string | null,
  payload: Record<string, unknown>,
  nested?: Record<string, unknown>,
): string | null {
  if (invoiceId) return invoiceId;
  const cycle = pickStr(
    nested?.billing_cycle,
    payload.billing_cycle,
    nested?.period_number,
    payload.period_number,
  );
  return cycle ? `cycle_${cycle}` : null;
}

function composeTxnId(
  baseId: string | null,
  invoiceOrPeriodId: string | null,
  prefix: string,
  payload: Record<string, unknown>,
): string {
  if (baseId && invoiceOrPeriodId && baseId !== invoiceOrPeriodId && !baseId.includes(invoiceOrPeriodId)) {
    return `${baseId}:${invoiceOrPeriodId}`;
  }
  return baseId || invoiceOrPeriodId || computeDeterministicTxFingerprint(prefix, payload);
}

function resolveSaasEventType(
  status: DomainBReconciliationStatus,
  isRenewal: boolean,
  defaultType: ConversionEventType,
): ConversionEventType {
  if (status === 'reversed') return 'refund';
  if (isRenewal) return 'renewal';
  return defaultType;
}

function parsePartnerStack(
  payload: Record<string, unknown>,
  nowMs: number,
): NormalizedPostbackEvent {
  const data = asRecord(payload.data);
  const baseId = pickStr(payload.id, payload.reward_key);
  const invoiceId = resolveInvoiceOrCycleToken(
    pickStr(payload.invoice_id, payload.payout_id, payload.period_id),
    payload,
  );
  const txnId = composeTxnId(baseId, invoiceId, 'ps', payload);
  const affiliateId = pickStr(payload.partner_key, payload.partner_id) ?? 'ps_partner';
  const subId = pickStr(payload.sub_id, payload.subId, data.sub_id, data.subId);
  const campaignId = pickStr(payload.campaign_key, payload.campaign_id);
  const commissionCents = Math.round(Number(payload.reward_amount_cents || payload.amount_cents || 0));
  const grossCents = toSafeCents(payload.sale_amount_cents ?? payload.total_cents);
  const reconciliationStatus = resolveSaasStatus(payload.status, 'approved');
  const renewal = isRenewalPayload(payload);

  return {
    eventId: `partnerstack_${txnId}_${reconciliationStatus}`,
    network: 'partnerstack',
    externalTxnId: txnId,
    affiliateId,
    subId,
    campaignId,
    grossAmountCents: grossCents,
    commissionCents,
    currency: String(payload.currency || 'USD').toUpperCase(),
    eventType: resolveSaasEventType(reconciliationStatus, renewal, 'commission_approved'),
    reconciliationStatus,
    isRecurring: true,
    timestampMs: nowMs,
    rawPayload: payload,
  };
}

function parseRewardful(
  payload: Record<string, unknown>,
  nowMs: number,
): NormalizedPostbackEvent {
  const conv = asRecord(payload.conversion ?? payload);
  const comm = asRecord(payload.commission ?? payload);
  const aff = asRecord(payload.affiliate);

  const baseId = pickStr(conv.id, comm.id);
  const invoiceId = resolveInvoiceOrCycleToken(
    pickStr(
      payload.invoice_id,
      conv.invoice_id,
      comm.invoice_id,
      comm.payout_id,
      payload.period_id,
    ),
    payload,
    comm,
  );
  const txnId = composeTxnId(baseId, invoiceId, 'rw', payload);
  const affiliateId = pickStr(aff.token, aff.id) ?? 'rw_affiliate';
  const subId = pickStr(conv.sub_id, payload.sub_id);
  const campaignId = pickStr(conv.campaign_id, payload.campaign_id);
  const commissionCents = Math.round(Number(comm.amount_cents || 0));
  const grossCents = toSafeCents(conv.amount_cents);
  const reconciliationStatus = resolveSaasStatus(comm.state || payload.status, 'pending');
  const renewal = isRenewalPayload(payload, comm) || isRenewalPayload(conv);

  return {
    eventId: `rewardful_${txnId}_${reconciliationStatus}`,
    network: 'rewardful',
    externalTxnId: txnId,
    affiliateId,
    subId,
    campaignId,
    grossAmountCents: grossCents,
    commissionCents,
    currency: String(comm.currency || 'USD').toUpperCase(),
    eventType: resolveSaasEventType(reconciliationStatus, renewal, 'subscription_created'),
    reconciliationStatus,
    isRecurring: true,
    timestampMs: nowMs,
    rawPayload: payload,
  };
}

export function parseDubPayload(
  payload: Record<string, unknown>,
  nowMs: number = Date.now(),
): NormalizedPostbackEvent {
  const data = asRecord(payload.data ?? payload);
  const sale = asRecord(data.sale);
  const partner = asRecord(data.partner);
  const click = asRecord(data.click);

  const baseId = pickStr(data.commission_id, data.commissionId, data.payout_id, data.payoutId, data.id, payload.id);
  const invoiceId = resolveInvoiceOrCycleToken(
    pickStr(data.invoice_id, data.invoiceId, sale.invoiceId, sale.invoice_id, data.period_id, payload.invoice_id),
    payload,
    data,
  );
  const txnId = composeTxnId(baseId, invoiceId, 'dub', payload);
  const affiliateId = pickStr(partner.id, data.partner_id, data.partnerId, payload.partner_id) ?? 'dub_partner';
  const subId = pickStr(data.sub_id, click.id, data.click_id, data.clickId, payload.sub_id, payload.click_id);
  const campaignId = pickStr(data.campaign_id, data.programId, data.program_id, payload.campaign_id);
  const rawCommission =
    data.earnings ??
    data.commission_cents ??
    data.amount_cents ??
    payload.commission_cents ??
    (data.commission_usd !== undefined ? Number(data.commission_usd) * 100 : 0);
  const commissionCents = Math.round(Number(rawCommission || 0));
  const grossCents = toSafeCents(
    sale.amount ?? data.sale_amount_cents ?? data.gross_amount_cents ?? payload.gross_amount_cents,
  );
  const reconciliationStatus = resolveSaasStatus(data.status ?? payload.status, 'approved');
  const renewal = isRenewalPayload(payload, data);

  return {
    eventId: `dub_${txnId}_${reconciliationStatus}`,
    network: 'dub',
    externalTxnId: txnId,
    affiliateId,
    subId,
    campaignId,
    grossAmountCents: grossCents,
    commissionCents,
    currency: String(data.currency || payload.currency || 'USD').toUpperCase(),
    eventType: resolveSaasEventType(reconciliationStatus, renewal, 'commission_approved'),
    reconciliationStatus,
    isRecurring: true,
    timestampMs: nowMs,
    rawPayload: payload,
  };
}

export function parseFirstPromoterPayload(
  payload: Record<string, unknown>,
  nowMs: number = Date.now(),
): NormalizedPostbackEvent {
  const data = asRecord(payload.data ?? payload);
  const baseId = pickStr(data.commission_id, data.payout_id, data.sale_id, data.id, payload.id);
  const invoiceId = resolveInvoiceOrCycleToken(
    pickStr(data.invoice_id, data.charge_id, data.period_id, payload.invoice_id),
    payload,
    data,
  );
  const txnId = composeTxnId(baseId, invoiceId, 'fp', payload);
  const affiliateId = pickStr(data.promoter_id, data.ref_id, payload.promoter_id, payload.ref_id) ?? 'fp_promoter';
  const subId = pickStr(
    data.sub_id,
    data.fp_sid,
    data.click_id,
    data.tid,
    payload.sub_id,
    payload.fp_sid,
    payload.click_id,
    payload.tid,
  );
  const campaignId = pickStr(data.campaign_id, payload.campaign_id);
  const rawCommission =
    data.commission_cents ??
    data.amount_cents ??
    data.amount ??
    payload.commission_cents ??
    (data.commission_usd !== undefined ? Number(data.commission_usd) * 100 : 0);
  const commissionCents = Math.round(Number(rawCommission || 0));
  const grossCents = toSafeCents(
    data.sale_amount_cents ?? data.sale_amount ?? payload.sale_amount_cents,
  );
  const reconciliationStatus = resolveSaasStatus(data.status ?? payload.status, 'approved');
  const renewal = isRenewalPayload(payload, data);

  return {
    eventId: `firstpromoter_${txnId}_${reconciliationStatus}`,
    network: 'firstpromoter',
    externalTxnId: txnId,
    affiliateId,
    subId,
    campaignId,
    grossAmountCents: grossCents,
    commissionCents,
    currency: String(data.currency || payload.currency || 'USD').toUpperCase(),
    eventType: resolveSaasEventType(reconciliationStatus, renewal, 'commission_approved'),
    reconciliationStatus,
    isRecurring: true,
    timestampMs: nowMs,
    rawPayload: payload,
  };
}

export function parseToltPayload(
  payload: Record<string, unknown>,
  nowMs: number = Date.now(),
): NormalizedPostbackEvent {
  const data = asRecord(payload.data ?? payload);
  const baseId = pickStr(data.commission_id, data.payout_id, data.transaction_id, data.id, payload.id);
  const invoiceId = resolveInvoiceOrCycleToken(
    pickStr(data.invoice_id, data.charge_id, data.period_id, payload.invoice_id),
    payload,
    data,
  );
  const txnId = composeTxnId(baseId, invoiceId, 'tolt', payload);
  const affiliateId = pickStr(data.partner_id, data.partnerId, data.referral_id, payload.partner_id) ?? 'tolt_partner';
  const subId = pickStr(data.sub_id, data.click_id, data.ref_id, payload.sub_id, payload.click_id);
  const campaignId = pickStr(data.campaign_id, data.program_id, payload.campaign_id);
  const rawCommission =
    data.commission_cents ??
    data.amount_cents ??
    data.amount ??
    payload.commission_cents ??
    (data.commission_usd !== undefined ? Number(data.commission_usd) * 100 : 0);
  const commissionCents = Math.round(Number(rawCommission || 0));
  const grossCents = toSafeCents(
    data.gross_amount_cents ?? data.sale_amount_cents ?? payload.gross_amount_cents,
  );
  const reconciliationStatus = resolveSaasStatus(data.status ?? payload.status, 'approved');
  const renewal = isRenewalPayload(payload, data);

  return {
    eventId: `tolt_${txnId}_${reconciliationStatus}`,
    network: 'tolt',
    externalTxnId: txnId,
    affiliateId,
    subId,
    campaignId,
    grossAmountCents: grossCents,
    commissionCents,
    currency: String(data.currency || payload.currency || 'USD').toUpperCase(),
    eventType: resolveSaasEventType(reconciliationStatus, renewal, 'commission_approved'),
    reconciliationStatus,
    isRecurring: true,
    timestampMs: nowMs,
    rawPayload: payload,
  };
}

export function parseSaasCryptoPostback(
  network: SaasCryptoNetwork,
  payload: Record<string, unknown>,
  nowMs: number = Date.now(),
): NormalizedPostbackEvent {
  switch (network) {
    case 'partnerstack':
      return parsePartnerStack(payload, nowMs);
    case 'rewardful':
      return parseRewardful(payload, nowMs);
    case 'dub':
      return parseDubPayload(payload, nowMs);
    case 'firstpromoter':
      return parseFirstPromoterPayload(payload, nowMs);
    case 'tolt':
      return parseToltPayload(payload, nowMs);
    case 'binance':
      return parseBinance(payload, nowMs);
    case 'bybit':
      return parseBybit(payload, nowMs);
  }
}
