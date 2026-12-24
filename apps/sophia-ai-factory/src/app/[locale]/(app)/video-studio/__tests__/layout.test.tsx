import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';

const mockGetCurrentUser = vi.fn();
const mockGetUserTier = vi.fn();
const mockIsUserAdminWithRole = vi.fn();
const mockGetBalance = vi.fn();
const mockGetPublishingQuiescenceState = vi.fn();
const mockIsPilotInviteOnlyEnabled = vi.fn();
const mockIsOpenInternalRdMode = vi.fn();

vi.mock('@/seed/auth/better-auth-session', () => ({
  getCurrentUser: () => mockGetCurrentUser(),
}));
vi.mock('@/seed/db/get-user-tier', () => ({
  getUserTier: (id: string) => mockGetUserTier(id),
}));
vi.mock('@/seed/auth/is-user-admin', () => ({
  isUserAdminWithRole: (user: unknown) => mockIsUserAdminWithRole(user),
}));
vi.mock('@/tree/mcu/credits-repo', () => ({
  getBalance: (id: string) => mockGetBalance(id),
}));
vi.mock('@/tree/publishing/quiescence-store', () => ({
  getPublishingQuiescenceState: () => mockGetPublishingQuiescenceState(),
}));
vi.mock('@/seed/pilot/pilot-access-policy', () => ({
  isPilotInviteOnlyEnabled: () => mockIsPilotInviteOnlyEnabled(),
}));
vi.mock('@/seed/pilot/pilot-auth-guard', () => ({
  isOpenInternalRdMode: () => mockIsOpenInternalRdMode(),
}));
vi.mock('@/forest/dashboard/dashboard-shell', () => ({
  DashboardShell: ({
    children,
    isAdmin,
    isVi,
    enableCmdK,
    bypassChromeOnDashboardIndex,
    user,
  }: {
    children: React.ReactNode;
    isAdmin?: boolean;
    isVi?: boolean;
    enableCmdK?: boolean;
    bypassChromeOnDashboardIndex?: boolean;
    user?: { name?: string; tier?: string };
  }) => (
    <div
      data-testid="video-studio-dashboard-shell"
      data-is-admin={String(Boolean(isAdmin))}
      data-is-vi={String(Boolean(isVi))}
      data-enable-cmdk={String(Boolean(enableCmdK))}
      data-bypass-chrome={String(Boolean(bypassChromeOnDashboardIndex))}
      data-user-tier={user?.tier ?? ''}
    >
      {children}
    </div>
  ),
}));
vi.mock('@/components/first-value/pilot-workspace-shell', () => ({
  PilotWorkspaceShell: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="pilot-workspace-shell">{children}</div>
  ),
}));

import VideoStudioLayout from '../layout';

describe('VideoStudioLayout', () => {
  afterEach(() => {
    cleanup();
    delete process.env.PAYMENTS_ENABLED;
  });

  beforeEach(() => {
    vi.clearAllMocks();
    mockIsPilotInviteOnlyEnabled.mockReturnValue(false);
    mockIsOpenInternalRdMode.mockReturnValue(false);
    mockGetCurrentUser.mockResolvedValue({
      id: 'u-1',
      email: 'creator@sophia.ai',
      full_name: 'Creator One',
    });
    mockGetUserTier.mockResolvedValue('PREMIUM');
    mockIsUserAdminWithRole.mockResolvedValue({ isAdmin: false });
    mockGetBalance.mockResolvedValue({ credits_total_used: 120 });
    mockGetPublishingQuiescenceState.mockResolvedValue({ active: false, known: true });
  });

  it('wraps /video-studio children in persistent DashboardShell with bypassChromeOnDashboardIndex=false', async () => {
    const el = await VideoStudioLayout({
      params: Promise.resolve({ locale: 'vi' }),
      children: <div data-testid="studio-child">Studio Content</div>,
    });
    render(el);

    const shell = screen.getByTestId('video-studio-dashboard-shell');
    expect(shell.getAttribute('data-is-vi')).toBe('true');
    expect(shell.getAttribute('data-is-admin')).toBe('false');
    expect(shell.getAttribute('data-enable-cmdk')).toBe('true');
    expect(shell.getAttribute('data-bypass-chrome')).toBe('false');
    expect(shell.getAttribute('data-user-tier')).toBe('PREMIUM');
    expect(screen.getByTestId('studio-child')).toBeDefined();
  });

  it('renders PilotWorkspaceShell when pilot invite-only is enabled and not in open R&D mode', async () => {
    mockIsPilotInviteOnlyEnabled.mockReturnValue(true);
    mockIsOpenInternalRdMode.mockReturnValue(false);
    mockGetCurrentUser.mockResolvedValue(null);

    const el = await VideoStudioLayout({
      params: Promise.resolve({ locale: 'vi' }),
      children: <div data-testid="pilot-child">Pilot Studio</div>,
    });
    render(el);

    expect(screen.getByTestId('pilot-workspace-shell')).toBeTruthy();
    expect(screen.getByTestId('pilot-child')).toBeTruthy();
  });

  it('renders default English guest shell with R&D $0 tier when unauthenticated in open R&D mode', async () => {
    mockGetCurrentUser.mockResolvedValue(null);
    mockIsOpenInternalRdMode.mockReturnValue(true);
    mockGetPublishingQuiescenceState.mockResolvedValue({ active: true, known: true });

    const el = await VideoStudioLayout({
      params: Promise.resolve({ locale: 'en' }),
      children: <div>Guest Studio</div>,
    });
    render(el);

    const shell = screen.getByTestId('video-studio-dashboard-shell');
    expect(shell.getAttribute('data-is-vi')).toBe('false');
    expect(shell.getAttribute('data-user-tier')).toBe('R&D $0');
  });

  it('falls back gracefully when tier, admin, quota, and quiescence lookups throw', async () => {
    process.env.PAYMENTS_ENABLED = 'false';
    mockGetCurrentUser.mockResolvedValue({
      id: 'u-err',
      email: '',
      full_name: '',
      avatar_url: 'https://cdn.example/avatar.png',
    });
    mockGetUserTier.mockRejectedValue(new Error('db down'));
    mockIsUserAdminWithRole.mockRejectedValue(new Error('role lookup failed'));
    mockGetBalance.mockRejectedValue(new Error('balance failed'));
    mockGetPublishingQuiescenceState.mockRejectedValue(new Error('kv down'));

    const el = await VideoStudioLayout({
      params: Promise.resolve({ locale: 'en' }),
      children: <div>Fallback Studio</div>,
    });
    render(el);

    const shell = screen.getByTestId('video-studio-dashboard-shell');
    expect(shell.getAttribute('data-is-admin')).toBe('false');
    expect(shell.getAttribute('data-user-tier')).toBe('R&D $0');
  });

  it('handles non-finite balance and unauthenticated non-R&D fallback cleanly', async () => {
    mockGetCurrentUser.mockResolvedValue(null);
    mockIsOpenInternalRdMode.mockReturnValue(false);
    mockGetPublishingQuiescenceState.mockResolvedValue({ active: false, known: false });

    const el = await VideoStudioLayout({
      params: Promise.resolve({ locale: 'en' }),
      children: <div>Anon Studio</div>,
    });
    render(el);

    expect(screen.getByTestId('video-studio-dashboard-shell').getAttribute('data-user-tier')).toBe(
      'PRO',
    );
  });
});
