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

  it('opens mobile drawer from Compact bottom navigation More button and marks active routes', () => {
    const { rerender } = render(
      <DashboardShell isVi currentPath="/vi/dashboard">
        <div>Today</div>
      </DashboardShell>,
    );
    expect(screen.getByTestId('sidebar-state').textContent).toBe('drawer-closed');
    fireEvent.click(screen.getByRole('button', { name: 'Thêm' }));
    expect(screen.getByTestId('sidebar-state').textContent).toBe('drawer-open');

    rerender(
      <DashboardShell isVi={false} currentPath="/en/dashboard/first-value">
        <div>Studio</div>
      </DashboardShell>,
    );
    expect(screen.getByRole('link', { name: 'Studio' }).getAttribute('aria-current')).toBe('page');

    rerender(
      <DashboardShell isVi={false} currentPath="/en/dashboard/publish/queue">
        <div>Queue</div>
      </DashboardShell>,
    );
    expect(screen.getByRole('link', { name: 'Queue' }).getAttribute('aria-current')).toBe('page');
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
