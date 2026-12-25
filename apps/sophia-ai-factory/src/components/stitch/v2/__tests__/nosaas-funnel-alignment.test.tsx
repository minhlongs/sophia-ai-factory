// @vitest-environment jsdom
import React from 'react';
import { describe, expect, it, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { MarketingNav } from '@/components/stitch/layouts/marketing-nav';
import FeaturesPage from '@/components/stitch/screens/features/features-page';

vi.mock('next-intl', () => ({
  useLocale: () => 'en',
  useTranslations: () => (key: string) => key,
}));

vi.mock('@/navigation', () => ({
  Link: ({
    href,
    children,
    className,
    onClick,
  }: {
    href: string;
    children: React.ReactNode;
    className?: string;
    onClick?: () => void;
  }) => (
    <a href={href} className={className} onClick={onClick}>
      {children}
    </a>
  ),
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
  usePathname: () => '/',
}));

vi.mock('@/components/stitch/layouts/marketing-footer', () => ({
  MarketingFooter: () => <footer data-testid="mock-footer" />,
}));

describe('NO-SaaS Public Web Funnel Alignment', () => {
  afterEach(() => {
    cleanup();
  });

  it('routes MarketingNav desktop & mobile primary CTA to /guide in default NO-SaaS mode and keeps /login', () => {
    const { container } = render(<MarketingNav />);
    const links = Array.from(container.querySelectorAll('a'));
    const hrefs = links.map((a) => a.getAttribute('href'));

    expect(hrefs).toContain('/login');
    expect(hrefs).toContain('/guide');
    expect(hrefs).not.toContain('/register');
    expect(screen.getByText('BYOC Quickstart')).toBeDefined();

    // Open mobile drawer and verify mobile CTA also routes to /guide
    fireEvent.click(screen.getByLabelText('Toggle mobile menu'));
    const openHrefs = Array.from(container.querySelectorAll('a')).map((a) =>
      a.getAttribute('href'),
    );
    expect(openHrefs).not.toContain('/register');
  });

  it('allows MarketingNav to opt out of NO-SaaS mode when explicitly configured', () => {
    const { container } = render(<MarketingNav noSaasMode={false} />);
    const hrefs = Array.from(container.querySelectorAll('a')).map((a) =>
      a.getAttribute('href'),
    );
    expect(hrefs).toContain('/register');
  });

  it('routes FeaturesPage bottom CTA to /guide with zero /register links in default NO-SaaS mode', () => {
    const { container } = render(<FeaturesPage />);
    const hrefs = Array.from(container.querySelectorAll('a')).map((a) =>
      a.getAttribute('href'),
    );
    expect(hrefs).toContain('/guide');
    expect(hrefs).not.toContain('/register');
    expect(screen.getByText('Open BYOC Quickstart ($0)')).toBeDefined();
  });
});
