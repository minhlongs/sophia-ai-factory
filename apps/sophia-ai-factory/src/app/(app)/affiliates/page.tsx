export const dynamic = 'force-dynamic';

import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/seed/auth/better-auth-session';
import { getD1 } from '@/seed/db/client';
import type { AffiliateInviteRow, AffiliateOffer, AffiliatePartnerRow } from '@/seed/types/affiliate';
import {
  getAffiliateOffers,
  getPartnerLedgerStats,
  getPartnerSummary,
} from '@/tree/affiliates/affiliate-ledger-service';
import { AffiliateDiscoveryPanel } from '@/components/stitch/screens/affiliates/affiliate-discovery-panel';
import { U26ScreenSwitch } from '@/components/stitch/v2/u26/u26-screen-switch';
import type {
  U26Locale,
  U26PartnerRecord,
  U26TelemetryStats,
} from '@/components/stitch/v2/u26/u26-contract';

function normalizePartnerStatus(status: string): 'active' | 'pending' | 'suspended' {
  if (status === 'active' || status === 'accepted') {
    return 'active';
  }
  if (status === 'suspended' || status === 'revoked' || status === 'expired') {
    return 'suspended';
  }
  return 'pending';
}

interface ScopedPartnerCountRow {
  total_partners: number | null;
  active_partners: number | null;
}

interface ScopedCommissionRow {
  total_comm: number | null;
  pending_comm: number | null;
  settled_comm: number | null;
}

interface ScopedAffiliateTotals {
  partners: U26PartnerRecord[];
  totalPartners: number;
  activePartners: number;
  totalCommissionsCents: number;
  pendingCommissionsCents: number;
  settledCommissionsCents: number;
}

function mapPartnerRowToRecord(row: AffiliatePartnerRow): U26PartnerRecord {
  return {
    id: `partner-${row.id}`,
    name: row.partner_code,
    codeOrEmail: row.partner_code,
    routingPath: `/api/r/${row.partner_code}`,
    tierLabel: row.tier,
    commissionRatePct: Number(row.commission_rate_pct ?? 20),
    status: normalizePartnerStatus(row.status),
    totalEarningsCents: Number(row.total_earnings_cents ?? 0),
    pendingPayoutCents: Number(row.pending_payout_cents ?? 0),
    settledPayoutCents: Number(row.settled_payout_cents ?? 0),
    createdAtMs: Number(row.created_at ?? 0),
  };
}

function mapInviteRowToRecord(invite: AffiliateInviteRow): U26PartnerRecord {
  return {
    id: `invite-${invite.id}`,
    name: invite.partner_name || invite.email,
    codeOrEmail: invite.email,
    routingPath: null,
    tierLabel: 'INVITE',
    commissionRatePct: Number(invite.custom_commission_rate_pct ?? 20),
    status: normalizePartnerStatus(invite.status),
    totalEarningsCents: 0,
    pendingPayoutCents: 0,
    settledPayoutCents: 0,
    createdAtMs: Number(invite.created_at ?? 0),
  };
}

async function loadScopedD1AffiliateTotals(
  userId: string,
  currentPartnerId: string | null,
  defaults: ScopedAffiliateTotals,
): Promise<ScopedAffiliateTotals> {
  const result: ScopedAffiliateTotals = { ...defaults, partners: [...defaults.partners] };
  try {
    const d1 = await getD1();
    if (!d1) {
      return result;
    }

    const partnerListQuery = currentPartnerId
      ? d1
          .prepare(
            `SELECT id, user_id, partner_code, tier, commission_rate_pct, status,
                    total_earnings_cents, pending_payout_cents, settled_payout_cents, created_at
             FROM affiliate_partners
             WHERE user_id = ?1 OR parent_partner_id = ?2
             ORDER BY created_at DESC
             LIMIT 12`,
          )
          .bind(userId, currentPartnerId)
      : d1
          .prepare(
            `SELECT id, user_id, partner_code, tier, commission_rate_pct, status,
                    total_earnings_cents, pending_payout_cents, settled_payout_cents, created_at
             FROM affiliate_partners
             WHERE user_id = ?1
             ORDER BY created_at DESC
             LIMIT 12`,
          )
          .bind(userId);

    const partnerCountQuery = currentPartnerId
      ? d1
          .prepare(
            `SELECT COUNT(*) AS total_partners,
                    SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END) AS active_partners
             FROM affiliate_partners
             WHERE user_id = ?1 OR parent_partner_id = ?2`,
          )
          .bind(userId, currentPartnerId)
      : d1
          .prepare(
            `SELECT COUNT(*) AS total_partners,
                    SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END) AS active_partners
             FROM affiliate_partners
             WHERE user_id = ?1`,
          )
          .bind(userId);

    const commissionQuery = currentPartnerId
      ? d1
          .prepare(
            `SELECT SUM(commission_cents) AS total_comm,
                    SUM(CASE WHEN status IN ('pending', 'payable') THEN commission_cents ELSE 0 END) AS pending_comm,
                    SUM(CASE WHEN status = 'settled' THEN commission_cents ELSE 0 END) AS settled_comm
             FROM affiliate_commissions
             WHERE partner_id = ?1`,
          )
          .bind(currentPartnerId)
          .first<ScopedCommissionRow>()
          .catch(() => null)
      : Promise.resolve<ScopedCommissionRow | null>(null);

    const [partnerRows, inviteRows, partnerCounts, commissionStats] = await Promise.all([
      partnerListQuery
        .all<AffiliatePartnerRow>()
        .catch(() => ({ results: [] as AffiliatePartnerRow[] })),
      d1
        .prepare(
          `SELECT id, inviter_user_id, partner_name, email, custom_commission_rate_pct,
                  status, created_at
           FROM affiliate_invites
           WHERE inviter_user_id = ?1
           ORDER BY created_at DESC
           LIMIT 12`,
        )
        .bind(userId)
        .all<AffiliateInviteRow>()
        .catch(() => ({ results: [] as AffiliateInviteRow[] })),
      partnerCountQuery.first<ScopedPartnerCountRow>().catch(() => null),
      commissionQuery,
    ]);

    if (partnerCounts) {
      result.totalPartners = Number(partnerCounts.total_partners ?? 0);
      result.activePartners = Number(partnerCounts.active_partners ?? 0);
    }

    if (commissionStats && commissionStats.total_comm != null) {
      result.totalCommissionsCents = Number(commissionStats.total_comm);
      result.pendingCommissionsCents = Number(commissionStats.pending_comm ?? 0);
      result.settledCommissionsCents = Number(commissionStats.settled_comm ?? 0);
    }

    for (const row of partnerRows.results ?? []) {
      result.partners.push(mapPartnerRowToRecord(row));
    }

    for (const invite of inviteRows.results ?? []) {
      result.partners.push(mapInviteRowToRecord(invite));
    }
  } catch {
    // Gracefully default to user-scoped partner summary when D1 is unavailable
  }

  return result;
}

export default async function AffiliatesRoute() {
  const reqHeaders = await headers();
  const headerLocale = reqHeaders.get('x-next-intl-locale');
  const resolvedLocale: U26Locale = headerLocale === 'en' ? 'en' : 'vi';

  const user = await getCurrentUser();
  if (!user) {
    redirect(`/${resolvedLocale}/login`);
  }

  const [currentPartner, offersResult] = await Promise.all([
    getPartnerSummary(user.id).catch(() => null),
    getAffiliateOffers({ limit: 50 }).catch(() => ({
      offers: [] as AffiliateOffer[],
      total: 0,
    })),
  ]);

  const currentPartnerActivity = currentPartner
    ? await getPartnerLedgerStats(currentPartner.id).catch(() => null)
    : null;

  const isCurrentPartnerActive =
    Boolean(currentPartner) && normalizePartnerStatus(currentPartner!.status) === 'active';

  const totals = await loadScopedD1AffiliateTotals(user.id, currentPartner?.id ?? null, {
    partners: [],
    totalPartners: currentPartner ? 1 : 0,
    activePartners: isCurrentPartnerActive ? 1 : 0,
    totalCommissionsCents: currentPartner?.totalEarningsCents ?? 0,
    pendingCommissionsCents: currentPartner?.pendingPayoutCents ?? 0,
    settledCommissionsCents: currentPartner?.settledPayoutCents ?? 0,
  });

  const telemetry: U26TelemetryStats = {
    totalAffiliates: totals.totalPartners,
    activeAffiliates: totals.activePartners,
    totalCommissionCents: totals.totalCommissionsCents,
    pendingCommissionCents: totals.pendingCommissionsCents,
    settledCommissionCents: totals.settledCommissionsCents,
    availableOffersCount: offersResult.total,
    currentPartnerCode: currentPartner?.partnerCode ?? null,
    currentPartnerTier: currentPartner?.tier ?? null,
    currentPartnerRatePct: currentPartner?.commissionRatePct ?? null,
    currentPartnerReferrals: currentPartnerActivity?.totalReferrals ?? 0,
    currentPartnerConversionPct: currentPartnerActivity?.conversionRatePct ?? 0,
    partners: totals.partners,
  };

  return (
    <U26ScreenSwitch
      locale={resolvedLocale}
      initialStats={telemetry}
      discoverySlot={<AffiliateDiscoveryPanel initialOffers={offersResult.offers} />}
    />
  );
}
