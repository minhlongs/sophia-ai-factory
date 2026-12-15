import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { ArbitrageMetricsData } from '@/components/growth/arbitrage-card';

const mockGetCurrentUser = vi.fn();
const mockGetArbitrageMetrics = vi.fn();
const mockLoadTelemetry = vi.fn();
let capturedData: ArbitrageMetricsData | undefined;

vi.mock('@/seed/auth/better-auth-session', () => ({
  getCurrentUser: () => mockGetCurrentUser(),
}));
vi.mock('@/land/growth/arbitrage-coordinator', () => ({
  getArbitrageMetrics: (tenantId: string) => mockGetArbitrageMetrics(tenantId),
}));
vi.mock('../arbitrage-telemetry', () => ({
  loadArbitrageComputeTelemetry: (userId: string | null, locale: 'vi' | 'en') =>
    mockLoadTelemetry(userId, locale),
}));
vi.mock('@/components/growth/arbitrage-card', () => ({
  ArbitrageCard: ({ data, locale }: { data?: ArbitrageMetricsData; locale?: string }) => {
    capturedData = data;
    return <div data-testid="arbitrage-card" data-locale={locale} />;
  },
}));

import ArbitrageDashboardPage from '../page';

describe('ArbitrageDashboardPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    capturedData = undefined;
  });

  it('passes real user-scoped telemetry instead of hardcoded 18/42 metrics', async () => {
    mockGetCurrentUser.mockResolvedValueOnce({ id: 'user-42' });
    mockGetArbitrageMetrics.mockResolvedValueOnce({
      ok: true,
      value: {
        reachLiftPercentage: 12.5,
        totalComputeSavingsUsd: 25.0,
        activeHookDivergenceJsd: 0.14,
        shadowbanAvoidanceRate: 0.99,
        computeRegime: 'OFF_PEAK_QUEUE',
        platformMatrix: [
          {
            platform: 'YOUTUBE_SHORTS',
            governingMetric: 'Viewed vs Swiped',
            calculatedScore: 0.9,
            hookMutation: 'Hook A',
            status: 'OPTIMIZED',
          },
          {
            platform: 'INSTAGRAM_REELS',
            governingMetric: 'DM Shares',
            calculatedScore: 0.8,
            hookMutation: 'Hook B',
            status: 'QUEUED',
          },
        ],
      },
    });
    mockLoadTelemetry.mockResolvedValueOnce({
      heygenDispatched: 3,
      heygenCapacityPercent: 33,
      didDispatched: 0,
      didCapacityPercent: 0,
      circuitBreakerStatus: 'CLOSED (HEALTHY)',
      regimeDescription: 'Tracking 3 real video render jobs from D1 scoped to your account.',
    });

    const el = await ArbitrageDashboardPage({ params: Promise.resolve({ locale: 'en' }) });
    render(el);

    expect(screen.getByTestId('arbitrage-card').getAttribute('data-locale')).toBe('en');
    expect(mockLoadTelemetry).toHaveBeenCalledWith('user-42', 'en');
    expect(capturedData?.computeHud?.heygenDispatched).toBe(3);
    expect(capturedData?.computeHud?.didDispatched).toBe(0);
    expect(capturedData?.computeHud?.circuitBreakerStatus).toBe('CLOSED (HEALTHY)');
  });

  it('passes honest zero telemetry even when getArbitrageMetrics fails', async () => {
    mockGetCurrentUser.mockResolvedValueOnce(null);
    mockGetArbitrageMetrics.mockResolvedValueOnce({ ok: false, error: new Error('db err') });
    mockLoadTelemetry.mockResolvedValueOnce({
      heygenDispatched: 0,
      heygenCapacityPercent: 0,
      didDispatched: 0,
      didCapacityPercent: 0,
      circuitBreakerStatus: 'CHƯA CÓ DỮ LIỆU',
      regimeDescription: 'Chưa có lượt dựng video nào được ghi nhận trong D1 cho tài khoản của bạn.',
    });

    const el = await ArbitrageDashboardPage({ params: Promise.resolve({ locale: 'vi' }) });
    render(el);

    expect(mockLoadTelemetry).toHaveBeenCalledWith(null, 'vi');
    expect(capturedData?.reachLiftPercentage).toBe(0);
    expect(capturedData?.computeSavingsUsd).toBe(0);
    expect(capturedData?.activeHookDivergenceJsd).toBe(0);
    expect(capturedData?.shadowbanAvoidanceRate).toBe(0);
    expect(capturedData?.platformMatrix).toEqual([]);
    expect(capturedData?.computeHud?.heygenDispatched).toBe(0);
    expect(capturedData?.computeHud?.didDispatched).toBe(0);
    expect(capturedData?.computeHud?.circuitBreakerStatus).toBe('CHƯA CÓ DỮ LIỆU');
  });
});
