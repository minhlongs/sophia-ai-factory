import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockGetD1 = vi.fn();
const mockResolveOrgId = vi.fn();
const mockListCustomDomainsByOrg = vi.fn();
const mockGetOrgBranding = vi.fn();

vi.mock('@/seed/db/client', () => ({
  getD1: (...args: unknown[]) => mockGetD1(...args),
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

import { loadAdminWhiteLabelContext } from '../white-label-loader';

function createMockDb(options: {
  fallbackOrgId?: string | null;
  fallbackThrows?: boolean;
  tenantSettingsRaw?: string | null;
  tenantSettingsThrows?: boolean;
} = {}) {
  return {
    prepare: vi.fn((sql: string) => {
      if (sql.includes('FROM organizations')) {
        return {
          first: vi.fn(async () => {
            if (options.fallbackThrows) throw new Error('org query failed');
            return options.fallbackOrgId ? { id: options.fallbackOrgId } : null;
          }),
        };
      }
      return {
        bind: vi.fn(() => ({
          first: vi.fn(async () => {
            if (options.tenantSettingsThrows) throw new Error('settings query failed');
            return options.tenantSettingsRaw !== undefined && options.tenantSettingsRaw !== null
              ? { value: options.tenantSettingsRaw }
              : null;
          }),
        })),
      };
    }),
  } as unknown as D1Database;
}

describe('loadAdminWhiteLabelContext', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('loads domains and merges tenant_settings over org branding when org is resolved', async () => {
    const db = createMockDb({
      tenantSettingsRaw: JSON.stringify({
        agencyName: 'Tenant Agency',
        logoUrl: 'https://cdn.example.com/logo.png',
        faviconUrl: 'https://cdn.example.com/fav.ico',
        primaryColor: '#112233',
        accentColor: '#445566',
        socialMeta: { title: 'Custom Page Title' },
        emailFooter: 'Footer Co',
        welcomeMessage: 'Hello Agency',
      }),
    });
    mockGetD1.mockResolvedValue(db);
    mockResolveOrgId.mockResolvedValue('org-123');
    mockListCustomDomainsByOrg.mockResolvedValue([{ id: 'dom-1', domain: 'app.example.com' }]);
    mockGetOrgBranding.mockResolvedValue({
      agency_name: 'Legacy Agency',
      logo_url: 'https://cdn.example.com/legacy.png',
      primary_color: '#abcdef',
    });

    const result = await loadAdminWhiteLabelContext('user-1');

    expect(result.effectiveOrgId).toBe('org-123');
    expect(result.initialDomains).toHaveLength(1);
    expect(result.initialBranding).toEqual({
      orgId: 'org-123',
      agencyName: 'Tenant Agency',
      logoUrl: 'https://cdn.example.com/logo.png',
      faviconUrl: 'https://cdn.example.com/fav.ico',
      primaryColor: '#112233',
      accentColor: '#445566',
      pageTitle: 'Custom Page Title',
      footerText: 'Footer Co',
      welcomeMessage: 'Hello Agency',
    });
  });

  it('falls back to first organization in DB and org branding defaults when JSON is invalid', async () => {
    const db = createMockDb({
      fallbackOrgId: 'org-fallback',
      tenantSettingsRaw: '{invalid-json',
    });
    mockGetD1.mockResolvedValue(db);
    mockResolveOrgId.mockResolvedValue(null);
    mockListCustomDomainsByOrg.mockResolvedValue([]);
    mockGetOrgBranding.mockResolvedValue({
      agency_name: 'Fallback Agency',
      logo_url: 'https://cdn.example.com/fallback.png',
      primary_color: '#654321',
    });

    const result = await loadAdminWhiteLabelContext('user-2');

    expect(result.effectiveOrgId).toBe('org-fallback');
    expect(result.initialBranding?.agencyName).toBe('Fallback Agency');
    expect(result.initialBranding?.logoUrl).toBe('https://cdn.example.com/fallback.png');
    expect(result.initialBranding?.primaryColor).toBe('#654321');
    expect(result.initialBranding?.pageTitle).toBeNull();
    expect(result.initialBranding?.footerText).toBeNull();
  });

  it('uses platform-default-org when DB is unavailable or fallback org lookup fails', async () => {
    mockGetD1.mockResolvedValue(null);
    mockResolveOrgId.mockResolvedValue(null);

    const noDbResult = await loadAdminWhiteLabelContext('user-3');
    expect(noDbResult).toEqual({
      effectiveOrgId: 'platform-default-org',
      initialDomains: [],
      initialBranding: null,
    });

    const failingDb = createMockDb({ fallbackThrows: true });
    mockGetD1.mockResolvedValue(failingDb);

    const fallbackFailResult = await loadAdminWhiteLabelContext('user-4');
    expect(fallbackFailResult).toEqual({
      effectiveOrgId: 'platform-default-org',
      initialDomains: [],
      initialBranding: null,
    });
  });

  it('handles domain list and branding loader exceptions gracefully', async () => {
    const db = createMockDb({ tenantSettingsThrows: true });
    mockGetD1.mockResolvedValue(db);
    mockResolveOrgId.mockResolvedValue('org-err');
    mockListCustomDomainsByOrg.mockRejectedValue(new Error('domains failed'));
    mockGetOrgBranding.mockResolvedValue(null);

    const result = await loadAdminWhiteLabelContext('user-5');

    expect(result.effectiveOrgId).toBe('org-err');
    expect(result.initialDomains).toEqual([]);
    expect(result.initialBranding).toBeNull();
  });

  it('falls back to default colors when both tenant settings and org branding are null', async () => {
    const db = createMockDb({ tenantSettingsRaw: null });
    mockGetD1.mockResolvedValue(db);
    mockResolveOrgId.mockResolvedValue('org-empty');
    mockListCustomDomainsByOrg.mockResolvedValue([]);
    mockGetOrgBranding.mockResolvedValue(null);

    const result = await loadAdminWhiteLabelContext('user-6');

    expect(result.initialBranding?.agencyName).toBeNull();
    expect(result.initialBranding?.logoUrl).toBeNull();
    expect(result.initialBranding?.primaryColor).toBe('#4338CA');
  });
});
