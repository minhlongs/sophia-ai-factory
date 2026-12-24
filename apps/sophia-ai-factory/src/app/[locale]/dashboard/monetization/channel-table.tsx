// i18n-namespace: monetization
/**
 * Channel Table — top ROI channels and revenue attribution breakdown.
 */

import type { MonetizationData } from './page';
import type { U28Locale } from '@/components/stitch/v2/u28/u28-contract';

interface ChannelTableProps {
  topChannels: MonetizationData['topChannels'];
  revenueAttribution: MonetizationData['revenueAttribution'];
  locale?: U28Locale;
  t: (key: string) => string;
}

function formatCents(cents: number, numberLocale: 'vi-VN' | 'en-US'): string {
  return new Intl.NumberFormat(numberLocale, {
    style: 'currency',
    currency: 'USD',
  }).format(cents / 100);
}

export function ChannelTable({
  topChannels,
  revenueAttribution,
  locale = 'vi',
  t,
}: ChannelTableProps) {
  const numberLocale: 'vi-VN' | 'en-US' = locale === 'vi' ? 'vi-VN' : 'en-US';
  const directLabel = locale === 'vi' ? 'Trực tiếp' : 'Direct';

  return (
    <section className="mt-6 space-y-6 font-body">
      {/* Top Channels */}
      <div>
        <h2 className="mb-3 font-headline text-lg font-semibold text-on-surface">
          {t('channelBreakdown')}
        </h2>
        {topChannels.length === 0 ? (
          <p className="text-sm text-on-surface-variant">{t('noData')}</p>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-outline-variant/25 bg-surface-container-low">
            <table className="w-full text-left text-sm">
              <thead className="bg-surface-container-high text-on-surface">
                <tr>
                  <th className="px-4 py-2.5 font-medium">{t('channel')}</th>
                  <th className="px-4 py-2.5 text-right font-medium">{t('revenue')}</th>
                  <th className="px-4 py-2.5 text-right font-medium">{t('cost')}</th>
                  <th className="px-4 py-2.5 text-right font-medium">{t('units')}</th>
                  <th className="px-4 py-2.5 text-right font-medium">{t('roiPercent')}</th>
                </tr>
              </thead>
              <tbody>
                {topChannels.map((ch, idx) => {
                  const channelLabel =
                    ch.channel && ch.channel.trim().length > 0 ? ch.channel.trim() : directLabel;
                  return (
                    <tr
                      key={`${ch.channel ?? 'direct'}-${idx}`}
                      className="border-t border-outline-variant/20 text-on-surface"
                    >
                      <td className="px-4 py-2.5 font-medium">{channelLabel}</td>
                      <td className="px-4 py-2.5 text-right md3-tabular-nums">
                        {formatCents(ch.totalRevenueCents, numberLocale)}
                      </td>
                      <td className="px-4 py-2.5 text-right md3-tabular-nums">
                        {formatCents(ch.totalCostCents, numberLocale)}
                      </td>
                      <td className="px-4 py-2.5 text-right md3-tabular-nums">
                        {ch.unitCount.toLocaleString(numberLocale)}
                      </td>
                      <td className="px-4 py-2.5 text-right md3-tabular-nums">
                        {ch.roi.toFixed(1)}%
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Revenue Attribution */}
      <div>
        <h2 className="mb-3 font-headline text-lg font-semibold text-on-surface">
          {t('attribution')}
        </h2>
        {revenueAttribution.length === 0 ? (
          <p className="text-sm text-on-surface-variant">{t('noData')}</p>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-outline-variant/25 bg-surface-container-low">
            <table className="w-full text-left text-sm">
              <thead className="bg-surface-container-high text-on-surface">
                <tr>
                  <th className="px-4 py-2.5 font-medium">{t('channel')}</th>
                  <th className="px-4 py-2.5 text-right font-medium">{t('revenue')}</th>
                  <th className="px-4 py-2.5 text-right font-medium">{t('cost')}</th>
                  <th className="px-4 py-2.5 text-right font-medium">{t('roiPercent')}</th>
                </tr>
              </thead>
              <tbody>
                {revenueAttribution.slice(0, 10).map((attr, idx) => (
                  <tr
                    key={`${attr.channel}-${attr.network}-${idx}`}
                    className="border-t border-outline-variant/20 text-on-surface"
                  >
                    <td className="px-4 py-2.5 font-medium">
                      {attr.channel}
                      <span className="ml-1 text-xs text-on-surface-variant">
                        ({attr.network})
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-right md3-tabular-nums">
                      {formatCents(attr.revenueCents, numberLocale)}
                    </td>
                    <td className="px-4 py-2.5 text-right md3-tabular-nums">
                      {formatCents(attr.costCents, numberLocale)}
                    </td>
                    <td className="px-4 py-2.5 text-right md3-tabular-nums">
                      {attr.roi.toFixed(1)}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
