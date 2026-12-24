import '@testing-library/jest-dom/vitest';
import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { PublicLandingView } from '../public-landing-view';

describe('PublicLandingView', () => {
  it('renders English hero, login CTA, and all 3 partner tier cards', () => {
    render(<PublicLandingView locale="en" isVi={false} />);

    expect(screen.getByText('Global Partner & White-Label Agency Program')).toBeInTheDocument();
    expect(screen.getByText('Earn Up To 35% Lifetime Recurring Commissions')).toBeInTheDocument();
    expect(screen.getByText('Starter Affiliate')).toBeInTheDocument();
    expect(screen.getByText('Growth Agency')).toBeInTheDocument();
    expect(screen.getByText('Sovereign White-Label')).toBeInTheDocument();
    expect(screen.getByText('POPULAR')).toBeInTheDocument();
    expect(screen.getByText('WHITE-LABEL')).toBeInTheDocument();

    const cta = screen.getByRole('link', { name: /Join Partner Program/i });
    expect(cta).toHaveAttribute('href', '/en/login?redirect=/partner');
  });

  it('renders Vietnamese hero, localized CTA, and localized tier features', () => {
    render(<PublicLandingView locale="vi" isVi />);

    expect(screen.getByText('Chương Trình Đại Lý & Đối Tác Toàn Cầu')).toBeInTheDocument();
    expect(screen.getByText('Kiếm Hoa Hồng Lên Đến 35% Trọn Đời')).toBeInTheDocument();
    expect(screen.getByText('Đối Tác Khởi Động')).toBeInTheDocument();
    expect(screen.getByText('Đại Lý Tăng Trưởng')).toBeInTheDocument();
    expect(screen.getByText('Đế Chế Nhãn Trắng')).toBeInTheDocument();

    const cta = screen.getByRole('link', { name: /Đăng Ký Làm Đại Lý Ngay/i });
    expect(cta).toHaveAttribute('href', '/vi/login?redirect=/partner');
  });
});
