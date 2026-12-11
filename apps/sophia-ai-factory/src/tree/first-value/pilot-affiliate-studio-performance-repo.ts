/**
 * Partner performance report repository for Pilot Affiliate Campaign Studio
 * (`pilot_affiliate_performance_entries`).
 *
 * Layer: tree/first-value (imports seed + sibling modules only)
 * @module tree/first-value/pilot-affiliate-studio-performance-repo
 */

import type { D1Database } from '@cloudflare/workers-types';
import { verifyWorkspaceRole } from '@/seed/auth/workspace-access';
import {
  mapPerfRow,
  type CommissionWriteContext,
  type PartnerPerformanceReportInput,
  type PerfDbRow,
  type PilotAffiliatePerformanceEntry,
} from './pilot-affiliate-studio-types';
import {
  reconcileExistingPerformanceEntry,
  resolveLegacyCommissionOwnership,
  writeNewPerformanceCommissions,
} from './pilot-affiliate-studio-commission-reconciler';

export async function recordPartnerPerformanceReport(
  d1: D1Database,
  input: PartnerPerformanceReportInput,
): Promise<{ readonly entry: PilotAffiliatePerformanceEntry; readonly duplicate: boolean }> {
  const currency = (input.currency || 'USD').trim().toUpperCase();
  const eventKind = input.eventKind ?? 'report';
  const niche = input.vertical === 'crypto' ? 'crypto_global' : 'saas_global';
  const rawMeta = JSON.stringify({
    provenance: 'customer_reported_partner_statement',
    reportSource: input.reportSource,
    reportPeriod: input.reportPeriod,
    userId: input.userId,
    eventKind,
  });

  // Fail-closed pre-check for legacy unprefixed rows before any ledger mutation
  const pendingLegacyOwnership =
    input.pendingCommissionCents > 0
      ? await resolveLegacyCommissionOwnership(d1, {
          orgId: input.orgId,
          userId: input.userId,
          campaignId: input.campaignId,
          externalRefId: input.externalRefId,
          legacyTxId: `${input.externalRefId}:pending`,
          status: 'pending',
        })
      : 'none';

  const confirmedLegacyOwnership =
    input.confirmedCommissionCents > 0 || eventKind === 'reversal' || eventKind === 'correction'
      ? await resolveLegacyCommissionOwnership(d1, {
          orgId: input.orgId,
          userId: input.userId,
          campaignId: input.campaignId,
          externalRefId: input.externalRefId,
          legacyTxId: `${input.externalRefId}:confirmed`,
          status: 'approved',
        })
      : 'none';

  const res = await d1
    .prepare(
      `INSERT INTO pilot_affiliate_performance_entries
       (id, org_id, user_id, campaign_id, offer_id, report_source, report_period, external_ref_id,
        clicks_count, signups_count, qualified_conversions, pending_commission_cents,
        confirmed_commission_cents, currency, notes, created_at_iso, updated_at_iso)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (org_id, user_id, external_ref_id) DO NOTHING`,
    )
    .bind(
      input.id,
      input.orgId,
      input.userId,
      input.campaignId,
      input.offerId,
      input.reportSource,
      input.reportPeriod,
      input.externalRefId,
      input.clicksCount,
      input.signupsCount,
      input.qualifiedConversions,
      input.pendingCommissionCents,
      input.confirmedCommissionCents,
      currency,
      input.notes,
      input.nowIso,
      input.nowIso,
    )
    .run();

  const ctx: CommissionWriteContext = { d1, input, currency, niche, rawMeta };
  const insertedNewPerf = Number(res.meta?.changes ?? 0) > 0;
  let duplicate = !insertedNewPerf;

  if (insertedNewPerf) {
    await writeNewPerformanceCommissions(ctx, eventKind, pendingLegacyOwnership, confirmedLegacyOwnership);
  } else {
    duplicate = await reconcileExistingPerformanceEntry(ctx, eventKind, confirmedLegacyOwnership);
  }

  const row = await d1
    .prepare(
      `SELECT * FROM pilot_affiliate_performance_entries
       WHERE org_id = ? AND user_id = ? AND external_ref_id = ? LIMIT 1`,
    )
    .bind(input.orgId, input.userId, input.externalRefId)
    .first<PerfDbRow>();
  if (!row) throw new Error('Failed to load recorded partner performance entry');
  return { entry: mapPerfRow(row), duplicate };
}

export async function getPartnerPerformanceEntryByRef(
  d1: D1Database,
  args: { readonly orgId: string; readonly userId: string; readonly externalRefId: string },
): Promise<PilotAffiliatePerformanceEntry | null> {
  const row = await d1
    .prepare(
      `SELECT * FROM pilot_affiliate_performance_entries
       WHERE org_id = ? AND user_id = ? AND external_ref_id = ? LIMIT 1`,
    )
    .bind(args.orgId, args.userId, args.externalRefId)
    .first<PerfDbRow>();
  return row ? mapPerfRow(row) : null;
}

export async function listPartnerPerformanceEntries(
  d1: D1Database,
  args: { readonly orgId: string; readonly userId: string; readonly limit?: number },
): Promise<readonly PilotAffiliatePerformanceEntry[]> {
  const res = await d1
    .prepare(
      `SELECT * FROM pilot_affiliate_performance_entries
       WHERE org_id = ? AND user_id = ?
       ORDER BY created_at_iso DESC LIMIT ?`,
    )
    .bind(args.orgId, args.userId, args.limit ?? 30)
    .all<PerfDbRow>();
  return (res.results ?? []).map(mapPerfRow);
}

/**
 * Organization-wide performance entry visibility for legitimate ADMIN/OWNER roles.
 * Fail-closed: verifies workspace RBAC (`ADMIN` minimum) against D1 before reading.
 */
export async function listPartnerPerformanceEntriesForOrgAdmin(
  d1: D1Database,
  args: { readonly orgId: string; readonly actorUserId: string; readonly limit?: number },
): Promise<
  | { readonly authorized: true; readonly entries: readonly PilotAffiliatePerformanceEntry[] }
  | { readonly authorized: false; readonly entries: readonly [] }
> {
  const isAdmin = await verifyWorkspaceRole(args.orgId, args.actorUserId, 'ADMIN', d1);
  if (!isAdmin) {
    return { authorized: false, entries: [] };
  }

  const res = await d1
    .prepare(
      `SELECT * FROM pilot_affiliate_performance_entries
       WHERE org_id = ?
       ORDER BY created_at_iso DESC LIMIT ?`,
    )
    .bind(args.orgId, args.limit ?? 100)
    .all<PerfDbRow>();
  return { authorized: true, entries: (res.results ?? []).map(mapPerfRow) };
}
