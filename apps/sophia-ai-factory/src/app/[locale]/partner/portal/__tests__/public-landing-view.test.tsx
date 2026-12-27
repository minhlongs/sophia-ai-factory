import '@testing-library/jest-dom/vitest';
import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { PublicLandingView } from '../public-landing-view';

describe('PublicLandingView', () => {
  it('renders English hero, login CTA, and all 3 partner tier cards', () => {
    render(<PublicLandingView locale="en" isVi={false} />);

    expect(screen.getByText('Pure-USD Partner & White-Label Agency Program')).toBeInTheDocument();
    expect(screen.getByText(/Earn 30% Recurring & \$499\.90 USD/i)).toBeInTheDocument();
    expect(screen.getByText('Creator Affiliate (Pure USD)')).toBeInTheDocument();
    expect(screen.getByText('B2B Growth Partner')).toBeInTheDocument();
    expect(screen.getByText('Sovereign White-Label MASTER')).toBeInTheDocument();
    expect(screen.getByText('B2B DEAL DESK')).toBeInTheDocument();
    expect(screen.getByText('WHITE-LABEL')).toBeInTheDocument();

    const cta = screen.getByRole('link', { name: /Join Partner Program/i });
    expect(cta).toHaveAttribute('href', '/en/login?redirect=/partner');
  });

  it('renders Vietnamese hero, localized CTA, and localized tier features', () => {
    render(<PublicLandingView locale="vi" isVi />);

    expect(screen.getByText('Chương Trình Đối Tác Pure USD & Agency White-Label')).toBeInTheDocument();
    expect(screen.getByText(/Nhận 30% Định Kỳ & \$499\.90 USD/i)).toBeInTheDocument();
    expect(screen.getByText('Creator Affiliate (Pure USD)')).toBeInTheDocument();
    expect(screen.getByText('Đối Tác Tăng Trưởng B2B')).toBeInTheDocument();
    expect(screen.getByText('Sovereign White-Label MASTER')).toBeInTheDocument();

    const cta = screen.getByRole('link', { name: /Đăng Ký Đối Tác Ngay/i });
    expect(cta).toHaveAttribute('href', '/vi/login?redirect=/partner');
  });
});
