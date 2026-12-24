import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import type { CustomerHealthMetrics } from '@/seed/types/retention-types';
import { RiskAlertTable } from '../risk-alert-table';

const sampleCustomer: CustomerHealthMetrics = {
  userId: 'user_1234567890',
  userEmail: 'founder@acme.io',
  userName: 'Lan Nguyen',
  recencyScore: 10,
  velocityScore: 12,
  capacityScore: 8,
  reliabilityScore: 18,
  totalHealthScore: 48,
  status: 'CRITICAL_CHURN_RISK',
  lastActiveAt: '2026-11-28T00:00:00Z',
  breakdown: { recency: 10, velocity: 12, capacity: 8, reliability: 18 },
  rawMetrics: {
    userId: 'user_1234567890',
    userEmail: 'founder@acme.io',
    userName: 'Lan Nguyen',
    lastActiveAt: '2026-11-28T00:00:00Z',
    daysSinceLastActive: 12,
    videosCreated30d: 2,
    creditsRemaining: 15,
    creditsPurchased: 100,
    totalJobs: 10,
    completedJobs: 9,
    failedJobs: 1,
    renderSuccessRate: 0.9,
  },
};

describe('RiskAlertTable', () => {
  it('renders loading state in English and Vietnamese', () => {
    const { rerender } = render(
      <RiskAlertTable
        loading={true}
        filteredCustomers={[]}
        isVi={false}
        onOpenIntervention={vi.fn()}
      />,
    );
    expect(screen.getByText('Analyzing telemetry health metrics...')).toBeDefined();

    rerender(
      <RiskAlertTable
        loading={true}
        filteredCustomers={[]}
        isVi={true}
        onOpenIntervention={vi.fn()}
      />,
    );
    expect(screen.getByText('Đang phân tích telemetry khách hàng...')).toBeDefined();
  });

  it('renders empty state when no customers match filter in both locales', () => {
    const { rerender } = render(
      <RiskAlertTable
        loading={false}
        filteredCustomers={[]}
        isVi={false}
        onOpenIntervention={vi.fn()}
      />,
    );
    expect(screen.getByText('No customers match the selected filter')).toBeDefined();

    rerender(
      <RiskAlertTable
        loading={false}
        filteredCustomers={[]}
        isVi={true}
        onOpenIntervention={vi.fn()}
      />,
    );
    expect(screen.getByText('Không có khách hàng nào trong nhóm lọc này')).toBeDefined();
  });

  it('renders customer table rows and triggers intervention callback in both locales', () => {
    const onOpenIntervention = vi.fn();
    const { rerender } = render(
      <RiskAlertTable
        loading={false}
        filteredCustomers={[sampleCustomer]}
        isVi={false}
        onOpenIntervention={onOpenIntervention}
      />,
    );

    expect(screen.getByText('Customer')).toBeDefined();
    expect(screen.getByText('Health Score')).toBeDefined();
    expect(screen.getByText('4-Factor Breakdown')).toBeDefined();
    expect(screen.getByText('Lan Nguyen')).toBeDefined();
    expect(screen.getByText('founder@acme.io')).toBeDefined();

    fireEvent.click(screen.getByRole('button'));
    expect(onOpenIntervention).toHaveBeenCalledWith(sampleCustomer);

    rerender(
      <RiskAlertTable
        loading={false}
        filteredCustomers={[sampleCustomer]}
        isVi={true}
        onOpenIntervention={onOpenIntervention}
      />,
    );

    expect(screen.getByText('Khách hàng')).toBeDefined();
    expect(screen.getByText('Điểm Sức khỏe')).toBeDefined();
    expect(screen.getByText('Chi tiết 4 Yếu tố')).toBeDefined();
    expect(screen.getByText('Can thiệp Founder')).toBeDefined();
  });
});
