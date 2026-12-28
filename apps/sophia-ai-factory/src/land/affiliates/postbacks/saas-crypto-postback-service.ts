/**
 * SaaS & Crypto Postback Service (Domain B: 100% Workspace Revenue)
 *
 * Handles timing-safe HMAC validation, tenant-scoped idempotency locks, and
 * commission ledger recording. Replay-safe: the same provider event never
 * produces two ledger rows, and a partial refund is recorded as an immutable
 * adjustment rather than being swallowed by the lifecycle dedup key.
 *
 * Layer: land/affiliates/postbacks (Business Workflow)
 * @module land/affiliates/postbacks/saas-crypto-postback-service
 */

import { verifyHmacSha256Hex, verifyHmacSha256Base64 } from '@/land/postback/hmac-verifier';
import { parseSaasCryptoPostback } from './saas-crypto-postback-parser';
import type { PostbackProcessingOutcome, SaasCryptoNetwork } from './saas-crypto-postback-types';
import { parseCompositeSubId } from '@/seed/affiliate/composite-sub-id';
import { logger } from '@/seed/utils/logger-utility';
import { ADJUSTMENT_MARKER } from '@/land/affiliates/reconciliation/workspace-domain-b-reconciliation';
import {
  reconcileDualS2sConversionEvent,
  type S2sConversionEventType,
} from '@/tree/affiliate/wilson-ranker';
import { recordClawbackAdjustment } from '@/tree/affiliate/ledger/clawback-writer';

export interface ProcessPostbackParams {
  db?: D1Database | null;
  /** Server-resolved workspace id. Required whenever a ledger write occurs. */
  tenantId?: string;
  network: SaasCryptoNetwork;
  rawBody: string;
  signature: string;
  secret: string;
  niche?: 'crypto_global' | 'saas_global' | 'ecommerce_vn';
}

function isPartialAdjustment(payload: Record<string, unknown>): boolean {
  return (
    payload.partial_refund === true ||
    payload.is_partial_refund === true ||
    typeof payload.adjustment_id === 'string' ||
    typeof payload.adjustment_key === 'string'
  );
}

function extractCouponCodeFromPayload(payload: Record<string, unknown>): string | null {
  const candidates: unknown[] = [
    payload.coupon_code,
    payload.couponCode,
    payload.coupon,
    payload.promo_code,
    payload.promoCode,
    payload.discount_code,
  ];
  const nestedData =
    payload.data && typeof payload.data === 'object'
      ? (payload.data as Record<string, unknown>)
      : null;
  if (nestedData) {
    candidates.push(
      nestedData.coupon_code,
      nestedData.couponCode,
      nestedData.coupon,
      nestedData.promo_code,
      nestedData.promoCode,
    );
  }
  for (const candidate of candidates) {
    if (typeof candidate === 'string' && candidate.trim().length > 0) {
      return candidate.trim().toUpperCase();
    }
  }
  return null;
}

function toDualS2sEventType(
  normalizedEventType: ReturnType<typeof parseSaasCryptoPostback>['eventType'],
  payload: Record<string, unknown>,
): S2sConversionEventType {
  if (normalizedEventType === 'renewal') return 'renewal';
  const rawEvent = String(payload.event ?? payload.event_type ?? '').toLowerCase();
  if (rawEvent.includes('upgrade')) return 'upgrade';
  return 'initial_sale';
}

async function digestHex(raw: string): Promise<string> {
  const bytes = new TextEncoder().encode(raw);
  const buffer = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(buffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function verifyPostbackSignature(
  network: SaasCryptoNetwork,
  secret: string,
  rawBody: string,
  signature: string,
): Promise<boolean> {
  const cleanedSig = signature.replace(/^sha256=/i, '').trim();
  if (!cleanedSig) return false;
  if (
    network === 'partnerstack' ||
    network === 'rewardful' ||
    network === 'dub' ||
    network === 'firstpromoter' ||
    network === 'tolt'
  ) {
    return (
      (await verifyHmacSha256Base64(secret, rawBody, cleanedSig)) ||
      (await verifyHmacSha256Hex(secret, rawBody, cleanedSig))
    );
  }
  return verifyHmacSha256Hex(secret, rawBody, cleanedSig);
}

interface PersistPostbackInput {
  db: D1Database;
  tenantId: string;
  network: SaasCryptoNetwork;
  rawBody: string;
  payload: Record<string, unknown>;
  normalized: ReturnType<typeof parseSaasCryptoPostback>;
  resolvedNiche: 'crypto_global' | 'saas_global' | 'ecommerce_vn';
  effectiveCommissionCents: number;
  scopedEventId: string;
  isReversal: boolean;
}

async function resolveSourceCampaignIdFromClick(
  db: D1Database,
  tenantId: string,
  rawSubId: string | null,
): Promise<string | null> {
  const { clickId } = parseCompositeSubId(rawSubId);
  if (!clickId) return null;
  try {
    const row = await db
      .prepare(
        `SELECT tc.source_campaign_id
         FROM tracking_clicks tc
         JOIN tracking_links tl ON tl.id = tc.link_id
         WHERE tc.id = ? AND tl.tenant_id = ?
         LIMIT 1`,
      )
      .bind(clickId, tenantId)
      .first<{ source_campaign_id: string | null }>();
    return row?.source_campaign_id ?? null;
  } catch {
    return null;
  }
}

async function reconcileIncomingPostbackEvent(input: PersistPostbackInput) {
  const { db, tenantId, network, payload, normalized, effectiveCommissionCents } = input;
  const prior = await db
    .prepare('SELECT event_id FROM opc_postback_events WHERE tenant_id = ? AND event_id = ?')
    .bind(tenantId, normalized.eventId)
    .first<{ event_id: string }>();

  const existingIdempotencyKeys = new Set<string>();
  if (prior) {
    existingIdempotencyKeys.add(`${network.toLowerCase()}:${prior.event_id}`);
  }
  const { clickId: parsedClickId } = parseCompositeSubId(normalized.subId);
  const effectiveClickId = parsedClickId ?? normalized.subId;
  const couponCode = extractCouponCodeFromPayload(payload);
  const affiliateByClickId = new Map<string, string>();
  if (effectiveClickId && normalized.affiliateId) {
    affiliateByClickId.set(effectiveClickId, normalized.affiliateId);
  }
  const affiliateByCouponCode = new Map<string, string>();
  if (couponCode && normalized.affiliateId) {
    affiliateByCouponCode.set(couponCode, normalized.affiliateId);
  }

  return reconcileDualS2sConversionEvent(
    {
      provider: network,
      externalEventId: normalized.eventId,
      eventType: toDualS2sEventType(normalized.eventType, payload),
      clickId: effectiveClickId,
      couponCode,
      amountCents: effectiveCommissionCents,
    },
    {
      existingIdempotencyKeys,
      affiliateByClickId,
      affiliateByCouponCode,
    },
  );
}

async function syncClawbackLedgerIfReversal(
  input: PersistPostbackInput,
  isDuplicate: boolean,
): Promise<void> {
  if (!input.isReversal || isDuplicate) return;
  try {
    await recordClawbackAdjustment(
      input.db,
      input.normalized.externalTxnId,
      input.effectiveCommissionCents,
      input.normalized.timestampMs,
      'postback_reversal',
      {
        network: input.network,
        affiliateId: input.tenantId,
      },
    );
  } catch (clawbackErr) {
    logger.warn('[saas-crypto-postback] Clawback ledger sync skipped', {
      eventId: input.normalized.eventId,
      externalTxnId: input.normalized.externalTxnId,
      error: clawbackErr instanceof Error ? clawbackErr.message : String(clawbackErr),
    });
  }
}

async function persistPostbackToD1(input: PersistPostbackInput): Promise<PostbackProcessingOutcome> {
  const {
    db, tenantId, network, rawBody, payload, normalized,
    resolvedNiche, effectiveCommissionCents, scopedEventId, isReversal,
  } = input;

  const dualReconciliation = await reconcileIncomingPostbackEvent(input);
  if (dualReconciliation.status === 'duplicate_event_rejected') {
    return {
      success: true,
      eventId: normalized.eventId,
      network,
      commissionCents: effectiveCommissionCents,
      platformFeeCents: 0,
      isIdempotentDuplicate: true,
    };
  }

  const partial = isReversal && isPartialAdjustment(payload);
  const digest = partial ? (await digestHex(rawBody)).slice(0, 16) : '';
  const ledgerTxId = partial
    ? `${normalized.externalTxnId}${ADJUSTMENT_MARKER}${digest}`
    : normalized.externalTxnId;
  const sourceCampaignId = await resolveSourceCampaignIdFromClick(db, tenantId, normalized.subId);
  const effectiveCampaignId = sourceCampaignId ?? normalized.campaignId;
  const effectiveSubId =
    normalized.subId ??
    (dualReconciliation.matchedCouponCode ? `coupon:${dualReconciliation.matchedCouponCode}` : null);

  const ledgerRowId = crypto.randomUUID();
  const ledgerRes = await db
    .prepare(
      `INSERT INTO workspace_external_commissions
       (id, tenant_id, campaign_id, network, niche, external_tx_id, sub_id, event_type,
        status, gross_amount_cents, commission_cents, platform_fee_cents, currency,
        is_recurring, raw_payload, occurred_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?)
       ON CONFLICT(tenant_id, network, external_tx_id, status) DO NOTHING`,
    )
    .bind(
      ledgerRowId,
      tenantId,
      effectiveCampaignId,
      normalized.network,
      resolvedNiche,
      ledgerTxId,
      effectiveSubId,
      normalized.eventType,
      normalized.reconciliationStatus,
      normalized.grossAmountCents,
      effectiveCommissionCents,
      normalized.currency,
      normalized.isRecurring ? 1 : 0,
      rawBody,
      normalized.timestampMs,
    )
    .run();

  const isDuplicate = Boolean(ledgerRes.meta && ledgerRes.meta.changes === 0);

  await db
    .prepare(
      `INSERT INTO opc_postback_events
        (tenant_id, event_id, network, external_tx_id, provider_time_ms, ingest_seq, raw_hash)
       VALUES (?, ?, ?, ?, ?, 0, ?)
       ON CONFLICT(tenant_id, event_id) DO NOTHING`,
    )
    .bind(tenantId, normalized.eventId, network, ledgerTxId, normalized.timestampMs, digest || null)
    .run();

  try {
    await db
      .prepare(
        `INSERT INTO commission_events (event_id, event_type, payload, processed)
         VALUES (?, ?, ?, 1)
         ON CONFLICT(event_id) DO UPDATE SET processed = 1`,
      )
      .bind(scopedEventId, normalized.eventType, rawBody)
      .run();
  } catch (legacyErr) {
    const legacyMessage = legacyErr instanceof Error ? legacyErr.message : String(legacyErr);
    if (!/no such table:\s*commission_events/i.test(legacyMessage)) {
      throw legacyErr;
    }
  }

  await syncClawbackLedgerIfReversal(input, isDuplicate);

  return {
    success: true,
    eventId: normalized.eventId,
    ledgerRowId: isDuplicate ? undefined : ledgerRowId,
    network,
    commissionCents: effectiveCommissionCents,
    platformFeeCents: 0,
    isIdempotentDuplicate: isDuplicate,
  };
}

export async function processSaasCryptoPostback(
  params: ProcessPostbackParams,
): Promise<PostbackProcessingOutcome> {
  const { db, network, rawBody, signature, secret, niche } = params;
  const tenantId = params.tenantId ?? '';
  const invalid = (error: string, eventId = 'unknown', commissionCents = 0): PostbackProcessingOutcome => ({
    success: false, eventId, network, commissionCents, error,
  });

  if (db && !tenantId) return invalid('TENANT_REQUIRED');
  if (!secret) return invalid('SECRET_NOT_CONFIGURED');

  if (!(await verifyPostbackSignature(network, secret, rawBody, signature))) {
    return invalid('INVALID_SIGNATURE');
  }

  let payload: Record<string, unknown>;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return invalid('MALFORMED_JSON', 'malformed');
  }

  const normalized = parseSaasCryptoPostback(network, payload);
  if (!Number.isFinite(normalized.commissionCents)) {
    return invalid('INVALID_COMMISSION', normalized.eventId);
  }
  const isReversal = normalized.reconciliationStatus === 'reversed';
  if (!isReversal && normalized.commissionCents <= 0) {
    return invalid('ZERO_COMMISSION', normalized.eventId);
  }

  const effectiveCommissionCents = Math.abs(normalized.commissionCents);
  const resolvedNiche =
    niche ?? (network === 'binance' || network === 'bybit' ? 'crypto_global' : 'saas_global');
  const scopedEventId = tenantId ? `${tenantId}:${normalized.eventId}` : normalized.eventId;

  if (!db) {
    return {
      success: true,
      eventId: normalized.eventId,
      network,
      commissionCents: effectiveCommissionCents,
      platformFeeCents: 0,
      isIdempotentDuplicate: false,
    };
  }

  try {
    return await persistPostbackToD1({
      db, tenantId, network, rawBody, payload, normalized,
      resolvedNiche, effectiveCommissionCents, scopedEventId, isReversal,
    });
  } catch (err) {
    logger.error('[saas-crypto-postback] D1 write failed', {
      eventId: normalized.eventId,
      error: err instanceof Error ? err.message : String(err),
    });
    return invalid('DB_WRITE_FAILED', normalized.eventId);
  }
}
