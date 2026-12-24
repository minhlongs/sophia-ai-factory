/**
 * Cross-tenant isolation & finite-bounds regression suite for observability stats.
 * Covers all 6 stats modules in src/land/observability/ (excluding email-outbox-stats.ts).
 */

import { describe, it, expect, vi, afterEach } from 'vitest';
import { getApiKeyUsageStats } from './api-key-usage-stats';
import { searchAuditLog, getTopActions } from './audit-log-stats';
import { getCostSnapshot } from './cost-snapshot';
import { getStorageSnapshot } from './storage-usage-stats';
import { getTenantSummary } from './tenant-summary';
import { getWebhookDeliverySnapshot } from './webhook-delivery-stats';

interface CapturedQuery {
  sql: string;
  binds: unknown[];
}

function installCapturingD1(): CapturedQuery[] {
  const captured: CapturedQuery[] = [];
  const prepare = vi.fn().mockImplementation((sql: string) => {
    const record = (binds: unknown[]) => {
      captured.push({ sql, binds });
      return {
        first: vi.fn().mockResolvedValue(null),
        all: vi.fn().mockResolvedValue({ results: [], success: true }),
      };
    };
    return {
      bind: vi.fn().mockImplementation((...args: unknown[]) => record(args)),
      first: vi.fn().mockImplementation(() => {
        captured.push({ sql, binds: [] });
        return Promise.resolve(null);
      }),
      all: vi.fn().mockImplementation(() => {
        captured.push({ sql, binds: [] });
        return Promise.resolve({ results: [], success: true });
      }),
    };
  });
  (globalThis as unknown as { __env: Record<string, unknown> }).__env = {
    ...((globalThis as unknown as { __env?: Record<string, unknown> }).__env ?? {}),
    DB: { prepare },
  };
  return captured;
}

afterEach(() => {
  vi.clearAllMocks();
});

describe('Observability stats cross-tenant isolation', () => {
  it('getApiKeyUsageStats scopes query to tenantId when provided and guards NaN limit', async () => {
    const queries = installCapturingD1();
    await getApiKeyUsageStats(100, 200, Number.NaN, 'tenant-alpha');

    expect(queries).toHaveLength(1);
    expect(queries[0].sql).toContain('WHERE k.org_id = ?4');
    expect(queries[0].binds[2]).toBe(50);
    expect(queries[0].binds[3]).toBe('tenant-alpha');
  });

  it('getApiKeyUsageStats rejects non-finite timestamps', async () => {
    installCapturingD1();
    await expect(getApiKeyUsageStats(Number.NaN, 200)).rejects.toThrow(/finite/);
  });

  it('searchAuditLog rejects inverted or single non-finite window and clamps NaN limit/offset', async () => {
    const queries = installCapturingD1();
    await expect(searchAuditLog({ fromTs: 500, toTs: 100 })).rejects.toThrow(/fromTs/);
    await expect(searchAuditLog({ fromTs: Number.NaN })).rejects.toThrow(/finite/);
    await expect(searchAuditLog({ toTs: Number.POSITIVE_INFINITY })).rejects.toThrow(/finite/);

    await searchAuditLog({ tenantId: '  tenant-beta  ', limit: Number.NaN, offset: Number.NaN });
    expect(queries).toHaveLength(1);
    expect(queries[0].sql).toContain('tenant_id = ?');
    expect(queries[0].binds).toEqual(['tenant-beta', 100, 0]);
  });

  it('getTopActions scopes query to tenantId when provided', async () => {
    const queries = installCapturingD1();
    await getTopActions(100, 200, 15, 'tenant-gamma');

    expect(queries).toHaveLength(1);
    expect(queries[0].sql).toContain('tenant_id = ?3');
    expect(queries[0].binds).toEqual([100, 200, 'tenant-gamma', 15]);
  });

  it('getCostSnapshot scopes all 4 breakdown queries to tenantId when provided', async () => {
    const queries = installCapturingD1();
    await getCostSnapshot(100, 200, 10, 'tenant-delta');

    expect(queries).toHaveLength(4);
    for (const q of queries) {
      expect(q.sql).toContain('JOIN video_jobs v ON v.id = c.job_id');
      expect(q.sql).toContain('v.tenant_id = ?3');
      expect(q.binds[2]).toBe('tenant-delta');
    }
  });

  it('getStorageSnapshot scopes summary and topTenants queries to tenantId when provided', async () => {
    const queries = installCapturingD1();
    await getStorageSnapshot(10, 3600, 'tenant-epsilon');

    expect(queries).toHaveLength(2);
    expect(queries[0].sql).toContain('WHERE tenant_id = ?2');
    expect(queries[0].binds[1]).toBe('tenant-epsilon');
    expect(queries[1].sql).toContain('WHERE tenant_id = ?1');
    expect(queries[1].binds).toEqual(['tenant-epsilon', 10]);
  });

  it('getTenantSummary returns null for whitespace-only tenantId without querying D1', async () => {
    const queries = installCapturingD1();
    const res = await getTenantSummary('   ');
    expect(res).toBeNull();
    expect(queries).toHaveLength(0);
  });

  it('getWebhookDeliverySnapshot scopes all 4 queries to tenantId when provided', async () => {
    const queries = installCapturingD1();
    await getWebhookDeliverySnapshot('tenant-zeta');

    expect(queries).toHaveLength(4);
    for (const q of queries) {
      expect(q.sql).toContain('tenant_id = ?1');
      expect(q.binds).toEqual(['tenant-zeta']);
    }
  });
});
