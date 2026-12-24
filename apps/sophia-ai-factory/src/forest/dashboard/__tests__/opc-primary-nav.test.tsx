/**
 * B06: six primary work groups, real routes, deep links preserved, and the
 * referral programme kept separate from external affiliate business.
 * No browser — jsdom component test only.
 */
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { DashboardSidebarNav } from '../dashboard-sidebar-nav';
import {
  OPC_PRIMARY_NAV_GROUPS,
  OPC_REFERRAL_NAV_ITEM,
  SOPHIA_NAV_MODULES,
} from '../dashboard-nav-modules';

const mockUseTranslations = vi.hoisted(() =>
  vi.fn(() => (key: string) => key),
);

vi.mock('next-intl', () => ({
  useTranslations: mockUseTranslations,
}));
vi.mock('@/navigation', () => ({
  Link: ({ children, href, className, onClick }: {
    children: React.ReactNode; href: string; className?: string; onClick?: () => void;
  }) => <a href={href} className={className} onClick={onClick}>{children}</a>,
}));
vi.mock('next/navigation', () => ({ usePathname: () => '/dashboard' }));

const EXISTING_DASHBOARD_ROUTES = new Set([
  '/dashboard', '/video-studio', '/dashboard/monetization',
  '/dashboard/affiliate', '/dashboard/affiliates', '/dashboard/campaigns',
  '/dashboard/approvals', '/dashboard/settings', '/dashboard/missions',
  '/dashboard/creative-economy', '/dashboard/image-studio', '/dashboard/youtube',
  '/dashboard/playbooks', '/dashboard/publish/queue', '/dashboard/sops',
  '/dashboard/sop-marketplace', '/dashboard/challenges', '/dashboard/handover',
  '/dashboard/docs/runbooks', '/dashboard/system-health', '/dashboard/missions/new',
]);

describe('OPC primary navigation', () => {
  it('has exactly nine Affiliate Video work groups pointing at canonical routes and excludes legacy 39 AI Engines & first-value', () => {
    expect(OPC_PRIMARY_NAV_GROUPS).toHaveLength(9);
    const hrefs = OPC_PRIMARY_NAV_GROUPS.map((item) => item.href);
    expect(hrefs).toContain('/video-studio');
    expect(hrefs).toContain('/dashboard/docs/runbooks');
    expect(hrefs).not.toContain('/dashboard/engines');
    expect(hrefs).not.toContain('/dashboard/first-value');
    for (const item of OPC_PRIMARY_NAV_GROUPS) {
      expect(EXISTING_DASHBOARD_ROUTES.has(item.href), item.href).toBe(true);
    }
  });

  it('renders 9 customer-facing primary groups including Video Studio, Offers, Campaigns, Distribution Center, Approvals & Runbooks, keeps all 18 deep links for admins, and separates Refer Sophia', () => {
    const { container } = render(<DashboardSidebarNav isAdmin />);

    const primaryNav = screen.getByRole('navigation', { name: 'Platform Navigation' });
    expect(within(primaryNav).getAllByRole('link')).toHaveLength(9);
    expect(within(primaryNav).getByText('Video Studio & ZAi Radar').closest('a')?.getAttribute('href')).toBe('/video-studio');
    expect(within(primaryNav).getByText('Guides & SOPs').closest('a')?.getAttribute('href')).toBe('/dashboard/docs/runbooks');
    expect(within(primaryNav).queryByText(/39 AI Engines|39 Engines/i)).toBeNull();
    expect(container.querySelector('a[href="/dashboard/engines"]')).toBeNull();
    expect(container.querySelector('a[href="/dashboard/affiliate"]')).not.toBeNull();
    expect(container.querySelector('a[href="/dashboard/campaigns"]')).not.toBeNull();
    expect(container.querySelector('a[href="/dashboard/publish/queue"]')).not.toBeNull();
    expect(container.querySelector('a[href="/dashboard/approvals"]')).not.toBeNull();

    for (const item of SOPHIA_NAV_MODULES) {
      expect(
        container.querySelector(`a[href="${item.href}"]`),
        `deep link ${item.href} must remain reachable`,
      ).not.toBeNull();
    }

    const referralNav = screen.getByRole('navigation', { name: 'Referral programme' });
    expect(within(referralNav).getByRole('link').getAttribute('href')).toBe(OPC_REFERRAL_NAV_ITEM.href);
    expect(OPC_REFERRAL_NAV_ITEM.href).not.toContain('affiliate');
  });

  it('renders Vietnamese primary labels including Xưởng Video & Kèo ZAi, Trung tâm Phân phối, Cần duyệt and Hướng dẫn & SOP for normal customers without admin modules', () => {
    const { container } = render(<DashboardSidebarNav isVi={true} isAdmin={false} />);
    const primaryNav = screen.getByRole('navigation', { name: 'Nền Tảng AI' });
    expect(within(primaryNav).getAllByRole('link').length).toBe(9);
    expect(screen.getByText('Xưởng Video & Kèo ZAi')).toBeDefined();
    expect(screen.getByText('Trung tâm Phân phối')).toBeDefined();
    expect(screen.getByText('Cần duyệt')).toBeDefined();
    expect(screen.getByText('Kết quả')).toBeDefined();
    expect(screen.getByText('Kết nối')).toBeDefined();
    expect(screen.getByText('Hướng dẫn & SOP')).toBeDefined();
    expect(container.querySelector('a[href="/dashboard/engines"]')).toBeNull();
    expect(container.querySelector('a[href="/dashboard/system-health"]')).toBeNull();
  });

  it('falls back to bilingual labels when next-intl returns namespace-prefixed missing keys', () => {
    mockUseTranslations.mockReturnValueOnce((key: string) => `dashboard.${key}`);
    render(<DashboardSidebarNav isVi={true} isAdmin={false} />);
    expect(screen.getByText('Xưởng Video & Kèo ZAi')).toBeDefined();
    expect(screen.getByText('Hướng dẫn & SOP')).toBeDefined();
    expect(screen.queryByText(/dashboard\.opcNav\./)).toBeNull();
  });
});
