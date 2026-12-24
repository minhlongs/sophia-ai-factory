import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { ProviderCostItem } from '@/seed/types/unit-economics-types';
import { ProvidersTab } from '../providers-tab';

const sampleProviders: ProviderCostItem[] = [
  {
    provider: 'openrouter',
    displayName: 'OpenRouter DeepSeek',
    totalJobs: 200,
    successfulJobs: 196,
    failedJobs: 4,
    totalCostUsd: 14.5,
    avgCostPerJobUsd: 0.0725,
    costSharePct: 65,
    failureRatePct: 2,
    avgLatencyMs: 840,
  },
  {
    provider: 'mekong',
    displayName: 'Mekong Local Edge',
    totalJobs: 0,
    successfulJobs: 0,
    failedJobs: 0,
    totalCostUsd: 0,
    avgCostPerJobUsd: 0,
    costSharePct: 120,
    failureRatePct: 0,
    avgLatencyMs: 120,
  },
];

describe('ProvidersTab', () => {
  it('renders empty state in English and Vietnamese when providerCosts is empty', () => {
    const { rerender } = render(<ProvidersTab providerCosts={[]} locale="en" />);
    expect(screen.getByText('AI Provider Cost & Reliability Breakdown')).toBeDefined();
    expect(screen.getByText('No provider cost records captured in the selected window.')).toBeDefined();

    rerender(<ProvidersTab providerCosts={[]} locale="vi" />);
    expect(screen.getByText('Chi Tiết Chi Phí & Độ Tin Cậy Nhà Cung Cấp')).toBeDefined();
    expect(screen.getByText('Chưa có dữ liệu chi phí nhà cung cấp trong kỳ theo dõi.')).toBeDefined();
  });

  it('renders provider table rows including zero-job edge case in English and Vietnamese', () => {
    const { rerender } = render(<ProvidersTab providerCosts={sampleProviders} locale="en" />);

    expect(screen.getByText('Provider')).toBeDefined();
    expect(screen.getByText('Total Jobs')).toBeDefined();
    expect(screen.getByText('OpenRouter DeepSeek')).toBeDefined();
    expect(screen.getByText('Mekong Local Edge')).toBeDefined();
    expect(screen.getByText('840 ms')).toBeDefined();
    expect(screen.getByText('120 ms')).toBeDefined();

    rerender(<ProvidersTab providerCosts={sampleProviders} locale="vi" />);
    expect(screen.getByText('Nhà Cung Cấp')).toBeDefined();
    expect(screen.getByText('Tổng Tác Vụ')).toBeDefined();
    expect(screen.getByText('Độ Trễ TB')).toBeDefined();
    expect(screen.getByText('OpenRouter DeepSeek')).toBeDefined();
  });
});
