/**
 * Sophia 18th MCP Tool: `sophia_sync_master_347_policy_ledger` — Vitest Suite
 *
 * Verifies scope mapping (`mcp:sovereign_oracle`), pull/push/bidirectional sync,
 * `dedupeKey` idempotency, live overlay persistence, and SSRF URL rejection.
 */

import { describe, expect, it } from 'vitest';
import type { D1Database } from '@/seed/db/client';
import {
  executeSyncMaster347PolicyLedgerTool,
  type SyncMaster347PolicyLedgerResult,
} from '../master-347-policy-sync-mcp-tool';
import { resolveRequiredScopeForMcpTool } from '../sovereign-moat/sovereign-mcp-access-guard';

function makeMockD1() {
  const store = new Map<string, string>();
  const db = {
    store,
    prepare(sql: string) {
      let params: unknown[] = [];
      const stmt = {
        bind(...args: unknown[]) {
          params = args;
          return stmt;
        },
        async first<T>() {
          if (sql.includes('SELECT value FROM tenant_settings')) {
            const [tenantId, ns] = params as [string, string];
            const val = store.get(`${tenantId}::${ns}`);
            return (val ? { value: val } : null) as T | null;
          }
          return null;
        },
        async run() {
          if (sql.includes('INSERT INTO tenant_settings')) {
            const [, tenantId, ns, val] = params as [string, string, string, string];
            store.set(`${tenantId}::${ns}`, val);
          }
          return { success: true, meta: { changes: 1 } };
        },
      };
      return stmt;
    },
  };
  return db as unknown as D1Database & { store: Map<string, string> };
}

describe('sophia_sync_master_347_policy_ledger MCP tool', () => {
  it('requires mcp:sovereign_oracle scope and rejects missing ownerId', async () => {
    expect(resolveRequiredScopeForMcpTool('sophia_sync_master_347_policy_ledger')).toBe(
      'mcp:sovereign_oracle',
    );

    const noOwner = await executeSyncMaster347PolicyLedgerTool(
      { action: 'pull' },
      { ownerId: '' },
    );
    expect(noOwner.ok).toBe(false);
  });

  it('pulls 46 initial drift events and performs idempotent bidirectional push/pull sync', async () => {
    const db = makeMockD1();
    const deps = { getDb: async () => db };

    const pullRes = await executeSyncMaster347PolicyLedgerTool(
      { action: 'pull' },
      { ownerId: 'owner_master_1', tier: 'MASTER' },
      deps,
    );
    expect(pullRes.ok).toBe(true);
    if (pullRes.ok) {
      const data = pullRes.data as SyncMaster347PolicyLedgerResult;
      expect(data.totalCatalogItems).toBe(347);
      expect(data.totalHistoryEvents).toBe(46);
      expect(data.policyHistory).toHaveLength(46);
      expect(data.ingestedCount).toBe(0);
    }

    const incomingEvent = {
      id: 'evt_zai_sentinel_001',
      dedupeKey: 'zai_cli_sentinel:demio.com:terms_cut:15:60',
      domain: 'demio.com',
      brandName: 'Demio',
      sourceSheet: 'firstpromoter_top100' as const,
      detectedAtIso: '2026-12-27T08:00:00.000Z',
      detectedBy: 'zai_cli_sentinel' as const,
      verdict: 'terms_cut' as const,
      isCritical: true,
      previousDecision: 'PRIORITY' as const,
      newDecision: 'TEST' as const,
      previousRatePct: 25,
      newRatePct: 15,
      previousCookieDays: 60,
      newCookieDays: 60,
      summaryVi: 'Demio giảm hoa hồng từ 25% xuống 15%.',
      summaryEn: 'Demio cut commission from 25% to 15%.',
      evidenceUrl: 'https://www.demio.com/become-an-affiliate',
      previousSha256: null,
      currentSha256: 'a'.repeat(64),
    };

    const incomingOverlay = {
      domain: 'demio.com',
      lastVerifiedAtIso: '2026-12-27T08:00:00.000Z',
      commissionRatePct: 15,
      cookieDays: 60,
      decision: 'TEST' as const,
      auditBucket: 'TEST' as const,
      platform: 'firstpromoter',
      commissionSummary: '15% recurring',
      hasPolicyDrift: true,
      driftSummary: 'Demio cut commission from 25% to 15%.',
      evidenceUrl: 'https://www.demio.com/become-an-affiliate',
      evidenceSha256: 'a'.repeat(64),
    };

    const firstPush = await executeSyncMaster347PolicyLedgerTool(
      {
        action: 'bidirectional',
        incomingEvents: [incomingEvent],
        incomingOverlays: [incomingOverlay],
      },
      { ownerId: 'owner_master_1', tier: 'MASTER' },
      deps,
    );
    expect(firstPush.ok).toBe(true);
    if (firstPush.ok) {
      const data = firstPush.data as SyncMaster347PolicyLedgerResult;
      expect(data.ingestedCount).toBe(1);
      expect(data.skippedDuplicates).toBe(0);
      expect(data.totalHistoryEvents).toBe(47);
      expect(data.policyHistory[0]?.id).toBe('evt_zai_sentinel_001');
      expect(data.liveOverlays['demio.com']?.commissionRatePct).toBe(15);
    }

    // Re-pushing the exact same dedupeKey must be 100% idempotent
    const secondPush = await executeSyncMaster347PolicyLedgerTool(
      {
        action: 'push',
        incomingEvents: [incomingEvent],
      },
      { ownerId: 'owner_master_1', tier: 'MASTER' },
      deps,
    );
    expect(secondPush.ok).toBe(true);
    if (secondPush.ok) {
      const data = secondPush.data as SyncMaster347PolicyLedgerResult;
      expect(data.ingestedCount).toBe(0);
      expect(data.skippedDuplicates).toBe(1);
      expect(data.totalHistoryEvents).toBe(47);
    }
  });

  it('rejects unsafe SSRF/XSS evidenceUrl in incomingEvents', async () => {
    const db = makeMockD1();
    const res = await executeSyncMaster347PolicyLedgerTool(
      {
        action: 'push',
        incomingEvents: [
          {
            id: 'evt_bad',
            dedupeKey: 'bad:1',
            domain: 'evil.example',
            brandName: 'Evil',
            sourceSheet: 'firstpromoter_top100',
            detectedAtIso: '2026-12-27T08:00:00.000Z',
            verdict: 'terms_cut',
            isCritical: true,
            newDecision: 'REJECT',
            summaryVi: 'Bad',
            summaryEn: 'Bad',
            evidenceUrl: 'http://127.0.0.1/internal',
          },
        ],
      },
      { ownerId: 'owner_master_1', tier: 'MASTER' },
      { getDb: async () => db },
    );
    expect(res.ok).toBe(false);
  });
});
