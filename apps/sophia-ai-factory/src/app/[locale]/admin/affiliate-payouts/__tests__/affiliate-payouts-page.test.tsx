// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';

const {
  mockGetCurrentUser,
  mockIsUserAdminWithRole,
  mockGetD1,
  mockListPending,
  mockGetFreeze,
  mockGetQuiescence,
} = vi.hoisted(() => ({
  mockGetCurrentUser: vi.fn(),
  mockIsUserAdminWithRole: vi.fn(),
  mockGetD1: vi.fn(),
  mockListPending: vi.fn(),
  mockGetFreeze: vi.fn(),
  mockGetQuiescence: vi.fn(),
}));

vi.mock('next/navigation', () => ({ redirect: vi.fn() }));
vi.mock('@/seed/auth/better-auth-session', () => ({ getCurrentUser: mockGetCurrentUser }));
vi.mock('@/seed/auth/is-user-admin', () => ({ isUserAdminWithRole: mockIsUserAdminWithRole }));
vi.mock('@/seed/db/client', () => ({ getD1: mockGetD1 }));
vi.mock('@/app/api/admin/affiliate-payouts/route-helpers', () => ({
  listPendingApprovalPayouts: mockListPending,
}));
vi.mock('@/tree/payouts/payout-freeze-store', () => ({
  getAuthoritativePayoutFreezeState: mockGetFreeze,
}));
vi.mock('@/tree/publishing/quiescence-store', () => ({
  getPublishingQuiescenceState: mockGetQuiescence,
}));
vi.mock('@/components/stitch/v2/a15/a15-screen-switch', () => ({
  A15ScreenSwitch: ({ queueSlot }: { queueSlot: React.ReactNode }) => <div data-testid="a15">{queueSlot}</div>,
}));
vi.mock('@/seed/security/use-csrf-token', () => ({
  getCsrfHeaders: () => ({ 'x-csrf-token': 'csrf-1' }),
}));

import AdminAffiliatePayoutsPage, { generateMetadata } from '../page';
import { AffiliatePayoutsClient } from '../affiliate-payouts-client';

describe('AdminAffiliatePayoutsPage & AffiliatePayoutsClient', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal('fetch', fetchMock);
    mockGetCurrentUser.mockResolvedValue({ id: 'admin-1', role: 'admin' });
    mockIsUserAdminWithRole.mockResolvedValue({ isAdmin: true });
    mockGetD1.mockResolvedValue({});
    mockListPending.mockResolvedValue([]);
    mockGetFreeze.mockResolvedValue({ frozen: true, known: true });
    mockGetQuiescence.mockResolvedValue({ active: false, known: true });
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('generates localized metadata and renders page with freeze & quiescence states', async () => {
    const metaVi = await generateMetadata({ params: Promise.resolve({ locale: 'vi' }) });
    expect(metaVi.description).toContain('100%');

    const element = await AdminAffiliatePayoutsPage({ params: Promise.resolve({ locale: 'en' }) });
    render(element);
    expect(screen.getByTestId('a15')).toBeTruthy();
    expect(mockGetFreeze).toHaveBeenCalledTimes(1);
    expect(mockGetQuiescence).toHaveBeenCalledTimes(1);
  });

  it('exercises AffiliatePayoutsClient default props and row decision branches', async () => {
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({ ok: true }), { status: 200 }));

    render(
      <AffiliatePayoutsClient
        locale="en"
        loadError={null}
        adminId="admin-1"
        initialPayouts={[
          {
            id: 'po-1',
            payout_reference: 'PO-001',
            partner_id: 'partner-1',
            amount_cents: 12000,
            currency: 'USD',
            commission_count: 2,
            version: 1,
            created_at: 1700000000,
          } as never,
        ]}
      />,
    );

    // Reject without reason triggers setRowState error branch
    fireEvent.click(screen.getByRole('button', { name: 'Reject' }));
    expect(screen.getByRole('alert').textContent).toContain('at least 3 characters');

    // Approve removes the row cleanly
    fireEvent.click(screen.getByRole('button', { name: 'Approve' }));
    await waitFor(() => expect(screen.getByText(/No payouts are awaiting approval/i)).toBeTruthy());
  });
});
