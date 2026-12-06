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
import { buildU06Content } from '../u06-contract';

afterEach(() => cleanup());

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

describe('U06 navigation regression — Video Studio entry points', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('u06-contract.buildU06Content', () => {
    it('routes video-studio nav item to /video-studio (en)', () => {
      const content = buildU06Content('en');
      const item = content.deskDarkNav.find((i) => i.id === 'video-studio');
      expect(item?.href).toBe('/video-studio');
    });

    it('routes video-studio nav item to /video-studio (vi)', () => {
      const content = buildU06Content('vi');
      const item = content.deskDarkNav.find((i) => i.id === 'video-studio');
      expect(item?.href).toBe('/video-studio');
    });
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
});
