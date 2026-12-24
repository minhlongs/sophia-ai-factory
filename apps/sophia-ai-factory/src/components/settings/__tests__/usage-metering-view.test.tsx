import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { CustomerUsageReport } from '@/land/billing/customer-usage-types';

vi.mock('../usage-plan-summary-cards', () => ({
  UsagePlanSummaryCards: () => <div data-testid="usage-plan-summary" />,
}));
vi.mock('../usage-daily-chart', () => ({
  MetricCard: ({ title, subtitle }: { title: string; subtitle: string }) => (
    <div>
      <span>{title}</span>
      <span>{subtitle}</span>
    </div>
  ),
  UsageDailyChart: () => <div data-testid="usage-daily-chart" />,
}));

import { UsageMeteringView } from '../usage-metering-view';

const sampleReport: CustomerUsageReport = {
  userId: 'user-1',
  billingPeriod: { start: '2026-12-01', end: '2026-12-31', daysRemaining: 9 },
  plan: { tier: 'PREMIUM', monthlyQuotaMcu: 1000, overageRateUsdPerMcu: 0.1 },
  credits: {
    includedRemaining: 800,
    topupRemaining: 0,
    totalRemaining: 800,
    totalUsed: 200,
    usagePercentage: 20,
    isOverage: false,
    overageMcu: 0,
    estimatedOverageUsd: 0,
  },
  totals: {
    videoMinutes: 12,
    elevenLabsChars: 4500,
    falAiImages: 24,
    openRouterTokens: 18000,
  },
  dailyUsage: [],
  providers: [
    {
      provider: 'fal-ai',
      costClassification: 'BYOK',
      metricName: 'video_render_sec',
      totalUnits: 180,
      creditsUsed: 12,
      estimatedCostUsd: 3.6,
    },
  ],
} as unknown as CustomerUsageReport;

describe('UsageMeteringView & UsageProviderTable copy alignment', () => {
  it('displays 1-Key fal.ai + FAL-RTK + WaveSpeedAI / Replicate copy in metric cards and transparency callout', () => {
    render(<UsageMeteringView report={sampleReport} />);

    expect(
      screen.getByText(/1-Key fal\.ai \(KOL Kling\/OmniHuman · FAL-RTK\) \+ WaveSpeedAI \/ Replicate/i),
    ).toBeTruthy();
    expect(screen.getByText(/1-Key fal\.ai MiniMax \/ ElevenLabs Voice/i)).toBeTruthy();
    expect(screen.getByText(/fal\.ai \/ WaveSpeedAI \/ Replicate Visuals/i)).toBeTruthy();
    expect(screen.getByText(/1-Key fal\.ai \/ OpenRouter \/ Claude/i)).toBeTruthy();
    expect(screen.getByText(/BYOK Transparency:/i)).toBeTruthy();
    expect(screen.getByText(/Minh bạch chi phí:/i)).toBeTruthy();
  });
});
