/**
 * Real D1 compute telemetry loader for Growth Arbitrage Dashboard.
 *
 * Replaces hardcoded fake counts (`18`, `42`, `75%`, `45%`, `ALL CLOSED (HEALTHY)`)
 * with user-scoped D1 video counts and real circuit_breaker_state reads.
 * Honors NO_FAKE_REALTIME = TRUE.
 *
 * @module app/[locale]/(dashboard)/growth/arbitrage/arbitrage-telemetry
 */

import { createServerClient } from '@/seed/db/client';

export interface ArbitrageComputeTelemetry {
  heygenDispatched: number;
  heygenCapacityPercent: number;
  didDispatched: number;
  didCapacityPercent: number;
  circuitBreakerStatus: string;
  regimeDescription: string;
}

interface ProviderCountRow {
  provider: string | null;
  status: string | null;
  count: number;
}

interface CircuitRow {
  service: string | null;
  state: string | null;
}

function normalizeProvider(raw: string | null): 'heygen' | 'did' | 'other' {
  const value = (raw ?? 'heygen').trim().toLowerCase();
  if (value === 'heygen') return 'heygen';
  if (value === 'd-id' || value === 'did') return 'did';
  return 'other';
}

function computeUtilizationPercent(activeCount: number, totalCount: number): number {
  if (totalCount <= 0 || activeCount <= 0) return 0;
  return Math.min(100, Math.round((activeCount / totalCount) * 100));
}

function formatCircuitBreakerStatus(rows: CircuitRow[], isVi: boolean): string {
  if (rows.length === 0) {
    return isVi ? 'CHƯA CÓ DỮ LIỆU' : 'NO TELEMETRY';
  }
  const states = rows.map((row) => (row.state ?? '').trim().toUpperCase());
  if (states.some((state) => state === 'OPEN')) {
    return isVi ? 'ĐANG MỞ (SUY GIẢM)' : 'OPEN (DEGRADED)';
  }
  if (states.some((state) => state === 'HALF_OPEN')) {
    return isVi ? 'NỬA MỞ (ĐANG THỬ)' : 'HALF-OPEN (PROBING)';
  }
  return isVi ? 'ĐÓNG (ỔN ĐỊNH)' : 'CLOSED (HEALTHY)';
}

function buildRegimeDescription(
  totalDispatched: number,
  isVi: boolean,
): string {
  if (totalDispatched <= 0) {
    return isVi
      ? 'Chưa có lượt dựng video nào được ghi nhận trong D1 cho tài khoản của bạn.'
      : 'No video render jobs recorded in D1 for your workspace yet.';
  }
  return isVi
    ? `Đang theo dõi ${totalDispatched} lượt dựng video thực từ D1 thuộc tài khoản của bạn.`
    : `Tracking ${totalDispatched} real video render jobs from D1 scoped to your account.`;
}

function buildEmptyTelemetry(isVi: boolean): ArbitrageComputeTelemetry {
  return {
    heygenDispatched: 0,
    heygenCapacityPercent: 0,
    didDispatched: 0,
    didCapacityPercent: 0,
    circuitBreakerStatus: isVi ? 'CHƯA CÓ DỮ LIỆU' : 'NO TELEMETRY',
    regimeDescription: buildRegimeDescription(0, isVi),
  };
}

/**
 * Load real user-scoped video dispatch counts and circuit breaker state from D1.
 * Returns honest zeros when userId is null, table is empty, or D1 is unavailable.
 */
export async function loadArbitrageComputeTelemetry(
  userId: string | null,
  locale: 'vi' | 'en' = 'en',
): Promise<ArbitrageComputeTelemetry> {
  const isVi = locale === 'vi';
  if (!userId) {
    return buildEmptyTelemetry(isVi);
  }

  let heygenTotal = 0;
  let heygenActive = 0;
  let didTotal = 0;
  let didActive = 0;
  let circuitRows: CircuitRow[] = [];

  try {
    const db = createServerClient();
    const videoQuery = await db
      .prepare(
        `SELECT provider, status, COUNT(*) as count
         FROM videos
         WHERE user_id = ?
         GROUP BY provider, status`,
      )
      .bind(userId)
      .all<ProviderCountRow>();

    for (const row of videoQuery.results ?? []) {
      const count = Number(row.count) || 0;
      const status = (row.status ?? '').trim().toLowerCase();
      const isActive = status === 'processing' || status === 'pending' || status === 'queued';
      const provider = normalizeProvider(row.provider);
      if (provider === 'heygen') {
        heygenTotal += count;
        if (isActive) heygenActive += count;
      } else if (provider === 'did') {
        didTotal += count;
        if (isActive) didActive += count;
      }
    }
  } catch {
    return buildEmptyTelemetry(isVi);
  }

  try {
    const db = createServerClient();
    const breakerQuery = await db
      .prepare(
        `SELECT service, state
         FROM circuit_breaker_state
         WHERE service IN ('heygen', 'd-id', 'did')
           AND key_ref IN ('platform', ?)`,
      )
      .bind(`byok:${userId}`)
      .all<CircuitRow>();
    circuitRows = breakerQuery.results ?? [];
  } catch {
    circuitRows = [];
  }

  return {
    heygenDispatched: heygenTotal,
    heygenCapacityPercent: computeUtilizationPercent(heygenActive, heygenTotal),
    didDispatched: didTotal,
    didCapacityPercent: computeUtilizationPercent(didActive, didTotal),
    circuitBreakerStatus: formatCircuitBreakerStatus(circuitRows, isVi),
    regimeDescription: buildRegimeDescription(heygenTotal + didTotal, isVi),
  };
}
