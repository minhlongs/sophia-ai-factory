/**
 * D1 Repository for Pilot Affiliate Campaign Studio (`pilot_affiliate_offers`,
 * `pilot_affiliate_campaigns`, `pilot_affiliate_performance_entries`, and
 * Domain B `workspace_external_commissions` ledger sync).
 *
 * Layer: tree/first-value (imports seed + tree only)
 * @module tree/first-value/pilot-affiliate-studio-repo
 */

import type { D1Database } from '@cloudflare/workers-types';
import type {
  AffiliateCampaignPack,
  AffiliateStudioVertical,
} from '@/seed/ai/affiliate-campaign-prompt';
import {
  mapCampaignRow,
  mapOfferRow,
  type CampaignDbRow,
  type OfferDbRow,
  type PilotAffiliateCampaignRecord,
  type PilotAffiliateOfferRecord,
} from './pilot-affiliate-studio-types';

export {
  AmbiguousLegacyCommissionOwnershipError,
  sha256Hex,
  type PilotAffiliateCampaignRecord,
  type PilotAffiliateOfferRecord,
  type PilotAffiliatePerformanceEntry,
} from './pilot-affiliate-studio-types';

export {
  getPartnerPerformanceEntryByRef,
  listPartnerPerformanceEntries,
  listPartnerPerformanceEntriesForOrgAdmin,
  recordPartnerPerformanceReport,
} from './pilot-affiliate-studio-performance-repo';

export async function insertPilotAffiliateOffer(
  d1: D1Database,
  input: Omit<PilotAffiliateOfferRecord, 'status' | 'updatedAtIso'>,
): Promise<PilotAffiliateOfferRecord> {
  await d1
    .prepare(
      `INSERT INTO pilot_affiliate_offers
       (id, org_id, user_id, vertical, product_name, official_website_url, referral_url,
        commission_terms, target_audience, target_market, product_info_source, status,
        created_at_iso, updated_at_iso)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?)`,
    )
    .bind(
      input.id,
      input.orgId,
      input.userId,
      input.vertical,
      input.productName,
      input.officialWebsiteUrl,
      input.referralUrl,
      input.commissionTerms,
      input.targetAudience,
      input.targetMarket,
      input.productInfoSource,
      input.createdAtIso,
      input.createdAtIso,
    )
    .run();

  return { ...input, status: 'active', updatedAtIso: input.createdAtIso };
}

export async function getPilotAffiliateOfferById(
  d1: D1Database,
  args: { readonly offerId: string; readonly orgId: string; readonly userId: string },
): Promise<PilotAffiliateOfferRecord | null> {
  const row = await d1
    .prepare(
      `SELECT * FROM pilot_affiliate_offers
       WHERE id = ? AND org_id = ? AND user_id = ? AND status = 'active' LIMIT 1`,
    )
    .bind(args.offerId, args.orgId, args.userId)
    .first<OfferDbRow>();
  return row ? mapOfferRow(row) : null;
}

export async function listPilotAffiliateOffers(
  d1: D1Database,
  args: { readonly orgId: string; readonly userId: string; readonly limit?: number },
): Promise<readonly PilotAffiliateOfferRecord[]> {
  const res = await d1
    .prepare(
      `SELECT * FROM pilot_affiliate_offers
       WHERE org_id = ? AND user_id = ? AND status = 'active'
       ORDER BY created_at_iso DESC LIMIT ?`,
    )
    .bind(args.orgId, args.userId, args.limit ?? 25)
    .all<OfferDbRow>();
  return (res.results ?? []).map(mapOfferRow);
}

export async function archivePilotAffiliateOffer(
  d1: D1Database,
  args: { readonly offerId: string; readonly orgId: string; readonly userId: string; readonly nowIso: string },
): Promise<boolean> {
  const res = await d1
    .prepare(
      `UPDATE pilot_affiliate_offers SET status = 'archived', updated_at_iso = ?
       WHERE id = ? AND org_id = ? AND user_id = ? AND status = 'active'`,
    )
    .bind(args.nowIso, args.offerId, args.orgId, args.userId)
    .run();
  return Number(res.meta?.changes ?? 0) > 0;
}

export async function findPilotCampaignByIdempotency(
  d1: D1Database,
  args: { readonly orgId: string; readonly userId: string; readonly idempotencyKey: string },
): Promise<PilotAffiliateCampaignRecord | null> {
  const row = await d1
    .prepare(
      `SELECT * FROM pilot_affiliate_campaigns
       WHERE org_id = ? AND user_id = ? AND idempotency_key = ? LIMIT 1`,
    )
    .bind(args.orgId, args.userId, args.idempotencyKey)
    .first<CampaignDbRow>();
  return row ? mapCampaignRow(row) : null;
}

export async function getPilotAffiliateCampaignById(
  d1: D1Database,
  args: { readonly campaignId: string; readonly orgId: string; readonly userId: string },
): Promise<PilotAffiliateCampaignRecord | null> {
  const row = await d1
    .prepare(
      `SELECT * FROM pilot_affiliate_campaigns WHERE id = ? AND org_id = ? AND user_id = ? LIMIT 1`,
    )
    .bind(args.campaignId, args.orgId, args.userId)
    .first<CampaignDbRow>();
  return row ? mapCampaignRow(row) : null;
}

export async function listPilotAffiliateCampaigns(
  d1: D1Database,
  args: { readonly orgId: string; readonly userId: string; readonly limit?: number },
): Promise<readonly PilotAffiliateCampaignRecord[]> {
  const res = await d1
    .prepare(
      `SELECT * FROM pilot_affiliate_campaigns
       WHERE org_id = ? AND user_id = ?
       ORDER BY created_at_iso DESC LIMIT ?`,
    )
    .bind(args.orgId, args.userId, args.limit ?? 25)
    .all<CampaignDbRow>();
  return (res.results ?? []).map(mapCampaignRow);
}

export async function insertPilotAffiliateCampaign(
  d1: D1Database,
  input: {
    readonly id: string;
    readonly orgId: string;
    readonly userId: string;
    readonly offerId: string;
    readonly idempotencyKey: string;
    readonly payloadHash: string;
    readonly vertical: AffiliateStudioVertical;
    readonly campaignName: string;
    readonly referralUrl: string;
    readonly targetMarket: string;
    readonly provenance: 'fixture_simulated' | 'live_provider';
    readonly provenanceLabel: string;
    readonly pack: AffiliateCampaignPack;
    readonly estimatedAiCostMicroUsd: number;
    readonly nowIso: string;
  },
): Promise<
  | { readonly outcome: 'created'; readonly record: PilotAffiliateCampaignRecord }
  | { readonly outcome: 'replayed'; readonly record: PilotAffiliateCampaignRecord }
  | { readonly outcome: 'conflict'; readonly existingId: string }
> {
  const res = await d1
    .prepare(
      `INSERT INTO pilot_affiliate_campaigns
       (id, org_id, user_id, offer_id, idempotency_key, payload_hash, vertical, campaign_name,
        referral_url, target_market, provenance, provenance_label, review_state, version,
        campaign_pack_json, estimated_ai_cost_microusd, created_at_iso, updated_at_iso)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending_review', 1, ?, ?, ?, ?)
       ON CONFLICT (org_id, user_id, idempotency_key) DO NOTHING`,
    )
    .bind(
      input.id,
      input.orgId,
      input.userId,
      input.offerId,
      input.idempotencyKey,
      input.payloadHash,
      input.vertical,
      input.campaignName,
      input.referralUrl,
      input.targetMarket,
      input.provenance,
      input.provenanceLabel,
      JSON.stringify(input.pack),
      input.estimatedAiCostMicroUsd,
      input.nowIso,
      input.nowIso,
    )
    .run();

  if (Number(res.meta?.changes ?? 0) > 0) {
    const created = await getPilotAffiliateCampaignById(d1, {
      campaignId: input.id,
      orgId: input.orgId,
      userId: input.userId,
    });
    if (!created) throw new Error('Failed to load created affiliate campaign');
    return { outcome: 'created', record: created };
  }

  const existing = await findPilotCampaignByIdempotency(d1, {
    orgId: input.orgId,
    userId: input.userId,
    idempotencyKey: input.idempotencyKey,
  });
  if (!existing) throw new Error('Idempotent campaign row missing');
  if (existing.payloadHash !== input.payloadHash) {
    return { outcome: 'conflict', existingId: existing.id };
  }
  return { outcome: 'replayed', record: existing };
}

export async function updatePilotAffiliateCampaignPack(
  d1: D1Database,
  args: {
    readonly campaignId: string;
    readonly orgId: string;
    readonly userId: string;
    readonly expectedVersion: number;
    readonly pack: AffiliateCampaignPack;
    readonly nowIso: string;
  },
): Promise<
  | { readonly outcome: 'updated'; readonly record: PilotAffiliateCampaignRecord }
  | { readonly outcome: 'not_found' }
  | { readonly outcome: 'stale_version'; readonly currentVersion: number }
  | { readonly outcome: 'already_finalized'; readonly record: PilotAffiliateCampaignRecord }
> {
  const existing = await getPilotAffiliateCampaignById(d1, {
    campaignId: args.campaignId,
    orgId: args.orgId,
    userId: args.userId,
  });
  if (!existing) return { outcome: 'not_found' };
  if (existing.reviewState !== 'pending_review') {
    return { outcome: 'already_finalized', record: existing };
  }
  if (existing.version !== args.expectedVersion) {
    return { outcome: 'stale_version', currentVersion: existing.version };
  }

  const res = await d1
    .prepare(
      `UPDATE pilot_affiliate_campaigns
       SET campaign_name = ?, campaign_pack_json = ?, version = version + 1, updated_at_iso = ?
       WHERE id = ? AND org_id = ? AND user_id = ? AND version = ? AND review_state = 'pending_review'`,
    )
    .bind(
      args.pack.campaignTitle,
      JSON.stringify(args.pack),
      args.nowIso,
      args.campaignId,
      args.orgId,
      args.userId,
      args.expectedVersion,
    )
    .run();

  if (Number(res.meta?.changes ?? 0) === 0) {
    const fresh = await getPilotAffiliateCampaignById(d1, {
      campaignId: args.campaignId,
      orgId: args.orgId,
      userId: args.userId,
    });
    return { outcome: 'stale_version', currentVersion: fresh?.version ?? existing.version };
  }

  const updated = await getPilotAffiliateCampaignById(d1, {
    campaignId: args.campaignId,
    orgId: args.orgId,
    userId: args.userId,
  });
  if (!updated) return { outcome: 'not_found' };
  return { outcome: 'updated', record: updated };
}

export async function approvePilotAffiliateCampaign(
  d1: D1Database,
  args: {
    readonly campaignId: string;
    readonly orgId: string;
    readonly userId: string;
    readonly expectedVersion: number;
    readonly nowIso: string;
  },
): Promise<
  | { readonly outcome: 'approved' | 'already_approved'; readonly record: PilotAffiliateCampaignRecord }
  | { readonly outcome: 'already_finalized'; readonly record: PilotAffiliateCampaignRecord }
  | { readonly outcome: 'not_found' }
  | { readonly outcome: 'stale_version'; readonly currentVersion: number }
> {
  const existing = await getPilotAffiliateCampaignById(d1, {
    campaignId: args.campaignId,
    orgId: args.orgId,
    userId: args.userId,
  });
  if (!existing) return { outcome: 'not_found' };
  if (existing.reviewState === 'approved') {
    return { outcome: 'already_approved', record: existing };
  }
  if (existing.reviewState !== 'pending_review') {
    return { outcome: 'already_finalized', record: existing };
  }
  if (existing.version !== args.expectedVersion) {
    return { outcome: 'stale_version', currentVersion: existing.version };
  }

  const res = await d1
    .prepare(
      `UPDATE pilot_affiliate_campaigns
       SET review_state = 'approved', approved_at_iso = ?, approved_by_user_id = ?,
           version = version + 1, updated_at_iso = ?
       WHERE id = ? AND org_id = ? AND user_id = ? AND version = ? AND review_state = 'pending_review'`,
    )
    .bind(
      args.nowIso,
      args.userId,
      args.nowIso,
      args.campaignId,
      args.orgId,
      args.userId,
      args.expectedVersion,
    )
    .run();

  if (Number(res.meta?.changes ?? 0) === 0) {
    const fresh = await getPilotAffiliateCampaignById(d1, {
      campaignId: args.campaignId,
      orgId: args.orgId,
      userId: args.userId,
    });
    if (fresh?.reviewState === 'approved') {
      return { outcome: 'already_approved', record: fresh };
    }
    return { outcome: 'stale_version', currentVersion: fresh?.version ?? existing.version };
  }

  const updated = await getPilotAffiliateCampaignById(d1, {
    campaignId: args.campaignId,
    orgId: args.orgId,
    userId: args.userId,
  });
  if (!updated) return { outcome: 'not_found' };
  return { outcome: 'approved', record: updated };
}
