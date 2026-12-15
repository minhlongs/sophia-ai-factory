import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  GEO_BLOCK_KV_KEY,
  GEO_BLOCK_D1_KEYS,
  getVnGeoBlockConfig,
  saveVnGeoBlockConfig,
  saveVnGeoBlockPasses,
  parseSeedAllowlist,
  resetVnGeoBlockCache,
} from '../geo-block-config';

const mocks = vi.hoisted(() => ({
  getD1: vi.fn(),
  encryptValue: vi.fn(async (v: string) => `enc:${v}`),
  decryptValue: vi.fn(async (v: string) => v.replace(/^enc:/, '')),
}));

vi.mock('@/seed/db/client', () => ({
  getD1: mocks.getD1,
}));

vi.mock('@/seed/crypto/encryption', () => ({
  encryptValue: mocks.encryptValue,
  decryptValue: mocks.decryptValue,
}));

describe('geo-block-config', () => {
  const g = globalThis as Record<string, unknown>;
  const origSeed = process.env.VN_IP_ALLOWLIST_SEED;

  beforeEach(() => {
    vi.clearAllMocks();
    resetVnGeoBlockCache();
    delete g.KV_KV;
    delete process.env.VN_IP_ALLOWLIST_SEED;
  });

  afterEach(() => {
    delete g.KV_KV;
    if (origSeed === undefined) {
      delete process.env.VN_IP_ALLOWLIST_SEED;
    } else {
      process.env.VN_IP_ALLOWLIST_SEED = origSeed;
    }
  });

  it('parses valid comma-separated VN_IP_ALLOWLIST_SEED and ignores invalid entries', () => {
    const seeds = parseSeedAllowlist('14.161.22.10, bad-ip, 2402:800::/32, 14.161.22.10');
    expect(seeds).toEqual(['14.161.22.10', '2402:800::/32']);
  });

  it('reads from KV_KV, caches in-memory for 15s, and merges VN_IP_ALLOWLIST_SEED', async () => {
    process.env.VN_IP_ALLOWLIST_SEED = '113.190.1.1';
    const kvGet = vi.fn().mockResolvedValue(
      JSON.stringify({
        enabled: true,
        allowlist: [{ cidr: '14.161.22.0/24', label: 'Office' }],
        blockAffiliateRedirects: false,
      }),
    );
    g.KV_KV = { get: kvGet, put: vi.fn() };

    const first = await getVnGeoBlockConfig();
    expect(first.enabled).toBe(true);
    expect(first.allowlist).toEqual([{ cidr: '14.161.22.0/24', label: 'Office' }]);
    expect(first.seedAllowlist).toEqual(['113.190.1.1']);
    expect(first.effectiveAllowlist).toEqual(['14.161.22.0/24', '113.190.1.1']);
    expect(kvGet).toHaveBeenCalledWith(GEO_BLOCK_KV_KEY);

    // Second call uses 15s in-memory TTL cache without re-reading KV
    const second = await getVnGeoBlockConfig();
    expect(second.enabled).toBe(true);
    expect(kvGet).toHaveBeenCalledTimes(1);
  });

  it('falls back to D1 platform_configs when KV is cold and warms KV', async () => {
    const kvPut = vi.fn().mockResolvedValue(undefined);
    g.KV_KV = { get: vi.fn().mockResolvedValue(null), put: kvPut };
    mocks.getD1.mockResolvedValue({
      prepare: vi.fn().mockReturnValue({
        bind: vi.fn().mockReturnValue({
          all: vi.fn().mockResolvedValue({
            results: [
              { key: GEO_BLOCK_D1_KEYS.enabled, encrypted_value: 'enc:true' },
              {
                key: GEO_BLOCK_D1_KEYS.allowlistJson,
                encrypted_value: 'enc:[{"cidr":"14.161.22.10","label":"HQ"}]',
              },
              { key: GEO_BLOCK_D1_KEYS.blockAffiliateRedirects, encrypted_value: 'enc:true' },
            ],
          }),
        }),
      }),
    });

    const cfg = await getVnGeoBlockConfig();
    expect(cfg.enabled).toBe(true);
    expect(cfg.blockAffiliateRedirects).toBe(true);
    expect(cfg.allowlist).toEqual([{ cidr: '14.161.22.10', label: 'HQ' }]);
    expect(kvPut).toHaveBeenCalledWith(GEO_BLOCK_KV_KEY, expect.any(String), { expirationTtl: 300 });
  });

  it('fails open (enabled: false) when both KV and D1 are unavailable while preserving seed', async () => {
    process.env.VN_IP_ALLOWLIST_SEED = '14.161.22.10';
    mocks.getD1.mockResolvedValue(null);

    const cfg = await getVnGeoBlockConfig();
    expect(cfg.enabled).toBe(false);
    expect(cfg.allowlist).toEqual([]);
    expect(cfg.effectiveAllowlist).toEqual(['14.161.22.10']);
  });

  it('writes encrypted keys atomically via db.batch, updates KV with expirationTtl 300, and invalidates cache', async () => {
    const stmt = { __stmt: true };
    const prepare = vi.fn((sql: string) => {
      if (sql.startsWith('SELECT')) {
        return {
          bind: vi.fn().mockReturnValue({
            first: vi.fn().mockResolvedValue(null),
          }),
        };
      }
      return { bind: vi.fn().mockReturnValue(stmt) };
    });
    const batch = vi.fn().mockResolvedValue([
      { success: true },
      { success: true },
      { success: true },
    ]);
    mocks.getD1.mockResolvedValue({ prepare, batch });

    const kvPut = vi.fn().mockResolvedValue(undefined);
    g.KV_KV = { get: vi.fn(), put: kvPut };

    const ok = await saveVnGeoBlockConfig(
      {
        enabled: true,
        allowlist: [{ cidr: '14.161.22.0/24', label: 'VN VPN' }],
        blockAffiliateRedirects: false,
      },
      'admin-1',
    );

    expect(ok).toBe(true);
    expect(batch).toHaveBeenCalledTimes(1);
    // Scoped write: omits passesJson when passes is undefined
    expect(batch).toHaveBeenCalledWith([stmt, stmt, stmt]);
    expect(kvPut).toHaveBeenCalledWith(
      GEO_BLOCK_KV_KEY,
      JSON.stringify({
        enabled: true,
        allowlist: [{ cidr: '14.161.22.0/24', label: 'VN VPN' }],
        blockAffiliateRedirects: false,
        passes: [],
      }),
      { expirationTtl: 300 },
    );
  });

  it('preserves existing D1 passes without upserting passesJson when saveVnGeoBlockConfig omits passes', async () => {
    const existingPass = {
      id: 'pass-1',
      label: 'Founder mobile',
      createdAt: '2026-12-15T00:00:00.000Z',
      expiresAt: null,
      revokedAt: null,
    };
    const stmt = { __stmt: true };
    const prepare = vi.fn((sql: string) => {
      if (sql.startsWith('SELECT')) {
        return {
          bind: vi.fn().mockReturnValue({
            first: vi.fn().mockResolvedValue({
              encrypted_value: `enc:${JSON.stringify([existingPass])}`,
            }),
          }),
        };
      }
      return { bind: vi.fn().mockReturnValue(stmt) };
    });
    const batch = vi.fn().mockResolvedValue([]);
    mocks.getD1.mockResolvedValue({ prepare, batch });

    const kvPut = vi.fn().mockResolvedValue(undefined);
    g.KV_KV = { get: vi.fn(), put: kvPut };

    const ok = await saveVnGeoBlockConfig({
      enabled: true,
      allowlist: [],
      blockAffiliateRedirects: false,
    });

    expect(ok).toBe(true);
    expect(batch).toHaveBeenCalledWith([stmt, stmt, stmt]);
    expect(kvPut).toHaveBeenCalledWith(
      GEO_BLOCK_KV_KEY,
      JSON.stringify({
        enabled: true,
        allowlist: [],
        blockAffiliateRedirects: false,
        passes: [existingPass],
      }),
      { expirationTtl: 300 },
    );
  });

  it('fails closed in saveVnGeoBlockConfig if reading existing passes from D1 throws', async () => {
    const prepare = vi.fn(() => ({
      bind: vi.fn().mockReturnValue({
        first: vi.fn().mockRejectedValue(new Error('D1 transient timeout')),
      }),
    }));
    const batch = vi.fn();
    mocks.getD1.mockResolvedValue({ prepare, batch });

    const kvPut = vi.fn();
    g.KV_KV = { get: vi.fn(), put: kvPut };

    const ok = await saveVnGeoBlockConfig({
      enabled: true,
      allowlist: [],
      blockAffiliateRedirects: false,
    });

    expect(ok).toBe(false);
    expect(batch).not.toHaveBeenCalled();
    expect(kvPut).not.toHaveBeenCalled();
  });

  it('saveVnGeoBlockPasses reads directly from D1 and upserts ONLY passesJson', async () => {
    const newPass = {
      id: 'pass-2',
      label: 'locnguyen - My Tho',
      createdAt: '2026-12-15T01:00:00.000Z',
      expiresAt: '2027-01-15T01:00:00.000Z',
      revokedAt: null,
    };
    const stmt = { __stmt: true };
    const prepare = vi.fn((sql: string) => {
      if (sql.startsWith('SELECT')) {
        return {
          bind: vi.fn().mockReturnValue({
            all: vi.fn().mockResolvedValue({
              results: [
                { key: GEO_BLOCK_D1_KEYS.enabled, encrypted_value: 'enc:true' },
                {
                  key: GEO_BLOCK_D1_KEYS.allowlistJson,
                  encrypted_value: 'enc:[{"cidr":"14.161.22.10"}]',
                },
                { key: GEO_BLOCK_D1_KEYS.blockAffiliateRedirects, encrypted_value: 'enc:false' },
                { key: GEO_BLOCK_D1_KEYS.passesJson, encrypted_value: 'enc:[]' },
              ],
            }),
          }),
        };
      }
      return { bind: vi.fn().mockReturnValue(stmt) };
    });
    const batch = vi.fn().mockResolvedValue([]);
    mocks.getD1.mockResolvedValue({ prepare, batch });

    const kvPut = vi.fn().mockResolvedValue(undefined);
    g.KV_KV = { get: vi.fn().mockResolvedValue(null), put: kvPut };

    const ok = await saveVnGeoBlockPasses([newPass], 'admin-1');
    expect(ok).toBe(true);
    expect(batch).toHaveBeenCalledWith([stmt]);
    expect(kvPut).toHaveBeenLastCalledWith(
      GEO_BLOCK_KV_KEY,
      JSON.stringify({
        enabled: true,
        allowlist: [{ cidr: '14.161.22.10' }],
        blockAffiliateRedirects: false,
        passes: [newPass],
      }),
      { expirationTtl: 300 },
    );
  });

  it('fails closed in saveVnGeoBlockPasses when D1 read fails so enabled/allowlist are never overwritten', async () => {
    const prepare = vi.fn(() => ({
      bind: vi.fn().mockReturnValue({
        all: vi.fn().mockRejectedValue(new Error('D1 read error')),
      }),
    }));
    const batch = vi.fn();
    mocks.getD1.mockResolvedValue({ prepare, batch });

    const kvPut = vi.fn();
    g.KV_KV = { get: vi.fn(), put: kvPut };

    const ok = await saveVnGeoBlockPasses([], 'admin-1');
    expect(ok).toBe(false);
    expect(batch).not.toHaveBeenCalled();
    expect(kvPut).not.toHaveBeenCalled();
  });

  it('falls back to kv.delete when kv.put fails so stale revoked passes do not linger', async () => {
    const stmt = { __stmt: true };
    const prepare = vi.fn((sql: string) => {
      if (sql.startsWith('SELECT')) {
        return {
          bind: vi.fn().mockReturnValue({
            all: vi.fn().mockResolvedValue({ results: [] }),
          }),
        };
      }
      return { bind: vi.fn().mockReturnValue(stmt) };
    });
    mocks.getD1.mockResolvedValue({ prepare, batch: vi.fn().mockResolvedValue([]) });

    const kvPut = vi.fn().mockRejectedValue(new Error('KV quota exceeded'));
    const kvDelete = vi.fn().mockResolvedValue(undefined);
    g.KV_KV = { get: vi.fn(), put: kvPut, delete: kvDelete };

    const ok = await saveVnGeoBlockPasses([], 'admin-1');
    expect(ok).toBe(true);
    expect(kvPut).toHaveBeenCalledTimes(1);
    expect(kvDelete).toHaveBeenCalledWith(GEO_BLOCK_KV_KEY);
  });

  it('returns false when saving if D1 is unavailable', async () => {
    mocks.getD1.mockResolvedValue(null);
    const ok = await saveVnGeoBlockConfig({
      enabled: true,
      allowlist: [],
      blockAffiliateRedirects: false,
    });
    expect(ok).toBe(false);
  });

  it('reads VN_IP_ALLOWLIST_SEED from Cloudflare ctx.env when process.env.VN_IP_ALLOWLIST_SEED is absent', async () => {
    delete process.env.VN_IP_ALLOWLIST_SEED;
    mocks.getD1.mockResolvedValue(null);
    vi.doMock('@opennextjs/cloudflare', () => ({
      getCloudflareContext: vi.fn().mockResolvedValue({
        env: { VN_IP_ALLOWLIST_SEED: '14.161.99.5, 203.113.10.0/24' },
      }),
    }));

    const cfg = await getVnGeoBlockConfig({ bypassCache: true });
    expect(cfg.seedAllowlist).toEqual(['14.161.99.5', '203.113.10.0/24']);
    expect(cfg.effectiveAllowlist).toEqual(['14.161.99.5', '203.113.10.0/24']);
    vi.doUnmock('@opennextjs/cloudflare');
  });
});
