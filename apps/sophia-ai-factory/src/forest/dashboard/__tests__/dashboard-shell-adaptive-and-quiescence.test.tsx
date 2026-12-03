import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { DashboardShell } from '../dashboard-shell';
import { PilotWorkspaceShell } from '@/components/first-value/pilot-workspace-shell';

vi.mock('next/navigation', () => ({
  usePathname: () => '/vi/dashboard',
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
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
