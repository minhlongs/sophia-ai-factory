/**
 * End-to-End Real-SQLite + RTL Verification Suite for OPC Frontend Renaissance (FE1–FE6).
 *
 * Covers:
 * - FE1: `/dashboard` U06 copy modernization + `<OpcCommanderMorningBrief />` dynamic priority stage
 * - FE2 & FE5: `/video-studio` `<OpcFiveStageAutopilotRail activeStage={2} />` + guided banner + 5 tabs
 * - FE3: `/dashboard/youtube/analytics` `<OpcPostPublishPatrolConsole />` live engine + Brier calibration
 * - FE4: `/dashboard/monetization` real `node:sqlite` `loadOpcWorkspaceSummary` + multi-tenant isolation + PII masking + `<OpcOwnedB2bVaultSection />`
 * - FE6: `/guide` `buildGuideAiMarkdown('vi' | 'en')` 4-command OPC loop with zero banned tokens
 */

import React from 'react';
import { createRequire } from 'node:module';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { D1Database } from '@/seed/db/client';

interface SqliteConn {
  exec(sql: string): void;
  close(): void;
  prepare(sql: string): {
    get(...params: unknown[]): Record<string, unknown> | undefined;
    all(...params: unknown[]): Array<Record<string, unknown>>;
    run(...params: unknown[]): { lastInsertRowid?: bigint; changes?: number };
  };
}

const req = createRequire(import.meta.url);
const { DatabaseSync } = req('node:sqlite') as {
  DatabaseSync: new (dbPath: string) => SqliteConn;
};
import { ensureB2bStackVaultSchema } from '@/forest/b2b-vault/b2b-stack-vault-schema';
import {
  createEmptyOpcWorkspaceSummary,
  loadOpcWorkspaceSummary,
  maskWorkEmailForUi,
} from '@/forest/b2b-vault/opc-workspace-summary';
import { buildU06Content, resolveU06Kpis } from '@/components/stitch/v2/u06/u06-contract';
import { OpcCommanderMorningBrief } from '@/components/opc/opc-commander-morning-brief';
import { OpcPostPublishPatrolConsole } from '@/components/opc/opc-post-publish-patrol-console';
import { OpcOwnedB2bVaultSection } from '@/components/opc/opc-owned-b2b-vault-section';
import { VideoStudioUnifiedTabs } from '@/components/video-studio/video-studio-unified-tabs';
import { buildGuideAiMarkdown } from '@/app/[locale]/guide/guide-outcome-first-data';

vi.mock('@/components/niche-studio/niche-studio-view', () => ({
  NicheStudioView: () => <div data-testid="mock-niche-studio" />,
}));
vi.mock('@/components/video-studio/flow-scenebuilder', () => ({
  SophiaFlowSceneBuilder: () => <div data-testid="mock-flow-nle" />,
}));
vi.mock('@/components/video-studio/heygen-v3-byok-studio', () => ({
  HeygenV3ByokStudio: () => <div data-testid="mock-heygen" />,
}));
vi.mock('@/components/video/workspace-video-history-panel', () => ({
  WorkspaceVideoHistoryPanel: () => <div data-testid="mock-history" />,
}));

function wrapSqliteAsD1(sqlite: SqliteConn): D1Database {
  const makeStatement = (sql: string, bound: unknown[] = []) => ({
    bind: (...params: unknown[]) => makeStatement(sql, params),
    all: async <T,>() => {
      const stmt = sqlite.prepare(sql);
      const rows = stmt.all(...(bound as never[])) as T[];
      return { results: rows, success: true, meta: { changes: 0 } };
    },
    first: async <T,>() => {
      const stmt = sqlite.prepare(sql);
      const row = stmt.get(...(bound as never[])) as T | undefined;
      return row ?? null;
    },
    run: async () => {
      const stmt = sqlite.prepare(sql);
      const res = stmt.run(...(bound as never[]));
      return { success: true, meta: { changes: Number(res.changes ?? 0) } };
    },
  });
  return {
    prepare: (sql: string) => makeStatement(sql),
  } as unknown as D1Database;
}

describe('Deep OPC Frontend Renaissance & Cross-Plane Wiring (FE1–FE6)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    cleanup();
  });

  it('FE1: U06 removes legacy ~$0.33 & MCU Balance copy and Morning Brief adapts priority stage', () => {
    for (const locale of ['vi', 'en'] as const) {
      const content = buildU06Content(locale);
      const serialized = JSON.stringify(content);
      expect(serialized).not.toContain('~$0.33');
      expect(serialized).not.toContain('MCU Balance');
      expect(serialized).not.toContain('Số dư tín dụng MCU');
      expect(content.payOsDesc).toContain('FAL_KEY');
      expect(content.nowPaymentsDesc).toContain('Apache-2.0 BYOC');
      expect(content.nowPaymentsDesc).not.toContain('NOWPayments');

      const kpis = resolveU06Kpis(
        undefined,
        {
          byokEncrypted: true,
          tier: 'MASTER',
          mcuBalance: 0,
        } as never,
        content,
      );
      expect(kpis.find((k) => k.id === 'credits')?.value).toBe('BYOK READY');
    }

    // Stage 1: unconfigured BYOK
    const { rerender } = render(
      <OpcCommanderMorningBrief
        locale="en"
        byokReady={false}
        activeCampaignsCount={0}
        totalVideosGenerated={0}
        vaultSummary={createEmptyOpcWorkspaceSummary()}
      />,
    );
    expect(screen.getByTestId('opc-five-stage-autopilot-rail').getAttribute('data-active-stage')).toBe('1');
    expect(screen.getByTestId('opc-next-priority-card').textContent).toContain('FAL_KEY');

    // Stage 5: BYOK ready, videos produced, whale lead captured
    rerender(
      <OpcCommanderMorningBrief
        locale="en"
        byokReady={true}
        activeCampaignsCount={2}
        totalVideosGenerated={4}
        vaultSummary={{
          ...createEmptyOpcWorkspaceSummary(),
          whaleLeadsCount: 2,
          topDemandSignals: [
            {
              slug: 'cometly',
              totalScenarios: 3,
              whaleScenarioCount: 2,
              proScenarioCount: 1,
              avgEstimatedMonthlySpendCents: 29900,
              demandBoostMultiplier: 1.6,
            },
          ],
        }}
      />,
    );
    expect(screen.getByTestId('opc-five-stage-autopilot-rail').getAttribute('data-active-stage')).toBe('5');
    expect(screen.getByTestId('opc-next-priority-card').textContent).toContain('cometly');
  });

  it('FE2 & FE5: VideoStudioUnifiedTabs mounts 5-Stage Rail (Stage 2) + guided banner while preserving all 5 tabs', () => {
    render(<VideoStudioUnifiedTabs locale="en" userTier="MASTER" />);

    expect(screen.getByTestId('opc-five-stage-autopilot-rail').getAttribute('data-active-stage')).toBe('2');
    expect(screen.getByTestId('opc-studio-guided-banner')).toBeTruthy();
    expect(screen.getAllByRole('tab')).toHaveLength(5);
  });

  it('FE3: OpcPostPublishPatrolConsole runs live flywheel prescriptions & exact Brier Score', () => {
    render(<OpcPostPublishPatrolConsole locale="en" />);

    // Default preset 1: packaging leak
    expect(screen.getByTestId('patrol-prescription-PACKAGING_RESCUE_SWAP_B')).toBeTruthy();

    // Preset 2: ghosted pinned bridge
    fireEvent.click(screen.getByTestId('patrol-preset-ghosted_bridge'));
    expect(screen.getByTestId('patrol-prescription-PINNED_BRIDGE_GHOSTED_ALERT')).toBeTruthy();

    // Preset 3: comment objection spinoff + GEO /compare/ link
    fireEvent.click(screen.getByTestId('patrol-preset-comment_spinoff'));
    const spinoffs = screen.getAllByTestId('patrol-prescription-COMMENT_OBJECTION_TO_SHORT_SPINOFF');
    expect(spinoffs.length).toBeGreaterThan(0);
    expect(screen.getByRole('link', { name: /\/en\/compare\/cometly-vs-triplewhale/i })).toBeTruthy();

    // Custom comment input
    fireEvent.change(screen.getByLabelText(/Top Viewer Comments/i), {
      target: { value: 'How does Cometly compare to TripleWhale?' },
    });
    expect(screen.getByTestId('patrol-prescription-COMMENT_OBJECTION_TO_SHORT_SPINOFF')).toBeTruthy();

    // Exact Brier score: (0.8 - 1)^2 = 0.0400
    expect(screen.getByTestId('patrol-brier-value').textContent).toBe('0.0400');
  });

  it('FE4: loadOpcWorkspaceSummary enforces tenant isolation, masks PII, and renders Owned B2B Vault from real SQLite', async () => {
    const sqlite = new DatabaseSync(':memory:');
    const db = wrapSqliteAsD1(sqlite);
    await ensureB2bStackVaultSchema(db);
    sqlite.exec(`
      CREATE TABLE tracking_links (
        id TEXT PRIMARY KEY,
        tenant_id TEXT NOT NULL,
        destination_url TEXT NOT NULL
      );
      CREATE TABLE publish_ledger (
        idempotency_key TEXT PRIMARY KEY,
        tenant_id TEXT NOT NULL,
        decision TEXT NOT NULL
      );
      CREATE TABLE publishing_jobs (
        id TEXT PRIMARY KEY,
        tenant_id TEXT NOT NULL,
        status TEXT NOT NULL
      );
    `);

    const now = '2026-12-28T04:00:00.000Z';
    sqlite.exec(`
      INSERT INTO tracking_links (id, tenant_id, destination_url)
      VALUES ('ref_alice', 'ws_alice', 'https://aff.mekongmind.com/en/review/cometly');

      INSERT INTO b2b_saved_scenarios (
        scenario_id, tenant_scope_id, slug, mode, locale, monthly_units, team_seats,
        hourly_rate_cents, usage_mode, estimated_spend_cents, estimated_savings_cents,
        break_even_days, lead_score, lead_tier, creator_ref_code, created_at
      ) VALUES (
        'scn_whale_01', '__operator_b2b_editorial__', 'cometly', 'review', 'en', 50, 12,
        6500, 'agency', 49900, 180000, 9, 88, 'tier_a_whale', 'ref_alice', '${now}'
      );

      INSERT INTO b2b_stack_leads (
        lead_id, tenant_scope_id, email, email_domain, is_work_email, latest_scenario_id,
        primary_niche, watched_slugs_json, lead_score, lead_tier, first_traffic_channel,
        creator_ref_code, consent_verified, watch_price_drift, last_cross_sell_stage,
        created_at, updated_at
      ) VALUES (
        'lead_acme_01', '__operator_b2b_editorial__', 'cfo@acme.io', 'acme.io', 1, 'scn_whale_01',
        'attribution', '["cometly"]', 88, 'tier_a_whale', 'youtube_long',
        'ref_alice', 1, 1, 2, '${now}', '${now}'
      );

      INSERT INTO b2b_usd_invoice_requests (
        invoice_request_id, tenant_scope_id, work_email, email_domain, is_work_email,
        company_name, tier_code, billing_rail, intent, partner_ref_code, status, created_at
      ) VALUES (
        'inv_acme_01', '__operator_b2b_editorial__', 'cfo@acme.io', 'acme.io', 1,
        'Acme Corp', 'MASTER', 'usdt_nowpayments', 'annual', 'ref_alice', 'requested', '${now}'
      );
    `);

    // 1. Fail-closed isolation: non-admin user with NO tracking links sees 0 leads & 0 scenarios
    const isolatedSummary = await loadOpcWorkspaceSummary(db, {
      userId: 'user_bob',
      userRole: 'user',
      workspaceId: 'ws_bob',
    });
    expect(isolatedSummary.totalSavedScenarios).toBe(0);
    expect(isolatedSummary.totalLeads).toBe(0);
    expect(isolatedSummary.recentMaskedLeads).toHaveLength(0);

    // 2. Non-admin owner of tracking_link 'ref_alice' sees their attributed rows with masked PII
    const aliceSummary = await loadOpcWorkspaceSummary(db, {
      userId: 'user_alice',
      userRole: 'user',
      workspaceId: 'ws_alice',
    });
    expect(aliceSummary.totalSavedScenarios).toBe(1);
    expect(aliceSummary.verifiedLeadsCount).toBe(1);
    expect(aliceSummary.whaleLeadsCount).toBe(1);
    expect(aliceSummary.usdInvoiceRequestsCount).toBe(1);
    expect(aliceSummary.recentMaskedLeads[0]?.maskedEmail).toBe('c***@acme.io');
    expect(maskWorkEmailForUi('vp.ops@enterprise.io')).toBe('v***@enterprise.io');

    // 3. Render <OpcOwnedB2bVaultSection /> and verify raw email NEVER leaks into DOM
    const { container } = render(
      <OpcOwnedB2bVaultSection locale="en" summary={aliceSummary} />,
    );
    expect(container.textContent).toContain('c***@acme.io');
    expect(container.textContent).not.toContain('cfo@acme.io');
    expect(screen.getByRole('link', { name: /\/en\/s\/scn_whale_01/i })).toBeTruthy();
    expect(container.textContent).toContain('cometly');
    sqlite.close();
  });

  it('FE6: buildGuideAiMarkdown includes /zai-play, /zai-atoz, and /zai-opc with zero banned tokens', () => {
    const bannedRe = new RegExp(
      ['Pay' + 'OS', 'Viet' + 'QR', 'NA' + 'PAS', 'Po' + 'lar\\.sh', 'Pay' + 'Pal'].join('|'),
      'i',
    );
    for (const locale of ['vi', 'en'] as const) {
      const md = buildGuideAiMarkdown(locale);
      expect(md).toContain('/zai-play');
      expect(md).toContain('/zai-atoz');
      expect(md).toContain('/zai-opc');
      expect(md).not.toMatch(bannedRe);
    }
  });
});
