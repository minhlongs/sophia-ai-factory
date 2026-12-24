import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { User } from '@/seed/db/client';
import type { CustomDomainRecord } from '@/seed/types/custom-domains';
import { DEFAULT_BRANDING } from '@/seed/tenant-settings/defaults';

const mockIsUserAdminWithRole = vi.fn();
const mockGetUserTier = vi.fn();
const mockResolveOrgId = vi.fn();
const mockListCustomDomainsByOrg = vi.fn();
const mockGetOrgBranding = vi.fn();

vi.mock('@/seed/auth/is-user-admin', () => ({
  isUserAdminWithRole: (...args: unknown[]) => mockIsUserAdminWithRole(...args),
}));

vi.mock('@/seed/db/get-user-tier', () => ({
  getUserTier: (...args: unknown[]) => mockGetUserTier(...args),
}));

vi.mock('@/seed/auth/resolve-org-id', () => ({
  resolveOrgId: (...args: unknown[]) => mockResolveOrgId(...args),
}));

vi.mock('@/tree/custom-domains/verification-service', () => ({
  listCustomDomainsByOrg: (...args: unknown[]) => mockListCustomDomainsByOrg(...args),
}));

vi.mock('@/tree/branding/org-branding-repo', () => ({
  getOrgBranding: (...args: unknown[]) => mockGetOrgBranding(...args),
}));

import { loadWhiteLabelData } from '../data-loader';

const TEST_USER: User = {
  id: 'user-123',
  email: 'ceo@example.com',
};

const SAMPLE_DOMAIN: CustomDomainRecord = {
  id: 'dom-1',
  org_id: 'org-1',
  hostname: 'studio.example.com',
  cf_custom_hostname_id: 'cf-1',
  ssl_status: 'active',
  verification_status: 'verified',
  verification_errors: [],
  ownership_verification: null,
  ssl_verification: null,
  cname_target: 'cname.example.com',
  cname_verified: true,
  active: true,
  created_at: 1700000000,
  updated_at: 1700000000,
};

function createMockD1(handlers: {
  subscription?: () => Promise<{ tier: string | null; plan: string | null } | null>;
  tenantSettings?: () => Promise<{ value: string } | null>;
}): D1Database {
  return {
    prepare: vi.fn((sql: string) => ({
      bind: vi.fn(() => ({
        first: vi.fn(() => {
          if (sql.includes('FROM subscriptions')) {
            return handlers.subscription ? handlers.subscription() : Promise.resolve(null);
          }
          if (sql.includes('FROM tenant_settings')) {
            return handlers.tenantSettings ? handlers.tenantSettings() : Promise.resolve(null);
          }
          return Promise.resolve(null);
        }),
      })),
    })),
  } as unknown as D1Database;
}

describe('loadWhiteLabelData', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockIsUserAdminWithRole.mockResolvedValue({ isAdmin: false });
    mockGetUserTier.mockResolvedValue('BASIC');
    mockResolveOrgId.mockResolvedValue('org-1');
    mockListCustomDomainsByOrg.mockResolvedValue([SAMPLE_DOMAIN]);
    mockGetOrgBranding.mockResolvedValue(null);
  });

  it('loads domains and merged tenant branding for admin users', async () => {
    mockIsUserAdminWithRole.mockResolvedValue({ isAdmin: true });
    mockGetOrgBranding.mockResolvedValue({
      agency_name: 'Legacy Agency',
      logo_url: 'https://legacy.example.com/logo.png',
      primary_color: '#111111',
    });
    const db = createMockD1({
      tenantSettings: async () => ({
        value: JSON.stringify({
          agencyName: 'Tenant Studio',
          logoUrl: 'https://tenant.example.com/logo.png',
          faviconUrl: 'https://tenant.example.com/favicon.ico',
          primaryColor: '#222222',
          accentColor: '#333333',
          socialMeta: { title: 'Tenant Page Title' },
          emailFooter: 'Copyright Tenant',
          welcomeMessage: 'Welcome to Tenant Studio',
        }),
      }),
    });

    const result = await loadWhiteLabelData(TEST_USER, db);

    expect(result.isMasterOrEnterprise).toBe(true);
    expect(result.effectiveOrgId).toBe('org-1');
    expect(result.initialDomains).toEqual([SAMPLE_DOMAIN]);
    expect(result.initialBranding).toEqual({
      orgId: 'org-1',
      agencyName: 'Tenant Studio',
      logoUrl: 'https://tenant.example.com/logo.png',
      faviconUrl: 'https://tenant.example.com/favicon.ico',
      primaryColor: '#222222',
      accentColor: '#333333',
      pageTitle: 'Tenant Page Title',
      footerText: 'Copyright Tenant',
      welcomeMessage: 'Welcome to Tenant Studio',
    });
  });

  it('falls back to orgBranding and DEFAULT_BRANDING when tenant_settings is missing or invalid JSON', async () => {
    mockGetUserTier.mockResolvedValue('MASTER');
    mockGetOrgBranding.mockResolvedValue({
      agency_name: 'Org Agency',
      logo_url: 'https://org.example.com/logo.png',
      primary_color: '#444444',
    });
    const db = createMockD1({
      tenantSettings: async () => ({ value: '{invalid-json' }),
    });

    const result = await loadWhiteLabelData(TEST_USER, db);

    expect(result.isMasterOrEnterprise).toBe(true);
    expect(result.initialBranding).toEqual({
      orgId: 'org-1',
      agencyName: 'Org Agency',
      logoUrl: 'https://org.example.com/logo.png',
      faviconUrl: DEFAULT_BRANDING.faviconUrl,
      primaryColor: '#444444',
      accentColor: DEFAULT_BRANDING.accentColor ?? '#F59E0B',
      pageTitle: null,
      footerText: null,
      welcomeMessage: DEFAULT_BRANDING.welcomeMessage,
    });
  });

  it('uses null fallbacks when both tenant_settings and orgBranding are empty', async () => {
    mockGetUserTier.mockResolvedValue('ENTERPRISE');
    const db = createMockD1({
      tenantSettings: async () => null,
    });

    const result = await loadWhiteLabelData(TEST_USER, db);

    expect(result.isMasterOrEnterprise).toBe(true);
    expect(result.initialBranding).toEqual({
      orgId: 'org-1',
      agencyName: null,
      logoUrl: null,
      faviconUrl: DEFAULT_BRANDING.faviconUrl,
      primaryColor: DEFAULT_BRANDING.primaryColor,
      accentColor: DEFAULT_BRANDING.accentColor ?? '#F59E0B',
      pageTitle: null,
      footerText: null,
      welcomeMessage: DEFAULT_BRANDING.welcomeMessage,
    });
  });

  it.each([
    { tier: 'MASTER', plan: null },
    { tier: 'ENTERPRISE', plan: null },
    { tier: null, plan: 'Master' },
    { tier: null, plan: 'ENTERPRISE' },
  ])('grants access via active org subscription ($tier / $plan)', async (sub) => {
    const db = createMockD1({
      subscription: async () => sub,
      tenantSettings: async () => null,
    });

    const result = await loadWhiteLabelData(TEST_USER, db);

    expect(result.isMasterOrEnterprise).toBe(true);
    expect(result.initialDomains).toEqual([SAMPLE_DOMAIN]);
    expect(result.initialBranding).not.toBeNull();
  });

  it('denies access when user is BASIC and org subscription is not Master/Enterprise', async () => {
    const db = createMockD1({
      subscription: async () => ({ tier: 'BASIC', plan: 'basic' }),
    });

    const result = await loadWhiteLabelData(TEST_USER, db);

    expect(result.isMasterOrEnterprise).toBe(false);
    expect(result.initialDomains).toEqual([]);
    expect(result.initialBranding).toBeNull();
    expect(mockListCustomDomainsByOrg).not.toHaveBeenCalled();
  });

  it('returns false for org subscription check when D1 query throws', async () => {
    const db = createMockD1({
      subscription: async () => {
        throw new Error('D1 query error');
      },
    });

    const result = await loadWhiteLabelData(TEST_USER, db);

    expect(result.isMasterOrEnterprise).toBe(false);
    expect(result.initialDomains).toEqual([]);
    expect(result.initialBranding).toBeNull();
  });

  it('handles null db and missing orgId with fallback effectiveOrgId', async () => {
    mockResolveOrgId.mockResolvedValue(null);

    const result = await loadWhiteLabelData(TEST_USER, null);

    expect(result.isMasterOrEnterprise).toBe(false);
    expect(result.effectiveOrgId).toBe('org-user-123');
    expect(result.initialDomains).toEqual([]);
    expect(result.initialBranding).toBeNull();
  });

  it('recovers gracefully when listCustomDomainsByOrg and getOrgBranding throw', async () => {
    mockGetUserTier.mockResolvedValue('MASTER');
    mockListCustomDomainsByOrg.mockRejectedValue(new Error('domains error'));
    mockGetOrgBranding.mockRejectedValue(new Error('branding error'));
    const db = createMockD1({});

    const result = await loadWhiteLabelData(TEST_USER, db);

    expect(result.isMasterOrEnterprise).toBe(true);
    expect(result.initialDomains).toEqual([]);
    expect(result.initialBranding).toBeNull();
  });
});
