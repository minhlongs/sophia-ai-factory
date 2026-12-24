import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { DashboardShell } from '../dashboard-shell';
import { PilotWorkspaceShell } from '@/components/first-value/pilot-workspace-shell';

const mockPush = vi.fn();

vi.mock('next/navigation', () => ({
  usePathname: () => '/vi/dashboard',
  useRouter: () => ({ push: mockPush, replace: vi.fn() }),
}));

vi.mock('@/navigation', () => ({
  Link: ({
    href,
    children,
    ...rest
  }: {
    href: string;
    children: React.ReactNode;
    [key: string]: unknown;
  }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

vi.mock('../dashboard-topbar', () => ({
  DashboardTopBar: ({ onOpenMobileDrawer }: { onOpenMobileDrawer?: () => void }) => (
    <button type="button" onClick={onOpenMobileDrawer}>
      OpenTopBarDrawer
    </button>
  ),
}));

vi.mock('../dashboard-sidebar-nav', () => ({
  DashboardSidebarNav: ({ isMobileOpen }: { isMobileOpen?: boolean }) => (
    <div data-testid="sidebar-state">{isMobileOpen ? 'drawer-open' : 'drawer-closed'}</div>
  ),
}));

vi.mock('../../components/cmd-k/cmd-k-palette', () => ({
  CmdKPalette: () => null,
}));

vi.mock('@/seed/auth/better-auth-client', () => ({
  authClient: { signOut: vi.fn().mockResolvedValue(undefined) },
}));

describe('DashboardShell adaptive bottom nav & server-projected quiescence banner', () => {
  it('renders bilingual quiescence banner when active or unknown and hides when normal', () => {
    const { rerender } = render(
      <DashboardShell isVi publishingQuiescence={{ active: true, known: true }}>
        <div>Content</div>
      </DashboardShell>,
    );
    expect(screen.getByRole('status').textContent).toContain('tạm dừng an toàn');

    rerender(
      <DashboardShell isVi={false} publishingQuiescence={{ active: false, known: false }}>
        <div>Content</div>
      </DashboardShell>,
    );
    expect(screen.getByRole('status').textContent).toContain('safely paused');

    rerender(
      <DashboardShell isVi={false} publishingQuiescence={{ active: false, known: true }}>
        <div>Content</div>
      </DashboardShell>,
    );
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('opens mobile drawer from Compact bottom navigation More button and marks active routes in canonical Stitch shell', () => {
    const { container, rerender } = render(
      <DashboardShell isVi currentPath="/vi/dashboard/youtube/analytics">
        <div>Analytics</div>
      </DashboardShell>,
    );
    expect(container.querySelector('[data-stitch-shell="canonical-user-shell"]')).not.toBeNull();
    expect(screen.queryByTestId('sidebar-state')).toBeNull();
    expect(screen.queryByTestId('mobile-drawer')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Thêm' }));
    expect(screen.getByTestId('mobile-drawer')).toBeDefined();

    rerender(
      <DashboardShell isVi={false} currentPath="/en/dashboard/youtube/analytics">
        <div>Analytics</div>
      </DashboardShell>,
    );
    const analyticsLinks = screen.getAllByRole('link', { name: 'Analytics' });
    expect(analyticsLinks.some((el) => el.getAttribute('aria-current') === 'page')).toBe(true);

    rerender(
      <DashboardShell isVi={false} currentPath="/en/dashboard/campaigns">
        <div>Campaigns</div>
      </DashboardShell>,
    );
    const campaignLinks = screen.getAllByRole('link', { name: 'Campaigns' });
    expect(campaignLinks.some((el) => el.getAttribute('aria-current') === 'page')).toBe(true);
  });

  it('exercises locale toggle, mobile drawer close button, and conditional admin nav link', () => {
    render(
      <DashboardShell isVi isAdmin currentPath="/vi/dashboard/youtube/analytics">
        <div>Analytics</div>
      </DashboardShell>,
    );
    expect(screen.getByRole('link', { name: 'Quản trị' })).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: 'Toggle language' }));
    fireEvent.click(screen.getByRole('button', { name: 'Thêm' }));
    expect(screen.getByTestId('mobile-drawer')).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: 'Đóng menu' }));
    expect(screen.queryByTestId('mobile-drawer')).toBeNull();
  });

  it('routes Video Studio to /video-studio, Publishing to /dashboard/approvals, and includes Guides runbooks', () => {
    render(
      <DashboardShell isVi={false} currentPath="/en/video-studio">
        <div>Studio</div>
      </DashboardShell>,
    );
    const studioLinks = screen.getAllByRole('link', { name: 'Video Studio' });
    expect(studioLinks.some((el) => el.getAttribute('href') === '/video-studio')).toBe(true);
    expect(studioLinks.some((el) => el.getAttribute('aria-current') === 'page')).toBe(true);

    const publishingLinks = screen.getAllByRole('link', { name: 'Publishing' });
    expect(publishingLinks.some((el) => el.getAttribute('href') === '/dashboard/approvals')).toBe(true);

    const guideLinks = screen.getAllByRole('link', { name: 'Guides' });
    expect(guideLinks.some((el) => el.getAttribute('href') === '/dashboard/docs/runbooks')).toBe(true);
  });

  it('switches locale cleanly on unprefixed /video-studio without corrupting the /vi prefix', () => {
    mockPush.mockClear();
    render(
      <DashboardShell isVi currentPath="/video-studio">
        <div>Studio</div>
      </DashboardShell>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Toggle language' }));
    expect(mockPush).toHaveBeenCalledWith('/en/video-studio');
  });

  it('labels the affiliate reconciliation nav item without payout/USDT illusions in VI and EN', () => {
    const { rerender } = render(
      <DashboardShell isVi currentPath="/vi/dashboard/affiliates">
        <div>Affiliates</div>
      </DashboardShell>,
    );

    const viLink = screen.getByRole('link', { name: 'Đối soát Hoa hồng ($)' });
    expect(viLink.getAttribute('href')).toBe('/dashboard/monetization');
    expect(viLink.getAttribute('aria-current')).toBe('page');
    expect(screen.queryByText(/Rút USDT/i)).toBeNull();

    rerender(
      <DashboardShell isVi={false} currentPath="/en/dashboard/affiliates">
        <div>Affiliates</div>
      </DashboardShell>,
    );

    const enLink = screen.getByRole('link', { name: 'Commission Reconciliation' });
    expect(enLink.getAttribute('href')).toBe('/dashboard/monetization');
    expect(enLink.getAttribute('aria-current')).toBe('page');
  });
});

describe('PilotWorkspaceShell fail-closed engines shortcut', () => {
  it('hides /dashboard/engines by default and renders it only when explicitly enabled', () => {
    const { rerender } = render(
      <PilotWorkspaceShell isVi email="pilot@sophia.ai">
        <div>Pilot</div>
      </PilotWorkspaceShell>,
    );
    expect(screen.queryByRole('link', { name: /39/i })).toBeNull();

    rerender(
      <PilotWorkspaceShell isVi={false} showEnginesShortcut email="rd@sophia.ai">
        <div>RD</div>
      </PilotWorkspaceShell>,
    );
    expect(screen.getByRole('link', { name: /39 Engines Workbench/i })).toBeDefined();
  });
});
