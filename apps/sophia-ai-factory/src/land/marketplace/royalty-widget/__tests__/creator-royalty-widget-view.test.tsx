import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

const mocks = vi.hoisted(() => ({ requestWithdrawal: vi.fn() }));
vi.mock('@/land/marketplace/marketplace-actions', () => ({
  requestWithdrawal: mocks.requestWithdrawal,
}));

import { CreatorRoyaltyWidgetView } from '../creator-royalty-widget-view';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

beforeEach(() => {
  vi.clearAllMocks();
});

const balance = {
  availableBalanceCents: 12000,
  totalEarnedCents: 50000,
  totalWithdrawnCents: 0,
} as never;

function fillUsdt(container: HTMLElement, amount = '50', address = 'TAddress123') {
  const inputs = container.querySelectorAll('input');
  const amountInput = inputs[0] as HTMLInputElement;
  const addressInput = inputs[1] as HTMLInputElement;
  fireEvent.change(amountInput, { target: { value: amount } });
  fireEvent.change(addressInput, { target: { value: address } });
}

describe('CreatorRoyaltyWidgetView', () => {
  it('submits a USDT withdrawal by default and updates balance after success', async () => {
    mocks.requestWithdrawal.mockResolvedValue({
      success: true,
      data: { withdrawalId: 'wd_12345678901234567890', remainingBalanceCents: 7000 },
    });
    const onWithdrawalRequested = vi.fn();
    const { container } = render(
      <CreatorRoyaltyWidgetView initialBalance={balance} onWithdrawalRequested={onWithdrawalRequested} />,
    );

    fireEvent.click(screen.getByRole('button', { name: /Request Payout/ }));
    expect(screen.queryByRole('button', { name: 'VietQR (NAPAS 24/7)' })).toBeNull();

    fillUsdt(container);
    fireEvent.submit(container.querySelector('form') as HTMLFormElement);

    await waitFor(() => expect(mocks.requestWithdrawal).toHaveBeenCalledTimes(1));
    expect(mocks.requestWithdrawal).toHaveBeenCalledWith({
      amountCents: 5000,
      rail: 'USDT',
      destinationAddress: 'TAddress123',
      bankBin: undefined,
      bankAccountNumber: undefined,
      bankAccountName: undefined,
    });
    await waitFor(() => expect(screen.getByText(/Withdrawal request submitted/)).toBeDefined());
    expect(screen.getAllByText(/\$70\.00/).length).toBeGreaterThan(0);
    expect(onWithdrawalRequested).toHaveBeenCalledTimes(1);
  });

  it('supports VietQR bank details when enabled and handles null initial balance', async () => {
    mocks.requestWithdrawal.mockResolvedValue({ success: true, data: { withdrawalId: 'wd_abc' } });
    const { container } = render(<CreatorRoyaltyWidgetView vnQrEnabled />);

    expect(screen.getAllByText(/0\.00/).length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole('button', { name: /Request Payout/ }));
    fireEvent.click(screen.getByRole('button', { name: 'VietQR (NAPAS 24/7)' }));

    const textInputs = container.querySelectorAll('input[type="text"]');
    fireEvent.change(textInputs[0], { target: { value: '970422' } });
    fireEvent.change(textInputs[1], { target: { value: '12345678' } });
    fireEvent.change(textInputs[2], { target: { value: 'TRAN A' } });
    fireEvent.submit(container.querySelector('form') as HTMLFormElement);

    await waitFor(() => expect(mocks.requestWithdrawal).toHaveBeenCalledTimes(1));
    expect(mocks.requestWithdrawal).toHaveBeenCalledWith({
      amountCents: 5000,
      rail: 'VIETQR',
      destinationAddress: undefined,
      bankBin: '970422',
      bankAccountNumber: '12345678',
      bankAccountName: 'TRAN A',
    });
    await waitFor(() => expect(screen.getByText(/Withdrawal request submitted/)).toBeDefined());
  });

  it('rejects amounts below the minimum without calling the action', async () => {
    const { container } = render(<CreatorRoyaltyWidgetView initialBalance={balance} />);
    fireEvent.click(screen.getByRole('button', { name: /Request Payout/ }));
    fillUsdt(container, '10', 'TAddress123');
    fireEvent.submit(container.querySelector('form') as HTMLFormElement);

    await waitFor(() => expect(screen.getByText(/Minimum withdrawal amount/)).toBeDefined());
    expect(mocks.requestWithdrawal).not.toHaveBeenCalled();
  });

  it('shows the service error when the action returns failure', async () => {
    mocks.requestWithdrawal.mockResolvedValue({ success: false, error: 'VN rails on standby' });
    const { container } = render(<CreatorRoyaltyWidgetView initialBalance={balance} />);
    fireEvent.click(screen.getByRole('button', { name: /Request Payout/ }));
    fillUsdt(container);
    fireEvent.submit(container.querySelector('form') as HTMLFormElement);

    await waitFor(() => expect(screen.getByText('VN rails on standby')).toBeDefined());
  });

  it('falls back to a default error message when the action omits error text', async () => {
    mocks.requestWithdrawal.mockResolvedValue({ success: false });
    const { container } = render(<CreatorRoyaltyWidgetView initialBalance={balance} />);
    fireEvent.click(screen.getByRole('button', { name: /Request Payout/ }));
    fillUsdt(container);
    fireEvent.submit(container.querySelector('form') as HTMLFormElement);

    await waitFor(() => expect(screen.getByText('Failed to request withdrawal')).toBeDefined());
  });

  it('shows the thrown error message when the action rejects', async () => {
    mocks.requestWithdrawal.mockRejectedValue(new Error('network down'));
    const { container } = render(<CreatorRoyaltyWidgetView initialBalance={balance} />);
    fireEvent.click(screen.getByRole('button', { name: /Request Payout/ }));
    fillUsdt(container);
    fireEvent.submit(container.querySelector('form') as HTMLFormElement);

    await waitFor(() => expect(screen.getByText('Error: network down')).toBeDefined());
  });
});
