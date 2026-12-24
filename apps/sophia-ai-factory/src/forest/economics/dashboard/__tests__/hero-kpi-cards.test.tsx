import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { UnitEconomicsSummary } from '@/seed/types/unit-economics-types';
import { HeroKpiCards } from '../hero-kpi-cards';

const makeSummary = (overrides: Partial<UnitEconomicsSummary['metrics']> = {}): UnitEconomicsSummary => ({
  metrics: {
    grossMarginPct: 82.5,
    totalRevenueUsd: 12500,
    totalCogsUsd: 2187.5,
    cogsPerVideoUsd: 0.055,
    ltvUsd: 640,
    cacUsd: 120,
    ltvCacRatio: 5.33,
    breakdownByProvider: [],
    ...overrides,
  },
  timeframeDays: 30,
  totalVideosCompleted: 1450,
  activePayingCustomers: 85,
  arpuUsd: 147,
  activeEdgeNodes: 4,
  edgeNodeSavingsUsd: 890.25,
  tierEconomics: [],
  providerCosts: [],
  ltvCacMetrics: {
    ltvUsd: 640,
    cacUsd: 120,
    ltvCacRatio: 5.33,
    arpuUsd: 147,
    estimatedMonthlyChurnPct: 4.5,
    estimatedPaybackPeriodMonths: 1.2,
    affiliateCommissionCogsUsd: 300,
    directPromoDiscountCogsUsd: 150,
    organicPaidCustomers: 50,
    affiliateAcquiredCustomers: 35,
  },
  trends: [],
  generatedAt: '2026-12-10T00:00:00Z',
});

describe('HeroKpiCards', () => {
  it('renders high-threshold KPI badges in English', () => {
    render(<HeroKpiCards data={makeSummary()} locale="en" />);

    expect(screen.getByText('Platform Gross Margin')).toBeDefined();
    expect(screen.getByText('Optimal')).toBeDefined();
    expect(screen.getByText('COGS Per Video')).toBeDefined();
    expect(screen.getByText('Ultra-Low')).toBeDefined();
    expect(screen.getByText('LTV : CAC Ratio')).toBeDefined();
    expect(screen.getByText('Outstanding')).toBeDefined();
    expect(screen.getByText('Mekong GPU Savings')).toBeDefined();
    expect(screen.getByText(/Nodes Active/)).toBeDefined();
    expect(screen.getByText('Marginal Cost: $0.00 unmetered local edge')).toBeDefined();
  });

  it('renders high-threshold KPI badges in Vietnamese', () => {
    render(<HeroKpiCards data={makeSummary()} locale="vi" />);

    expect(screen.getByText('Biên Lợi Nhuận Gộp')).toBeDefined();
    expect(screen.getByText('Tối Ưu')).toBeDefined();
    expect(screen.getByText('Giá Vốn Mỗi Video')).toBeDefined();
    expect(screen.getByText('Cực Thấp')).toBeDefined();
    expect(screen.getByText('Tỷ Lệ LTV : CAC')).toBeDefined();
    expect(screen.getByText('Xuất Sắc')).toBeDefined();
    expect(screen.getByText('Tiết Kiệm Mekong GPU')).toBeDefined();
    expect(screen.getByText(/Nút Hoạt Động/)).toBeDefined();
    expect(screen.getByText('Chi phí biên: 0,00 USD trên nút biên nội bộ')).toBeDefined();
  });

  it('renders lower-threshold KPI badges in both locales', () => {
    const lowData = makeSummary({
      grossMarginPct: 62,
      cogsPerVideoUsd: 0.18,
      ltvCacRatio: 2.2,
    });

    const { rerender } = render(<HeroKpiCards data={lowData} locale="en" />);
    expect(screen.getByText('Healthy')).toBeDefined();
    expect(screen.getByText('Standard')).toBeDefined();
    expect(screen.getByText('Target')).toBeDefined();

    rerender(<HeroKpiCards data={lowData} locale="vi" />);
    expect(screen.getByText('Đạt Chuẩn')).toBeDefined();
    expect(screen.getByText('Tiêu Chuẩn')).toBeDefined();
    expect(screen.getByText('Theo Mục Tiêu')).toBeDefined();
  });
});
