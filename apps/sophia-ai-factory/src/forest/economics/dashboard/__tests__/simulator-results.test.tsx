import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { CostArbitrageDecision } from '@/seed/types/unit-economics-types';
import { SimulatorResults } from '../simulator-results';

const makeDecision = (
  overrides: Partial<CostArbitrageDecision> = {},
): CostArbitrageDecision => ({
  selectedStages: {
    script: {
      stage: 'script',
      provider: 'openrouter',
      model: 'deepseek-chat',
      estimatedCostUsd: 0.0003,
      isUnmetered: false,
      circuitState: 'CLOSED',
    },
    visuals: {
      stage: 'visuals',
      provider: 'mekong',
      model: 'sdxl-local',
      estimatedCostUsd: 0,
      isUnmetered: true,
      circuitState: 'CLOSED',
    },
    audio: {
      stage: 'audio',
      provider: 'mekong',
      model: 'kokoro-local',
      estimatedCostUsd: 0,
      isUnmetered: true,
      circuitState: 'CLOSED',
    },
    render: {
      stage: 'render',
      provider: 'mekong',
      model: 'ffmpeg-edge',
      estimatedCostUsd: 0.005,
      isUnmetered: false,
      circuitState: 'CLOSED',
    },
  },
  totalEstimatedCostUsd: 0.0053,
  durationSeconds: 30,
  costPerSecondUsd: 0.000177,
  isMekongGpuAccelerated: true,
  savingsVsCloudUsd: 0.0726,
  savingsPercentage: 93.2,
  strategy: 'mekong_edge_first',
  decisionReason: 'Edge nodes healthy',
  evaluatedAt: '2026-12-10T00:00:00Z',
  withinBudget: true,
  ...overrides,
});

const cloudBaseline = makeDecision({
  totalEstimatedCostUsd: 0.0779,
  costPerSecondUsd: 0.002597,
  isMekongGpuAccelerated: false,
  savingsVsCloudUsd: 0,
  savingsPercentage: 0,
  strategy: 'emergency_cloud_fallback',
});

describe('SimulatorResults', () => {
  it('renders GPU-accelerated hybrid vs cloud baseline in English and Vietnamese', () => {
    const hybrid = makeDecision({ isMekongGpuAccelerated: true });
    const { rerender } = render(
      <SimulatorResults simResult={hybrid} cloudSimResult={cloudBaseline} locale="en" />,
    );

    expect(screen.getByText('Arbitraged Hybrid Routing')).toBeDefined();
    expect(screen.getByText('GPU Accelerated')).toBeDefined();
    expect(screen.getByText('Pure Cloud Baseline')).toBeDefined();
    expect(screen.getByText('100% BYOK')).toBeDefined();
    expect(screen.getByText('Savings vs Cloud:')).toBeDefined();
    expect(screen.getByText('Cost for 1,000 videos:')).toBeDefined();

    rerender(
      <SimulatorResults simResult={hybrid} cloudSimResult={cloudBaseline} locale="vi" />,
    );

    expect(screen.getByText('Định Tuyến Tối Ưu (Nút Biên Lai)')).toBeDefined();
    expect(screen.getByText('Tăng Tốc GPU')).toBeDefined();
    expect(screen.getByText('Chuẩn Cloud Thuần Túy')).toBeDefined();
    expect(screen.getByText('100% Tự Cấp Khóa')).toBeDefined();
    expect(screen.getByText('Tiết kiệm so với Cloud:')).toBeDefined();
  });

  it('renders Cloud BYOK badge when Mekong GPU acceleration is disabled in both locales', () => {
    const nonGpu = makeDecision({ isMekongGpuAccelerated: false });
    const { rerender } = render(
      <SimulatorResults simResult={nonGpu} cloudSimResult={cloudBaseline} locale="en" />,
    );
    expect(screen.getByText('Cloud BYOK')).toBeDefined();

    rerender(
      <SimulatorResults simResult={nonGpu} cloudSimResult={cloudBaseline} locale="vi" />,
    );
    expect(screen.getByText('Cloud Tự Cấp Khóa')).toBeDefined();
  });
});
