import { describe, it, expect, vi } from 'vitest';
import type { D1Database } from '@/seed/db/client';
import { runDailyWarRoomScaler } from '../daily-war-room-scaler-cron';

interface MockRow {
  workspace_id: string;
  entity_id: string;
  total_revenue_cents: number;
  total_cost_cents: number;
  record_count: number;
  first_recorded_at: number;
  channel: string | null;
}

function makeMockD1(rows: MockRow[], shouldThrow = false): D1Database {
  const all = shouldThrow
    ? vi.fn().mockRejectedValue(new Error('D1 query timeout'))
    : vi.fn().mockResolvedValue({ results: rows });
  const bind = vi.fn().mockReturnValue({ all });
  const prepare = vi.fn().mockReturnValue({ bind });
  return { prepare } as unknown as D1Database;
}

describe('runDailyWarRoomScaler', () => {
  const FIXED_NOW = 1_750_000_000_000;

  it('queries roi_records and emits autonomous.campaign.scaling.requested per workspace', async () => {
    const mockDb = makeMockD1([
      {
        workspace_id: 'ws_alpha',
        entity_id: 'camp_winner',
        total_revenue_cents: 120_000,
        total_cost_cents: 30_000,
        record_count: 5,
        first_recorded_at: FIXED_NOW - 48 * 3_600_000,
        channel: 'youtube_saas',
      },
      {
        workspace_id: 'ws_alpha',
        entity_id: 'camp_loser',
        total_revenue_cents: 5_000,
        total_cost_cents: 25_000,
        record_count: 3,
        first_recorded_at: FIXED_NOW - 30 * 3_600_000,
        channel: 'tiktok_ecom',
      },
      {
        workspace_id: 'ws_beta',
        entity_id: 'camp_crypto',
        total_revenue_cents: 90_000,
        total_cost_cents: 20_000,
        record_count: 4,
        first_recorded_at: FIXED_NOW - 72 * 3_600_000,
        channel: 'crypto_cex',
      },
    ]);

    const sendEvent = vi.fn().mockResolvedValue({ ids: ['evt_1'] });

    const result = await runDailyWarRoomScaler({
      db: mockDb,
      sendEvent,
      nowMs: () => FIXED_NOW,
      lookbackHours: 72,
    });

    expect(result).toEqual({
      success: true,
      workspacesScanned: 2,
      campaignsEvaluated: 3,
      positiveRoiCount: 2,
      negativeRoiCount: 1,
      eventsEmitted: 2,
      chinhKySummary: {
        totalBudgetCents: 75_000,
        chinhBinhBudgetCents: 60_000,
        kyBinhBudgetCents: 11_000,
        chinhBinhCount: 2,
        kyBinhCount: 1,
      },
    });

    expect(sendEvent).toHaveBeenCalledTimes(2);
    expect(sendEvent).toHaveBeenNthCalledWith(1, {
      name: 'autonomous.campaign.scaling.requested',
      data: {
        tenantId: 'ws_alpha',
        evaluatedMetrics: [
          expect.objectContaining({
            campaignId: 'camp_winner',
            niche: 'saas_global',
            totalEarningsCents: 120_000,
            totalCostCents: 30_000,
            observedWindowHours: 48,
            scalingPermissionGranted: false,
          }),
          expect.objectContaining({
            campaignId: 'camp_loser',
            niche: 'ecommerce_tiktok',
            totalEarningsCents: 5_000,
            totalCostCents: 25_000,
            observedWindowHours: 30,
          }),
        ],
      },
    });
    expect(sendEvent).toHaveBeenNthCalledWith(2, {
      name: 'autonomous.campaign.scaling.requested',
      data: {
        tenantId: 'ws_beta',
        evaluatedMetrics: [
          expect.objectContaining({
            campaignId: 'camp_crypto',
            niche: 'crypto_global',
            totalEarningsCents: 90_000,
            totalCostCents: 20_000,
            observedWindowHours: 72,
          }),
        ],
      },
    });
  });

  it('handles empty roi_records cleanly without emitting events', async () => {
    const mockDb = makeMockD1([]);
    const sendEvent = vi.fn();

    const result = await runDailyWarRoomScaler({
      db: mockDb,
      sendEvent,
      nowMs: () => FIXED_NOW,
    });

    expect(result).toEqual({
      success: true,
      workspacesScanned: 0,
      campaignsEvaluated: 0,
      positiveRoiCount: 0,
      negativeRoiCount: 0,
      eventsEmitted: 0,
      chinhKySummary: {
        totalBudgetCents: 0,
        chinhBinhBudgetCents: 0,
        kyBinhBudgetCents: 0,
        chinhBinhCount: 0,
        kyBinhCount: 0,
      },
    });
    expect(sendEvent).not.toHaveBeenCalled();
  });

  it('fails cleanly when D1 is unavailable', async () => {
    const sendEvent = vi.fn();
    const result = await runDailyWarRoomScaler({
      db: null,
      sendEvent,
      nowMs: () => FIXED_NOW,
    });

    expect(result.success).toBe(false);
    expect(result.error).toBe('D1_UNAVAILABLE');
    expect(sendEvent).not.toHaveBeenCalled();
  });

  it('catches D1 query failures and returns structured error result', async () => {
    const mockDb = makeMockD1([], true);
    const sendEvent = vi.fn();

    const result = await runDailyWarRoomScaler({
      db: mockDb,
      sendEvent,
      nowMs: () => FIXED_NOW,
    });

    expect(result.success).toBe(false);
    expect(result.error).toContain('D1 query timeout');
    expect(sendEvent).not.toHaveBeenCalled();
  });

  it('isolates per-workspace sendEvent failures and continues processing remaining workspaces', async () => {
    const mockDb = makeMockD1([
      {
        workspace_id: 'ws_fail',
        entity_id: 'camp_1',
        total_revenue_cents: 50_000,
        total_cost_cents: 10_000,
        record_count: 2,
        first_recorded_at: FIXED_NOW - 48 * 3_600_000,
        channel: 'youtube_saas',
      },
      {
        workspace_id: 'ws_ok',
        entity_id: 'camp_2',
        total_revenue_cents: 80_000,
        total_cost_cents: 20_000,
        record_count: 3,
        first_recorded_at: FIXED_NOW - 48 * 3_600_000,
        channel: 'crypto_cex',
      },
    ]);

    const sendEvent = vi
      .fn()
      .mockRejectedValueOnce(new Error('Inngest rate limited'))
      .mockResolvedValueOnce({ ids: ['evt_ok'] });

    const result = await runDailyWarRoomScaler({
      db: mockDb,
      sendEvent,
      nowMs: () => FIXED_NOW,
    });

    expect(sendEvent).toHaveBeenCalledTimes(2);
    expect(result).toEqual({
      success: false,
      workspacesScanned: 2,
      campaignsEvaluated: 2,
      positiveRoiCount: 2,
      negativeRoiCount: 0,
      eventsEmitted: 1,
      chinhKySummary: {
        totalBudgetCents: 30_000,
        chinhBinhBudgetCents: 24_000,
        kyBinhBudgetCents: 0,
        chinhBinhCount: 2,
        kyBinhCount: 0,
      },
      failedWorkspaces: ['ws_fail'],
      error: 'Failed to emit scaling events for 1 workspace(s)',
    });
  });

  it('preserves negative signed clawback revenue in emitted metrics', async () => {
    const mockDb = makeMockD1([
      {
        workspace_id: 'ws_clawback',
        entity_id: 'camp_refunded',
        total_revenue_cents: -15_000,
        total_cost_cents: 5_000,
        record_count: 2,
        first_recorded_at: FIXED_NOW - 48 * 3_600_000,
        channel: 'youtube_saas',
      },
    ]);
    const sendEvent = vi.fn().mockResolvedValue({ ids: ['evt_cb'] });

    const result = await runDailyWarRoomScaler({
      db: mockDb,
      sendEvent,
      nowMs: () => FIXED_NOW,
    });

    expect(result.success).toBe(true);
    expect(result.negativeRoiCount).toBe(1);
    expect(sendEvent).toHaveBeenCalledWith({
      name: 'autonomous.campaign.scaling.requested',
      data: {
        tenantId: 'ws_clawback',
        evaluatedMetrics: [
          expect.objectContaining({
            campaignId: 'camp_refunded',
            totalEarningsCents: -15_000,
            totalCostCents: 5_000,
            conversions: 0,
          }),
        ],
      },
    });
  });

  it('isolates Chinh-Ky budget pools per workspace without cross-tenant leakage', async () => {
    const mockDb = makeMockD1([
      {
        workspace_id: 'ws_winners_only',
        entity_id: 'camp_w1',
        total_revenue_cents: 100_000,
        total_cost_cents: 50_000,
        record_count: 4,
        first_recorded_at: FIXED_NOW - 24 * 3_600_000,
        channel: 'youtube_saas',
      },
      {
        workspace_id: 'ws_losers_only',
        entity_id: 'camp_l1',
        total_revenue_cents: 1_000,
        total_cost_cents: 10_000,
        record_count: 2,
        first_recorded_at: FIXED_NOW - 24 * 3_600_000,
        channel: 'tiktok_ecom',
      },
    ]);
    const sendEvent = vi.fn().mockResolvedValue({ ids: ['evt_iso'] });

    const result = await runDailyWarRoomScaler({
      db: mockDb,
      sendEvent,
      nowMs: () => FIXED_NOW,
    });

    expect(result.success).toBe(true);
    // ws_winners_only: 50_000 -> 40_000 Chinh Binh, 0 Ky Binh (no loser in ws_winners_only)
    // ws_losers_only:  10_000 -> 0 Chinh Binh, 2_000 Ky Binh (no winner in ws_losers_only)
    // Pooled across tenants would wrongly allocate 48_000 Chinh / 12_000 Ky.
    expect(result.chinhKySummary).toEqual({
      totalBudgetCents: 60_000,
      chinhBinhBudgetCents: 40_000,
      kyBinhBudgetCents: 2_000,
      chinhBinhCount: 1,
      kyBinhCount: 1,
    });
  });

  it('applies dailyBudgetCents override independently per workspace', async () => {
    const mockDb = makeMockD1([
      {
        workspace_id: 'ws_one',
        entity_id: 'camp_a',
        total_revenue_cents: 50_000,
        total_cost_cents: 5_000,
        record_count: 2,
        first_recorded_at: FIXED_NOW - 12 * 3_600_000,
        channel: 'youtube_saas',
      },
    ]);
    const sendEvent = vi.fn().mockResolvedValue({ ids: ['evt_ov'] });

    const result = await runDailyWarRoomScaler({
      db: mockDb,
      sendEvent,
      nowMs: () => FIXED_NOW,
      dailyBudgetCents: 100_000,
    });

    expect(result.chinhKySummary).toEqual({
      totalBudgetCents: 100_000,
      chinhBinhBudgetCents: 80_000,
      kyBinhBudgetCents: 0,
      chinhBinhCount: 1,
      kyBinhCount: 0,
    });
  });
});
