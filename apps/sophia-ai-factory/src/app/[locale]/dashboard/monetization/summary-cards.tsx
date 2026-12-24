// i18n-namespace: monetization
/**
 * Summary Cards — monetization dashboard overview
 * Displays aggregate revenue, cost, ROI, and unit metrics.
 */

import type { MonetizationData } from './page';
import type { U28Locale } from '@/components/stitch/v2/u28/u28-contract';

interface SummaryCardsProps {
  aggregate: MonetizationData['aggregate'];
  dynamicPricing: MonetizationData['dynamicPricing'];
  locale?: U28Locale;
  t: (key: string) => string;
}

function formatCents(cents: number, numberLocale: 'vi-VN' | 'en-US'): string {
  return new Intl.NumberFormat(numberLocale, {
    style: 'currency',
    currency: 'USD',
  }).format(cents / 100);
}

function formatPercent(value: number): string {
  return `${value >= 0 ? '+' : ''}${value.toFixed(1)}%`;
}

export function SummaryCards({
  aggregate,
  dynamicPricing,
  locale = 'vi',
  t,
}: SummaryCardsProps) {
  const numberLocale: 'vi-VN' | 'en-US' = locale === 'vi' ? 'vi-VN' : 'en-US';
  const cards = [
    {
      label: t('totalRevenue'),
      value: formatCents(aggregate.totalRevenueCents, numberLocale),
      color: 'bg-success/10 text-success border-success/30',
    },
    {
      label: t('totalCost'),
      value: formatCents(aggregate.totalCostCents, numberLocale),
      color: 'bg-error-container text-on-error-container border-outline-variant/25',
    },
    {
      label: t('roi'),
      value: formatPercent(aggregate.roi),
      color:
        aggregate.roi >= 0
          ? 'bg-tertiary-container text-on-tertiary-container border-outline-variant/25'
          : 'bg-error-container text-on-error-container border-outline-variant/25',
    },
    {
      label: t('unitCount'),
      value: aggregate.unitCount.toLocaleString(numberLocale),
      color: 'bg-primary-container text-on-primary-container border-outline-variant/25',
    },
    {
      label: t('avgRevenuePerUnit'),
      value: formatCents(aggregate.avgRevenuePerUnit, numberLocale),
      color: 'bg-success/10 text-success border-success/30',
    },
    {
      label: t('avgCostPerUnit'),
      value: formatCents(aggregate.avgCostPerUnit, numberLocale),
      color: 'bg-error-container text-on-error-container border-outline-variant/25',
    },
  ];

  return (
    <section className="font-body">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {cards.map((card) => (
          <div
            key={card.label}
            className={`rounded-2xl border p-3.5 ${card.color}`}
          >
            <p className="font-body text-xs font-medium">{card.label}</p>
            <p className="font-headline md3-tabular-nums mt-1 text-lg font-semibold">
              {card.value}
            </p>
          </div>
        ))}
      </div>

      <div className="mt-4 rounded-2xl border border-outline-variant/25 bg-primary-container p-4 text-on-primary-container">
        <h3 className="font-headline text-sm font-semibold text-on-primary-container">
          {t('dynamicPricing')}
        </h3>
        <div className="mt-2 grid grid-cols-3 gap-4 text-sm">
          <div>
            <span className="font-body text-xs text-on-primary-container">
              {t('currentTier')}
            </span>
            <p className="font-headline font-semibold text-on-primary-container">
              {dynamicPricing.tier}
            </p>
          </div>
          <div>
            <span className="font-body text-xs text-on-primary-container">
              {t('baseCostMCU')}
            </span>
            <p className="font-headline md3-tabular-nums font-semibold text-on-primary-container">
              {dynamicPricing.baseCostMCU}
            </p>
          </div>
          <div>
            <span className="font-body text-xs text-on-primary-container">
              {t('adjustedCostMCU')}
            </span>
            <p className="font-headline md3-tabular-nums font-semibold text-on-primary-container">
              {dynamicPricing.adjustedCostMCU}
            </p>
          </div>
        </div>
        <p className="mt-2 font-body text-xs text-on-primary-container">
          {t('multiplier')}: {dynamicPricing.multiplier}x
        </p>
      </div>
    </section>
  );
}
