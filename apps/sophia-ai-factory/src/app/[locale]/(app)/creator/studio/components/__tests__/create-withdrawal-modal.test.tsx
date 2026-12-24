import '@testing-library/jest-dom/vitest';
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { CreateWithdrawalModal } from '../create-withdrawal-modal';
import type { WithdrawFormData } from '../types';

vi.mock('../withdrawal-rail-fields', () => ({
  WithdrawalRailDestinationFields: ({ formData }: { formData: WithdrawFormData }) => (
    <div data-testid="rail-fields">Rail: {formData.rail}</div>
  ),
}));

const BASE_FORM: WithdrawFormData = {
  amountDollars: '100',
  rail: 'USDT',
  destinationAddress: 'T1234567890',
  bankBin: '970436',
  bankAccountNumber: '123456789',
  bankAccountName: 'NGUYEN VAN A',
};

describe('CreateWithdrawalModal', () => {
  it('returns null when isOpen is false', () => {
    const { container } = render(
      <CreateWithdrawalModal
        isVi={false}
        isOpen={false}
        submitting={false}
        availableBalanceCents={15000}
        formData={BASE_FORM}
        onChange={vi.fn()}
        onClose={vi.fn()}
        onSubmit={vi.fn()}
      />,
    );
    expect(container.firstChild).toBeNull();
  });

  it('renders English USDT-only copy by default and handles close/submit', () => {
    const onChange = vi.fn();
    const onClose = vi.fn();
    const onSubmit = vi.fn((e: React.FormEvent) => e.preventDefault());

    render(
      <CreateWithdrawalModal
        isVi={false}
        isOpen
        submitting={false}
        availableBalanceCents={25050}
        formData={BASE_FORM}
        onChange={onChange}
        onClose={onClose}
        onSubmit={onSubmit}
      />,
    );

    expect(screen.getByText('USDT Royalty Withdrawal')).toBeInTheDocument();
    expect(screen.getByText('Available Balance:')).toBeInTheDocument();
    expect(screen.getByText('Confirm Withdrawal')).toBeInTheDocument();
    expect(screen.queryByText(/VietQR|Domestic Bank Rail/i)).toBeNull();

    const amountInput = screen.getByDisplayValue('100');
    fireEvent.change(amountInput, { target: { value: '150' } });
    expect(onChange).toHaveBeenCalledWith({ ...BASE_FORM, amountDollars: '150' });

    fireEvent.click(screen.getByText('USDT (TRC-20)'));
    expect(onChange).toHaveBeenCalledWith({ ...BASE_FORM, rail: 'USDT' });

    fireEvent.click(screen.getByText('Cancel'));
    expect(onClose).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByText('Confirm Withdrawal'));
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it('renders Vietnamese copy, submitting state, and dormant standby rail when vnQrEnabled is true', () => {
    const onChange = vi.fn();
    const { rerender } = render(
      <CreateWithdrawalModal
        isVi
        isOpen
        submitting
        vnQrEnabled
        availableBalanceCents={10000}
        formData={{ ...BASE_FORM, rail: 'VIETQR' }}
        onChange={onChange}
        onClose={vi.fn()}
        onSubmit={vi.fn()}
      />,
    );

    expect(screen.getByText('Rút Tiền Hoa Hồng (USDT)')).toBeInTheDocument();
    expect(screen.getByText('Chọn Cổng Nhận Tiền *')).toBeInTheDocument();
    expect(screen.getByText('Đang gửi...')).toBeDisabled();
    expect(screen.getByText('Ngân Hàng Nội Địa VN')).toBeInTheDocument();

    fireEvent.click(screen.getByText('Chuyển Khoản Nội Địa'));
    expect(onChange).toHaveBeenCalledWith({ ...BASE_FORM, rail: 'VIETQR' });

    rerender(
      <CreateWithdrawalModal
        isVi={false}
        isOpen
        submitting
        availableBalanceCents={10000}
        formData={BASE_FORM}
        onChange={vi.fn()}
        onClose={vi.fn()}
        onSubmit={vi.fn()}
      />,
    );

    expect(screen.getByText('Processing...')).toBeDisabled();

    rerender(
      <CreateWithdrawalModal
        isVi
        isOpen
        submitting={false}
        availableBalanceCents={10000}
        formData={BASE_FORM}
        onChange={vi.fn()}
        onClose={vi.fn()}
        onSubmit={vi.fn()}
      />,
    );
    expect(screen.getByText('Xác Nhận Rút')).toBeEnabled();
  });
});
