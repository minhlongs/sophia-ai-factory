import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { TierCardCta, TierCardFeatureList, type TierCardLabels } from '../tier-card-cta';
import type { CardConfig } from '../types';

const EN_LABELS: TierCardLabels = {
  popular: 'Popular',
  getStarted: 'Get Started',
  contactSales: 'Contact Sales',
  processing: 'Processing...',
  perMonth: '/mo',
  perYear: '/yr',
  masterOneTime: 'One-time',
  billingMonthly: 'Billed monthly',
  billingYearly: 'Billed annually',
};

const VI_LABELS: TierCardLabels = {
  popular: 'Phổ biến',
  getStarted: 'Bắt đầu ngay',
  contactSales: 'Liên hệ tư vấn',
  processing: 'Đang xử lý...',
  perMonth: '/tháng',
  perYear: '/năm',
  masterOneTime: 'Trọn đời',
  billingMonthly: 'Thanh toán hàng tháng',
  billingYearly: 'Thanh toán hàng năm',
};

describe('TierCardFeatureList', () => {
  it('renders every feature item', () => {
    render(<TierCardFeatureList features={['BYOK Video Pipeline', 'Telegram Bot']} />);
    expect(screen.getByText('BYOK Video Pipeline')).toBeDefined();
    expect(screen.getByText('Telegram Bot')).toBeDefined();
  });
});

describe('TierCardCta', () => {
  it('renders primary monthly CTA in English and fires onSelect with tier key', () => {
    const onSelect = vi.fn();
    const config: CardConfig = {
      tier: 'PREMIUM',
      descriptionKey: 'popular',
      ctaVariant: 'primary',
      highlighted: true,
      priceSuffixKey: 'per_month',
    };

    render(
      <TierCardCta
        config={config}
        isMaster={false}
        isAnnual={false}
        isLoading={false}
        labels={EN_LABELS}
        onSelect={onSelect}
      />,
    );

    const btn = screen.getByRole('button', { name: 'Get Started' });
    expect(btn.className).toContain('bg-primary');
    expect(screen.getByText('Billed monthly')).toBeDefined();

    fireEvent.click(btn);
    expect(onSelect).toHaveBeenCalledWith('PREMIUM');
  });

  it('renders outline annual CTA in Vietnamese', () => {
    const config: CardConfig = {
      tier: 'ENTERPRISE',
      descriptionKey: 'unlimited_features',
      ctaVariant: 'outline',
      priceSuffixKey: 'per_month',
    };

    render(
      <TierCardCta
        config={config}
        isMaster={false}
        isAnnual={true}
        isLoading={false}
        labels={VI_LABELS}
        onSelect={vi.fn()}
      />,
    );

    const btn = screen.getByRole('button', { name: 'Bắt đầu ngay' });
    expect(btn.className).toContain('border-primary');
    expect(screen.getByText('Thanh toán hàng năm')).toBeDefined();
  });

  it('renders ghost Master CTA with contactSales label and hides billing subtitle', () => {
    const config: CardConfig = {
      tier: 'MASTER',
      descriptionKey: 'white_label_plan',
      ctaVariant: 'ghost',
      priceSuffixKey: 'one_time_label',
    };

    render(
      <TierCardCta
        config={config}
        isMaster={true}
        isAnnual={false}
        isLoading={false}
        labels={EN_LABELS}
        onSelect={vi.fn()}
      />,
    );

    const btn = screen.getByRole('button', { name: 'Contact Sales' });
    expect(btn.className).toContain('border-[#484750]');
    expect(screen.queryByText('Billed monthly')).toBeNull();
    expect(screen.queryByText('Billed annually')).toBeNull();
  });

  it('disables button and shows processing label when loading in Vietnamese', () => {
    const config: CardConfig = {
      tier: 'BASIC',
      descriptionKey: 'for_starters',
      ctaVariant: 'ghost',
      priceSuffixKey: 'per_month',
    };

    render(
      <TierCardCta
        config={config}
        isMaster={false}
        isAnnual={false}
        isLoading={true}
        labels={VI_LABELS}
        onSelect={vi.fn()}
      />,
    );

    const btn = screen.getByRole('button', { name: 'Đang xử lý...' }) as HTMLButtonElement;
    expect(btn.disabled).toBe(true);
  });
});
