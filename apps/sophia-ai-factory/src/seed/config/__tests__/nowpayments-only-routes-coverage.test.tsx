import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import PricingRoute from '@/app/[locale]/pricing/page';
import { PayoutSettingsTab } from '@/app/components/affiliate/dashboard/payout-settings-tab';
import { AffiliatePayoutDrawer } from '@/components/affiliates/portal/affiliate-payout-drawer';
import { PricingPageView } from '@/components/stitch/screens/pricing/view/pricing-page-view';
import { M08ScreenSwitch } from '@/components/stitch/v2/m08/m08-screen-switch';

vi.mock('next-intl', () => ({
  useLocale: () => 'en',
  useTranslations: () => (key: string) => key,
}));

vi.mock('next-themes', () => ({
  useTheme: () => ({ resolvedTheme: 'dark', setTheme: vi.fn() }),
}));

vi.mock('@/navigation', () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
  usePathname: () => '/pricing',
  Link: ({ children, href, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) => (
    <a href={href} {...props}>{children}</a>
  ),
}));

vi.mock('@/components/stitch/layouts', () => ({
  MarketingNav: () => <nav data-testid="mkt-nav" />,
  MarketingFooter: () => <footer data-testid="mkt-footer" />,
}));

vi.mock('@/components/stitch/screens/pricing/view/pricing-roi-calculator', () => ({
  PricingRoiCalculator: () => <div data-testid="roi-calc" />,
}));

vi.mock('@/components/stitch/screens/pricing/view/paid-pilot-banner', () => ({
  PaidPilotBanner: () => <div data-testid="paid-pilot-banner" />,
}));

vi.mock('@/forest/components/aeo', () => ({
  DualReadPageSection: () => <section data-testid="dual-read-aeo" />,
}));

vi.mock('@/components/stitch/screens/pricing/view/pricing-card', () => ({
  PricingCard: () => <div data-testid="pricing-card" />,
}));

vi.mock('@/components/stitch/screens/pricing/view/pricing-hero', () => ({
  PricingHero: () => <div data-testid="pricing-hero" />,
}));

vi.mock('@/components/stitch/screens/pricing/view/pricing-faq', () => ({
  PricingFaq: () => <div data-testid="pricing-faq" />,
}));

describe('NOWPayments-only standby routes coverage', () => {
  it('PricingRoute passes vnRailsEnabled flag into M08ScreenSwitch', async () => {
    const el = await PricingRoute({ params: Promise.resolve({ locale: 'en' }) });
    expect(el).toBeTruthy();
    expect((el as React.ReactElement<{ vnRailsEnabled?: boolean }>).props.vnRailsEnabled).toBe(false);
  });

  it('M08ScreenSwitch renders NOWPayments USDT only by default and hides PaidPilotBanner', () => {
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: vi.fn().mockImplementation(() => ({
        matches: false,
        media: '',
        onchange: null,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    });

    const { rerender } = render(<M08ScreenSwitch locale="en" />);
    expect(screen.queryByTestId('paid-pilot-banner')).toBeNull();
    expect(screen.getAllByText(/NOWPayments/i).length).toBeGreaterThan(0);

    rerender(<M08ScreenSwitch locale="en" vnRailsEnabled={true} />);
    expect(screen.getByTestId('paid-pilot-banner')).toBeDefined();
  });

  it('PricingPageView hides PaidPilotBanner by default and shows it only when vnRailsEnabled is true', () => {
    const { rerender } = render(<PricingPageView />);
    expect(screen.queryByTestId('paid-pilot-banner')).toBeNull();

    rerender(<PricingPageView vnRailsEnabled={true} />);
    expect(screen.getByTestId('paid-pilot-banner')).toBeDefined();
  });

  it('PayoutSettingsTab renders NOWPayments USDT settlement copy in both EN and VI', () => {
    const baseProps = {
      payoutAddress: 'T123',
      setPayoutAddress: vi.fn(),
      payoutLoading: false,
      payoutSuccess: null,
      payoutError: null,
      onSavePayout: vi.fn(),
    };

    const { rerender } = render(<PayoutSettingsTab {...baseProps} isVi={false} />);
    expect(screen.getByText(/settle automatically via USDT \(NOWPayments\)/i)).toBeDefined();

    rerender(<PayoutSettingsTab {...baseProps} isVi={true} />);
    expect(screen.getByText(/đối soát tự động qua USDT \(NOWPayments\)/i)).toBeDefined();
  });

  it('AffiliatePayoutDrawer defaults to USDT rail when opened', () => {
    render(
      <AffiliatePayoutDrawer
        partnerId="partner_1"
        availableCents={10000}
        isOpen={true}
        onClose={vi.fn()}
        onSuccess={vi.fn()}
      />,
    );
    expect(screen.getByText(/USDT \(TRC20 \/ NOWPayments\)/i)).toBeDefined();
  });
});
