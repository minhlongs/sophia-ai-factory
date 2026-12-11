import '@testing-library/jest-dom/vitest';
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { PortalHeader } from '../portal-header';
import type { PartnerProfile } from '@/tree/partners/types';

function makeProfile(tier: PartnerProfile['tier']): PartnerProfile {
  return {
    id: 'p-1',
    user_id: 'u-1',
    tenant_id: 't-1',
    partner_name: 'Sophia Agency',
    partner_type: 'agency',
    tier,
    commission_rate_pct: tier === 'PLATINUM' ? 35 : tier === 'GOLD' ? 28 : 20,
    referral_code: 'SOPHIA20',
    custom_domain: null,
    whitelabel_enabled: tier === 'PLATINUM' ? 1 : 0,
    total_referred_customers: 0,
    total_mrr_cents: 0,
    total_earnings_cents: 0,
    pending_payout_cents: 0,
    payout_rail: 'USDT',
    payout_destination_json: '{}',
    status: 'active',
    created_at: 1767225600000,
    updated_at: 1767225600000,
  };
}

describe('PortalHeader', () => {
  it('renders PLATINUM tier in English, switches all tabs, and triggers copy', () => {
    const copyReferralUrl = vi.fn();
    const setActiveTab = vi.fn();

    render(
      <PortalHeader
        profile={makeProfile('PLATINUM')}
        isVi={false}
        copied={false}
        copyReferralUrl={copyReferralUrl}
        activeTab="overview"
        setActiveTab={setActiveTab}
        isPlatinum
      />,
    );

    expect(screen.getByText('Sophia Agency')).toBeInTheDocument();
    expect(screen.getByText('PLATINUM TIER (35%)')).toBeInTheDocument();
    expect(screen.queryByText('LOCKED')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Copy Referral Link/i }));
    expect(copyReferralUrl).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: /Overview/i }));
    fireEvent.click(screen.getByRole('button', { name: /White-Label Engine/i }));
    fireEvent.click(screen.getByRole('button', { name: /Payouts/i }));
    fireEvent.click(screen.getByRole('button', { name: /Commissions History/i }));

    expect(setActiveTab).toHaveBeenNthCalledWith(1, 'overview');
    expect(setActiveTab).toHaveBeenNthCalledWith(2, 'whitelabel');
    expect(setActiveTab).toHaveBeenNthCalledWith(3, 'payouts');
    expect(setActiveTab).toHaveBeenNthCalledWith(4, 'commissions');
  });

  it('renders GOLD and SILVER tiers with Vietnamese copy, LOCKED badge, and copied state', () => {
    const { rerender } = render(
      <PortalHeader
        profile={makeProfile('GOLD')}
        isVi
        copied
        copyReferralUrl={vi.fn()}
        activeTab="whitelabel"
        setActiveTab={vi.fn()}
        isPlatinum={false}
      />,
    );

    expect(screen.getByText('GOLD TIER (28%)')).toBeInTheDocument();
    expect(screen.getByText('Đã Sao Chép!')).toBeInTheDocument();
    expect(screen.getByText('LOCKED')).toBeInTheDocument();
    expect(screen.getByText('Động Cơ Nhãn Trắng')).toBeInTheDocument();

    rerender(
      <PortalHeader
        profile={makeProfile('SILVER')}
        isVi
        copied={false}
        copyReferralUrl={vi.fn()}
        activeTab="payouts"
        setActiveTab={vi.fn()}
        isPlatinum={false}
      />,
    );

    expect(screen.getByText('SILVER TIER (20%)')).toBeInTheDocument();
    expect(screen.getByText('Sao Chép Link Giới Thiệu')).toBeInTheDocument();

    rerender(
      <PortalHeader
        profile={makeProfile('SILVER')}
        isVi={false}
        copied
        copyReferralUrl={vi.fn()}
        activeTab="commissions"
        setActiveTab={vi.fn()}
        isPlatinum={false}
      />,
    );

    expect(screen.getByText('Copied!')).toBeInTheDocument();
  });
});
