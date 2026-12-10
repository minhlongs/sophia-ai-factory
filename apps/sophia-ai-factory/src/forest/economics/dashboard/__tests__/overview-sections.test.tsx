import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ArbitrageMatrixCard, MekongEdgeStatusCard } from '../overview-sections';

describe('ArbitrageMatrixCard', () => {
  it('renders all 4 pipeline stages in English', () => {
    render(<ArbitrageMatrixCard locale="en" />);

    expect(screen.getByText('Multimodal AI Cost Arbitrage Matrix')).toBeDefined();
    expect(screen.getByText('Routing Policy')).toBeDefined();
    expect(screen.getByText('1. Script Gen (LLM)')).toBeDefined();
    expect(screen.getByText('2. Visual Frames')).toBeDefined();
    expect(screen.getByText('3. Neural Voice')).toBeDefined();
    expect(screen.getByText('4. Video Synthesis')).toBeDefined();
    expect(screen.getByText('OpenRouter DeepSeek')).toBeDefined();
    expect(screen.getByText('fal.ai Flux Schnell')).toBeDefined();
    expect(screen.getByText('ElevenLabs Turbo v2.5')).toBeDefined();
    expect(screen.getByText('CF Worker / Mekong Edge')).toBeDefined();
  });

  it('renders localized Vietnamese stage titles and routing policy badge', () => {
    render(<ArbitrageMatrixCard locale="vi" />);

    expect(screen.getByText('Bảng Tham Chiếu Định Tuyến Chi Phí Đa Mô Hình')).toBeDefined();
    expect(screen.getByText('Chính Sách Định Tuyến')).toBeDefined();
    expect(screen.getByText('1. Kịch Bản (LLM)')).toBeDefined();
    expect(screen.getByText('2. Khung Hình')).toBeDefined();
    expect(screen.getByText('3. Giọng Đọc (TTS)')).toBeDefined();
    expect(screen.getByText('4. Dựng & Xuất Video')).toBeDefined();
  });
});

describe('MekongEdgeStatusCard', () => {
  it('renders active edge nodes state in English and Vietnamese', () => {
    const { rerender } = render(
      <MekongEdgeStatusCard locale="en" activeEdgeNodes={3} edgeNodeSavingsUsd={420.5} />,
    );

    expect(screen.getByText('Mekong Edge Infrastructure')).toBeDefined();
    expect(screen.getByText('3 active edge node(s)')).toBeDefined();
    expect(screen.getByText('Active')).toBeDefined();
    expect(screen.getByText('Cloudflare Tunnel')).toBeDefined();
    expect(screen.getByText('AES-256-GCM')).toBeDefined();

    rerender(
      <MekongEdgeStatusCard locale="vi" activeEdgeNodes={3} edgeNodeSavingsUsd={420.5} />,
    );

    expect(screen.getByText('Hạ Tầng Nút Biên Mekong GPU')).toBeDefined();
    expect(screen.getByText('3 nút biên đang kết nối')).toBeDefined();
    expect(screen.getByText('Đang hoạt động')).toBeDefined();
  });

  it('renders inactive edge nodes state when activeEdgeNodes is 0 in both locales', () => {
    const { rerender } = render(
      <MekongEdgeStatusCard locale="en" activeEdgeNodes={0} edgeNodeSavingsUsd={0} />,
    );

    expect(screen.getByText('No active edge nodes')).toBeDefined();
    expect(screen.getByText('Inactive')).toBeDefined();

    rerender(
      <MekongEdgeStatusCard locale="vi" activeEdgeNodes={0} edgeNodeSavingsUsd={0} />,
    );

    expect(screen.getByText('Chưa có nút biên trực tuyến')).toBeDefined();
    expect(screen.getByText('Chưa kết nối')).toBeDefined();
  });
});
