import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { RevenuePortalsPanel } from '../revenue-portals-panel';
import type {
  ControlDeckPaymentEntry,
  StitchTokenSwatches,
} from '@/seed/types/stitch-control-deck';

const SAMPLE_SETTLEMENTS: readonly ControlDeckPaymentEntry[] = [
  {
    txId: 'TX-PAID-001',
    provider: { en: 'NOWPayments USDT', vi: 'NOWPayments USDT' },
    grossAmountUsd: '$299.00',
    affiliateSplitUsd: '$89.70',
    merkleLeafHash: '0xabc123def456',
    status: { en: 'Paid', vi: 'Đã thanh toán' },
    timestampUtc: '2026-12-01T10:00:00Z',
    source: 'account',
  },
  {
    txId: 'TX-COMPLETED-002',
    provider: { en: 'PayOS Domestic', vi: 'PayOS Nội Địa' },
    grossAmountUsd: '$99.00',
    affiliateSplitUsd: '$29.70',
    merkleLeafHash: '0x7890fedcba12',
    status: { en: 'Completed', vi: 'Hoàn tất' },
    timestampUtc: '2026-12-02T11:30:00Z',
    source: 'account',
  },
  {
    txId: 'TX-FAILED-003',
    provider: { en: 'NOWPayments USDT', vi: 'NOWPayments USDT' },
    grossAmountUsd: '$49.00',
    status: { en: 'Failed', vi: 'Thất bại' },
    timestampUtc: '2026-12-03T12:00:00Z',
    source: 'sample',
  },
  {
    txId: 'TX-PENDING-004',
    provider: { en: 'PayOS Domestic', vi: 'PayOS Nội Địa' },
    grossAmountUsd: '$149.00',
    status: { en: 'Pending', vi: 'Đang chờ' },
    timestampUtc: '2026-12-04T14:15:00Z',
    source: 'sample',
  },
];

const SAMPLE_SWATCHES: readonly StitchTokenSwatches[] = [
  {
    name: 'Cinema Dark Surface',
    cssVar: '--sophia-surface-dark',
    colorValue: '#090A10',
    role: { en: 'Primary dark room canvas', vi: 'Nền tối chuẩn rạp chiếu' },
  },
  {
    name: 'Indigo Primary',
    cssVar: '--sophia-primary',
    colorValue: '#6366F1',
    role: { en: 'Primary interactive accent', vi: 'Màu nhấn tương tác chính' },
  },
];

describe('RevenuePortalsPanel', () => {
  it('renders English ledger headings, settlement statuses, and fallback labels', () => {
    render(
      <RevenuePortalsPanel
        settlements={SAMPLE_SETTLEMENTS}
        tokenSwatches={SAMPLE_SWATCHES}
        lang="en"
      />,
    );

    expect(screen.getByText('SCREEN 04 · PAYMENT LEDGER')).toBeTruthy();
    expect(screen.getByText('Payment Ledger & Affiliate Attribution')).toBeTruthy();
    expect(screen.getByText('DEMO · 30% SPLIT')).toBeTruthy();

    expect(screen.getByText(/TX-PAID-001/)).toBeTruthy();
    expect(screen.getByText(/TX-COMPLETED-002/)).toBeTruthy();
    expect(screen.getByText(/TX-FAILED-003/)).toBeTruthy();
    expect(screen.getByText(/TX-PENDING-004/)).toBeTruthy();

    expect(screen.getAllByText('ACCOUNT TRANSACTION')).toHaveLength(2);
    expect(screen.getAllByText('SAMPLE')).toHaveLength(2);
    expect(screen.getByText('Paid')).toBeTruthy();
    expect(screen.getByText('Completed')).toBeTruthy();
    expect(screen.getByText('Failed')).toBeTruthy();
    expect(screen.getByText('Pending')).toBeTruthy();
    expect(screen.getAllByText(/Not provided/).length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText(/0xabc123def456/)).toBeTruthy();
  });

  it('renders Vietnamese ledger copy, source badges, and fallback labels', () => {
    render(
      <RevenuePortalsPanel
        settlements={SAMPLE_SETTLEMENTS}
        tokenSwatches={SAMPLE_SWATCHES}
        lang="vi"
      />,
    );

    expect(screen.getByText('MÀN HÌNH 04 · SỔ CÁI THANH TOÁN')).toBeTruthy();
    expect(screen.getByText('Sổ Cái Thanh Toán & Phân Bổ Hoa Hồng')).toBeTruthy();
    expect(screen.getByText('DEMO · CHIA 30%')).toBeTruthy();
    expect(screen.getAllByText('GIAO DỊCH TÀI KHOẢN')).toHaveLength(2);
    expect(screen.getAllByText('MẪU')).toHaveLength(2);
    expect(screen.getByText('Đã thanh toán')).toBeTruthy();
    expect(screen.getByText('Thất bại')).toBeTruthy();
    expect(screen.getByText('Đang chờ')).toBeTruthy();
    expect(screen.getAllByText(/Chưa có dữ liệu/).length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByText(/Chưa có bằng chứng/).length).toBeGreaterThanOrEqual(2);
  });

  it('renders cleanly when settlements list is empty', () => {
    render(
      <RevenuePortalsPanel
        settlements={[]}
        tokenSwatches={SAMPLE_SWATCHES}
        lang="en"
      />,
    );

    expect(screen.getByText('Payment Ledger & Affiliate Attribution')).toBeTruthy();
    expect(screen.queryByText(/TX-PAID-001/)).toBeNull();
  });
});
