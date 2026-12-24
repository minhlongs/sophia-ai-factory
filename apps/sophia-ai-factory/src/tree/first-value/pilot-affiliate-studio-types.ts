/**
 * Types, DB row mappers, hashing helper, and error classes for Pilot Affiliate
 * Campaign Studio repository.
 *
 * Layer: tree/first-value (imports seed only)
 * @module tree/first-value/pilot-affiliate-studio-types
 */

import type { D1Database } from '@cloudflare/workers-types';
import type {
  AffiliateCampaignPack,
  AffiliateStudioVertical,
} from '@/seed/ai/affiliate-campaign-prompt';

export interface PilotAffiliateOfferRecord {
  readonly id: string;
  readonly orgId: string;
  readonly userId: string;
  readonly vertical: AffiliateStudioVertical;
  readonly productName: string;
  readonly officialWebsiteUrl: string;
  readonly referralUrl: string;
  readonly commissionTerms: string;
  readonly targetAudience: string;
  readonly targetMarket: string;
  readonly productInfoSource: string;
  readonly status: 'active' | 'archived';
  readonly createdAtIso: string;
  readonly updatedAtIso: string;
}

export interface PilotAffiliateCampaignRecord {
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
  readonly reviewState: 'pending_review' | 'approved' | 'rejected';
  readonly version: number;
  readonly pack: AffiliateCampaignPack;
  readonly estimatedAiCostMicroUsd: number;
  readonly approvedAtIso: string | null;
  readonly approvedByUserId: string | null;
  readonly rejectedAtIso: string | null;
  readonly rejectionReason: string | null;
  readonly createdAtIso: string;
  readonly updatedAtIso: string;
}

export interface PilotAffiliatePerformanceEntry {
  readonly id: string;
  readonly orgId: string;
  readonly userId: string;
  readonly campaignId: string;
  readonly offerId: string;
  readonly reportSource: string;
  readonly reportPeriod: string;
  readonly externalRefId: string;
  readonly clicksCount: number | null;
  readonly signupsCount: number;
  readonly qualifiedConversions: number;
  readonly pendingCommissionCents: number;
  readonly confirmedCommissionCents: number;
  readonly currency: string;
  readonly notes: string | null;
  readonly createdAtIso: string;
  readonly updatedAtIso: string;
}

export interface OfferDbRow {
  id: string;
  org_id: string;
  user_id: string;
  vertical: AffiliateStudioVertical;
  product_name: string;
  official_website_url: string;
  referral_url: string;
  commission_terms: string;
  target_audience: string;
  target_market: string;
  product_info_source: string;
  status: 'active' | 'archived';
  created_at_iso: string;
  updated_at_iso: string;
}

export interface CampaignDbRow {
  id: string;
  org_id: string;
  user_id: string;
  offer_id: string;
  idempotency_key: string;
  payload_hash: string;
  vertical: AffiliateStudioVertical;
  campaign_name: string;
  referral_url: string;
  target_market: string;
  provenance: 'fixture_simulated' | 'live_provider';
  provenance_label: string;
  review_state: 'pending_review' | 'approved' | 'rejected';
  version: number;
  campaign_pack_json: string;
  estimated_ai_cost_microusd: number;
  approved_at_iso: string | null;
  approved_by_user_id: string | null;
  rejected_at_iso: string | null;
  rejection_reason: string | null;
  created_at_iso: string;
  updated_at_iso: string;
}

export interface PerfDbRow {
  id: string;
  org_id: string;
  user_id: string;
  campaign_id: string;
  offer_id: string;
  report_source: string;
  report_period: string;
  external_ref_id: string;
  clicks_count: number | null;
  signups_count: number;
  qualified_conversions: number;
  pending_commission_cents: number;
  confirmed_commission_cents: number;
  currency: string;
  notes: string | null;
  created_at_iso: string;
  updated_at_iso: string;
}

export interface PartnerPerformanceReportInput {
  readonly id: string;
  readonly orgId: string;
  readonly userId: string;
  readonly campaignId: string;
  readonly offerId: string;
  readonly vertical: AffiliateStudioVertical;
  readonly reportSource: string;
  readonly reportPeriod: string;
  readonly externalRefId: string;
  readonly clicksCount: number | null;
  readonly signupsCount: number;
  readonly qualifiedConversions: number;
  readonly pendingCommissionCents: number;
  readonly confirmedCommissionCents: number;
  readonly currency: string;
  readonly notes: string | null;
  readonly nowIso: string;
  readonly nowMs: number;
  readonly eventKind?: 'report' | 'reversal' | 'correction';
}

export type LegacyOwnership = 'none' | 'owned_by_caller' | 'owned_by_other_user';

export interface CommissionWriteContext {
  readonly d1: D1Database;
  readonly input: PartnerPerformanceReportInput;
  readonly currency: string;
  readonly niche: string;
  readonly rawMeta: string;
}

export class AmbiguousLegacyCommissionOwnershipError extends Error {
  readonly code = 'AMBIGUOUS_LEGACY_COMMISSION_OWNERSHIP' as const;
  readonly orgId: string;
  readonly externalRefId: string;

  constructor(orgId: string, externalRefId: string) {
    super(
      `Ambiguous legacy commission ownership for org=${orgId} external_ref_id=${externalRefId}; refusing to infer owner or create duplicate credit.`,
    );
    this.name = 'AmbiguousLegacyCommissionOwnershipError';
    this.orgId = orgId;
    this.externalRefId = externalRefId;
  }
}

export function mapOfferRow(r: OfferDbRow): PilotAffiliateOfferRecord {
  return {
    id: r.id,
    orgId: r.org_id,
    userId: r.user_id,
    vertical: r.vertical,
    productName: r.product_name,
    officialWebsiteUrl: r.official_website_url,
    referralUrl: r.referral_url,
    commissionTerms: r.commission_terms,
    targetAudience: r.target_audience,
    targetMarket: r.target_market,
    productInfoSource: r.product_info_source,
    status: r.status,
    createdAtIso: r.created_at_iso,
    updatedAtIso: r.updated_at_iso,
  };
}

export function mapCampaignRow(r: CampaignDbRow): PilotAffiliateCampaignRecord {
  return {
    id: r.id,
    orgId: r.org_id,
    userId: r.user_id,
    offerId: r.offer_id,
    idempotencyKey: r.idempotency_key,
    payloadHash: r.payload_hash,
    vertical: r.vertical,
    campaignName: r.campaign_name,
    referralUrl: r.referral_url,
    targetMarket: r.target_market,
    provenance: r.provenance,
    provenanceLabel: r.provenance_label,
    reviewState: r.review_state,
    version: Number(r.version),
    pack: JSON.parse(r.campaign_pack_json) as AffiliateCampaignPack,
    estimatedAiCostMicroUsd: Number(r.estimated_ai_cost_microusd ?? 0),
    approvedAtIso: r.approved_at_iso,
    approvedByUserId: r.approved_by_user_id,
    rejectedAtIso: r.rejected_at_iso,
    rejectionReason: r.rejection_reason,
    createdAtIso: r.created_at_iso,
    updatedAtIso: r.updated_at_iso,
  };
}

export function mapPerfRow(r: PerfDbRow): PilotAffiliatePerformanceEntry {
  return {
    id: r.id,
    orgId: r.org_id,
    userId: r.user_id,
    campaignId: r.campaign_id,
    offerId: r.offer_id,
    reportSource: r.report_source,
    reportPeriod: r.report_period,
    externalRefId: r.external_ref_id,
    clicksCount: r.clicks_count === null || r.clicks_count === undefined ? null : Number(r.clicks_count),
    signupsCount: Number(r.signups_count ?? 0),
    qualifiedConversions: Number(r.qualified_conversions ?? 0),
    pendingCommissionCents: Number(r.pending_commission_cents ?? 0),
    confirmedCommissionCents: Number(r.confirmed_commission_cents ?? 0),
    currency: r.currency || 'USD',
    notes: r.notes,
    createdAtIso: r.created_at_iso,
    updatedAtIso: r.updated_at_iso,
  };
}

export async function sha256Hex(value: string): Promise<string> {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}
