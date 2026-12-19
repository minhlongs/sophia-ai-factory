/**
 * Unit Tests for Dual-Rail Affiliate Payout Server Actions
 *
 * Verifies validation rules, balance checks, AES-256 encryption dispatch,
 * and invite redemption logic.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  requestDualRailPayoutAction,
  updatePartnerPayoutDestinationAction,
} from '../affiliate-payout-actions';
import {
  redeemAffiliateInviteAction,
  fetchPartnerLedgerDataAction,
} from '../affiliate-partner-actions';
import * as authSession from '@/seed/auth/better-auth-session';
import * as adminCheck from '@/seed/auth/is-user-admin';
import * as orgResolver from '@/seed/auth/org-resolver';
import * as dbClient from '@/seed/db/client';

vi.mock('@/seed/auth/better-auth-session');
vi.mock('@/seed/auth/is-user-admin');
vi.mock('@/seed/auth/org-resolver');
vi.mock('@/seed/db/client');
vi.mock('@/tree/crypto/encrypt-secret', () => ({
  encryptSecret: vi.fn(async (text: string) => `encrypted_${Buffer.from(text).toString('base64')}`),
}));

describe('Affiliate Payout Server Actions', () => {
  const mockUser = { id: 'user_affiliate_123', email: 'partner@agencyos.network' };

  const ORIGINAL_FEATURE_PAYOS = process.env.FEATURE_PAYOS;

  afterEach(() => {
    if (ORIGINAL_FEATURE_PAYOS === undefined) delete process.env.FEATURE_PAYOS;
    else process.env.FEATURE_PAYOS = ORIGINAL_FEATURE_PAYOS;
  });

beforeEach(() => {
    process.env.FEATURE_PAYOS = 'true';
    vi.clearAllMocks();
    vi.mocked(authSession.getCurrentUser).mockResolvedValue(mockUser as never);
    vi.mocked(adminCheck.isUserAdminWithRole).mockResolvedValue({ isAdmin: false, dbRole: 'user' } as never);
    vi.mocked(orgResolver.resolveOrgId).mockResolvedValue('org_tenant_alpha');
    vi.mocked(dbClient.createServerClient).mockReturnValue({} as never);
  });

  describe('requestDualRailPayoutAction', () => {
    it('returns error if user is unauthenticated', async () => {
      vi.mocked(authSession.getCurrentUser).mockResolvedValue(null as any);
      const res = await requestDualRailPayoutAction({
        partnerId: 'partner_123',
        rail: 'VIETQR',
        amountCents: 5000,
        bankBin: '970422',
        bankAccountNumber: '0987654321',
        bankAccountName: 'NGUYEN VAN A',
      });
      expect(res.success).toBe(false);
      expect(res.error).toBe('Unauthorized');
    });

    it('validates minimum payout threshold ($50.00 / 5000 cents)', async () => {
      const res = await requestDualRailPayoutAction({
        partnerId: 'partner_123',
        rail: 'VIETQR',
        amountCents: 4999,
        bankBin: '970422',
        bankAccountNumber: '0987654321',
        bankAccountName: 'NGUYEN VAN A',
      });
      expect(res.success).toBe(false);
      expect(res.error).toMatch(/Minimum payout amount is \$50\.00/);
    });

    it('rejects invalid TRC20 address format for USDT rail', async () => {
      const res = await requestDualRailPayoutAction({
        partnerId: 'partner_123',
        rail: 'USDT',
        amountCents: 6000,
        usdtNetwork: 'TRC20',
        usdtAddress: '0xinvalidEthereumAddressForTRC20',
      });
      expect(res.success).toBe(false);
      expect(res.error).toMatch(/Missing or invalid payment destination/);
    });

    it('executes successful payout request for valid VietQR coordinates', async () => {
      const mockDb = {
        prepare: vi.fn().mockReturnThis(),
        bind: vi.fn().mockReturnThis(),
        first: vi.fn()
          .mockResolvedValueOnce({ id: 'partner_123', pending_payout_cents: 0, settled_payout_cents: 0 })
          .mockResolvedValueOnce({ payable_total: 10000 }),
        run: vi.fn().mockResolvedValue({ success: true }),
      };
      vi.mocked(dbClient.getD1).mockResolvedValue(mockDb as any);

      const res = await requestDualRailPayoutAction({
        partnerId: 'partner_123',
        rail: 'VIETQR',
        amountCents: 5000,
        bankBin: '970422',
        bankAccountNumber: '0987654321',
        bankAccountName: 'NGUYEN VAN A',
      });

      expect(res.success).toBe(true);
      expect(res.payoutId).toMatch(/^payout_/);
    });
  });

  describe('fetchPartnerLedgerDataAction', () => {
    it('fails closed before D1 read when unauthenticated', async () => {
      vi.mocked(authSession.getCurrentUser).mockResolvedValue(null as never);
      const res = await fetchPartnerLedgerDataAction('partner_test');
      expect(res.success).toBe(false);
      expect(res.error).toBe('Unauthorized');
      expect(dbClient.getD1).not.toHaveBeenCalled();
    });

    it('fails closed when D1 is unavailable instead of returning demo KPI', async () => {
      vi.mocked(dbClient.getD1).mockResolvedValue(null as never);
      const res = await fetchPartnerLedgerDataAction('partner_test');
      expect(res.success).toBe(false);
      expect(res.error).toBe('Database binding unavailable');
      expect(res.kpi).toBeUndefined();
    });

    it('rejects cross-user partnerId access for non-admin callers', async () => {
      const mockDb = {
        prepare: vi.fn().mockReturnThis(),
        bind: vi.fn().mockReturnThis(),
        first: vi.fn().mockResolvedValueOnce({
          id: 'partner_other',
          user_id: 'user_other_999',
          tenant_id: 'org_tenant_alpha',
          partner_code: 'OTHER_99',
          commission_rate_pct: 20,
          payout_rail: 'VIETQR',
          bank_account_number: null,
          bank_bin: null,
        }),
      };
      vi.mocked(dbClient.getD1).mockResolvedValue(mockDb as never);

      const res = await fetchPartnerLedgerDataAction('partner_other');
      expect(res.success).toBe(false);
      expect(res.error).toMatch(/Forbidden/);
      expect(mockDb.first).toHaveBeenCalledTimes(1);
    });

    it('rejects cross-tenant partnerId access even for admin callers', async () => {
      vi.mocked(adminCheck.isUserAdminWithRole).mockResolvedValue({ isAdmin: true, dbRole: 'admin' } as never);
      vi.mocked(orgResolver.resolveOrgId).mockResolvedValue('org_tenant_alpha');

      const mockDb = {
        prepare: vi.fn().mockReturnThis(),
        bind: vi.fn().mockReturnThis(),
        first: vi.fn().mockResolvedValueOnce({
          id: 'partner_beta',
          user_id: 'user_beta_1',
          tenant_id: 'org_tenant_beta',
          partner_code: 'BETA_01',
          commission_rate_pct: 20,
          payout_rail: 'VIETQR',
          bank_account_number: null,
          bank_bin: null,
        }),
      };
      vi.mocked(dbClient.getD1).mockResolvedValue(mockDb as never);

      const res = await fetchPartnerLedgerDataAction('partner_beta');
      expect(res.success).toBe(false);
      expect(res.error).toMatch(/cross-tenant/i);
      expect(mockDb.first).toHaveBeenCalledTimes(1);
    });

    it('returns real ledger KPI for the owning partner', async () => {
      const mockDb = {
        prepare: vi.fn().mockReturnThis(),
        bind: vi.fn().mockReturnThis(),
        first: vi.fn()
          .mockResolvedValueOnce({
            id: 'partner_own',
            user_id: mockUser.id,
            tenant_id: 'org_tenant_alpha',
            partner_code: 'OWN_88',
            commission_rate_pct: 25,
            payout_rail: 'USDT',
            bank_account_number: null,
            bank_bin: null,
          })
          .mockResolvedValueOnce({ total: 7500 })
          .mockResolvedValueOnce({ total: 1200 })
          .mockResolvedValueOnce({ total: 50000 }),
      };
      vi.mocked(dbClient.getD1).mockResolvedValue(mockDb as never);

      const res = await fetchPartnerLedgerDataAction('partner_own');
      expect(res.success).toBe(true);
      expect(res.kpi?.partnerCode).toBe('OWN_88');
      expect(res.kpi?.availablePayoutCents).toBe(7500);
      expect(res.kpi?.pendingHoldCents).toBe(1200);
      expect(res.kpi?.totalSettledCents).toBe(50000);
      expect(res.kpi?.defaultRail).toBe('USDT');
    });

    it('resolves own partner record scoped by user_id and tenant_id when partnerId is omitted and masks bank destination', async () => {
      const mockDb = {
        prepare: vi.fn().mockReturnThis(),
        bind: vi.fn().mockReturnThis(),
        first: vi.fn()
          .mockResolvedValueOnce({
            id: 'partner_self',
            user_id: mockUser.id,
            tenant_id: 'org_tenant_alpha',
            partner_code: 'SELF_01',
            commission_rate_pct: 20,
            payout_rail: 'VIETQR',
            bank_account_number: '1234567890',
            bank_bin: '970422',
          })
          .mockResolvedValueOnce(null)
          .mockResolvedValueOnce(null)
          .mockResolvedValueOnce(null),
      };
      vi.mocked(dbClient.getD1).mockResolvedValue(mockDb as never);

      const res = await fetchPartnerLedgerDataAction();
      expect(res.success).toBe(true);
      expect(res.kpi?.availablePayoutCents).toBe(0);
      expect(res.kpi?.pendingHoldCents).toBe(0);
      expect(res.kpi?.totalSettledCents).toBe(0);
      expect(res.kpi?.maskedDestination).toBe('••••••••7890 (970422)');
      expect(res.kpi?.defaultRail).toBe('VIETQR');
    });

    it('fails closed before D1 read when caller organization is invalid', async () => {
      vi.mocked(orgResolver.resolveOrgId).mockResolvedValue('default');
      const res = await fetchPartnerLedgerDataAction('partner_own');
      expect(res.success).toBe(false);
      expect(res.error).toMatch(/organization context/i);
      expect(dbClient.getD1).not.toHaveBeenCalled();
    });

    it('masks internal D1 errors in fetchPartnerLedgerDataAction', async () => {
      const mockDb = {
        prepare: vi.fn().mockImplementation(() => {
          throw new Error('SQLITE_ERROR: no such table affiliate_partners');
        }),
      };
      vi.mocked(dbClient.getD1).mockResolvedValue(mockDb as never);

      const res = await fetchPartnerLedgerDataAction('partner_own');
      expect(res.success).toBe(false);
      expect(res.error).toBe('Failed to fetch partner ledger');
    });
  });

  describe('redeemAffiliateInviteAction', () => {
    const validInviteInput = {
      token: 'token_1234567890123456',
      fullName: 'Jane Doe',
      email: 'jane@example.com',
      trafficChannel: 'youtube' as const,
      preferredRail: 'VIETQR' as const,
      termsAccepted: true as const,
    };

    it('fails closed before D1 access when unauthenticated', async () => {
      vi.mocked(authSession.getCurrentUser).mockResolvedValue(null as never);
      const res = await redeemAffiliateInviteAction(validInviteInput);
      expect(res.success).toBe(false);
      expect(res.error).toBe('Unauthorized');
      expect(dbClient.getD1).not.toHaveBeenCalled();
    });

    it('fails closed before D1 access when resolved tenantId is invalid', async () => {
      vi.mocked(orgResolver.resolveOrgId).mockResolvedValue('sophia-global');
      const res = await redeemAffiliateInviteAction(validInviteInput);
      expect(res.success).toBe(false);
      expect(res.error).toMatch(/organization context/i);
      expect(dbClient.getD1).not.toHaveBeenCalled();
    });

    it('rejects expired invitation tokens', async () => {
      const mockDb = {
        prepare: vi.fn().mockReturnThis(),
        bind: vi.fn().mockReturnThis(),
        first: vi.fn().mockResolvedValue({
          id: 'invite_1',
          status: 'pending',
          expires_at: Date.now() - 10000,
        }),
      };
      vi.mocked(dbClient.getD1).mockResolvedValue(mockDb as never);

      const res = await redeemAffiliateInviteAction(validInviteInput);

      expect(res.success).toBe(false);
      expect(res.error).toBe('Invite token has expired');
    });

    it('rejects invite when authenticated email does not match invite email', async () => {
      const mockDb = {
        prepare: vi.fn().mockReturnThis(),
        bind: vi.fn().mockReturnThis(),
        first: vi.fn().mockResolvedValue({
          id: 'invite_email_mismatch',
          inviter_user_id: 'inviter_1',
          email: 'other-person@example.com',
          status: 'pending',
          expires_at: Date.now() + 60_000,
          custom_commission_rate_pct: 20,
        }),
      };
      vi.mocked(dbClient.getD1).mockResolvedValue(mockDb as never);

      const res = await redeemAffiliateInviteAction(validInviteInput);
      expect(res.success).toBe(false);
      expect(res.error).toMatch(/email does not match/i);
    });

    it('rejects cross-tenant invite when inviter belongs to a different organization', async () => {
      vi.mocked(orgResolver.resolveOrgId)
        .mockResolvedValueOnce('org_tenant_alpha')
        .mockResolvedValueOnce('org_tenant_beta');

      const mockDb = {
        prepare: vi.fn().mockReturnThis(),
        bind: vi.fn().mockReturnThis(),
        first: vi.fn().mockResolvedValue({
          id: 'invite_cross_org',
          inviter_user_id: 'inviter_beta',
          email: mockUser.email,
          status: 'pending',
          expires_at: Date.now() + 60_000,
          custom_commission_rate_pct: 25,
        }),
      };
      vi.mocked(dbClient.getD1).mockResolvedValue(mockDb as never);

      const res = await redeemAffiliateInviteAction(validInviteInput);
      expect(res.success).toBe(false);
      expect(res.error).toMatch(/does not belong to your organization/i);
    });

    it('binds authenticated user_id and tenant_id using strict INSERT before UPDATE', async () => {
      const preparedSqls: string[] = [];
      const boundCalls: unknown[][] = [];
      const mockDb = {
        prepare: vi.fn((sql: string) => {
          preparedSqls.push(sql);
          return {
            bind: vi.fn((...args: unknown[]) => {
              boundCalls.push(args);
              return {
                first: vi.fn().mockResolvedValue({
                  id: 'invite_ok',
                  inviter_user_id: 'inviter_alpha',
                  email: mockUser.email,
                  status: 'pending',
                  expires_at: Date.now() + 60_000,
                  custom_commission_rate_pct: 22.5,
                }),
                run: vi.fn().mockResolvedValue({ success: true, meta: { changes: 1 } }),
              };
            }),
          };
        }),
      };
      vi.mocked(dbClient.getD1).mockResolvedValue(mockDb as never);

      const res = await redeemAffiliateInviteAction(validInviteInput);

      expect(res.success).toBe(true);
      const insertIdx = preparedSqls.findIndex((s) => s.includes('INTO affiliate_partners'));
      const updateIdx = preparedSqls.findIndex((s) => s.includes('UPDATE affiliate_invites'));
      expect(insertIdx).toBeGreaterThan(-1);
      expect(updateIdx).toBeGreaterThan(insertIdx);
      const insertSql = preparedSqls[insertIdx];
      expect(insertSql).not.toMatch(/INSERT\s+OR\s+REPLACE/i);
      expect(insertSql).toContain('tenant_id');
      const insertBinds = boundCalls[insertIdx];
      expect(insertBinds[1]).toBe(mockUser.id);
      expect(insertBinds[2]).toBe('org_tenant_alpha');
    });

    it('rolls back inserted partner row when invite claim loses a race and masks unexpected SQL errors', async () => {
      const preparedSqls: string[] = [];
      let runCount = 0;
      const mockDb = {
        prepare: vi.fn((sql: string) => {
          preparedSqls.push(sql);
          return {
            bind: vi.fn(() => ({
              first: vi.fn().mockResolvedValue({
                id: 'invite_race',
                inviter_user_id: 'inviter_alpha',
                email: mockUser.email,
                status: 'pending',
                expires_at: Date.now() + 60_000,
                custom_commission_rate_pct: null,
              }),
              run: vi.fn().mockImplementation(async () => {
                runCount += 1;
                if (runCount === 2) return { success: true, meta: { changes: 0 } };
                return { success: true, meta: { changes: 1 } };
              }),
            })),
          };
        }),
      };
      vi.mocked(dbClient.getD1).mockResolvedValue(mockDb as never);

      const raceRes = await redeemAffiliateInviteAction(validInviteInput);
      expect(raceRes.success).toBe(false);
      expect(raceRes.error).toBe('Invite claimed by another request');
      expect(preparedSqls.some((s) => s.includes('DELETE FROM affiliate_partners'))).toBe(true);

      const throwingDb = {
        prepare: vi.fn().mockImplementation(() => {
          throw new Error('SQLITE_CONSTRAINT: UNIQUE affiliate_partners.partner_code');
        }),
      };
      vi.mocked(dbClient.getD1).mockResolvedValue(throwingDb as never);
      const errRes = await redeemAffiliateInviteAction(validInviteInput);
      expect(errRes.success).toBe(false);
      expect(errRes.error).toBe('Failed to redeem invitation');
    });

    it('rejects VIETQR payout, destination update, and invite redemption while VN rails are on standby', async () => {
      const previous = process.env.FEATURE_PAYOS;
      process.env.FEATURE_PAYOS = 'false';
      try {
        const payoutRes = await requestDualRailPayoutAction({
          partnerId: 'partner_123',
          rail: 'VIETQR',
          amountCents: 5000,
          bankBin: '970422',
          bankAccountNumber: '0987654321',
          bankAccountName: 'NGUYEN VAN A',
        });
        expect(payoutRes.success).toBe(false);
        expect(payoutRes.error).toMatch(/standby/i);

        const destRes = await updatePartnerPayoutDestinationAction({
          partnerId: 'partner_123',
          rail: 'VIETQR',
          bankBin: '970422',
          bankAccountNumber: '0987654321',
          bankAccountName: 'NGUYEN VAN A',
        });
        expect(destRes.success).toBe(false);
        expect(destRes.error).toMatch(/standby/i);

        const inviteRes = await redeemAffiliateInviteAction({
          token: 'token_1234567890123456',
          fullName: 'Jane Doe',
          email: 'jane@example.com',
          trafficChannel: 'youtube',
          preferredRail: 'VIETQR',
          termsAccepted: true,
        });
        expect(inviteRes.success).toBe(false);
        expect(inviteRes.error).toMatch(/standby/i);
      } finally {
        if (previous === undefined) delete process.env.FEATURE_PAYOS;
        else process.env.FEATURE_PAYOS = previous;
      }
    });
  });
});
