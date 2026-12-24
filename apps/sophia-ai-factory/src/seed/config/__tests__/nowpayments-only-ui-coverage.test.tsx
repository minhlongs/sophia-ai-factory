import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { StudioStatsHeader } from '@/app/[locale]/(app)/creator/studio/components/studio-stats-header';
import { PayoutRailSelector } from '@/app/[locale]/partner/portal/tab-payouts-rail-selector';
import { WorkspacePartnerRecruitForm } from '@/components/affiliates/workspace/workspace-partner-recruit-form';
import { PaymentMethodSwitch } from '@/forest/components/pricing/section/payment-method-switch';
import { OrderSummary } from '@/components/stitch/screens/checkout/order-summary';

vi.mock('next-intl', () => ({
  useLocale: () => 'en',
  useTranslations: () => (key: string) => key,
}));

vi.mock('@/forest/actions/workspace-partner-network-actions', () => ({
  recruitWorkspacePartnerAction: vi.fn().mockResolvedValue({ success: true }),
}));

describe('NOWPayments-only standby UI coverage', () => {
  it('StudioStatsHeader renders USDT-only copy by default and bank option when vnQrEnabled is true', () => {
    const stats = {
      grossEarningsCents: 10000,
      creatorRoyaltyCents: 7000,
      availableBalanceCents: 5000,
      averageRating: 4.8,
      totalReviews: 12,
    };

    const { rerender } = render(
      <StudioStatsHeader
        isVi={false}
        stats={stats as never}
        templates={[]}
        onOpenTemplateModal={vi.fn()}
        onOpenWithdrawModal={vi.fn()}
      />,
    );
    expect(screen.getByText(/withdraw via USDT \(NOWPayments\)/i)).toBeDefined();

    rerender(
      <StudioStatsHeader
        isVi={true}
        stats={stats as never}
        templates={[]}
        onOpenTemplateModal={vi.fn()}
        onOpenWithdrawModal={vi.fn()}
      />,
    );
    expect(screen.getByText(/rút tiền qua USDT \(NOWPayments\)/i)).toBeDefined();

    rerender(
      <StudioStatsHeader
        isVi={false}
        vnQrEnabled={true}
        stats={stats as never}
        templates={[]}
        onOpenTemplateModal={vi.fn()}
        onOpenWithdrawModal={vi.fn()}
      />,
    );
    expect(screen.getByText(/USDT or local bank/i)).toBeDefined();

    rerender(
      <StudioStatsHeader
        isVi={true}
        vnQrEnabled={true}
        stats={stats as never}
        templates={[]}
        onOpenTemplateModal={vi.fn()}
        onOpenWithdrawModal={vi.fn()}
      />,
    );
    expect(screen.getByText(/USDT \/ chuyển khoản nội địa/i)).toBeDefined();
  });

  it('PayoutRailSelector hides VN rail by default and toggles when vnQrEnabled is true', () => {
    const setPayoutRail = vi.fn();
    const { rerender } = render(
      <PayoutRailSelector isVi={false} payoutRail="USDT" setPayoutRail={setPayoutRail} />,
    );
    expect(screen.queryByText(/Vietnam Bank Transfer/i)).toBeNull();
    fireEvent.click(screen.getByText(/USDT \(TRC20 \/ ERC20\)/i));
    expect(setPayoutRail).toHaveBeenCalledWith('USDT');

    rerender(
      <PayoutRailSelector
        isVi={true}
        payoutRail="VIETQR"
        setPayoutRail={setPayoutRail}
        vnQrEnabled={true}
      />,
    );
    fireEvent.click(screen.getByText(/Chuyển khoản ngân hàng VN/i));
    expect(setPayoutRail).toHaveBeenCalledWith('VIETQR');

    rerender(
      <PayoutRailSelector
        isVi={false}
        payoutRail="USDT"
        setPayoutRail={setPayoutRail}
        vnQrEnabled={true}
      />,
    );
    expect(screen.getByText(/Vietnam Bank Transfer/i)).toBeDefined();
  });

  it('WorkspacePartnerRecruitForm defaults to USDT and gates VN rail option on vnQrEnabled', () => {
    const onRecruited = vi.fn();
    const { rerender } = render(
      <WorkspacePartnerRecruitForm isVi={false} onRecruited={onRecruited} />,
    );
    expect(screen.queryByText(/Vietnam Bank Transfer/i)).toBeNull();
    expect(screen.getByPlaceholderText(/USDT TRC-20 Wallet Address/i)).toBeDefined();

    rerender(
      <WorkspacePartnerRecruitForm isVi={false} vnQrEnabled={true} onRecruited={onRecruited} />,
    );
    const select = screen.getByRole('combobox');
    fireEvent.change(select, { target: { value: 'VIETQR' } });
    expect(screen.getByPlaceholderText(/Bank Account Number/i)).toBeDefined();
  });

  it('PaymentMethodSwitch renders NOWPayments only by default and toggles PayOS when enabled', () => {
    const onMethodChange = vi.fn();
    const { rerender } = render(
      <PaymentMethodSwitch paymentMethod="nowpayments" onMethodChange={onMethodChange} />,
    );
    expect(screen.queryByText(/pricing\.payos_label/)).toBeNull();
    fireEvent.click(screen.getByText(/pricing\.crypto_label/));
    expect(onMethodChange).toHaveBeenCalledWith('nowpayments');

    rerender(
      <PaymentMethodSwitch
        paymentMethod="payos"
        onMethodChange={onMethodChange}
        payosEnabled={true}
      />,
    );
    fireEvent.click(screen.getByText(/pricing\.payos_label/));
    expect(onMethodChange).toHaveBeenCalledWith('payos');
    expect(screen.getByText('pricing.payos_desc')).toBeDefined();
  });

  it('OrderSummary hides Option A Pilot aside by default and displays it only when vnRailsEnabled is true', () => {
    const { rerender } = render(
      <OrderSummary
        selectedTier="BASIC"
        tierName="Starter"
        effectivePeriod="monthly"
        paymentMethod="nowpayments"
        displayPrice={199}
        loading={false}
        onStartCheckout={vi.fn().mockResolvedValue(undefined)}
      />,
    );
    expect(screen.getByText('NOWPayments USDT')).toBeDefined();
    expect(screen.queryByText(/1,990,000 VND/i)).toBeNull();

    rerender(
      <OrderSummary
        selectedTier="BASIC"
        tierName="Starter"
        effectivePeriod="monthly"
        paymentMethod="payos"
        displayPrice={199}
        loading={false}
        vnRailsEnabled={true}
        onStartCheckout={vi.fn().mockResolvedValue(undefined)}
      />,
    );
    expect(screen.getByText('Domestic Bank Rail')).toBeDefined();
    expect(screen.getByText(/1,990,000 VND/i)).toBeDefined();
  });
});
