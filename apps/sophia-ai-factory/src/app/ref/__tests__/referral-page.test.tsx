// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import ReferralPage, { generateMetadata } from '../[code]/page';

vi.mock('@/navigation', () => ({
  Link: ({ children, href, className }: { children: React.ReactNode; href: string; className?: string }) => (
    <a href={href} className={className}>{children}</a>
  ),
}));

vi.mock('next/navigation', () => ({
  redirect: vi.fn((url: string) => {
    throw new Error(`REDIRECT:${url}`);
  }),
}));

vi.mock('next/headers', () => ({
  cookies: vi.fn(async () => ({
    get: vi.fn(() => undefined),
    set: vi.fn(),
  })),
}));

vi.mock('next-intl/server', () => ({
  getTranslations: vi.fn(async (namespace: string) => {
    const map: Record<string, Record<string, string>> = {
      'landing.ref': {
        brand: 'Sophia AI Factory',
        subtitle: 'Affiliate video automation',
        cta: 'Get Started Free',
        footer: 'Powered by Sophia',
      },
      'landing.features.items': {
        'ai_engine.title': 'AI Engine',
        'ai_engine.description': 'Core AI infrastructure.',
        'video_factory.title': 'Video Factory',
        'video_factory.description': 'Produce videos at scale.',
        'api.title': 'API & Integrations',
        'api.description': 'Connect Sophia to your stack.',
      },
    };
    return (key: string) => map[namespace]?.[key] ?? key;
  }),
}));

vi.mock('@/seed/db/client', () => ({
  getD1Raw: vi.fn(async () => ({
    prepare: vi.fn(() => ({
      bind: vi.fn(() => ({
        first: vi.fn(async () => ({
          id: 'link-1',
          tenant_id: 'tenant-1',
          offer_id: 'offer-1',
          user_id: 'user-1',
        })),
        run: vi.fn(async () => ({ success: true })),
      })),
    })),
  })),
}));

describe('ReferralPage (/ref/[code])', () => {
  afterEach(() => {
    cleanup();
  });

  it('generates OpenGraph and Twitter metadata for /ref/[code]', async () => {
    const meta = await generateMetadata({ params: Promise.resolve({ code: 'PARTNER88' }) });
    expect(meta.title).toBe('Sophia AI Factory');
    expect(meta.openGraph?.url).toContain('/ref/PARTNER88');
  });

  it('resolves translations and renders ReferralLandingView with encoded ref CTA', async () => {
    const element = await ReferralPage({ params: Promise.resolve({ code: 'PARTNER88' }) });
    render(element);

    const cta = screen.getByRole('link', { name: 'Get Started Free' });
    expect(cta.getAttribute('href')).toBe('/register?ref=PARTNER88');
    expect(screen.getByRole('heading', { level: 2, name: 'AI Engine' })).toBeDefined();
    expect(screen.getByRole('heading', { level: 2, name: 'Video Factory' })).toBeDefined();
    expect(screen.getByRole('heading', { level: 2, name: 'API & Integrations' })).toBeDefined();
  });
});
