import React from 'react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import * as frame1Module from '@/seed/video/frame1-hook-scorer';
import * as geoModule from '@/seed/affiliate/geo-failover-router';
import { WorkbenchTabR21R25Engines } from '../workbench-tab-r21-r25-engines';

describe('WorkbenchTabR21R25Engines', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    cleanup();
  });

  it('renders all 4 engine cards in English and updates interactively', () => {
    render(<WorkbenchTabR21R25Engines locale="en" />);

    expect(screen.getByText('Frame-1 Visual Hook')).toBeDefined();
    expect(screen.getByText('Edge Geo-Routing & Failover')).toBeDefined();
    expect(screen.getByText('Anti-Burnout Publishing Cadence')).toBeDefined();
    expect(screen.getByText('70/20/10 Integer-Cent Split')).toBeDefined();

    // Default VN selects Bybit Global Rebate; switching to US fails over to TradingView
    expect(screen.getByText('Bybit Global Rebate')).toBeDefined();
    fireEvent.change(screen.getByLabelText('Select viewer country'), {
      target: { value: 'US' },
    });
    expect(screen.getByText('TradingView SaaS Pro')).toBeDefined();

    // Switch platform
    const platformSelect = screen.getByLabelText('Select short-form platform');
    fireEvent.change(platformSelect, { target: { value: 'youtube_shorts' } });
    expect(platformSelect).toHaveProperty('value', 'youtube_shorts');
    expect(screen.getByText(/\/100 • .*WCAG/)).toBeDefined();

    // Cadence: 2/3 ready -> 3/3 daily cap reached
    expect(screen.getByText(/1 safe slot\(s\) remaining today/)).toBeDefined();
    fireEvent.change(screen.getByRole('slider'), { target: { value: '3' } });
    expect(screen.getByText(/Daily cap reached/)).toBeDefined();

    // Revenue split: update to $100 and then empty/zero
    const grossInput = screen.getByLabelText('Gross USD revenue to split');
    fireEvent.change(grossInput, { target: { value: '100' } });
    expect(screen.getByText('$70.00')).toBeDefined();
    expect(screen.getByText('$20.00')).toBeDefined();
    expect(screen.getByText('$10.00')).toBeDefined();

    fireEvent.change(grossInput, { target: { value: '' } });
    expect(screen.getAllByText('$0.00').length).toBe(3);
  });

  it('renders localized Vietnamese copy and cadence cap state', () => {
    render(<WorkbenchTabR21R25Engines locale="vi" />);

    expect(screen.getByText('Khung Hình Đầu (Frame-1)')).toBeDefined();
    expect(screen.getByText('Chuyển Hướng Theo Quốc Gia')).toBeDefined();
    expect(screen.getByText('Nhịp Đăng Bài Chống Spam')).toBeDefined();
    expect(screen.getByText('Chia Hoa Hồng 70/20/10 (0 Sai Số)')).toBeDefined();
    expect(screen.getByText(/Còn 1 suất đăng an toàn hôm nay/)).toBeDefined();

    fireEvent.change(screen.getByRole('slider'), { target: { value: '4' } });
    expect(screen.getByText(/Đã đủ ngưỡng ngày/)).toBeDefined();
  });

  it('renders frame-1 warning and geo Fallback label when engines return unsafe / null offer', () => {
    vi.spyOn(frame1Module, 'scoreFrame1VisualHook').mockReturnValueOnce({
      score100: 42,
      contrastRatio: 3.2,
      wcagAaPass: false,
      wordCount: 8,
      safeZoneClear: false,
      warnings: ['Headline overlaps Like button safe zone'],
    });
    vi.spyOn(geoModule, 'resolveGeoFailoverOffer').mockReturnValueOnce({
      selectedOfferId: null,
      selectedUrl: null,
      reason: 'All regional offers unavailable',
    } as ReturnType<typeof geoModule.resolveGeoFailoverOffer>);

    render(<WorkbenchTabR21R25Engines locale="en" />);

    expect(screen.getByText('Headline overlaps Like button safe zone')).toBeDefined();
    expect(screen.getByText('Fallback')).toBeDefined();
  });
});
