import React from 'react';
import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import ContactPage, { generateMetadata } from '../page';
import { getDefaultPublicOrigin } from '@/seed/domain';

describe('/[locale]/contact page & metadata', () => {
  it('renders Vietnamese DS-MKT-01 contact page with main#main-content, mailto, and Telegram links', async () => {
    const element = await ContactPage({ params: Promise.resolve({ locale: 'vi' }) });
    const { container, unmount } = render(element);

    const main = container.querySelector('main#main-content');
    expect(main).not.toBeNull();

    const h1 = container.querySelector('h1');
    expect(h1?.textContent).toContain('Liên Hệ Sophia AI Factory');
    expect(h1?.className).toContain('leading-[1.4]');

    const mailtoLink = container.querySelector('a[href="mailto:support@mekongmind.com"]');
    expect(mailtoLink).not.toBeNull();
    expect(mailtoLink?.className).toContain('min-h-[44px]');

    const telegramLink = container.querySelector('a[href="https://t.me/Sophia_Bbot"]');
    expect(telegramLink).not.toBeNull();
    expect(telegramLink?.textContent).toContain('@Sophia_Bbot');

    const navLinks = Array.from(container.querySelectorAll('header nav a'));
    expect(navLinks.length).toBeGreaterThanOrEqual(2);
    for (const link of navLinks) {
      expect(link.className).toContain('min-h-[44px]');
    }
    unmount();
  });

  it('renders English DS-MKT-01 contact page with main#main-content and clickable support channels', async () => {
    const element = await ContactPage({ params: Promise.resolve({ locale: 'en' }) });
    const { container, unmount } = render(element);

    expect(container.querySelector('main#main-content')).not.toBeNull();
    const h1 = container.querySelector('h1');
    expect(h1?.textContent).toContain('Contact Sophia AI Factory');
    expect(h1?.className).toContain('leading-tight');
    expect(container.querySelector('a[href="mailto:support@mekongmind.com"]')).not.toBeNull();
    expect(container.querySelector('a[href="https://t.me/Sophia_Bbot"]')).not.toBeNull();
    unmount();
  });

  it('generates canonical, hreflang, OpenGraph, and Twitter metadata for vi and en', async () => {
    const origin = getDefaultPublicOrigin();

    const viMeta = await generateMetadata({ params: Promise.resolve({ locale: 'vi' }) });
    expect(viMeta.alternates?.canonical).toBe(`${origin}/vi/contact`);
    expect(viMeta.alternates?.languages).toEqual({
      vi: `${origin}/vi/contact`,
      en: `${origin}/en/contact`,
      'x-default': `${origin}/vi/contact`,
    });
    expect(viMeta.openGraph?.url).toBe(`${origin}/vi/contact`);
    expect(viMeta.openGraph?.locale).toBe('vi_VN');
    expect(viMeta.twitter?.title).toBe(viMeta.title);

    const enMeta = await generateMetadata({ params: Promise.resolve({ locale: 'en' }) });
    expect(enMeta.alternates?.canonical).toBe(`${origin}/en/contact`);
    expect(enMeta.openGraph?.url).toBe(`${origin}/en/contact`);
    expect(enMeta.openGraph?.locale).toBe('en_US');
    expect(enMeta.twitter?.description).toBe(enMeta.description);
  });
});
