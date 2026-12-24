/**
 * Server Actions for Affiliate Partner Onboarding and Ledger Metrics
 *
 * Implements atomic invite redemption, referral profile activation, and KPI retrieval.
 *
 * Layer: forest (Server Actions)
 * @module forest/actions/affiliate-partner-actions
 */

'use server';

import { createServerClient, getD1 } from '@/seed/db/client';
import { getCurrentUser } from '@/seed/auth/better-auth-session';
import { isVnPaymentRailsEnabled } from '@/seed/config/flags';
import { isUserAdminWithRole } from '@/seed/auth/is-user-admin';
import { resolveOrgId } from '@/seed/auth/org-resolver';
import { isValidTenantId } from '@/seed/auth/tenant-validation';
import { logger } from '@/seed/utils/logger-utility';
import { toError } from '@/seed/utils/to-error';
import {
  redeemInviteSchema,
  type RedeemInviteInput,
  type PartnerLedgerKpiData,
  type CommissionLedgerItem,
} from './affiliate-payout-actions-schema';
import {
  queryPartnerLedgerFromD1,
  type PartnerRecord,
} from './affiliate-partner-ledger-helper';

export async function redeemAffiliateInviteAction(
  rawInput: RedeemInviteInput
): Promise<{ success: boolean; partnerId?: string; partnerCode?: string; error?: string }> {
  try {
    const user = await getCurrentUser().catch(() => null);
    if (!user?.id) return { success: false, error: 'Unauthorized' };

    const parsed = redeemInviteSchema.safeParse(rawInput);
    if (!parsed.success) return { success: false, error: parsed.error.issues?.[0]?.message || 'Invalid invite input' };
    const input = parsed.data;
    if (input.preferredRail === 'VIETQR' && !isVnPaymentRailsEnabled()) {
      return { success: false, error: 'Vietnam domestic payout rails are on standby. Please use USDT.' };
    }

    const resolvedOrgId = await resolveOrgId(user.id, createServerClient());
    if (!isValidTenantId(resolvedOrgId)) {
      return { success: false, error: 'Forbidden: valid organization context required' };
    }
    const tenantId = resolvedOrgId.trim();

    const db = await getD1();
    if (!db) return { success: false, error: 'Database binding unavailable' };

    const invite = await db
      .prepare('SELECT id, inviter_user_id, email, status, expires_at, custom_commission_rate_pct FROM affiliate_invites WHERE invite_token = ?1 LIMIT 1')
      .bind(input.token)
      .first<{
        id: string;
        inviter_user_id: string | null;
        email: string | null;
        status: string;
        expires_at: number;
        custom_commission_rate_pct: number | null;
      }>();

    if (!invite) return { success: false, error: 'Invite token not found' };
    if (invite.status !== 'pending') return { success: false, error: 'Invite has already been redeemed' };
    if (invite.expires_at <= Date.now()) return { success: false, error: 'Invite token has expired' };

    if (invite.email && user.email?.trim().toLowerCase() !== invite.email.trim().toLowerCase()) {
      return { success: false, error: 'Forbidden: invite email does not match authenticated user' };
    }

    if (!invite.inviter_user_id) {
      return { success: false, error: 'Forbidden: invite organization could not be verified' };
    }
    const inviterOrgId = await resolveOrgId(invite.inviter_user_id, createServerClient());
    if (!isValidTenantId(inviterOrgId) || inviterOrgId.trim() !== tenantId) {
      return { success: false, error: 'Forbidden: invite does not belong to your organization' };
    }

    const now = Date.now();
    const partnerId = `partner_${crypto.randomUUID().slice(0, 12)}`;
    const baseCode = input.fullName.toUpperCase().replace(/[^A-Z0-9]/g, '_').slice(0, 12) || 'PARTNER';
    const codeSuffix = crypto.randomUUID().replace(/-/g, '').slice(0, 6).toUpperCase();
    const partnerCode = `${baseCode}_${codeSuffix}`;
    const rate = invite.custom_commission_rate_pct ?? 20.0;

    // Insert partner first so accepted_partner_id FK is satisfied and failed inserts never burn the invite.
    await db
      .prepare(`INSERT INTO affiliate_partners (
        id, user_id, tenant_id, partner_code, tier, commission_rate_pct, custom_rate_override_pct,
        payout_rail, status, total_earnings_cents, pending_payout_cents, settled_payout_cents,
        created_at, updated_at
      ) VALUES (?1, ?2, ?3, ?4, 'VIP', ?5, ?5, ?6, 'active', 0, 0, 0, ?7, ?7)`)
      .bind(partnerId, user.id, tenantId, partnerCode, rate, input.preferredRail, now)
      .run();

    const updateRes = await db
      .prepare(`UPDATE affiliate_invites SET status = 'accepted', accepted_at = ?1, accepted_partner_id = ?2, updated_at = ?1
                WHERE invite_token = ?3 AND status = 'pending' AND expires_at > ?1`)
      .bind(now, partnerId, input.token)
      .run();

    if ((updateRes.meta?.changes ?? 0) === 0) {
      await db.prepare('DELETE FROM affiliate_partners WHERE id = ?1').bind(partnerId).run().catch(() => {});
      return { success: false, error: 'Invite claimed by another request' };
    }

    return { success: true, partnerId, partnerCode };
  } catch (err) {
    const error = toError(err);
    logger.error('[affiliate-partner] Failed to redeem invite', { error: error.message });
    return { success: false, error: 'Failed to redeem invitation' };
  }
}

export async function fetchPartnerLedgerDataAction(
  partnerId?: string
): Promise<{ success: boolean; kpi?: PartnerLedgerKpiData; items?: CommissionLedgerItem[]; error?: string }> {
  try {
    const user = await getCurrentUser().catch(() => null);
    if (!user?.id) return { success: false, error: 'Unauthorized' };

    const resolvedOrgId = await resolveOrgId(user.id, createServerClient());
    if (!isValidTenantId(resolvedOrgId)) {
      return { success: false, error: 'Forbidden: valid organization context required' };
    }
    const tenantId = resolvedOrgId.trim();

    const db = await getD1();
    if (!db) return { success: false, error: 'Database binding unavailable' };

    const normalizedPartnerId = partnerId?.trim();
    const partner = normalizedPartnerId
      ? await db
          .prepare(
            `SELECT id, user_id, tenant_id, partner_code, commission_rate_pct, payout_rail, bank_account_number, bank_bin
             FROM affiliate_partners WHERE id = ?1 LIMIT 1`
          )
          .bind(normalizedPartnerId)
          .first<PartnerRecord>()
      : await db
          .prepare(
            `SELECT id, user_id, tenant_id, partner_code, commission_rate_pct, payout_rail, bank_account_number, bank_bin
             FROM affiliate_partners WHERE user_id = ?1 AND tenant_id = ?2 LIMIT 1`
          )
          .bind(user.id, tenantId)
          .first<PartnerRecord>();

    if (!partner) return { success: false, error: 'Partner record not found' };

    if (!isValidTenantId(partner.tenant_id) || partner.tenant_id.trim() !== tenantId) {
      return { success: false, error: 'Forbidden: cross-tenant partner access denied' };
    }

    const isOwner = Boolean(partner.user_id && partner.user_id === user.id);
    if (!isOwner) {
      const { isAdmin } = await isUserAdminWithRole(user);
      if (!isAdmin) {
        return { success: false, error: 'Forbidden: partner record does not belong to current user' };
      }
    }

    const { kpi, items } = await queryPartnerLedgerFromD1(db, partner);
    return { success: true, kpi, items };
  } catch (err) {
    const error = toError(err);
    logger.error('[affiliate-partner] Failed to fetch partner ledger', { error: error.message });
    return { success: false, error: 'Failed to fetch partner ledger' };
  }
}
