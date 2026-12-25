import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockGetCurrentUser = vi.fn();
const mockGetD1 = vi.fn();
const mockGetUserTier = vi.fn();
const mockGetCustomerHandover = vi.fn();
const mockGetHandoverCertificate = vi.fn();

vi.mock('@/seed/auth/better-auth-session', () => ({
  getCurrentUser: () => mockGetCurrentUser(),
}));

vi.mock('@/seed/db/client', () => ({
  getD1: () => mockGetD1(),
}));

vi.mock('@/seed/db/get-user-tier', () => ({
  getUserTier: (userId: string) => mockGetUserTier(userId),
}));

vi.mock('@/seed/config/flags', () => ({
  isVnPaymentRailsEnabled: () => false,
}));

vi.mock('@/tree/handover/customer-handover-service', () => ({
  getCustomerHandover: (db: unknown, userId: string) => mockGetCustomerHandover(db, userId),
  getHandoverCertificate: (db: unknown, handoverId: string) =>
    mockGetHandoverCertificate(db, handoverId),
}));

vi.mock('@/land/actions/handover-actions', () => ({
  signHandoverAcceptanceAction: vi.fn(),
}));

vi.mock('@/forest/components/handover/handover-acceptance-client', () => ({
  HandoverAcceptanceClient: (props: Record<string, unknown>) =>
    React.createElement('div', { 'data-testid': 'handover-client', ...props }),
}));

import CustomerHandoverPageRoute from '../page';

describe('CustomerHandoverPageRoute', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetHandoverCertificate.mockResolvedValue(null);
  });

  it('provisions initial handover row in D1 using real tier from getUserTier', async () => {
    mockGetCurrentUser.mockResolvedValue({
      id: 'user_alexnguyen_1234',
      email: 'alexnguyen2304@gmail.com',
      name: 'Alex Nguyen',
    });
    mockGetUserTier.mockResolvedValue('MASTER');

    const runMock = vi.fn().mockResolvedValue({ success: true });
    const bindMock = vi.fn().mockReturnValue({ run: runMock });
    const prepareMock = vi.fn().mockReturnValue({ bind: bindMock });
    const fakeDb = { prepare: prepareMock };

    mockGetD1.mockResolvedValue(fakeDb);
    mockGetCustomerHandover
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({
        id: 'hnd_user_alexnguyen_1',
        customer_user_id: 'user_alexnguyen_1234',
        agency_name: 'Alex Nguyen',
        tier: 'MASTER',
      });

    const element = await CustomerHandoverPageRoute({
      params: Promise.resolve({ locale: 'en' }),
    });

    expect(mockGetUserTier).toHaveBeenCalledTimes(1);
    expect(mockGetUserTier).toHaveBeenCalledWith('user_alexnguyen_1234');
    expect(prepareMock).toHaveBeenCalledWith(expect.stringContaining('VALUES (?1, ?2, ?3, ?4,'));
    expect(bindMock).toHaveBeenCalledWith(
      expect.stringMatching(/^hnd_user_alexnguyen_/),
      'user_alexnguyen_1234',
      'Alex Nguyen',
      'MASTER',
      expect.any(Number),
    );
    expect(runMock).toHaveBeenCalledTimes(1);

    const child = (element as React.ReactElement<{ children: React.ReactElement<{ handover: { tier: string } }> }>).props.children;
    expect(child.props.handover.tier).toBe('MASTER');
  });

  it('uses resolved real tier in graceful in-memory fallback when D1 is unavailable', async () => {
    mockGetCurrentUser.mockResolvedValue({
      id: 'user_alexnguyen_1234',
      email: 'alexnguyen2304@gmail.com',
      name: 'Alex Nguyen',
    });
    mockGetD1.mockResolvedValue(null);
    mockGetUserTier.mockResolvedValue('MASTER');

    const element = await CustomerHandoverPageRoute({
      params: Promise.resolve({ locale: 'vi' }),
    });

    expect(mockGetUserTier).toHaveBeenCalledTimes(1);
    const child = (element as React.ReactElement<{ children: React.ReactElement<{ handover: { tier: string } }> }>).props.children;
    expect(child.props.handover.tier).toBe('MASTER');
  });

  it('reuses resolvedTier in fallback when D1 insert fails without double-fetching tier', async () => {
    mockGetCurrentUser.mockResolvedValue({
      id: 'user_enterprise_1',
      email: 'ceo@agency.io',
    });
    mockGetUserTier.mockResolvedValue('ENTERPRISE');

    const fakeDb = {
      prepare: vi.fn().mockReturnValue({
        bind: vi.fn().mockReturnValue({
          run: vi.fn().mockRejectedValue(new Error('schema mismatch')),
        }),
      }),
    };
    mockGetD1.mockResolvedValue(fakeDb);
    mockGetCustomerHandover.mockResolvedValue(null);

    const element = await CustomerHandoverPageRoute({
      params: Promise.resolve({ locale: 'en' }),
    });

    expect(mockGetUserTier).toHaveBeenCalledTimes(1);
    const child = (element as React.ReactElement<{ children: React.ReactElement<{ handover: { tier: string } }> }>).props.children;
    expect(child.props.handover.tier).toBe('ENTERPRISE');
  });

  it('auto-syncs stale customer_handovers.tier (PRO -> MASTER) when live subscription tier outranks it', async () => {
    mockGetCurrentUser.mockResolvedValue({
      id: 'rV5hP8jXEda0onJd7PPWIvcoki3pVDKZ',
      email: 'minhlong.rice@gmail.com',
      name: 'Minh Long',
    });
    mockGetUserTier.mockResolvedValue('MASTER');

    const runMock = vi.fn().mockResolvedValue({ success: true });
    const bindMock = vi.fn().mockReturnValue({ run: runMock });
    const prepareMock = vi.fn().mockReturnValue({ bind: bindMock });
    const fakeDb = { prepare: prepareMock };

    mockGetD1.mockResolvedValue(fakeDb);
    mockGetCustomerHandover.mockResolvedValue({
      id: 'hnd_minhlong_01',
      customer_user_id: 'rV5hP8jXEda0onJd7PPWIvcoki3pVDKZ',
      agency_name: 'Minh Long Studio',
      tier: 'PRO',
    });

    const element = await CustomerHandoverPageRoute({
      params: Promise.resolve({ locale: 'vi' }),
    });

    expect(prepareMock).toHaveBeenCalledWith(
      'UPDATE customer_handovers SET tier = ?1 WHERE id = ?2',
    );
    expect(bindMock).toHaveBeenCalledWith('MASTER', 'hnd_minhlong_01');
    expect(runMock).toHaveBeenCalledTimes(1);

    const child = (element as React.ReactElement<{ children: React.ReactElement<{ handover: { tier: string } }> }>).props.children;
    expect(child.props.handover.tier).toBe('MASTER');
  });

  it('still reflects promoted live tier in UI when D1 UPDATE throws', async () => {
    mockGetCurrentUser.mockResolvedValue({
      id: 'rV5hP8jXEda0onJd7PPWIvcoki3pVDKZ',
      email: 'minhlong.rice@gmail.com',
    });
    mockGetUserTier.mockResolvedValue('MASTER');

    const fakeDb = {
      prepare: vi.fn().mockReturnValue({
        bind: vi.fn().mockReturnValue({
          run: vi.fn().mockRejectedValue(new Error('D1 read-only')),
        }),
      }),
    };
    mockGetD1.mockResolvedValue(fakeDb);
    mockGetCustomerHandover.mockResolvedValue({
      id: 'hnd_minhlong_02',
      customer_user_id: 'rV5hP8jXEda0onJd7PPWIvcoki3pVDKZ',
      agency_name: 'Minh Long Studio',
      tier: 'PRO',
    });

    const element = await CustomerHandoverPageRoute({
      params: Promise.resolve({ locale: 'en' }),
    });

    const child = (element as React.ReactElement<{ children: React.ReactElement<{ handover: { tier: string } }> }>).props.children;
    expect(child.props.handover.tier).toBe('MASTER');
  });

  it('does not downgrade an existing MASTER handover when live tier lookup returns BASIC', async () => {
    mockGetCurrentUser.mockResolvedValue({
      id: 'user_master_keep',
      email: 'master@example.com',
    });
    mockGetUserTier.mockResolvedValue('BASIC');

    const prepareMock = vi.fn();
    mockGetD1.mockResolvedValue({ prepare: prepareMock });
    mockGetCustomerHandover.mockResolvedValue({
      id: 'hnd_master_keep',
      customer_user_id: 'user_master_keep',
      agency_name: 'Master Studio',
      tier: 'MASTER',
    });

    const element = await CustomerHandoverPageRoute({
      params: Promise.resolve({ locale: 'en' }),
    });

    expect(prepareMock).not.toHaveBeenCalled();
    const child = (element as React.ReactElement<{ children: React.ReactElement<{ handover: { tier: string } }> }>).props.children;
    expect(child.props.handover.tier).toBe('MASTER');
  });
});
