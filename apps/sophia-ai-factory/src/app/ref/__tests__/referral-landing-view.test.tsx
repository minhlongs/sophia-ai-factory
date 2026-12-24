// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import { ReferralLandingView } from '../[code]/referral-landing-view';

vi.mock('@/navigation', () => ({
  Link: ({ children, href, className }: { children: React.ReactNode; href: string; className?: string }) => (
    <a href={href} className={className}>{children}</a>
  ),
}));

describe('ReferralLandingView', () => {
  afterEach(() => {
    cleanup();
  });

  const features = [
    { id: 'ai_engine' as const, title: 'AI Engine', description: 'Core AI infrastructure.' },
    { id: 'video_factory' as const, title: 'Video Factory', description: 'Produce videos at scale.' },
    { id: 'api' as const, title: 'API & Integrations', description: 'Connect Sophia to your stack.' },
  ];

  it('links CTA to /register?ref=<code> with URL encoding and renders main-content landmark', () => {
    render(
      <ReferralLandingView
        code="VIP PARTNER+1"
        brand="Sophia AI Factory"
        subtitle="Affiliate video automation"
        cta="Get Started Free"
        footer="Powered by Sophia"
        features={features}
      />,
    );

    const main = screen.getByRole('main');
    expect(main.getAttribute('id')).toBe('main-content');

    const ctaLink = screen.getByRole('link', { name: 'Get Started Free' });
    expect(ctaLink.getAttribute('href')).toBe('/register?ref=VIP%20PARTNER%2B1');
  });

  it('renders translated feature copy with valid h1 -> h2 heading hierarchy (no skipped h3)', () => {
    const { container } = render(
      <ReferralLandingView
        code="PARTNER7"
        brand="Sophia AI Factory"
        subtitle="Affiliate video automation"
        cta="Start Now"
        footer="Powered by Sophia"
        features={features}
      />,
    );

    expect(screen.getByRole('heading', { level: 1, name: 'Sophia AI Factory' })).toBeDefined();
    expect(screen.getByRole('heading', { level: 2, name: 'AI Engine' })).toBeDefined();
    expect(screen.getByRole('heading', { level: 2, name: 'Video Factory' })).toBeDefined();
    expect(screen.getByRole('heading', { level: 2, name: 'API & Integrations' })).toBeDefined();
    expect(container.querySelectorAll('h3').length).toBe(0);
    expect(container.textContent).not.toContain('landing.features.items.');
  });
});
