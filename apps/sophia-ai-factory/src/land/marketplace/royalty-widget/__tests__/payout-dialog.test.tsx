import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { PayoutDialog } from '../payout-dialog';
import type { PayoutFormData } from '../types';

afterEach(cleanup);

const baseForm: PayoutFormData = {
  amountUsd: '50',
  rail: 'USDT',
  destinationAddress: '',
  bankBin: '',
  bankAccountNumber: '',
  bankAccountName: '',
};

function renderDialog(overrides: Partial<React.ComponentProps<typeof PayoutDialog>> = {}) {
  const props = {
    showModal: true,
    onClose: vi.fn(),
    availableUsd: '120.00',
    formData: baseForm,
    setFormData: vi.fn(),
    statusMsg: null,
    isPending: false,
    onSubmit: vi.fn(),
    ...overrides,
  };
  const view = render(<PayoutDialog {...props} />);
  return { ...view, props };
}

describe('PayoutDialog', () => {
  it('renders nothing when hidden', () => {
    const { container } = renderDialog({ showModal: false });
    expect(container.firstChild).toBeNull();
  });

  it('shows USDT-only copy and hides the VietQR option by default', () => {
    renderDialog();

    expect(screen.getByText(/USDT \(NOWPayments\)/)).toBeDefined();
    expect(screen.queryByText('VietQR (NAPAS 24/7)')).toBeNull();
    expect(screen.getByText('USDT Destination Address')).toBeDefined();
    expect(screen.getByPlaceholderText('0x... or T...')).toBeDefined();
  });

  it('shows the VietQR option and bank fields when VN rails are enabled', () => {
    let latest: PayoutFormData = { ...baseForm, rail: 'VIETQR' };
    const setFormData = vi.fn((updater: React.SetStateAction<PayoutFormData>) => {
      latest = typeof updater === 'function' ? updater(latest) : updater;
    });
    renderDialog({ vnQrEnabled: true, setFormData, formData: latest });

    expect(screen.getByText(/USDT or VietQR banking/)).toBeDefined();
    expect(screen.getByText('Bank 6-Digit NAPAS BIN')).toBeDefined();

    fireEvent.click(screen.getByRole('button', { name: 'USDT (TRC20 / ERC20)' }));
    expect(latest.rail).toBe('USDT');

    fireEvent.click(screen.getByRole('button', { name: 'VietQR (NAPAS 24/7)' }));
    expect(latest.rail).toBe('VIETQR');
  });

  it('updates the amount, supports both status tones, pending submit and close', () => {
    let latest: PayoutFormData = { ...baseForm };
    const setFormData = vi.fn((updater: React.SetStateAction<PayoutFormData>) => {
      latest = typeof updater === 'function' ? updater(latest) : updater;
    });
    const onClose = vi.fn();
    const onSubmit = vi.fn((e: React.FormEvent) => e.preventDefault());
    const { rerender } = renderDialog({
      setFormData,
      onClose,
      onSubmit,
      statusMsg: { type: 'success', text: 'Submitted' },
      isPending: true,
    });

    expect(screen.getByText('Submitted')).toBeDefined();
    expect(screen.getByRole('button', { name: 'Processing...' })).toHaveProperty('disabled', true);

    const amountInput = screen.getByRole('spinbutton');
    fireEvent.change(amountInput, { target: { value: '75' } });
    expect(latest.amountUsd).toBe('75');

    fireEvent.submit(amountInput.closest('form') as HTMLFormElement);
    expect(onSubmit).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onClose).toHaveBeenCalledTimes(1);

    rerender(
      <PayoutDialog
        showModal
        onClose={onClose}
        availableUsd="120.00"
        formData={baseForm}
        setFormData={setFormData}
        statusMsg={{ type: 'error', text: 'Minimum withdrawal amount is $50.00' }}
        isPending={false}
        onSubmit={onSubmit}
        vnQrEnabled={false}
      />,
    );
    expect(screen.getByText('Minimum withdrawal amount is $50.00')).toBeDefined();
    expect(screen.getByRole('button', { name: 'Confirm Withdrawal' })).toBeDefined();
  });
});
