import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { TabPayouts } from '../tab-payouts';
import type { PartnerProfile } from '@/tree/partners/types';

afterEach(cleanup);

const profile = { pending_payout_cents: 10000 } as PartnerProfile;

function makeProps(overrides: Partial<React.ComponentProps<typeof TabPayouts>> = {}) {
  return {
    profile,
    isVi: false,
    payoutAmount: '50',
    setPayoutAmount: vi.fn(),
    payoutRail: 'USDT' as const,
    setPayoutRail: vi.fn(),
    payoutDest: '',
    setPayoutDest: vi.fn(),
    payoutSuccessMsg: null,
    payoutErrorMsg: null,
    isPending: false,
    onRequestPayout: vi.fn((e: React.FormEvent) => e.preventDefault()),
    ...overrides,
  };
}

describe('TabPayouts', () => {
  it('hides the Vietnam bank rail by default and renders USDT labels', () => {
    render(<TabPayouts {...makeProps()} />);

    expect(screen.getByText('USDT (TRC20 / ERC20)')).toBeDefined();
    expect(screen.queryByText('Vietnam Bank Transfer')).toBeNull();
    expect(screen.getByText('USDT Wallet Address')).toBeDefined();
  });

  it('shows the Vietnam bank rail when enabled with Vietnamese labels', () => {
    render(<TabPayouts {...makeProps({ isVi: true, payoutRail: 'VIETQR', vnQrEnabled: true })} />);

    expect(screen.getByText('Chuyển khoản ngân hàng VN')).toBeDefined();
    expect(screen.getByText('Ngân Hàng / Số Tài Khoản / Tên Chủ TK')).toBeDefined();
    const submit = screen.getByRole('button', { name: 'Xác Nhận Yêu Cầu Rút' });
    expect(submit).toHaveProperty('disabled', false);
  });

  it('shows success/error messages, pending copy and wires all inputs', () => {
    const props = makeProps({
      isVi: false,
      payoutSuccessMsg: 'Request sent',
      payoutErrorMsg: 'Something failed',
      isPending: true,
      profile: { pending_payout_cents: 1000 } as PartnerProfile,
    });
    const { container } = render(<TabPayouts {...props} />);

    expect(screen.getByText('Request sent')).toBeDefined();
    expect(screen.getByText('Something failed')).toBeDefined();
    expect(screen.getByRole('button', { name: 'Submitting...' })).toHaveProperty('disabled', true);

    fireEvent.change(container.querySelector('input[type="number"]') as HTMLInputElement, {
      target: { value: '60' },
    });
    fireEvent.change(container.querySelector('input[type="text"]') as HTMLInputElement, {
      target: { value: 'TDest' },
    });
    expect(props.setPayoutAmount).toHaveBeenCalledWith('60');
    expect(props.setPayoutDest).toHaveBeenCalledWith('TDest');

    fireEvent.click(screen.getByRole('button', { name: 'USDT (TRC20 / ERC20)' }));
    expect(props.setPayoutRail).toHaveBeenCalledWith('USDT');

    fireEvent.submit(container.querySelector('form') as HTMLFormElement);
    expect(props.onRequestPayout).toHaveBeenCalledTimes(1);
  });
});
