/**
 * Helper logic for Affiliate Partner Ledger Queries
 *
 * Layer: forest/actions
 * @module forest/actions/affiliate-partner-ledger-helper
 */

import type { D1Database } from '@/seed/db/client';
import type {
  PartnerLedgerKpiData,
  CommissionLedgerItem,
} from './affiliate-payout-actions-schema';

const USD_TO_VND_RATE = 25450;

export interface PartnerRecord {
  id: string;
  user_id: string | null;
  tenant_id: string | null;
  partner_code: string;
  commission_rate_pct: number;
  payout_rail: string;
  bank_account_number: string | null;
  bank_bin: string | null;
}

export async function queryPartnerLedgerFromD1(
  db: D1Database,
  partner: PartnerRecord,
): Promise<{ kpi: PartnerLedgerKpiData; items: CommissionLedgerItem[] }> {
  const payableRow = await db
    .prepare("SELECT COALESCE(SUM(commission_cents), 0) as total FROM affiliate_commissions WHERE partner_id = ?1 AND status = 'payable'")
    .bind(partner.id)
    .first<{ total: number }>();

  const pendingRow = await db
    .prepare("SELECT COALESCE(SUM(commission_cents), 0) as total FROM affiliate_commissions WHERE partner_id = ?1 AND status = 'pending'")
    .bind(partner.id)
    .first<{ total: number }>();

  const settledRow = await db
    .prepare("SELECT COALESCE(SUM(commission_cents), 0) as total FROM affiliate_commissions WHERE partner_id = ?1 AND status = 'settled'")
    .bind(partner.id)
    .first<{ total: number }>();

  const available = payableRow?.total ?? 0;
  const pending = pendingRow?.total ?? 0;
  const settled = settledRow?.total ?? 0;

  const masked = partner.bank_account_number
    ? `••••••••${partner.bank_account_number.slice(-4)} (${partner.bank_bin || 'Bank'})`
    : '';

  return {
    kpi: {
      availablePayoutCents: available,
      availablePayoutVnd: Math.round((available / 100) * USD_TO_VND_RATE),
      pendingHoldCents: pending,
      nextHoldReleaseDays: 0,
      totalSettledCents: settled,
      totalClicks: 0,
      totalReferrals: 0,
      conversionRatePct: 0,
      partnerCode: partner.partner_code,
      commissionRatePct: partner.commission_rate_pct,
      defaultRail: partner.payout_rail === 'USDT' ? 'USDT' : 'VIETQR',
      maskedDestination: masked,
    },
    items: [],
  };
}
