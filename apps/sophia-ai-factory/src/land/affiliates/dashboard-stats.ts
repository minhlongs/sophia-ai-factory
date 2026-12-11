/**
 * Affiliate Dashboard Stats — aggregate primitives backing /dashboard/affiliate page.
 * Tenant-scoped via JOIN on affiliate_links.user_id = affiliateId and unioned with
 * ClickBank affiliate_clicks / affiliate_conversions when queried in the user's own
 * workspace (tenantId === affiliateId, preventing cross-tenant leakage).
 * @module land/affiliates/dashboard-stats
 */

import { getD1 } from '@/seed/db/client';

export interface AffiliateClickStats {
  totalClicks: number;
  totalConversions: number;
  totalCommissionUsd: number;
  epc: number;
}

export interface ConversionFeedRow {
  conversionId: string;
  linkId: string;
  offerId: string;
  networkTransactionId: string;
  grossAmountUsd: number;
  commissionUsd: number;
  status: 'pending' | 'approved' | 'rejected' | 'paid';
  attributedAt: number;
  videoId?: string | null;
  campaignId?: string | null;
}

export async function getAffiliateClickStats(
  tenantId: string,
  affiliateId: string,
  fromTs: number,
  toTs: number,
): Promise<AffiliateClickStats> {
  const db = await getD1();
  if (!db) throw new Error('D1 database binding not available');

  const clickRow = await db
    .prepare(
      `SELECT COUNT(*) AS total_clicks
       FROM (
         SELECT ce.id
         FROM click_events ce
         JOIN affiliate_links al ON al.id = ce.link_id
         WHERE ce.tenant_id = ? AND al.user_id = ? AND ce.clicked_at >= ? AND ce.clicked_at <= ?
         UNION ALL
         SELECT ac.id
         FROM affiliate_clicks ac
         WHERE ac.user_id = ? AND ? = ?
           AND COALESCE(CAST(strftime('%s', ac.created_at) AS INTEGER), 0) >= ?
           AND COALESCE(CAST(strftime('%s', ac.created_at) AS INTEGER), 0) <= ?
       )`,
    )
    .bind(tenantId, affiliateId, fromTs, toTs, affiliateId, tenantId, affiliateId, fromTs, toTs)
    .first<{ total_clicks: number }>();

  const convRow = await db
    .prepare(
      `SELECT COUNT(*) AS total_conversions,
              COALESCE(SUM(approved_commission), 0) AS total_commission
       FROM (
         SELECT CASE WHEN cv.status IN ('approved','paid') THEN cv.commission_usd ELSE 0 END AS approved_commission
         FROM conversion_events cv
         JOIN affiliate_links al ON al.id = cv.link_id
         WHERE cv.tenant_id = ? AND al.user_id = ? AND cv.attributed_at >= ? AND cv.attributed_at <= ?
         UNION ALL
         SELECT CASE WHEN ac.payout_status IN ('available','paid') THEN ac.commission_user ELSE 0 END AS approved_commission
         FROM affiliate_conversions ac
         WHERE ac.user_id = ? AND ? = ? AND ac.event_type = 'SALE'
           AND COALESCE(CAST(strftime('%s', ac.created_at) AS INTEGER), 0) >= ?
           AND COALESCE(CAST(strftime('%s', ac.created_at) AS INTEGER), 0) <= ?
       )`,
    )
    .bind(tenantId, affiliateId, fromTs, toTs, affiliateId, tenantId, affiliateId, fromTs, toTs)
    .first<{ total_conversions: number; total_commission: number }>();

  const totalClicks = Number(clickRow?.total_clicks ?? 0);
  const totalConversions = Number(convRow?.total_conversions ?? 0);
  const totalCommissionUsd = Number(convRow?.total_commission ?? 0);
  const epc = totalClicks > 0 ? totalCommissionUsd / totalClicks : 0;

  return { totalClicks, totalConversions, totalCommissionUsd, epc };
}

export async function getRecentConversions(
  tenantId: string,
  affiliateId: string,
  limit: number,
  offset: number,
): Promise<ConversionFeedRow[]> {
  const safeLimit = Math.max(1, Math.min(200, Math.floor(limit)));
  const safeOffset = Math.max(0, Math.floor(offset));
  const db = await getD1();
  if (!db) throw new Error('D1 database binding not available');

  const result = await db
    .prepare(
      `SELECT id, link_id, offer_id, network_transaction_id,
              gross_amount_usd, commission_usd, status, attributed_at,
              video_id, campaign_id
       FROM (
         SELECT cv.id,
                cv.link_id,
                al.offer_id,
                cv.network_transaction_id,
                cv.gross_amount_usd,
                cv.commission_usd,
                cv.status,
                cv.attributed_at,
                cv.video_id,
                cv.campaign_id
         FROM conversion_events cv
         JOIN affiliate_links al ON al.id = cv.link_id
         WHERE cv.tenant_id = ? AND al.user_id = ?
         UNION ALL
         SELECT ac.id,
                COALESCE(ac.click_id, ac.campaign_id, 'clickbank') AS link_id,
                COALESCE(ac.offer_id, 'clickbank') AS offer_id,
                'clickbank:' || ac.receipt AS network_transaction_id,
                ac.gross_amount AS gross_amount_usd,
                ac.commission_user AS commission_usd,
                CASE ac.payout_status
                  WHEN 'paid' THEN 'paid'
                  WHEN 'available' THEN 'approved'
                  WHEN 'reversed' THEN 'rejected'
                  ELSE 'pending'
                END AS status,
                COALESCE(CAST(strftime('%s', ac.created_at) AS INTEGER), 0) AS attributed_at,
                ac.video_id,
                ac.campaign_id
         FROM affiliate_conversions ac
         WHERE ac.user_id = ? AND ? = ? AND ac.event_type = 'SALE'
       )
       ORDER BY attributed_at DESC
       LIMIT ? OFFSET ?`,
    )
    .bind(tenantId, affiliateId, affiliateId, tenantId, affiliateId, safeLimit, safeOffset)
    .all<{
      id: string;
      link_id: string;
      offer_id: string;
      network_transaction_id: string;
      gross_amount_usd: number;
      commission_usd: number;
      status: 'pending' | 'approved' | 'rejected' | 'paid';
      attributed_at: number | null;
      video_id?: string | null;
      campaign_id?: string | null;
    }>();

  return (result.results ?? []).map((r) => ({
    conversionId: r.id,
    linkId: r.link_id,
    offerId: r.offer_id,
    networkTransactionId: r.network_transaction_id,
    grossAmountUsd: r.gross_amount_usd,
    commissionUsd: r.commission_usd,
    status: r.status,
    attributedAt: Number(r.attributed_at ?? 0),
    videoId: r.video_id ?? null,
    campaignId: r.campaign_id ?? null,
  }));
}
