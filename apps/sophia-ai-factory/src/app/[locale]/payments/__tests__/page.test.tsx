import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import PaymentsRoute from '../page';
import type { PaymentItem, PaymentSummaryStat } from '@/components/stitch/screens/payments/payments-page';

const mockGetCurrentUser = vi.fn();
const mockGetD1 = vi.fn();
const mockCookies = vi.fn();
const mockHeaders = vi.fn();
const mockResolveRequestWorkspace = vi.fn();
const mockEnforceCommercialFeatureForUser = vi.fn();
const mockLoggerError = vi.fn();

vi.mock('next/headers', () => ({
  cookies: () => mockCookies(),
  headers: () => mockHeaders(),
}));

vi.mock('@/seed/auth/better-auth-session', () => ({
  getCurrentUser: () => mockGetCurrentUser(),
}));

vi.mock('@/seed/db/client', () => ({
  getD1: () => mockGetD1(),
}));

vi.mock('@/seed/auth/workspace-access', () => ({
  resolveRequestWorkspace: (...args: unknown[]) => mockResolveRequestWorkspace(...args),
}));

vi.mock('@/seed/config/enforce-commercial-feature-server', () => ({
  enforceCommercialFeatureForUser: (...args: unknown[]) =>
    mockEnforceCommercialFeatureForUser(...args),
}));

vi.mock('@/seed/utils/logger-utility', () => ({
  logger: { error: (...args: unknown[]) => mockLoggerError(...args) },
}));

vi.mock('@/components/stitch/screens/payments/payments-page', () => ({
  default: ({
    initialPayments,
    initialStats,
    loadError,
  }: {
    initialPayments: PaymentItem[];
    initialStats?: PaymentSummaryStat[];
    loadError?: string;
  }) => (
    <div data-testid="payments-page">
      {loadError && <div role="alert">{loadError}</div>}
      <div data-testid="payment-count">{initialPayments.length}</div>
      {initialPayments.map((p) => (
        <div key={p.id} data-testid={`payment-${p.id}`}>
          <span>{p.customer}</span>
          <span>{p.status}</span>
          <span>{p.amount}</span>
          <span>{p.invoiceId ?? 'NO_INVOICE'}</span>
        </div>
      ))}
      {initialStats && (
        <div data-testid="stats-summary">
          {initialStats.map((s) => `${s.label}:${s.value}:${s.trend}`).join('|')}
        </div>
      )}
    </div>
  ),
}));

function makeMockDb(aggregateRow: unknown, rows: unknown[]) {
  const first = vi.fn().mockResolvedValue(aggregateRow);
  const all = vi.fn().mockResolvedValue({ results: rows });
  const bind = vi.fn().mockReturnValue({ first, all });
  const prepare = vi.fn().mockReturnValue({ bind });
  return { prepare };
}

describe('PaymentsRoute server page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockCookies.mockResolvedValue(new Map());
    mockHeaders.mockResolvedValue(new Headers());
  });

  it('renders empty state without error when user is unauthenticated', async () => {
    mockGetCurrentUser.mockResolvedValue(null);
    const ui = await PaymentsRoute();
    render(ui);

    expect(screen.getByTestId('payment-count').textContent).toBe('0');
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('renders database error alert when D1 is unavailable', async () => {
    mockGetCurrentUser.mockResolvedValue({ id: 'u-1', email: 'ceo@acme.test' });
    mockGetD1.mockResolvedValue(null);

    const ui = await PaymentsRoute();
    render(ui);

    expect(screen.getByRole('alert').textContent).toContain(
      'Unable to connect to the billing database',
    );
  });

  it('renders workspace error alert when workspace resolution fails', async () => {
    mockGetCurrentUser.mockResolvedValue({ id: 'u-1', email: 'ceo@acme.test' });
    mockGetD1.mockResolvedValue(makeMockDb(null, []));
    mockEnforceCommercialFeatureForUser.mockResolvedValue({ ok: true });
    mockResolveRequestWorkspace.mockResolvedValue({ ok: false, error: 'Workspace access denied' });

    const ui = await PaymentsRoute();
    render(ui);

    expect(screen.getByRole('alert').textContent).toBe('Workspace access denied');
  });

  it('maps paid/refunded/failed/pending orders and exposes invoiceId when entitled', async () => {
    mockGetCurrentUser.mockResolvedValue({ id: 'u-1', email: 'ceo@acme.test' });
    mockEnforceCommercialFeatureForUser.mockResolvedValue({ ok: true });
    mockResolveRequestWorkspace.mockResolvedValue({ ok: true, workspaceId: 'ws-1' });
    mockGetD1.mockResolvedValue(
      makeMockDb(
        {
          total_count: 4,
          paid_cents: 9900,
          month_cents: 4900,
          pending_cents: 1900,
          refunded_cents: 1000,
          pending_count: 1,
          refunded_count: 1,
        },
        [
          {
            order_id: 'ord-1',
            created_at: '2026-11-01',
            amount_usd_cents: 9900,
            status: 'completed',
            tier: 'pro',
            payment_method: 'PayOS',
            customer_email: 'buyer@acme.test',
            invoice_id: 'inv-1',
            invoice_legal_name: 'Acme Corp',
            contract_number: null,
          },
          {
            order_id: 'ord-2',
            created_at: null,
            amount_usd_cents: 1000,
            status: 'refunded',
            tier: null,
            payment_method: null,
            customer_email: null,
            invoice_id: null,
            invoice_legal_name: null,
            contract_number: 'CTR-99',
          },
          {
            order_id: 'ord-3',
            created_at: '2026-11-03',
            amount_usd_cents: 0,
            status: 'failed',
            tier: 'starter',
            payment_method: 'NOWPayments',
            customer_email: 'fail@acme.test',
            invoice_id: null,
            invoice_legal_name: null,
            contract_number: null,
          },
          {
            order_id: 'ord-4',
            created_at: '2026-11-04',
            amount_usd_cents: 1900,
            status: 'pending',
            tier: null,
            payment_method: null,
            customer_email: null,
            invoice_id: null,
            invoice_legal_name: null,
            contract_number: null,
          },
        ],
      ),
    );

    const ui = await PaymentsRoute();
    render(ui);

    expect(screen.getByTestId('payment-ord-1').textContent).toContain('Acme Corp');
    expect(screen.getByTestId('payment-ord-1').textContent).toContain('paid');
    expect(screen.getByTestId('payment-ord-1').textContent).toContain('$99.00');
    expect(screen.getByTestId('payment-ord-1').textContent).toContain('inv-1');
    expect(screen.getByTestId('payment-ord-2').textContent).toContain('CTR-99');
    expect(screen.getByTestId('payment-ord-2').textContent).toContain('refunded');
    expect(screen.getByTestId('payment-ord-3').textContent).toContain('failed');
    expect(screen.getByTestId('payment-ord-4').textContent).toContain('Subscription');
    expect(screen.getByTestId('stats-summary').textContent).toContain('Total Paid:$99.00:up');
    expect(screen.getByTestId('stats-summary').textContent).toContain('Refunded:$10.00:down');
  });

  it('hides invoiceId when user is not entitled to multi_tenant_saas_billing', async () => {
    mockGetCurrentUser.mockResolvedValue({ id: 'u-2', email: 'free@acme.test' });
    mockEnforceCommercialFeatureForUser.mockResolvedValue({ ok: false });
    mockResolveRequestWorkspace.mockResolvedValue({ ok: true, workspaceId: 'ws-2' });
    mockGetD1.mockResolvedValue(
      makeMockDb(null, [
        {
          order_id: 'ord-unentitled',
          created_at: '2026-11-05',
          amount_usd_cents: 2900,
          status: 'paid',
          tier: 'starter',
          payment_method: 'NOWPayments',
          customer_email: 'free@acme.test',
          invoice_id: 'inv-secret',
          invoice_legal_name: 'Free User',
          contract_number: null,
        },
      ]),
    );

    const ui = await PaymentsRoute();
    render(ui);

    expect(screen.getByTestId('payment-ord-unentitled').textContent).toContain('NO_INVOICE');
    expect(screen.getByTestId('stats-summary').textContent).toContain('Total Paid:$0.00:neutral');
  });

  it('logs error and renders loadError alert when D1 query throws', async () => {
    mockGetCurrentUser.mockResolvedValue({ id: 'u-1', email: 'ceo@acme.test' });
    mockGetD1.mockRejectedValue(new Error('D1 crashed'));

    const ui = await PaymentsRoute();
    render(ui);

    expect(mockLoggerError).toHaveBeenCalled();
    expect(screen.getByRole('alert').textContent).toContain('Unable to load payment records');
  });
});
