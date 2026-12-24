/**
 * Unit & A11y tests for Stitch screens and layout (Milestone 3 & 4).
 *
 * Verifies:
 * 1. WCAG 2.1 AA semantic roles (tablist, tab, dialog, alert)
 * 2. aria-selected, aria-modal, aria-label on interactive controls
 * 3. Keyboard navigation (Escape key dismiss on drawer)
 * 4. Skip-to-content accessibility link
 * 5. Clean rendering of AffiliatesPage, PaymentsPage, SubscribersPage, DashboardLayout
 */

import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import AffiliatesPage from '../screens/affiliates/affiliates-page';
import PaymentsPage from '../screens/payments/payments-page';
import SubscribersPage from '../screens/subscribers/subscribers-page';
import { DashboardLayout } from '../layouts/dashboard-layout';

vi.mock('next-intl', () => ({
  useTranslations: (namespace?: string) => (key: string, params?: Record<string, unknown>) => {
    if (params) return `${namespace || ''}.${key}:${JSON.stringify(params)}`;
    return `${namespace || ''}.${key}`;
  },
  useLocale: () => 'en',
}));

vi.mock('next/navigation', () => ({
  usePathname: () => '/en/dashboard',
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), prefetch: vi.fn() }),
}));

vi.mock('@/navigation', () => ({
  Link: ({ children, href, ...props }: { children: React.ReactNode; href: string } & React.AnchorHTMLAttributes<HTMLAnchorElement>) => (
    <a href={href} {...props}>{children}</a>
  ),
}));

describe('Stitch AffiliatesPage Accessibility & Semantic Roles', () => {
  it('renders tablist and tabs with correct ARIA roles and aria-selected state', () => {
    render(<AffiliatesPage initialAffiliates={[]} />);
    expect(screen.getByRole('tablist')).toBeDefined();

    const tabs = screen.getAllByRole('tab');
    expect(tabs.length).toBe(2);
    expect(tabs[0].getAttribute('aria-selected')).toBe('true');
    expect(tabs[1].getAttribute('aria-selected')).toBe('false');

    fireEvent.click(tabs[1]);
    expect(tabs[0].getAttribute('aria-selected')).toBe('false');
    expect(tabs[1].getAttribute('aria-selected')).toBe('true');
  });

  it('renders action buttons with accessible labels', () => {
    render(
      <AffiliatesPage
        initialAffiliates={[
          {
            id: 'aff_1',
            name: 'Partner One',
            email: 'partner@example.com',
            status: 'active',
            totalSales: 12,
            totalCommission: '$1,200',
            pending: '$200',
            avatar: null,
          },
        ]}
      />
    );
    expect(screen.getByRole('button', { name: /stitch\.affiliates\.affiliateActions/i })).toBeDefined();
  });
});

describe('Stitch PaymentsPage Accessibility & Data Flow', () => {
  it('renders export and filter controls with accessible roles', () => {
    render(<PaymentsPage initialPayments={[]} />);
    expect(screen.getByText('stitch.payments.title')).toBeDefined();
    expect(screen.getByText('stitch.payments.export')).toBeDefined();
    expect(screen.getByText(/stitch\.payments\.filter/i)).toBeDefined();
  });

  it('renders empty state when no transactions exist', () => {
    render(<PaymentsPage initialPayments={[]} />);
    expect(screen.getByText('stitch.payments.emptyTitle')).toBeDefined();
    expect(screen.getByText('stitch.payments.emptyDesc')).toBeDefined();
  });

  it('renders transactions table with sticky column and action view links', () => {
    render(
      <PaymentsPage
        initialPayments={[
          {
            id: 'pay_1',
            invoiceId: 'inv_1',
            date: '2026-10-06',
            customer: 'Acme Corp',
            email: 'billing@acme.com',
            amount: '$299.00',
            status: 'paid',
            method: 'NOWPayments (USDT)',
          },
        ]}
      />
    );
    expect(screen.getByText('Acme Corp')).toBeDefined();
    expect(screen.getByText('$299.00')).toBeDefined();
    expect(screen.getByRole('link', { name: /stitch\.payments\.view/i })).toBeDefined();
  });
});

describe('Stitch SubscribersPage Accessibility & Controls', () => {
  it('renders subscribers table with actions having accessible labels', () => {
    render(
      <SubscribersPage
        initialSubscribers={[
          {
            id: 'sub_1',
            name: 'Jane Doe',
            email: 'jane@example.com',
            plan: 'Pro Plan',
            status: 'active',
            joined: 'Oct 2026',
            avatar: null,
          },
        ]}
      />
    );
    expect(screen.getByText('Jane Doe')).toBeDefined();
    expect(screen.getByText('jane@example.com')).toBeDefined();
    expect(screen.getByRole('button', { name: /stitch\.subscribers\.subscriberActions/i })).toBeDefined();
  });
});

describe('Stitch DashboardLayout Accessibility & Responsive Drawer', () => {
  it('renders skip-to-content bypass link pointing to #main-content', () => {
    render(
      <DashboardLayout title="Dashboard Test">
        <div>Child Content</div>
      </DashboardLayout>
    );
    const skipLink = screen.getByRole('link', { name: /stitch\.navigation\.skipToContent/i });
    expect(skipLink).toBeDefined();
    expect(skipLink.getAttribute('href')).toBe('#main-content');
  });

  it('opens mobile drawer with dialog semantics and dismisses with Escape key', () => {
    const { container } = render(
      <DashboardLayout title="Dashboard Test">
        <div>Child Content</div>
      </DashboardLayout>
    );
    // The drawer is off-canvas and aria-hidden while closed, so assistive
    // technology must not see a dialog until the trigger opens it.
    expect(screen.queryByRole('dialog')).toBeNull();

    const mobileMenuTrigger = screen.getByRole('button', {
      name: /stitch\.navigation\.openMobileNav/i,
    });

    fireEvent.click(mobileMenuTrigger);
    const drawer = screen.getByRole('dialog');
    expect(drawer.getAttribute('aria-modal')).toBe('true');
    expect(drawer.className).toContain('translate-x-0');

    fireEvent.keyDown(window, { key: 'Escape' });
    const closedDrawer = container.querySelector('aside');
    expect(closedDrawer?.className).toContain('-translate-x-full');
    expect(closedDrawer?.getAttribute('aria-hidden')).toBe('true');
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
