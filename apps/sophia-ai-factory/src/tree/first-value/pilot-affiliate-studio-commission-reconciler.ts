/**
 * Commission ownership resolution and Domain B `workspace_external_commissions`
 * reconciliation helpers for Pilot Affiliate Campaign Studio.
 *
 * Layer: tree/first-value (imports seed + sibling types only)
 * @module tree/first-value/pilot-affiliate-studio-commission-reconciler
 */

import type { D1Database } from '@cloudflare/workers-types';
import {
  AmbiguousLegacyCommissionOwnershipError,
  type CommissionWriteContext,
  type LegacyOwnership,
  type PerfDbRow,
} from './pilot-affiliate-studio-types';

interface LegacyCommissionRow {
  id: string;
  campaign_id: string | null;
  external_tx_id: string;
  commission_cents: number;
  status: string;
  raw_payload: string | null;
}

export async function resolveLegacyCommissionOwnership(
  d1: D1Database,
  args: {
    readonly orgId: string;
    readonly userId: string;
    readonly campaignId: string;
    readonly externalRefId: string;
    readonly legacyTxId: string;
    readonly status: 'pending' | 'approved' | 'reversed';
  },
): Promise<LegacyOwnership> {
  const legacyRow = await d1
    .prepare(
      `SELECT id, campaign_id, external_tx_id, commission_cents, status, raw_payload
       FROM workspace_external_commissions
       WHERE tenant_id = ? AND network = 'customer_partner_report'
         AND external_tx_id = ? AND status = ?
       LIMIT 1`,
    )
    .bind(args.orgId, args.legacyTxId, args.status)
    .first<LegacyCommissionRow>();

  if (!legacyRow) return 'none';

  // 1. Check campaign ownership in pilot_affiliate_campaigns (authoritative)
  if (legacyRow.campaign_id) {
    const camp = await d1
      .prepare(`SELECT user_id FROM pilot_affiliate_campaigns WHERE id = ? AND org_id = ? LIMIT 1`)
      .bind(legacyRow.campaign_id, args.orgId)
      .first<{ user_id: string }>();

    if (camp) {
      return camp.user_id === args.userId ? 'owned_by_caller' : 'owned_by_other_user';
    }
  }

  // 2. Fallback: check unambiguous owner in pilot_affiliate_performance_entries
  const perfOwners = await d1
    .prepare(
      `SELECT DISTINCT user_id FROM pilot_affiliate_performance_entries
       WHERE org_id = ? AND external_ref_id = ?`,
    )
    .bind(args.orgId, args.externalRefId)
    .all<{ user_id: string }>();
  const distinctOwners = (perfOwners.results ?? []).map((r) => r.user_id);
  if (distinctOwners.length === 1) {
    return distinctOwners[0] === args.userId ? 'owned_by_caller' : 'owned_by_other_user';
  }

  // 3. Ambiguous legacy row (no verifiable single owner) -> fail closed!
  throw new AmbiguousLegacyCommissionOwnershipError(args.orgId, args.externalRefId);
}

export async function insertCommissionAtomically(
  ctx: CommissionWriteContext,
  params: {
    readonly id: string;
    readonly scopedTxId: string;
    readonly legacyTxId: string;
    readonly eventType: string;
    readonly status: 'pending' | 'approved' | 'reversed';
    readonly commissionCents: number;
    readonly legacyOwnership: LegacyOwnership;
  },
): Promise<void> {
  if (params.legacyOwnership === 'owned_by_caller') {
    // Historical legacy row already credited this caller's economic event — never double-credit
    return;
  }

  await ctx.d1
    .prepare(
      `INSERT INTO workspace_external_commissions
       (id, tenant_id, campaign_id, network, niche, external_tx_id, event_type, status,
        gross_amount_cents, commission_cents, platform_fee_cents, currency, raw_payload,
        occurred_at, created_at)
       SELECT ?, ?, ?, 'customer_partner_report', ?, ?, ?, ?,
              0, ?, 0, ?, ?, ?, ?
       WHERE NOT EXISTS (
         SELECT 1 FROM workspace_external_commissions
         WHERE tenant_id = ? AND network = 'customer_partner_report' AND status = ?
           AND (external_tx_id = ? OR (external_tx_id = ? AND campaign_id = ?))
       )
       ON CONFLICT (tenant_id, network, external_tx_id, status) DO NOTHING`,
    )
    .bind(
      params.id,
      ctx.input.orgId,
      ctx.input.campaignId,
      ctx.niche,
      params.scopedTxId,
      params.eventType,
      params.status,
      params.commissionCents,
      ctx.currency,
      ctx.rawMeta,
      ctx.input.nowMs,
      ctx.input.nowMs,
      ctx.input.orgId,
      params.status,
      params.scopedTxId,
      params.legacyTxId,
      ctx.input.campaignId,
    )
    .run();
}

export async function writeNewPerformanceCommissions(
  ctx: CommissionWriteContext,
  eventKind: 'report' | 'reversal' | 'correction',
  pendingLegacyOwnership: LegacyOwnership,
  confirmedLegacyOwnership: LegacyOwnership,
): Promise<void> {
  const { input } = ctx;
  if (eventKind === 'reversal') {
    await insertCommissionAtomically(ctx, {
      id: `wec_rev_${input.id}`,
      scopedTxId: `${input.userId}:${input.externalRefId}:reversed`,
      legacyTxId: `${input.externalRefId}:reversed`,
      eventType: 'partner_statement_reversed',
      status: 'reversed',
      commissionCents: -Math.abs(input.confirmedCommissionCents || input.pendingCommissionCents),
      legacyOwnership: 'none',
    });
    return;
  }

  if (input.pendingCommissionCents > 0) {
    await insertCommissionAtomically(ctx, {
      id: `wec_pend_${input.id}`,
      scopedTxId: `${input.userId}:${input.externalRefId}:pending`,
      legacyTxId: `${input.externalRefId}:pending`,
      eventType: 'partner_statement_pending',
      status: 'pending',
      commissionCents: input.pendingCommissionCents,
      legacyOwnership: pendingLegacyOwnership,
    });
  }

  if (input.confirmedCommissionCents > 0) {
    await insertCommissionAtomically(ctx, {
      id: `wec_conf_${input.id}`,
      scopedTxId: `${input.userId}:${input.externalRefId}:confirmed`,
      legacyTxId: `${input.externalRefId}:confirmed`,
      eventType: 'partner_statement_confirmed',
      status: 'approved',
      commissionCents: input.confirmedCommissionCents,
      legacyOwnership: confirmedLegacyOwnership,
    });
  }
}

export async function applyPendingToConfirmedTransition(
  ctx: CommissionWriteContext,
  existingRow: PerfDbRow,
  confirmedLegacyOwnership: LegacyOwnership,
): Promise<void> {
  const { d1, input } = ctx;
  await d1
    .prepare(
      `UPDATE pilot_affiliate_performance_entries
       SET pending_commission_cents = 0, confirmed_commission_cents = ?, updated_at_iso = ?
       WHERE id = ? AND org_id = ? AND user_id = ?`,
    )
    .bind(input.confirmedCommissionCents, input.nowIso, existingRow.id, input.orgId, input.userId)
    .run();

  // Zero out pending ledger row (scoped or owned-legacy) so pending + approved are never double-counted
  await d1
    .prepare(
      `UPDATE workspace_external_commissions
       SET commission_cents = 0
       WHERE tenant_id = ? AND network = 'customer_partner_report' AND status = 'pending'
         AND (external_tx_id = ? OR (external_tx_id = ? AND campaign_id = ?))`,
    )
    .bind(
      input.orgId,
      `${input.userId}:${input.externalRefId}:pending`,
      `${input.externalRefId}:pending`,
      input.campaignId,
    )
    .run();

  await insertCommissionAtomically(ctx, {
    id: `wec_conf_${input.id}`,
    scopedTxId: `${input.userId}:${input.externalRefId}:confirmed`,
    legacyTxId: `${input.externalRefId}:confirmed`,
    eventType: 'partner_statement_confirmed',
    status: 'approved',
    commissionCents: input.confirmedCommissionCents,
    legacyOwnership: confirmedLegacyOwnership,
  });
}

export async function applyExistingReversal(
  ctx: CommissionWriteContext,
  existingRow: PerfDbRow,
): Promise<boolean> {
  const { d1, input, niche, currency, rawMeta } = ctx;
  const reversalAmount = Math.abs(
    input.confirmedCommissionCents || Number(existingRow.confirmed_commission_cents),
  );
  const revRes = await d1
    .prepare(
      `INSERT INTO workspace_external_commissions
       (id, tenant_id, campaign_id, network, niche, external_tx_id, event_type, status,
        gross_amount_cents, commission_cents, platform_fee_cents, currency, raw_payload,
        occurred_at, created_at)
       VALUES (?, ?, ?, 'customer_partner_report', ?, ?, 'partner_statement_reversed', 'reversed',
               0, ?, 0, ?, ?, ?, ?)
       ON CONFLICT (tenant_id, network, external_tx_id, status) DO NOTHING`,
    )
    .bind(
      `wec_rev_${input.id}`,
      input.orgId,
      input.campaignId,
      niche,
      `${input.userId}:${input.externalRefId}:reversed`,
      -reversalAmount,
      currency,
      rawMeta,
      input.nowMs,
      input.nowMs,
    )
    .run();

  await d1
    .prepare(
      `UPDATE pilot_affiliate_performance_entries
       SET pending_commission_cents = 0, confirmed_commission_cents = 0, updated_at_iso = ?
       WHERE id = ? AND org_id = ? AND user_id = ?`,
    )
    .bind(input.nowIso, existingRow.id, input.orgId, input.userId)
    .run();

  return Number(revRes.meta?.changes ?? 0) === 0;
}

export async function applyExistingCorrection(
  ctx: CommissionWriteContext,
  existingRow: PerfDbRow,
): Promise<boolean> {
  const { d1, input } = ctx;
  const alreadySame =
    Number(existingRow.pending_commission_cents) === input.pendingCommissionCents &&
    Number(existingRow.confirmed_commission_cents) === input.confirmedCommissionCents;

  if (alreadySame) return true;

  const auditPayload = JSON.stringify({
    provenance: 'customer_reported_partner_statement',
    reportSource: input.reportSource,
    reportPeriod: input.reportPeriod,
    userId: input.userId,
    eventKind: 'correction',
    previousConfirmedCommissionCents: Number(existingRow.confirmed_commission_cents),
    correctedConfirmedCommissionCents: input.confirmedCommissionCents,
    correctedAtIso: input.nowIso,
  });

  await d1
    .prepare(
      `UPDATE pilot_affiliate_performance_entries
       SET pending_commission_cents = ?, confirmed_commission_cents = ?, notes = ?, updated_at_iso = ?
       WHERE id = ? AND org_id = ? AND user_id = ?`,
    )
    .bind(
      input.pendingCommissionCents,
      input.confirmedCommissionCents,
      input.notes,
      input.nowIso,
      existingRow.id,
      input.orgId,
      input.userId,
    )
    .run();

  await d1
    .prepare(
      `UPDATE workspace_external_commissions
       SET commission_cents = ?, raw_payload = ?
       WHERE tenant_id = ? AND network = 'customer_partner_report' AND status = 'approved'
         AND (external_tx_id = ? OR (external_tx_id = ? AND campaign_id = ?))`,
    )
    .bind(
      input.confirmedCommissionCents,
      auditPayload,
      input.orgId,
      `${input.userId}:${input.externalRefId}:confirmed`,
      `${input.externalRefId}:confirmed`,
      input.campaignId,
    )
    .run();

  return false;
}

export async function reconcileExistingPerformanceEntry(
  ctx: CommissionWriteContext,
  eventKind: 'report' | 'reversal' | 'correction',
  confirmedLegacyOwnership: LegacyOwnership,
): Promise<boolean> {
  const { d1, input } = ctx;
  const existingRow = await d1
    .prepare(
      `SELECT * FROM pilot_affiliate_performance_entries
       WHERE org_id = ? AND user_id = ? AND external_ref_id = ? LIMIT 1`,
    )
    .bind(input.orgId, input.userId, input.externalRefId)
    .first<PerfDbRow>();

  if (!existingRow) return true;

  const isPendingToConfirmed =
    eventKind === 'report' &&
    Number(existingRow.pending_commission_cents) > 0 &&
    input.pendingCommissionCents === 0 &&
    input.confirmedCommissionCents > 0 &&
    Number(existingRow.confirmed_commission_cents) === 0;

  if (isPendingToConfirmed) {
    await applyPendingToConfirmedTransition(ctx, existingRow, confirmedLegacyOwnership);
    return false;
  }
  if (eventKind === 'reversal') {
    return applyExistingReversal(ctx, existingRow);
  }
  if (eventKind === 'correction') {
    return applyExistingCorrection(ctx, existingRow);
  }
  return true;
}
