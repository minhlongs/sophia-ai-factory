import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';

vi.mock('next-intl', () => ({
  useLocale: () => 'en',
  useTranslations: () => (key: string) => key,
}));

vi.mock('@/navigation', () => ({
  Link: ({ children, href }: { children: React.ReactNode; href: string }) => (
    <a href={href}>{children}</a>
  ),
}));

import { U06GoldenDeskDark } from '../u06-golden-desk-dark';
import { U06GoldenDeskLight } from '../u06-golden-desk-light';
import { U06GoldenMobDark } from '../u06-golden-mob-dark';
import { U06GoldenMobLight } from '../u06-golden-mob-light';
import { buildU06Content } from '../u06-contract';
import { buildU28Content } from '../../u28/u28-contract';
import { buildU30Content } from '../../u30/u30-contract';

afterEach(() => cleanup());

const BANNED_PAYMENT_COPY = /PayOS|VietQR|NAPAS|Polar\.sh|PayPal/i;
const LEGACY_NAV_LABELS = /Prompt Studio|Neural Orchestration|\bCompute\b/i;

function collectStringValues(value: unknown): string[] {
  if (typeof value === 'string') return [value];
  if (Array.isArray(value)) return value.flatMap(collectStringValues);
  if (value && typeof value === 'object') {
    return Object.values(value).flatMap(collectStringValues);
  }
  return [];
}

function renderVariant(locale: 'en' | 'vi') {
  const content = buildU06Content(locale);
  return render(
    <U06GoldenDeskDark
      content={content}
      loadFailed={false}
      readiness={null}
      user={null}
      isAuthenticated={true}
    />,
  );
}

describe('U06 navigation regression — Video Studio entry points & policy hygiene', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('u06-contract.buildU06Content', () => {
    for (const locale of ['en', 'vi'] as const) {
      it(`routes primary CTA and all Studio nav items to /video-studio (${locale})`, () => {
        const content = buildU06Content(locale);
        expect(content.primaryCtaHref).toBe('/video-studio');
        expect(content.deskDarkNav.find((i) => i.id === 'video-studio')?.href).toBe('/video-studio');
        expect(content.deskLightNav.find((i) => i.id === 'studio')?.href).toBe('/video-studio');
        expect(content.mobDarkNav.find((i) => i.id === 'studio')?.href).toBe('/video-studio');
        expect(content.mobLightNav.find((i) => i.id === 'studio')?.href).toBe('/video-studio');

        const allNavHrefs = [
          ...content.deskDarkNav,
          ...content.deskLightNav,
          ...content.mobDarkNav,
          ...content.mobLightNav,
        ].map((i) => i.href);
        expect(allNavHrefs).not.toContain('/dashboard/first-value');
        expect(allNavHrefs).not.toContain('/dashboard/niche-studio');
        expect(allNavHrefs).not.toContain('/checkout');

        const copyValues = collectStringValues(content).join(' ');
        expect(copyValues).not.toMatch(BANNED_PAYMENT_COPY);
        expect(content.payOsDesc).toContain('FAL_KEY');
        expect(content.nowPaymentsDesc).toContain('Apache-2.0 BYOC');
        expect(content.nowPaymentsDesc).not.toContain('NOWPayments');
      });
    }
  });

  describe('U06GoldenDeskDark', () => {
    it('links Video Studio nav item to /video-studio (en)', () => {
      renderVariant('en');
      expect(screen.getByRole('link', { name: /^Video Studio$/i }).getAttribute('href')).toBe(
        '/video-studio',
      );
    });

    it('links Video Studio nav item to /video-studio (vi)', () => {
      renderVariant('vi');
      expect(screen.getByRole('link', { name: /^Video Studio$/i }).getAttribute('href')).toBe(
        '/video-studio',
      );
    });

    it('links studio card CTA to /video-studio (en)', () => {
      renderVariant('en');
      expect(
        screen.getByRole('link', { name: /^Open Video Studio$/i }).getAttribute('href'),
      ).toBe('/video-studio');
    });

    it('links studio card CTA to /video-studio (vi)', () => {
      renderVariant('vi');
      expect(
        screen.getByRole('link', { name: /^Mở Video Studio$/i }).getAttribute('href'),
      ).toBe('/video-studio');
    });
  });

  describe('All 4 U06 Golden variants', () => {
    const variants = [
      { name: 'U06GoldenDeskDark', Component: U06GoldenDeskDark },
      { name: 'U06GoldenDeskLight', Component: U06GoldenDeskLight },
      { name: 'U06GoldenMobDark', Component: U06GoldenMobDark },
      { name: 'U06GoldenMobLight', Component: U06GoldenMobLight },
    ] as const;

    for (const { name, Component } of variants) {
      for (const locale of ['en', 'vi'] as const) {
        it(`${name} (${locale}) routes Studio links to /video-studio with zero legacy or PayOS copy`, () => {
          const content = buildU06Content(locale);
          const { container } = render(
            <Component
              content={content}
              loadFailed={false}
              readiness={null}
              user={null}
              isAuthenticated={true}
            />,
          );

          const studioLinks = screen.getAllByRole('link', { name: /Video Studio/i });
          expect(studioLinks.length).toBeGreaterThan(0);
          for (const link of studioLinks) {
            expect(link.getAttribute('href')).toBe('/video-studio');
          }

          const allHrefs = Array.from(container.querySelectorAll('a')).map((a) =>
            a.getAttribute('href'),
          );
          expect(allHrefs).not.toContain('/dashboard/first-value');
          expect(allHrefs).not.toContain('/dashboard/niche-studio');
          expect(container.textContent ?? '').not.toMatch(BANNED_PAYMENT_COPY);
        });
      }
    }
  });

  describe('U28 & U30 unified Affiliate Video navigation alignment', () => {
    const u30Snapshot = {
      userName: 'Founder',
      userEmail: 'founder@sophia.test',
      workspaceId: 'ws-001',
      currentTier: 'PREMIUM',
      configuredProviders: ['fal-ai'],
      telegramPaired: true,
      lastSyncedEpochMs: Date.UTC(2026, 11, 22, 12, 0, 0),
    };

    for (const locale of ['en', 'vi'] as const) {
      it(`aligns U28 sidebar & mobile navigation cleanly (${locale})`, () => {
        const content = buildU28Content(locale);
        expect(collectStringValues(content).join(' ')).not.toMatch(BANNED_PAYMENT_COPY);

        const navGroups = [
          content.deskDarkNav,
          content.deskLightNav,
          content.deskLightTopNav,
          content.mobDarkNav,
          content.mobLightNav,
        ];

        for (const group of navGroups) {
          expect(group.some((item) => item.href === '/video-studio' && item.label === 'Video Studio')).toBe(true);
          expect(group.some((item) => item.active && item.href === '/dashboard/monetization')).toBe(true);
          for (const item of group) {
            expect(item.href).not.toBe('/checkout');
            expect(item.href).not.toBe('/dashboard/first-value');
            expect(item.href).not.toBe('/dashboard/niche-studio');
            expect(item.label).not.toMatch(LEGACY_NAV_LABELS);
            expect(item.label).not.toMatch(BANNED_PAYMENT_COPY);
          }
        }
      });

      it(`aligns U30 sidebar & mobile navigation cleanly (${locale})`, () => {
        const content = buildU30Content(locale, u30Snapshot);
        expect(collectStringValues(content).join(' ')).not.toMatch(BANNED_PAYMENT_COPY);

        const navGroups = [
          content.deskDarkNav,
          content.deskLightNav,
          content.deskLightTopNav,
          content.mobDarkNav,
          content.mobLightNav,
        ];

        for (const group of navGroups) {
          expect(group.some((item) => item.href === '/video-studio' && item.label === 'Video Studio')).toBe(true);
          for (const item of group) {
            expect(item.href).not.toBe('/checkout');
            expect(item.href).not.toBe('/dashboard/first-value');
            expect(item.href).not.toBe('/dashboard/niche-studio');
            expect(item.label).not.toMatch(LEGACY_NAV_LABELS);
            expect(item.label).not.toMatch(BANNED_PAYMENT_COPY);
          }
        }

        expect(content.deskDarkNav.some((i) => i.active && i.href === '/dashboard/settings')).toBe(true);
        expect(content.deskLightNav.some((i) => i.active && i.href === '/dashboard/settings')).toBe(true);
        expect(content.mobDarkNav.some((i) => i.active && i.href === '/dashboard/settings')).toBe(true);
        expect(content.mobLightNav.some((i) => i.active && i.href === '/dashboard/settings')).toBe(true);
      });
    }
  });
});
