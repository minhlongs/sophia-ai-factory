/**
 * ZAi Sovereign Command Cockpit Snapshot Server Action — Vitest Suite
 *
 * Verifies authentication, real D1 readiness telemetry, zero secret leakage
 * (encrypted_key / access_token / refresh_token / key_hash never selected or returned),
 * strict MASTER vs BASIC/PREMIUM/ENTERPRISE tier gating on the 347-deal vault,
 * and graceful fallback when local dev D1 tables are absent.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { getZaiSovereignCockpitSnapshotAction } from '../zai-sovereign-cockpit-actions';
import { ZAI_VERIFIED_DEALS } from '@/tree/affiliate/zai-radar';
import type { D1Database } from '@/seed/db/client';

const mockGetCurrentUser = vi.fn();
const mockGetD1 = vi.fn();
const mockGetUserTier = vi.fn();

vi.mock('@/seed/auth/better-auth-session', () => ({
  getCurrentUser: () => mockGetCurrentUser(),
}));
vi.mock('@/seed/db/client', () => ({
  getD1: () => mockGetD1(),
}));
vi.mock('@/seed/db/get-user-tier', () => ({
  getUserTier: (...args: unknown[]) => mockGetUserTier(...args),
}));

interface MockD1Options {
  apiKeys?: Array<{
    id: string;
    key_id: string;
    key_hash: string;
    owner_id: string;
    name: string;
    permissions: string;
    rate_limit_per_min: number;
    created_at: number;
    expires_at: number | null;
    revoked_at: number | null;
    last_used_at: number | null;
  }>;
  byokProviders?: Array<{ provider: string }>;
  socialChannels?: Array<{ provider: string; display_name: string | null }>;
  fallbackSocialChannels?: Array<{ provider: string; display_name: string | null }>;
  throwOnByok?: boolean;
  throwOnSocial?: boolean;
  throwOnWorkspaceSocial?: boolean;
  throwOnApiKeys?: boolean;
}

function makeMockD1(opts: MockD1Options = {}) {
  const executedSql: string[] = [];

  const db = {
    executedSql,
    prepare(sql: string) {
      executedSql.push(sql);
      const stmt = {
        bind(..._args: unknown[]) {
          return stmt;
        },
        async all<T>() {
          if (sql.includes('FROM raas_user_api_keys')) {
            if (opts.throwOnApiKeys) throw new Error('no such table: raas_user_api_keys');
            return { results: (opts.apiKeys ?? []) as T[] };
          }
          if (sql.includes('FROM user_api_keys')) {
            if (opts.throwOnByok) throw new Error('no such table: user_api_keys');
            return { results: (opts.byokProviders ?? []) as T[] };
          }
          if (sql.includes('FROM publishing_channels')) {
            if (opts.throwOnSocial) throw new Error('no such table: publishing_channels');
            if (opts.throwOnWorkspaceSocial && sql.includes('org_members')) {
              throw new Error('no such table: org_members');
            }
            if (opts.fallbackSocialChannels && !sql.includes('org_members')) {
              return { results: opts.fallbackSocialChannels as T[] };
            }
            return { results: (opts.socialChannels ?? []) as T[] };
          }
          return { results: [] as T[] };
        },
        async first<T>() {
          return null as T | null;
        },
      };
      return stmt;
    },
  };

  return db;
}

describe('getZaiSovereignCockpitSnapshotAction', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetCurrentUser.mockResolvedValue({ id: 'usr_master_1', email: 'founder@example.com' });
    mockGetUserTier.mockResolvedValue('BASIC');
    mockGetD1.mockResolvedValue(makeMockD1() as unknown as D1Database);
  });

  it('rejects unauthenticated callers with UNAUTHORIZED', async () => {
    mockGetCurrentUser.mockResolvedValue(null);

    const res = await getZaiSovereignCockpitSnapshotAction();

    expect(res.success).toBe(false);
    expect(res.code).toBe('UNAUTHORIZED');
    expect(res.data).toBeUndefined();
    expect(mockGetD1).not.toHaveBeenCalled();
  });

  it('returns real D1 telemetry and enriched 347-vault deals for MASTER tier with zero secret leaks', async () => {
    const nowSec = Math.floor(Date.now() / 1000);
    const mockDb = makeMockD1({
      apiKeys: [
        {
          id: 'key_active_latest',
          key_id: '1a44f949abcdef01',
          key_hash: 'deadbeef_secret_hash_must_never_leak',
          owner_id: 'usr_master_1',
          name: 'Primary CLI Key',
          permissions: '["mcp:*"]',
          rate_limit_per_min: 2000,
          created_at: nowSec - 60,
          expires_at: nowSec + 86400,
          revoked_at: null,
          last_used_at: null,
        },
        {
          id: 'key_revoked',
          key_id: '2b55a050abcdef02',
          key_hash: 'revoked_hash_must_never_leak',
          owner_id: 'usr_master_1',
          name: 'Revoked Key',
          permissions: '[]',
          rate_limit_per_min: 2000,
          created_at: nowSec - 120,
          expires_at: null,
          revoked_at: nowSec - 30,
          last_used_at: null,
        },
        {
          id: 'key_expired',
          key_id: '3c66b161abcdef03',
          key_hash: 'expired_hash_must_never_leak',
          owner_id: 'usr_master_1',
          name: 'Expired Key',
          permissions: '[]',
          rate_limit_per_min: 2000,
          created_at: nowSec - 300,
          expires_at: nowSec - 10,
          revoked_at: null,
          last_used_at: null,
        },
      ],
      byokProviders: [{ provider: 'elevenlabs' }, { provider: 'fal-ai' }],
      socialChannels: [
        { provider: 'tiktok', display_name: '@sophia_creator' },
        { provider: 'youtube', display_name: 'Sophia AI Shorts' },
      ],
    });

    mockGetUserTier.mockResolvedValue('MASTER');
    mockGetD1.mockResolvedValue(mockDb as unknown as D1Database);

    const res = await getZaiSovereignCockpitSnapshotAction();

    expect(res.success).toBe(true);
    expect(res.data).toBeDefined();
    const data = res.data!;

    expect(data.userTier).toBe('MASTER');
    expect(data.isSovereignTier).toBe(true);
    expect(data.isMasterTier).toBe(true);
    expect(data.mcpToolsOnlineCount).toBe(18);
    expect(data.activeApiKeyCount).toBe(1);
    expect(data.latestApiKeyPrefix).toBe('sk_live_1a44f949...');
    expect(data.validatedByokProviders).toEqual(['elevenlabs', 'fal-ai']);
    expect(data.hasFalByokReady).toBe(true);
    expect(data.connectedSocialChannels).toEqual([
      { provider: 'tiktok', displayName: '@sophia_creator' },
      { provider: 'youtube', displayName: 'Sophia AI Shorts' },
    ]);

    expect(data.dealVaultSummary.totalAudited).toBe(347);
    expect(data.dealVaultSummary.masterUnlocked).toBe(true);
    expect(data.dealVaultSummary.priorityCount).toBeGreaterThan(0);
    expect(data.dealVaultSummary.policyDriftCount).toBeGreaterThanOrEqual(43);
    expect(data.dealVaultSummary.selectableCount).toBe(data.selectableDeals.length);
    expect(data.selectableDeals.length).toBeGreaterThan(24);
    expect(data.selectableDeals.length).toBeLessThanOrEqual(120);

    // PRIORITY items sorted first
    expect(data.selectableDeals[0]?.bucket).toBe('PRIORITY');

    // Enriched with real policy drift summaries
    const driftedDeal = data.selectableDeals.find((d) => d.hasPolicyDrift);
    expect(driftedDeal).toBeDefined();
    expect(driftedDeal?.policyDriftSummaryVi).toBeTruthy();
    expect(driftedDeal?.policyDriftSummaryEn).toBeTruthy();

    // Verify SQL queries NEVER select secret columns
    const byokSql = mockDb.executedSql.find((s) => s.includes('FROM user_api_keys')) ?? '';
    expect(byokSql).not.toContain('encrypted_key');
    const socialSql = mockDb.executedSql.find((s) => s.includes('FROM publishing_channels')) ?? '';
    expect(socialSql).not.toContain('access_token');
    expect(socialSql).not.toContain('refresh_token');

    // Verify serialized wire payload contains zero secret fields or hashes
    const serialized = JSON.stringify(data);
    expect(serialized).not.toContain('deadbeef_secret_hash');
    expect(serialized).not.toContain('encrypted_key');
    expect(serialized).not.toContain('access_token');
    expect(serialized).not.toContain('refresh_token');
    expect(serialized).not.toContain('key_hash');
  });

  it.each(['BASIC', 'PREMIUM'] as const)(
    'locks 347 MASTER vault for %s tier and returns only the 24 verified core deals',
    async (tier) => {
      const mockDb = makeMockD1({
        byokProviders: [{ provider: 'openrouter' }],
        socialChannels: [],
      });
      mockGetUserTier.mockResolvedValue(tier);
      mockGetD1.mockResolvedValue(mockDb as unknown as D1Database);

      const res = await getZaiSovereignCockpitSnapshotAction();

      expect(res.success).toBe(true);
      const data = res.data!;

      expect(data.userTier).toBe(tier);
      expect(data.isSovereignTier).toBe(false);
      expect(data.isMasterTier).toBe(false);
      expect(data.mcpToolsOnlineCount).toBe(18);
      expect(data.hasFalByokReady).toBe(false);
      expect(data.dealVaultSummary).toEqual({
        totalAudited: 347,
        masterUnlocked: false,
        priorityCount: 10,
        policyDriftCount: 43,
        selectableCount: 24,
      });

      expect(data.selectableDeals).toHaveLength(24);
      const verifiedSlugs = new Set(ZAI_VERIFIED_DEALS.map((d) => d.slug));
      for (const deal of data.selectableDeals) {
        expect(verifiedSlugs.has(deal.slug)).toBe(true);
        expect(deal.bucket).toBe('VERIFIED_CORE');
        expect(deal.hasPolicyDrift).toBe(false);
        expect(deal.policyDriftSummaryVi).toBeNull();
        expect(deal.policyDriftSummaryEn).toBeNull();
      }

      // Never queries tenant_settings for the 347 MASTER ledger
      expect(mockDb.executedSql.some((s) => s.includes('tenant_settings'))).toBe(false);
    },
  );

  it('marks ENTERPRISE as sovereign tier while keeping the 347 MASTER vault locked', async () => {
    mockGetUserTier.mockResolvedValue('ENTERPRISE');

    const res = await getZaiSovereignCockpitSnapshotAction();

    expect(res.success).toBe(true);
    expect(res.data?.isSovereignTier).toBe(true);
    expect(res.data?.isMasterTier).toBe(false);
    expect(res.data?.dealVaultSummary.masterUnlocked).toBe(false);
    expect(res.data?.selectableDeals).toHaveLength(24);
  });

  it('gracefully falls back to empty telemetry when optional local D1 tables are missing', async () => {
    const mockDb = makeMockD1({
      throwOnApiKeys: true,
      throwOnByok: true,
      throwOnSocial: true,
    });
    mockGetUserTier.mockResolvedValue('BASIC');
    mockGetD1.mockResolvedValue(mockDb as unknown as D1Database);

    const res = await getZaiSovereignCockpitSnapshotAction();

    expect(res.success).toBe(true);
    expect(res.data?.activeApiKeyCount).toBe(0);
    expect(res.data?.latestApiKeyPrefix).toBeNull();
    expect(res.data?.validatedByokProviders).toEqual([]);
    expect(res.data?.hasFalByokReady).toBe(false);
    expect(res.data?.connectedSocialChannels).toEqual([]);
  });

  it('queries workspace tenant_id / org_members channels, deduplicates rows, and falls back when org_members is unavailable', async () => {
    const workspaceDb = makeMockD1({
      socialChannels: [
        { provider: 'youtube', display_name: 'Workspace YT' },
        { provider: 'YouTube', display_name: 'Workspace YT' },
        { provider: 'tiktok', display_name: '@org_brand' },
      ],
    });
    mockGetD1.mockResolvedValue(workspaceDb as unknown as D1Database);

    const workspaceRes = await getZaiSovereignCockpitSnapshotAction();

    expect(workspaceRes.success).toBe(true);
    expect(workspaceRes.data?.connectedSocialChannels).toEqual([
      { provider: 'youtube', displayName: 'Workspace YT' },
      { provider: 'tiktok', displayName: '@org_brand' },
    ]);
    const socialSql =
      workspaceDb.executedSql.find((s) => s.includes('FROM publishing_channels')) ?? '';
    expect(socialSql).toContain('tenant_id = ?1');
    expect(socialSql).toContain('SELECT org_id FROM org_members WHERE user_id = ?1');

    const fallbackDb = makeMockD1({
      throwOnWorkspaceSocial: true,
      fallbackSocialChannels: [{ provider: 'instagram', display_name: '@personal_ig' }],
    });
    mockGetD1.mockResolvedValue(fallbackDb as unknown as D1Database);

    const fallbackRes = await getZaiSovereignCockpitSnapshotAction();

    expect(fallbackRes.success).toBe(true);
    expect(fallbackRes.data?.connectedSocialChannels).toEqual([
      { provider: 'instagram', displayName: '@personal_ig' },
    ]);
    expect(
      fallbackDb.executedSql.filter((s) => s.includes('FROM publishing_channels')),
    ).toHaveLength(2);
  });

  it('appends 1-Key Social Relay channel when validatedByokProviders includes social_relay without duplicating existing relay rows', async () => {
    const relayOnlyDb = makeMockD1({
      byokProviders: [{ provider: 'social_relay' }, { provider: 'fal-ai' }],
      socialChannels: [],
    });
    mockGetD1.mockResolvedValue(relayOnlyDb as unknown as D1Database);

    const relayOnlyRes = await getZaiSovereignCockpitSnapshotAction();

    expect(relayOnlyRes.success).toBe(true);
    expect(relayOnlyRes.data?.connectedSocialChannels).toEqual([
      { provider: 'social_relay', displayName: '1-Key Social Relay' },
    ]);

    const existingRelayDb = makeMockD1({
      byokProviders: [{ provider: 'social_relay' }],
      socialChannels: [{ provider: 'social_relay', display_name: 'Existing Relay' }],
    });
    mockGetD1.mockResolvedValue(existingRelayDb as unknown as D1Database);

    const existingRelayRes = await getZaiSovereignCockpitSnapshotAction();

    expect(existingRelayRes.success).toBe(true);
    expect(existingRelayRes.data?.connectedSocialChannels).toEqual([
      { provider: 'social_relay', displayName: 'Existing Relay' },
    ]);
  });
});
