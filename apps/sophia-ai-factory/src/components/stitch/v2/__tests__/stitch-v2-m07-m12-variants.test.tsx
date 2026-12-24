import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import viMessages from '../../../../../messages/vi.json';
import enMessages from '../../../../../messages/en.json';

import { buildM07Content, formatBlogDate } from '../m07/m07-contract';
import { M07GoldenDeskDark } from '../m07/m07-golden-desk-dark';
import { M07GoldenDeskLight } from '../m07/m07-golden-desk-light';
import { M07GoldenMobDark } from '../m07/m07-golden-mob-dark';
import { M07GoldenMobLight } from '../m07/m07-golden-mob-light';
import type { BlogPost } from '@/app/[locale]/blog/blog-posts-data';

import { buildM08Content } from '../m08/m08-contract';
import { M08GoldenDeskDark } from '../m08/m08-golden-desk-dark';
import { M08GoldenDeskLight } from '../m08/m08-golden-desk-light';
import { M08GoldenMobDark } from '../m08/m08-golden-mob-dark';
import { M08GoldenMobLight } from '../m08/m08-golden-mob-light';

import { buildM09Content } from '../m09/m09-contract';
import { M09GoldenDeskDark } from '../m09/m09-golden-desk-dark';
import { M09GoldenDeskLight } from '../m09/m09-golden-desk-light';
import { M09GoldenMobDark } from '../m09/m09-golden-mob-dark';
import { M09GoldenMobLight } from '../m09/m09-golden-mob-light';

import { buildM10Content } from '../m10/m10-contract';
import { M10GoldenDeskDark } from '../m10/m10-golden-desk-dark';
import { M10GoldenDeskLight } from '../m10/m10-golden-desk-light';
import { M10GoldenMobDark } from '../m10/m10-golden-mob-dark';
import { M10GoldenMobLight } from '../m10/m10-golden-mob-light';

import { buildM11Content } from '../m11/m11-contract';
import { M11GoldenDeskDark } from '../m11/m11-golden-desk-dark';
import { M11GoldenDeskLight } from '../m11/m11-golden-desk-light';
import { M11GoldenMobDark } from '../m11/m11-golden-mob-dark';
import { M11GoldenMobLight } from '../m11/m11-golden-mob-light';

import { buildM12Content, type M12LegalContractData } from '../m12/m12-contract';
import { M12GoldenDeskDark } from '../m12/m12-golden-desk-dark';
import { M12GoldenDeskLight } from '../m12/m12-golden-desk-light';
import { M12GoldenMobDark } from '../m12/m12-golden-mob-dark';
import { M12GoldenMobLight } from '../m12/m12-golden-mob-light';

function clickAllButtons(container: HTMLElement): void {
  const buttons = container.querySelectorAll('button');
  buttons.forEach((btn) => {
    fireEvent.click(btn);
  });
}

const SAMPLE_POSTS: BlogPost[] = [
  {
    slug: 'getting-started',
    href: '/guide#byok-keys',
    title: 'Getting Started with Sophia AI Factory',
    excerpt: 'Launch your first affiliate video campaign in 5 minutes.',
    date: '2026-04-15',
    readTime: '3 min',
  },
  {
    slug: 'telegram-bot-tips',
    href: '/guide#telegram',
    title: '5 Tips for Operating @Sophia_Bbot',
    excerpt: 'Trigger campaigns and monitor payouts straight from Telegram.',
    date: '2026-04-14',
    readTime: '4 min',
  },
  {
    slug: 'affiliate-payouts',
    href: '/affiliate',
    title: 'Automated USDT Affiliate Payouts Explained',
    excerpt: 'How NOWPayments settles creator commissions in USDT.',
    date: '2026-04-12',
    readTime: '5 min',
  },
];

describe('Stitch v2 M07 contract and golden variants', () => {
  it('formats valid and invalid blog dates and builds localized M07 content', () => {
    expect(formatBlogDate('2026-04-15', 'en')).toContain('2026');
    expect(formatBlogDate('2026-04-15', 'vi')).toContain('2026');
    expect(formatBlogDate('not-a-valid-date', 'en')).toBe('not-a-valid-date');

    const viContent = buildM07Content('vi');
    const enContent = buildM07Content('en');
    expect(viContent.heroTitleAccent).not.toBe(enContent.heroTitleAccent);
    expect(viContent.topics.length).toBeGreaterThan(0);
    expect(enContent.navLinks.length).toBeGreaterThan(0);
  });

  const variants = [
    { name: 'M07_DESK_DARK', Component: M07GoldenDeskDark },
    { name: 'M07_DESK_LIGHT', Component: M07GoldenDeskLight },
    { name: 'M07_MOB_DARK', Component: M07GoldenMobDark },
    { name: 'M07_MOB_LIGHT', Component: M07GoldenMobLight },
  ] as const;

  for (const { name, Component } of variants) {
    it(`renders ${name} with populated and empty posts in vi and en`, () => {
      for (const locale of ['vi', 'en'] as const) {
        const content = buildM07Content(locale);
        const onSwitchLocale = vi.fn();
        const onToggleTheme = vi.fn();

        const populated = render(
          <Component
            content={content}
            posts={SAMPLE_POSTS}
            onSwitchLocale={onSwitchLocale}
            onToggleTheme={onToggleTheme}
          />,
        );
        expect(populated.container.querySelector(`[data-stitch-variant="${name}"]`)).not.toBeNull();
        expect(populated.container.textContent).toContain('Getting Started with Sophia AI Factory');
        clickAllButtons(populated.container);
        expect(onSwitchLocale).toHaveBeenCalled();
        expect(onToggleTheme).toHaveBeenCalled();
        populated.unmount();

        const empty = render(
          <Component
            content={content}
            posts={[]}
            onSwitchLocale={onSwitchLocale}
            onToggleTheme={onToggleTheme}
          />,
        );
        expect(empty.container.querySelector(`[data-stitch-variant="${name}"]`)).not.toBeNull();
        empty.unmount();
      }
    });
  }
});

describe('Stitch v2 M08 contract and golden variants', () => {
  it('builds localized vi and en M08 pricing content', () => {
    const viContent = buildM08Content('vi');
    const enContent = buildM08Content('en');
    expect(viContent.heroTitleAccent).not.toBe(enContent.heroTitleAccent);
    expect(viContent.tiers.length).toBeGreaterThan(0);
    expect(enContent.matrixRows.length).toBeGreaterThan(0);
    expect(enContent.faqs.length).toBeGreaterThan(0);
  });

  it('aligns M08 display copy to De-AI v2.0 (Veo 3.1) and Wave-9/10/11 with zero banned claims', () => {
    const viSerialized = JSON.stringify(buildM08Content('vi'));
    const enSerialized = JSON.stringify(buildM08Content('en'));

    expect(viSerialized).toContain('Veo 3.1');
    expect(enSerialized).toContain('Veo 3.1');
    expect(viSerialized).toContain('5-Gate Viral');
    expect(enSerialized).toContain('5-Gate Viral');
    expect(viSerialized).toContain('Apache-2.0 BYOC');
    expect(enSerialized).toContain('Apache-2.0 BYOC');
    expect(viSerialized).not.toContain('NOWPayments');
    expect(enSerialized).not.toContain('NOWPayments');
    expect(viSerialized).not.toMatch(/D-ID|SOC 2|SG-01-VPC|\$0\.042|PayOS|VietQR|NAPAS|Polar|PayPal/);
    expect(enSerialized).not.toMatch(/D-ID|SOC 2|SG-01-VPC|\$0\.042|PayOS|VietQR|NAPAS|Polar|PayPal/);
  });

  const variants = [
    { name: 'M08_DESK_DARK', Component: M08GoldenDeskDark },
    { name: 'M08_DESK_LIGHT', Component: M08GoldenDeskLight },
    { name: 'M08_MOB_DARK', Component: M08GoldenMobDark },
    { name: 'M08_MOB_LIGHT', Component: M08GoldenMobLight },
  ] as const;

  for (const { name, Component } of variants) {
    it(`renders and interacts with ${name} across monthly/yearly billing and open/closed FAQ`, () => {
      const states = [
        { locale: 'vi' as const, billing: 'monthly' as const, openFaq: 0 },
        { locale: 'en' as const, billing: 'yearly' as const, openFaq: null },
      ];

      for (const { locale, billing, openFaq } of states) {
        const content = buildM08Content(locale);
        const onBillingChange = vi.fn();
        const onSelectTier = vi.fn();
        const onToggleFaq = vi.fn();
        const onSwitchLocale = vi.fn();
        const onToggleTheme = vi.fn();
        const selectedTier = content.tiers[0]?.id ?? 'PREMIUM';

        const { container, unmount } = render(
          <NextIntlClientProvider
            locale={locale}
            messages={locale === 'vi' ? viMessages : enMessages}
          >
            <Component
              content={content}
              billing={billing}
              onBillingChange={onBillingChange}
              selectedTier={selectedTier}
              onSelectTier={onSelectTier}
              openFaq={openFaq}
              onToggleFaq={onToggleFaq}
              onSwitchLocale={onSwitchLocale}
              onToggleTheme={onToggleTheme}
              roiCalculatorSlot={<div data-testid="m08-roi">ROI Calculator</div>}
              beforeFooterSlot={<div data-testid="m08-footer">Before Footer</div>}
            />
          </NextIntlClientProvider>,
        );

        expect(container.querySelector(`[data-stitch-variant="${name}"]`)).not.toBeNull();
        expect(container.textContent).toContain('ROI Calculator');
        clickAllButtons(container);
        expect(onBillingChange).toHaveBeenCalled();
        expect(onToggleFaq).toHaveBeenCalled();
        expect(onSwitchLocale).toHaveBeenCalled();
        expect(onToggleTheme).toHaveBeenCalled();
        unmount();
      }
    });
  }
});

describe('Stitch v2 M09 contract and golden variants', () => {
  it('builds localized vi and en M09 content with optional eyebrow override', () => {
    const viContent = buildM09Content('vi');
    const enContent = buildM09Content('en', 'CUSTOM GUIDE EYEBROW');
    expect(viContent.heroTitleAccent).not.toBe(enContent.heroTitleAccent);
    expect(enContent.eyebrowPrimary).toBe('CUSTOM GUIDE EYEBROW');
    expect(viContent.providerKeys.length).toBeGreaterThan(0);
    expect(enContent.telegramCommands.length).toBeGreaterThan(0);
  });

  const variants = [
    { name: 'M09_DESK_DARK', Component: M09GoldenDeskDark },
    { name: 'M09_DESK_LIGHT', Component: M09GoldenDeskLight },
    { name: 'M09_MOB_DARK', Component: M09GoldenMobDark },
    { name: 'M09_MOB_LIGHT', Component: M09GoldenMobLight },
  ] as const;

  for (const { name, Component } of variants) {
    it(`renders and interacts with ${name} in vi and en`, () => {
      for (const locale of ['vi', 'en'] as const) {
        const content = buildM09Content(locale);
        const onSwitchLocale = vi.fn();
        const onToggleTheme = vi.fn();
        const { container, unmount } = render(
          <Component
            content={content}
            interactiveGuideSlot={<div data-testid="m09-guide">Interactive Guide</div>}
            aeoSlot={<div data-testid="m09-aeo">AEO Slot</div>}
            onSwitchLocale={onSwitchLocale}
            onToggleTheme={onToggleTheme}
          />,
        );
        expect(container.querySelector(`[data-stitch-variant="${name}"]`)).not.toBeNull();
        expect(container.textContent).toContain('Interactive Guide');
        expect(container.textContent).toContain('AEO Slot');
        clickAllButtons(container);
        expect(onSwitchLocale).toHaveBeenCalled();
        expect(onToggleTheme).toHaveBeenCalled();
        unmount();
      }
    });
  }
});

describe('Stitch v2 M10 contract and golden variants', () => {
  it('builds localized vi and en M10 security/privacy content', () => {
    const viContent = buildM10Content('vi');
    const enContent = buildM10Content('en');
    expect(viContent.heroTitle).not.toBe(enContent.heroTitle);
    expect(viContent.subProcessors.length).toBeGreaterThan(0);
    expect(enContent.safeguards.length).toBeGreaterThan(0);
  });

  const variants = [
    { name: 'M10_DESK_DARK', Component: M10GoldenDeskDark },
    { name: 'M10_DESK_LIGHT', Component: M10GoldenDeskLight },
    { name: 'M10_MOB_DARK', Component: M10GoldenMobDark },
    { name: 'M10_MOB_LIGHT', Component: M10GoldenMobLight },
  ] as const;

  for (const { name, Component } of variants) {
    it(`renders and interacts with ${name} in vi and en`, () => {
      for (const locale of ['vi', 'en'] as const) {
        const content = buildM10Content(locale);
        const onSwitchLocale = vi.fn();
        const onToggleTheme = vi.fn();
        const { container, unmount } = render(
          <Component
            content={content}
            onSwitchLocale={onSwitchLocale}
            onToggleTheme={onToggleTheme}
          />,
        );
        expect(container.querySelector(`[data-stitch-variant="${name}"]`)).not.toBeNull();
        expect(container.textContent).toContain(content.heroTitle);
        clickAllButtons(container);
        expect(onSwitchLocale).toHaveBeenCalled();
        expect(onToggleTheme).toHaveBeenCalled();
        unmount();
      }
    });
  }
});

describe('Stitch v2 M11 contract and golden variants', () => {
  it('builds localized vi and en M11 partner/data-room content', () => {
    const viContent = buildM11Content('vi');
    const enContent = buildM11Content('en');
    expect(viContent.heroTitle).not.toBe(enContent.heroTitle);
    expect(viContent.pillars.length).toBeGreaterThan(0);
    expect(enContent.faqs.length).toBeGreaterThan(0);
  });

  const variants = [
    { name: 'M11_DESK_DARK', Component: M11GoldenDeskDark },
    { name: 'M11_DESK_LIGHT', Component: M11GoldenDeskLight },
    { name: 'M11_MOB_DARK', Component: M11GoldenMobDark },
    { name: 'M11_MOB_LIGHT', Component: M11GoldenMobLight },
  ] as const;

  for (const { name, Component } of variants) {
    it(`renders and interacts with ${name} with open and closed FAQ states`, () => {
      const states = [
        { locale: 'vi' as const, openFaq: 0 },
        { locale: 'en' as const, openFaq: null },
      ];
      for (const { locale, openFaq } of states) {
        const content = buildM11Content(locale);
        const onToggleFaq = vi.fn();
        const onSwitchLocale = vi.fn();
        const onToggleTheme = vi.fn();
        const { container, unmount } = render(
          <Component
            content={content}
            openFaq={openFaq}
            onToggleFaq={onToggleFaq}
            onSwitchLocale={onSwitchLocale}
            onToggleTheme={onToggleTheme}
            dataRoomSlot={<div data-testid="m11-dataroom">Data Room Slot</div>}
          />,
        );
        expect(container.querySelector(`[data-stitch-variant="${name}"]`)).not.toBeNull();
        expect(container.textContent).toContain('Data Room Slot');
        clickAllButtons(container);
        expect(onToggleFaq).toHaveBeenCalled();
        expect(onSwitchLocale).toHaveBeenCalled();
        expect(onToggleTheme).toHaveBeenCalled();
        unmount();
      }
    });
  }
});

const SAMPLE_M12_DATA: M12LegalContractData = {
  priceVnd: '2,990,000 VND',
  durationDays: 30,
  includedMcu: 300,
  guaranteedVideos: 30,
  supportEmail: 'legal@sophia.example',
  termsVersion: '2026-12-01',
  standardSubscriptionWindowDays: 7,
  masterWindowDays: 14,
  optionAScopeCopy: 'Option A Pilot Scope (30 short-form affiliate videos)',
  optionARefundCopy: 'Full refund within 14 days if deliverables are missed',
};

describe('Stitch v2 M12 contract and golden variants', () => {
  it('builds localized vi and en M12 legal terms content', () => {
    const viContent = buildM12Content('vi', SAMPLE_M12_DATA);
    const enContent = buildM12Content('en', SAMPLE_M12_DATA);
    expect(viContent.heroTitle).not.toBe(enContent.heroTitle);
    expect(viContent.commitments.length).toBeGreaterThan(0);
    expect(enContent.clauses.length).toBeGreaterThan(0);
    expect(enContent.supportEmail).toBe('legal@sophia.example');
  });

  const variants = [
    { name: 'M12_DESK_DARK', Component: M12GoldenDeskDark },
    { name: 'M12_DESK_LIGHT', Component: M12GoldenDeskLight },
    { name: 'M12_MOB_DARK', Component: M12GoldenMobDark },
    { name: 'M12_MOB_LIGHT', Component: M12GoldenMobLight },
  ] as const;

  for (const { name, Component } of variants) {
    it(`renders and interacts with ${name} in vi and en`, () => {
      for (const locale of ['vi', 'en'] as const) {
        const content = buildM12Content(locale, SAMPLE_M12_DATA);
        const onSwitchLocale = vi.fn();
        const onToggleTheme = vi.fn();
        const { container, unmount } = render(
          <Component
            content={content}
            onSwitchLocale={onSwitchLocale}
            onToggleTheme={onToggleTheme}
          />,
        );
        expect(container.querySelector(`[data-stitch-variant="${name}"]`)).not.toBeNull();
        expect(container.textContent).toContain(content.heroTitle);
        expect(container.textContent).toContain('legal@sophia.example');
        clickAllButtons(container);
        expect(onSwitchLocale).toHaveBeenCalled();
        expect(onToggleTheme).toHaveBeenCalled();
        unmount();
      }
    });
  }
});
