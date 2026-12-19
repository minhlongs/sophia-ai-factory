import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { TierProgressionCards } from '../tier-progression-cards';

describe('TierProgressionCards', () => {
  it('renders all 3 tier progression cards and dual-rail payout section in English', () => {
    render(<TierProgressionCards isVi={false} />);

    expect(screen.getByText('Automated MRR Tier Progression System')).toBeDefined();
    expect(screen.getByText('Silver Partner')).toBeDefined();
    expect(screen.getByText('Gold Partner')).toBeDefined();
    expect(screen.getByText('Platinum Master')).toBeDefined();
    expect(screen.getByText('$0 MRR')).toBeDefined();
    expect(screen.getByText('$1,000+ MRR')).toBeDefined();
    expect(screen.getByText('$5,000+ MRR')).toBeDefined();
    expect(screen.getAllByText('recurring')).toHaveLength(2);
    expect(screen.getByText('max bracket')).toBeDefined();
    expect(screen.getAllByText(/\+ 5% Tier 2 Override/)).toHaveLength(3);
    expect(screen.getByText('Automated USDT Payout Assurance (NOWPayments)')).toBeDefined();

    const portalLink = screen.getByRole('link', { name: /Affiliate Partner Portal/i });
    expect(portalLink.getAttribute('href')).toBe('/dashboard/affiliate');
  });

  it('renders localized Vietnamese copy for all tier cards and payout guarantee', () => {
    render(<TierProgressionCards isVi={true} />);

    expect(screen.getByText('Quy Tắc Thăng Cấp Hoa Hồng Tự Động (MRR)')).toBeDefined();
    expect(screen.getByText('Đối tác Bạc')).toBeDefined();
    expect(screen.getByText('Đối tác Vàng')).toBeDefined();
    expect(screen.getByText('Đối tác Bạch Kim')).toBeDefined();
    expect(screen.getAllByText('hoa hồng trọn đời')).toHaveLength(2);
    expect(screen.getByText('hoa hồng tối đa')).toBeDefined();
    expect(screen.getAllByText(/\+ 5% hoa hồng tầng 2/)).toHaveLength(3);
    expect(screen.getByText('Hệ Thống Chi Trả USDT Tự Động (NOWPayments)')).toBeDefined();
    expect(screen.getByRole('link', { name: /Vào Bảng Điều Khiển Đối Tác/i })).toBeDefined();
  });
});
