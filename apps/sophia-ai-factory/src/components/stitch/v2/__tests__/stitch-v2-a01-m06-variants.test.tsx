import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent } from '@testing-library/react';

import {
  buildA01Content,
  type A01RecentSignup,
  type A01Telemetry,
} from '../a01/a01-contract';
import { A01GoldenDeskLight } from '../a01/a01-golden-desk-light';
import { A01GoldenMobDark } from '../a01/a01-golden-mob-dark';
import { A01GoldenMobLight } from '../a01/a01-golden-mob-light';

import { buildM01Content, GITHUB_SECURITY_DEMO_URL } from '../m01/m01-contract';
import { buildHomeMetadata } from '@/app/[locale]/home-metadata';
import { M01GoldenDeskDark } from '../m01/m01-golden-desk-dark';
import { M01GoldenDeskLight } from '../m01/m01-golden-desk-light';
import { M01GoldenMobDark } from '../m01/m01-golden-mob-dark';
import { M01GoldenMobLight } from '../m01/m01-golden-mob-light';

import { buildM02Content } from '../m02/m02-contract';
import { M02GoldenDeskDark } from '../m02/m02-golden-desk-dark';
import { M02GoldenDeskLight } from '../m02/m02-golden-desk-light';

import {
  buildM03Content,
  filterM03Niches,
  getNicheCategory,
  type M03NicheItem,
} from '../m03/m03-contract';
import { M03GoldenDeskDark } from '../m03/m03-golden-desk-dark';
import { M03GoldenDeskLight } from '../m03/m03-golden-desk-light';
import { M03GoldenMobDark } from '../m03/m03-golden-mob-dark';
import { M03GoldenMobLight } from '../m03/m03-golden-mob-light';

import { buildM04Content } from '../m04/m04-contract';
import { M04GoldenDeskDark } from '../m04/m04-golden-desk-dark';

import { buildM06Content } from '../m06/m06-contract';
import { M06GoldenDeskDark } from '../m06/m06-golden-desk-dark';
import { M06GoldenDeskLight } from '../m06/m06-golden-desk-light';
import { M06GoldenMobDark } from '../m06/m06-golden-mob-dark';
import { M06GoldenMobLight } from '../m06/m06-golden-mob-light';
import type {
  BenchmarkItem,
  ProviderComparison,
} from '@/app/[locale]/benchmarks/components/types';

function clickAllButtons(container: HTMLElement): void {
  const buttons = container.querySelectorAll('button');
  buttons.forEach((btn) => {
    fireEvent.click(btn);
  });
}

const A01_HEALTHY_TELEMETRY: A01Telemetry = {
  totalUsersCount: 1420,
  activeSubscriptionsCount: 312,
  pendingPayoutsCount: 7,
  quiescenceActive: false,
  quiescenceKnown: true,
  deploySha: 'a1b2c3d4',
  operatorEmail: 'founder@sophia.example',
  recentAuditEvents: [
    {
      id: 'evt-1',
      actionType: 'TIER_ACTIVATED',
      actorUserId: 'usr-admin-1',
      createdAtEpoch: 1765000000,
    },
    {
      id: 'evt-2',
      actionType: 'PAYOUT_APPROVED',
      actorUserId: 'usr-admin-2',
      createdAtEpoch: 1765003600,
    },
  ],
  dataLoadFailed: false,
};

const A01_QUIESCENCE_ALERT_TELEMETRY: A01Telemetry = {
  totalUsersCount: 0,
  activeSubscriptionsCount: 0,
  pendingPayoutsCount: 0,
  quiescenceActive: true,
  quiescenceKnown: true,
  deploySha: null,
  operatorEmail: null,
  recentAuditEvents: [],
  dataLoadFailed: true,
};

const A01_UNKNOWN_QUIESCENCE_TELEMETRY: A01Telemetry = {
  totalUsersCount: 15,
  activeSubscriptionsCount: 3,
  pendingPayoutsCount: 0,
  quiescenceActive: false,
  quiescenceKnown: false,
  deploySha: 'deadbeef',
  operatorEmail: 'ops@sophia.example',
  recentAuditEvents: [],
  dataLoadFailed: false,
};

const A01_SIGNUPS: readonly A01RecentSignup[] = [
  {
    userId: 'usr-1',
    displayLabel: 'Minh Nguyen',
    tier: 'PREMIUM',
    role: 'user',
    createdAtRaw: '2026-12-01T08:00:00Z',
  },
  {
    userId: 'usr-2',
    displayLabel: 'Elena Tran',
    tier: 'ENTERPRISE',
    role: 'admin',
    createdAtRaw: 1765000000,
  },
  {
    userId: 'usr-3',
    displayLabel: 'Guest Creator',
    tier: 'BASIC',
    role: 'user',
    createdAtRaw: null,
  },
];

describe('Stitch v2 A01 golden variants', () => {
  const variants = [
    { name: 'A01_DESK_LIGHT', Component: A01GoldenDeskLight },
    { name: 'A01_MOB_DARK', Component: A01GoldenMobDark },
    { name: 'A01_MOB_LIGHT', Component: A01GoldenMobLight },
  ] as const;

  for (const { name, Component } of variants) {
    it(`renders ${name} in vi & en across healthy, quiescence-alert, and unknown states`, () => {
      const viContent = buildA01Content('vi');
      const enContent = buildA01Content('en');

      const healthy = render(
        <Component
          content={viContent}
          telemetry={A01_HEALTHY_TELEMETRY}
          recentSignups={A01_SIGNUPS}
          signupsLoadFailed={false}
          overviewSlot={<div data-testid="a01-overview-slot">Overview Slot</div>}
        />,
      );
      expect(healthy.container.querySelector(`[data-stitch-variant="${name}"]`)).not.toBeNull();
      expect(healthy.container.textContent).toContain('TIER_ACTIVATED');
      expect(healthy.container.textContent).toContain('Minh Nguyen');
      healthy.unmount();

      const alert = render(
        <Component
          content={enContent}
          telemetry={A01_QUIESCENCE_ALERT_TELEMETRY}
          recentSignups={[]}
          signupsLoadFailed={true}
        />,
      );
      expect(alert.container.querySelector(`[data-stitch-variant="${name}"]`)).not.toBeNull();
      expect(alert.container.textContent).toContain(enContent.dataWarningTitle);
      alert.unmount();

      const unknown = render(
        <Component
          content={enContent}
          telemetry={A01_UNKNOWN_QUIESCENCE_TELEMETRY}
          recentSignups={[]}
          signupsLoadFailed={false}
        />,
      );
      expect(unknown.container.querySelector(`[data-stitch-variant="${name}"]`)).not.toBeNull();
      expect(unknown.container.textContent).toContain(enContent.statusUnknownLabel);
      unknown.unmount();
    });
  }
});

describe('Stitch v2 M01 contract and golden variants', () => {
  it('builds localized vi and en M01 content', () => {
    const viContent = buildM01Content('vi');
    const enContent = buildM01Content('en');

    expect(GITHUB_SECURITY_DEMO_URL).toContain('github.com');
    expect(viContent.locale).toBe('vi');
    expect(enContent.locale).toBe('en');
    expect(viContent.brandVersion).toBe('De-AI Commercial v2.0');
    expect(enContent.brandVersion).toBe('De-AI Commercial v2.0');
    expect(viContent.heroTitleLead).not.toBe(enContent.heroTitleLead);
    expect(viContent.deskLightNodes).toHaveLength(4);
    expect(viContent.deskDarkNodes).toHaveLength(5);
    expect(viContent.stages).toHaveLength(3);
    expect(viContent.tracks).toHaveLength(2);
    expect(viContent.securityCards).toHaveLength(4);
    expect(viContent.faqs).toHaveLength(4);
    expect(enContent.deskLightNodes).toHaveLength(4);
    expect(enContent.deskDarkNodes).toHaveLength(5);
    expect(enContent.stages).toHaveLength(3);
    expect(enContent.tracks).toHaveLength(2);
    expect(enContent.securityCards).toHaveLength(4);
    expect(enContent.faqs).toHaveLength(4);
    const serialized = JSON.stringify({ viContent, enContent });
    expect(serialized).not.toMatch(/SOC 2|SG-01-VPC|\$0\.042|D-ID|PayOS|VietQR|NAPAS|Polar|PayPal/);
    expect(serialized).toContain('Auto-Tier');
    expect(serialized).toContain('Split-Screen 60/40');
    expect(serialized).toContain('16:9');
    expect(serialized).toContain('3-in-1');
    expect(serialized).toContain('is_aigc');
    expect(serialized).toContain('containsSyntheticMedia');
    expect(serialized).toContain('share_to_feed');
    expect(serialized).toContain('/api/track/[id]');
    expect(serialized).toContain('Apache-2.0 BYOC');
    expect(serialized).not.toContain('NOWPayments');
  });

  it('builds localized vi and en home SEO metadata with 100% Wave-9/10/11 coverage', async () => {
    const viMeta = await buildHomeMetadata('vi');
    const enMeta = await buildHomeMetadata('en');

    expect(String(viMeta.title)).toContain('FAL_KEY');
    expect(String(enMeta.title)).toContain('FAL_KEY');
    expect(String(viMeta.description)).toContain('Zero-Payout');
    expect(String(enMeta.description)).toContain('Zero-Payout');
    expect(String(viMeta.description)).toContain('Direct-Brand');
    expect(String(enMeta.description)).toContain('Direct-Brand');
    expect(viMeta.openGraph?.locale).toBe('vi_VN');
    expect(enMeta.openGraph?.locale).toBe('en_US');
    expect(String(viMeta.alternates?.canonical)).toContain('/vi');
    expect(String(enMeta.alternates?.canonical)).toContain('/en');
  });

  const variants = [
    { name: 'M01_DESK_DARK', Component: M01GoldenDeskDark },
    { name: 'M01_DESK_LIGHT', Component: M01GoldenDeskLight },
    { name: 'M01_MOB_DARK', Component: M01GoldenMobDark },
    { name: 'M01_MOB_LIGHT', Component: M01GoldenMobLight },
  ] as const;

  for (const { name, Component } of variants) {
    it(`renders and interacts with ${name} in vi and en`, () => {
      for (const locale of ['vi', 'en'] as const) {
        const content = buildM01Content(locale);
        const onSwitchLocale = vi.fn();
        const onToggleTheme = vi.fn();
        const { container, unmount } = render(
          <Component
            content={content}
            onSwitchLocale={onSwitchLocale}
            onToggleTheme={onToggleTheme}
            beforeFooterSlot={<div data-testid="m01-slot">Slot</div>}
          />,
        );
        expect(container.querySelector(`[data-stitch-variant="${name}"]`)).not.toBeNull();
        expect(container.textContent).toContain(content.heroSubtitle);
        clickAllButtons(container);
        expect(onSwitchLocale).toHaveBeenCalled();
        expect(onToggleTheme).toHaveBeenCalled();
        unmount();
      }
    });
  }
});

describe('Stitch v2 M02 contract and golden variants', () => {
  it('builds localized vi and en M02 content', () => {
    const viContent = buildM02Content('vi');
    const enContent = buildM02Content('en');

    expect(viContent.locale).toBe('vi');
    expect(enContent.locale).toBe('en');
    expect(viContent.headlineLead).not.toBe(enContent.headlineLead);
    expect(viContent.stages.length).toBeGreaterThan(0);
    expect(enContent.workflowSteps.length).toBeGreaterThan(0);
    expect(enContent.tracks.length).toBeGreaterThan(0);
  });

  const variants = [
    { name: 'M02_DESK_DARK', Component: M02GoldenDeskDark },
    { name: 'M02_DESK_LIGHT', Component: M02GoldenDeskLight },
  ] as const;

  for (const { name, Component } of variants) {
    it(`renders and interacts with ${name} in vi and en`, () => {
      for (const locale of ['vi', 'en'] as const) {
        const content = buildM02Content(locale);
        const onSwitchLocale = vi.fn();
        const onToggleTheme = vi.fn();
        const { container, unmount } = render(
          <Component
            content={content}
            onSwitchLocale={onSwitchLocale}
            onToggleTheme={onToggleTheme}
            beforeFooterSlot={<div data-testid="m02-slot">Slot</div>}
          />,
        );
        expect(container.querySelector(`[data-stitch-variant="${name}"]`)).not.toBeNull();
        expect(container.textContent).toContain(content.headlineLead);
        clickAllButtons(container);
        expect(onSwitchLocale).toHaveBeenCalled();
        expect(onToggleTheme).toHaveBeenCalled();
        unmount();
      }
    });
  }
});

const SAMPLE_NICHES: readonly M03NicheItem[] = [
  { slug: 'e-commerce', name: 'E-Commerce', emoji: '🛒' },
  { slug: 'saas', name: 'SaaS Software', emoji: '💻' },
  { slug: 'fitness', name: 'Fitness Coaching', emoji: '🏋️' },
  { slug: 'travel', name: 'Travel Vlogs', emoji: '✈️' },
  { slug: 'unknown-service-niche', name: 'Local Plumbing', emoji: '🔧' },
];

describe('Stitch v2 M03 contract and golden variants', () => {
  it('categorizes and filters niches and builds localized M03 content', () => {
    expect(getNicheCategory('e-commerce')).toBe('commerce');
    expect(getNicheCategory('saas')).toBe('finance');
    expect(getNicheCategory('fitness')).toBe('health');
    expect(getNicheCategory('travel')).toBe('lifestyle');
    expect(getNicheCategory('unlisted-slug')).toBe('services');

    expect(filterM03Niches(SAMPLE_NICHES, '', 'all')).toHaveLength(5);
    expect(filterM03Niches(SAMPLE_NICHES, 'saas', 'all')).toHaveLength(1);
    expect(filterM03Niches(SAMPLE_NICHES, '', 'health')).toHaveLength(1);
    expect(filterM03Niches(SAMPLE_NICHES, 'travel', 'commerce')).toHaveLength(0);

    const viContent = buildM03Content('vi', SAMPLE_NICHES.length);
    const enContent = buildM03Content('en', SAMPLE_NICHES.length);
    expect(viContent.headlineLead).not.toBe(enContent.headlineLead);
    expect(viContent.showingLabel(2, 5)).toContain('2');
    expect(enContent.showingLabel(2, 5)).toContain('5');
    expect(JSON.stringify({ viContent, enContent })).not.toContain('$29/mo');
    expect(viContent.stats.some((s) => s.value === '60fps')).toBe(true);
    expect(enContent.stats.some((s) => s.value === '60fps')).toBe(true);
  });

  const variants = [
    { name: 'M03_DESK_DARK', Component: M03GoldenDeskDark },
    { name: 'M03_DESK_LIGHT', Component: M03GoldenDeskLight },
    { name: 'M03_MOB_DARK', Component: M03GoldenMobDark },
    { name: 'M03_MOB_LIGHT', Component: M03GoldenMobLight },
  ] as const;

  for (const { name, Component } of variants) {
    it(`renders, filters, searches, and resets in ${name} for vi and en`, () => {
      for (const locale of ['vi', 'en'] as const) {
        const content = buildM03Content(locale, SAMPLE_NICHES.length);
        const onSwitchLocale = vi.fn();
        const onToggleTheme = vi.fn();
        const { container, unmount } = render(
          <Component
            content={content}
            niches={SAMPLE_NICHES}
            onSwitchLocale={onSwitchLocale}
            onToggleTheme={onToggleTheme}
            beforeFooterSlot={<div data-testid="m03-slot">Slot</div>}
          />,
        );

        expect(container.querySelector(`[data-stitch-variant="${name}"]`)).not.toBeNull();
        expect(container.textContent).toContain('E-Commerce');

        // Filter to non-matching query to hit empty-search + reset-filters branch
        const searchInput = container.querySelector('input');
        expect(searchInput).not.toBeNull();
        if (searchInput) {
          fireEvent.change(searchInput, { target: { value: 'zzz-no-match' } });
          expect(container.textContent).toContain(content.emptySearchLabel);
          // Click clear/reset buttons and category tabs
          clickAllButtons(container);
        }

        expect(onSwitchLocale).toHaveBeenCalled();
        expect(onToggleTheme).toHaveBeenCalled();
        unmount();
      }
    });
  }
});

describe('Stitch v2 M04 contract and golden variant', () => {
  it('builds localized vi and en M04 content and renders M04GoldenDeskDark', () => {
    const viContent = buildM04Content('vi');
    const enContent = buildM04Content('en');
    expect(viContent.headlineLead).not.toBe(enContent.headlineLead);
    expect(viContent.comparisonRows.length).toBeGreaterThan(0);
    expect(enContent.pillars.length).toBeGreaterThan(0);
    expect(viContent.activeTracks[0]?.ctaHref).toBe('/pricing');
    expect(enContent.activeTracks[0]?.ctaHref).toBe('/pricing');
    const m04Serialized = JSON.stringify({ viContent, enContent });
    expect(m04Serialized).not.toContain('plan=starter');
    expect(m04Serialized).not.toMatch(/bất động sản|mỹ phẩm|thời trang|F&B|real estate|clinics|SOC 2|SG-01-VPC|\$0\.042|PayOS|VietQR|NAPAS|Polar|PayPal/i);
    expect(m04Serialized).toContain('Split-Screen 60/40');
    expect(m04Serialized).toContain('5-Gate Viral');
    expect(m04Serialized).toContain('AI SaaS');

    for (const locale of ['vi', 'en'] as const) {
      const content = buildM04Content(locale);
      const onSwitchLocale = vi.fn();
      const onToggleTheme = vi.fn();
      const { container, unmount } = render(
        <M04GoldenDeskDark
          content={content}
          onSwitchLocale={onSwitchLocale}
          onToggleTheme={onToggleTheme}
          directorySlot={<div data-testid="m04-dir">Directory Slot</div>}
        />,
      );
      expect(container.querySelector('[data-stitch-variant="M04_DESK_DARK"]')).not.toBeNull();
      expect(container.textContent).toContain('Directory Slot');
      expect(container.innerHTML).not.toContain('plan=starter');
      clickAllButtons(container);
      expect(onSwitchLocale).toHaveBeenCalled();
      expect(onToggleTheme).toHaveBeenCalled();
      unmount();
    }
  });
});

const SAMPLE_BENCHMARKS: BenchmarkItem[] = [
  { metric: 'Webhook HMAC Latency', value: '14ms', status: 'pass' },
  { metric: 'Render Queue Backlog', value: '42s', status: 'warning' },
  { metric: 'Worker Cold Start', value: '18ms', status: 'info' },
];

const SAMPLE_PROVIDERS: ProviderComparison[] = [
  { name: 'HeyGen v2', successRate: '99.2%', avgTime: '48s', languages: '40+' },
  { name: 'D-ID Talks', successRate: '98.1%', avgTime: '32s', languages: '28+' },
];

describe('Stitch v2 M06 contract and golden variants', () => {
  it('builds localized vi and en M06 content', () => {
    const viContent = buildM06Content('vi');
    const enContent = buildM06Content('en');
    expect(viContent.heroTitleAccent).not.toBe(enContent.heroTitleAccent);
    expect(viContent.endpoints.length).toBeGreaterThan(0);
    expect(enContent.navLinks.length).toBeGreaterThan(0);
  });

  const variants = [
    { name: 'M06_DESK_DARK', Component: M06GoldenDeskDark },
    { name: 'M06_DESK_LIGHT', Component: M06GoldenDeskLight },
    { name: 'M06_MOB_DARK', Component: M06GoldenMobDark },
    { name: 'M06_MOB_LIGHT', Component: M06GoldenMobLight },
  ] as const;

  for (const { name, Component } of variants) {
    it(`renders and interacts with ${name} in vi and en`, () => {
      for (const locale of ['vi', 'en'] as const) {
        const content = buildM06Content(locale);
        const onSwitchLocale = vi.fn();
        const onToggleTheme = vi.fn();
        const { container, unmount } = render(
          <Component
            content={content}
            benchmarks={SAMPLE_BENCHMARKS}
            providers={SAMPLE_PROVIDERS}
            onSwitchLocale={onSwitchLocale}
            onToggleTheme={onToggleTheme}
          />,
        );
        expect(container.querySelector(`[data-stitch-variant="${name}"]`)).not.toBeNull();
        expect(container.textContent).toContain('Webhook HMAC Latency');
        expect(container.textContent).toContain('HeyGen v2');
        clickAllButtons(container);
        expect(onSwitchLocale).toHaveBeenCalled();
        expect(onToggleTheme).toHaveBeenCalled();
        unmount();
      }
    });
  }
});
