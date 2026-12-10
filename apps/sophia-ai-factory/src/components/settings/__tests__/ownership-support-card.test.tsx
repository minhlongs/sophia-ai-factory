import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import type { AccountOwnershipDetails } from '@/land/account/ownership-management';

let currentLocale = 'en';

vi.mock('next-intl', () => ({
  useLocale: () => currentLocale,
}));

import { OwnershipSupportCard } from '../ownership-support-card';

function makeDetails(overrides: Partial<AccountOwnershipDetails> = {}): AccountOwnershipDetails {
  return {
    orgId: 'org-123',
    orgName: 'Sophia Studio',
    isOwner: true,
    supportAccess: {
      enabled: false,
      expiresAt: null,
    },
    ...overrides,
  } as AccountOwnershipDetails;
}

describe('OwnershipSupportCard', () => {
  beforeEach(() => {
    currentLocale = 'en';
  });

  afterEach(() => {
    cleanup();
  });

  it('renders fallback workspace title and disabled button when details are null in en and vi', () => {
    const onToggleSupport = vi.fn();
    const { rerender } = render(
      <OwnershipSupportCard
        details={null}
        supportLoading={false}
        onToggleSupport={onToggleSupport}
      />,
    );

    expect(screen.getByText('Workspace')).toBeDefined();
    expect(screen.getByText(/ID:/)).toBeDefined();
    const btn = screen.getByRole('button', { name: 'Allow Sophia Support (24h)' }) as HTMLButtonElement;
    expect(btn.disabled).toBe(true);

    currentLocale = 'vi';
    rerender(
      <OwnershipSupportCard
        details={null}
        supportLoading={false}
        onToggleSupport={onToggleSupport}
      />,
    );

    expect(screen.getByText('Không gian làm việc')).toBeDefined();
    expect(screen.getByText(/Mã không gian:/)).toBeDefined();
    expect(screen.getByRole('button', { name: 'Cấp quyền hỗ trợ Sophia (24h)' })).toBeDefined();
  });

  it('renders owner badge and allows toggling support access when enabled or disabled', () => {
    const onToggleSupport = vi.fn();
    const { rerender } = render(
      <OwnershipSupportCard
        details={makeDetails({ isOwner: true, supportAccess: { enabled: false, expiresAt: null, grantedBy: null } })}
        supportLoading={false}
        onToggleSupport={onToggleSupport}
      />,
    );

    expect(screen.getByText('Sophia Studio')).toBeDefined();
    expect(screen.getByText('Organization Owner')).toBeDefined();
    const allowBtn = screen.getByRole('button', { name: 'Allow Sophia Support (24h)' }) as HTMLButtonElement;
    expect(allowBtn.disabled).toBe(false);
    fireEvent.click(allowBtn);
    expect(onToggleSupport).toHaveBeenCalledTimes(1);

    rerender(
      <OwnershipSupportCard
        details={makeDetails({
          isOwner: true,
          supportAccess: { enabled: true, expiresAt: '2026-12-11T10:30:00.000Z', grantedBy: 'owner-1' },
        })}
        supportLoading={false}
        onToggleSupport={onToggleSupport}
      />,
    );

    expect(screen.getByRole('button', { name: 'Revoke Support Access' })).toBeDefined();
    expect(screen.getByText(/Support access granted until/)).toBeDefined();

    rerender(
      <OwnershipSupportCard
        details={makeDetails({
          isOwner: true,
          supportAccess: { enabled: true, expiresAt: null, grantedBy: 'owner-1' },
        })}
        supportLoading={false}
        onToggleSupport={onToggleSupport}
      />,
    );

    expect(screen.getByText(/Support access granted until 24 hours\./)).toBeDefined();
  });

  it('renders loading state, Vietnamese labels, and non-owner disabled state', () => {
    currentLocale = 'vi';
    const onToggleSupport = vi.fn();
    const { rerender } = render(
      <OwnershipSupportCard
        details={makeDetails({
          isOwner: true,
          supportAccess: { enabled: true, expiresAt: null, grantedBy: 'owner-1' },
        })}
        supportLoading={false}
        onToggleSupport={onToggleSupport}
      />,
    );

    expect(screen.getByText('Chủ sở hữu')).toBeDefined();
    expect(screen.getByRole('button', { name: 'Thu hồi quyền hỗ trợ' })).toBeDefined();
    expect(screen.getByText(/Đã cấp quyền hỗ trợ đến 24 giờ\./)).toBeDefined();

    rerender(
      <OwnershipSupportCard
        details={makeDetails({
          isOwner: true,
          supportAccess: { enabled: true, expiresAt: '2026-12-11T10:30:00.000Z', grantedBy: 'owner-1' },
        })}
        supportLoading={true}
        onToggleSupport={onToggleSupport}
      />,
    );

    const loadingViBtn = screen.getByRole('button', { name: 'Đang cập nhật…' }) as HTMLButtonElement;
    expect(loadingViBtn.disabled).toBe(true);

    currentLocale = 'en';
    rerender(
      <OwnershipSupportCard
        details={makeDetails({ isOwner: false })}
        supportLoading={true}
        onToggleSupport={onToggleSupport}
      />,
    );

    const loadingEnBtn = screen.getByRole('button', { name: 'Updating…' }) as HTMLButtonElement;
    expect(loadingEnBtn.disabled).toBe(true);
    expect(screen.queryByText('Organization Owner')).toBeNull();
  });
});
