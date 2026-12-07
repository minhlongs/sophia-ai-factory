/** @vitest-environment node */
/**
 * Fail-Closed Tenant Isolation Tests for SOP Marketplace Modules
 *
 * Verifies unauthorized or invalid org membership fails closed with FORBIDDEN
 * without falling back to 'default' or executing DB queries.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { D1Database } from '@cloudflare/workers-types';

const mocks = vi.hoisted(() => ({
  getCurrentUser: vi.fn(),
  getD1: vi.fn(),
  requireOrgMembership: vi.fn(),
  getSopListing: vi.fn(),
  getCreatorProfile: vi.fn(),
  createCreatorProfile: vi.fn(),
  updateCreatorProfile: vi.fn(),
  createSopInstall: vi.fn(),
}));

vi.mock('@/seed/auth/better-auth-session', () => ({
  getCurrentUser: mocks.getCurrentUser,
}));

vi.mock('@/seed/db/client', () => ({
  getD1: mocks.getD1,
}));

vi.mock('@/seed/db/org-membership', () => ({
  requireOrgMembership: mocks.requireOrgMembership,
}));

vi.mock('@/seed/db/marketplace-ops', () => ({
  getSopListing: mocks.getSopListing,
  getCreatorProfile: mocks.getCreatorProfile,
  createCreatorProfile: mocks.createCreatorProfile,
  updateCreatorProfile: mocks.updateCreatorProfile,
  createSopInstall: mocks.createSopInstall,
}));

vi.mock('../availability', () => ({
  CREATOR_MARKETPLACE_V2_ENABLED: true,
  marketplaceTemporarilyUnavailableError: () => ({
    code: 'MARKETPLACE_TEMPORARILY_UNAVAILABLE',
    message: 'Unavailable',
  }),
}));

vi.mock('@/seed/utils/logger-utility', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

import { loadOwnedListingContext } from '../listing-lifecycle-context';
import { listMyListings } from '../listing-queries';
import { requireAuthenticatedMarketplaceContext } from '../listing-crud-helpers';
import { installSop } from '../installer/sop-install';
import { getCreatorProfile, updateCreatorProfile } from '../onboarding/manage-creator-profile';
import { registerCreator } from '../onboarding/register-creator';
import { generateSopAffiliateLink, getSopAffiliateLink } from '../sop-affiliate-links';

describe('SOP Marketplace Fail-Closed Tenant Resolution', () => {
  const mockD1 = {
    prepare: vi.fn(),
  } as unknown as D1Database;

  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getCurrentUser.mockResolvedValue({ id: 'user_1', email: 'u@example.com' });
    mocks.getD1.mockResolvedValue(mockD1);
  });

  const invalidOrgResults = [
    { authorized: false, orgId: null },
    { authorized: true, orgId: '' },
    { authorized: true, orgId: '   ' },
    { authorized: true, orgId: 'default' },
    { authorized: true, orgId: 'sophia-global' },
    { authorized: true, orgId: '*' },
  ];

  it.each(invalidOrgResults)(
    'fails closed with FORBIDDEN across all marketplace actions when orgResult is %o',
    async (orgResult) => {
      mocks.requireOrgMembership.mockResolvedValue(orgResult);

      const results = await Promise.all([
        loadOwnedListingContext('listing_1'),
        listMyListings(),
        requireAuthenticatedMarketplaceContext(),
        installSop('listing_1'),
        getCreatorProfile(),
        updateCreatorProfile({ displayName: 'Creator' }),
        registerCreator({
          displayName: 'Creator',
          payoutMethod: 'nowpayments',
          payoutAddress: 'TRC20-valid-address',
        }),
      ]);

      for (const res of results) {
        expect(res.ok).toBe(false);
        if (!res.ok) {
          expect(res.error.code).toBe('FORBIDDEN');
        }
      }

      expect(mocks.getSopListing).not.toHaveBeenCalled();
      expect(mocks.getCreatorProfile).not.toHaveBeenCalled();
      expect(mocks.createCreatorProfile).not.toHaveBeenCalled();
      expect(mocks.updateCreatorProfile).not.toHaveBeenCalled();
      expect(mocks.createSopInstall).not.toHaveBeenCalled();
      expect(mockD1.prepare).not.toHaveBeenCalled();
    },
  );

  it('rejects invalid tenantId in generateSopAffiliateLink and getSopAffiliateLink before DB access', async () => {
    for (const badTenant of ['', 'default', 'sophia-global', 'all', '*']) {
      await expect(
        generateSopAffiliateLink(mockD1, 'user_1', 'tpl_1', badTenant),
      ).rejects.toThrow('Valid tenantId is required');
      await expect(
        getSopAffiliateLink(mockD1, 'user_1', 'tpl_1', badTenant),
      ).rejects.toThrow('Valid tenantId is required');
    }
    expect(mockD1.prepare).not.toHaveBeenCalled();
  });

  it.each([undefined, '', 'default', 'org_other'])(
    'loadOwnedListingContext fails closed when listing tenant_id is missing or mismatched (%s)',
    async (listingTenantId) => {
      mocks.requireOrgMembership.mockResolvedValue({ authorized: true, orgId: 'org_caller' });
      mocks.getSopListing.mockResolvedValue({
        id: 'listing_1',
        creator_id: 'profile_1',
        tenant_id: listingTenantId,
      });
      mocks.getCreatorProfile.mockResolvedValue({
        id: 'profile_1',
        user_id: 'user_1',
        status: 'active',
      });

      const res = await loadOwnedListingContext('listing_1');
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.error.code).toBe('FORBIDDEN');
      }
    },
  );
});
