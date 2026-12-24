/**
 * Tenant-scoped receipt writer for legacy ecommerce affiliate webhooks
 * (AccessTrade, Amazon Associates, Awin, TikTok Shop).
 *
 * Writes to conversion_events — the existing commission-workflow table — with
 * the server-resolved workspace id. There is no global-tenant fallback: callers
 * must fail closed before reaching this writer when the tenant is unknown.
 *
 * Idempotency: conversion_events carries a GLOBAL unique key on
 * network_transaction_id with no network column, so two providers can collide
 * on the same raw transaction id (e.g. numeric order ids). New receipts are
 * therefore namespaced as `{network}:{provider_txn_id}`. One-time caveat:
 * a provider retry of a pre-migration (raw-id) row inserts a second,
 * namespaced row; same-network replays of namespaced rows stay exact no-ops.
 *
 * Layer: land/postback (Business Workflow)
 * @module land/postback/legacy-ecommerce-recorder
 */

export type LegacyConversionStatus = 'pending' | 'approved' | 'rejected' | 'refunded';

export interface LegacyEcommerceReceipt {
  tenantId: string;
  /** Legacy link row id (affiliate_links) or tracking link id; never 'unknown'. */
  linkId: string;
  clickId: string | null;
  /** Originating video id for closed-loop video -> conversion attribution (nullable). */
  videoId?: string | null;
  /** Originating campaign id/name for campaign-level attribution (nullable). */
  campaignId?: string | null;
  /** Canonical legacy slug: accesstrade | amazon | awin | tiktok_shop. */
  network: string;
  providerTxnId: string;
  grossAmountUsd: number;
  commissionUsd: number;
  status: LegacyConversionStatus;
  attributedAtSec: number;
}

export interface LegacyRecordResult {
  conversionEventId: string | null;
  duplicate: boolean;
  statusChanged: boolean;
  status: LegacyConversionStatus;
}

/** Receipt namespace: see module doc for the cross-provider collision rationale. */
export function namespacedTxnId(network: string, providerTxnId: string): string {
  return `${network}:${providerTxnId}`;
}

/**
 * conversion_events CHECK constraint (migration 0035) allows
 * ('pending','approved','rejected','paid'). Persist 'refunded' as 'rejected'
 * so real D1/SQLite CHECK enforcement succeeds while clawback treats both
 * 'rejected' and 'refunded' identically.
 */
function toPersistableStatus(status: LegacyConversionStatus): 'pending' | 'approved' | 'rejected' {
  return status === 'refunded' ? 'rejected' : status;
}

export async function recordLegacyEcommerceConversion(
  db: D1Database,
  receipt: LegacyEcommerceReceipt,
): Promise<LegacyRecordResult> {
  const candidateId = crypto.randomUUID();
  const nsTxnId = namespacedTxnId(receipt.network, receipt.providerTxnId);
  const dbStatus = toPersistableStatus(receipt.status);

  const res = await db
    .prepare(
      `INSERT INTO conversion_events
         (id, tenant_id, link_id, click_id, video_id, campaign_id,
          network_transaction_id, gross_amount_usd, commission_usd, status, attributed_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(network_transaction_id) DO UPDATE SET
         status = excluded.status,
         gross_amount_usd = CASE WHEN excluded.gross_amount_usd > 0 THEN excluded.gross_amount_usd ELSE conversion_events.gross_amount_usd END,
         commission_usd = CASE WHEN excluded.commission_usd > 0 THEN excluded.commission_usd ELSE conversion_events.commission_usd END
       WHERE conversion_events.tenant_id = excluded.tenant_id
         AND conversion_events.status NOT IN ('refunded', 'rejected', 'paid')
         AND NOT (conversion_events.status = 'approved' AND excluded.status = 'pending')
         AND conversion_events.status != excluded.status`,
    )
    .bind(
      candidateId,
      receipt.tenantId,
      receipt.linkId,
      receipt.clickId,
      receipt.videoId ?? null,
      receipt.campaignId ?? null,
      nsTxnId,
      receipt.grossAmountUsd,
      receipt.commissionUsd,
      dbStatus,
      receipt.attributedAtSec,
    )
    .run();

  const stored = await db
    .prepare(
      `SELECT id, status FROM conversion_events WHERE network_transaction_id = ? AND tenant_id = ? LIMIT 1`,
    )
    .bind(nsTxnId, receipt.tenantId)
    .first<{ id: string; status: string }>();

  if (!stored) {
    return {
      conversionEventId: null,
      duplicate: true,
      statusChanged: false,
      status: receipt.status,
    };
  }

  const conversionEventId = stored.id;
  const changes = res.meta?.changes ?? 0;

  if (changes === 0) {
    const existingStatus = stored.status as LegacyConversionStatus;
    return {
      conversionEventId,
      duplicate: true,
      statusChanged: false,
      status: existingStatus,
    };
  }

  const isFreshInsert = conversionEventId === candidateId;
  return {
    conversionEventId,
    duplicate: false,
    statusChanged: !isFreshInsert,
    status: receipt.status,
  };
}
