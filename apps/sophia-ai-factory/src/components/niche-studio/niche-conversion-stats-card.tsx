// i18n-namespace: nicheStudio
/**
 * Niche Conversion Stats Card
 *
 * Visualizes real-time conversion telemetry, recurring MRR commissions,
 * and trading fee rebates captured from affiliate postbacks.
 *
 * @module components/niche-studio/niche-conversion-stats-card
 */

import React from 'react';

export interface NicheConversionTelemetry {
  views: number | null;
  clicks: number | null;
  conversions: number | null;
  revenueUsd: number | null;
  connected: boolean;
}

interface NicheConversionStatsCardProps {
  niche: 'saas_global' | 'crypto_global';
  t: (key: string) => string;
  telemetry?: NicheConversionTelemetry | null;
}

export function NicheConversionStatsCard({ niche, t, telemetry }: NicheConversionStatsCardProps) {
  const isCrypto = niche === 'crypto_global';
  const hasRealData = Boolean(telemetry?.connected);
  const formatCount = (value: number | null | undefined) =>
    hasRealData && typeof value === 'number' && Number.isFinite(value)
      ? value.toLocaleString('en-US')
      : '—';
  const formatRevenue = (value: number | null | undefined) =>
    hasRealData && typeof value === 'number' && Number.isFinite(value)
      ? `$${value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
      : '—';

  return (
    <div className="rounded-2xl border border-border/60 bg-card/80 p-6 shadow-sm backdrop-blur">
      <div className="flex items-center justify-between border-b border-border/40 pb-4 mb-4">
        <div>
          <h3 className="font-semibold text-foreground text-base flex items-center gap-2">
            <span>📈</span> {t('statsTitle')}
          </h3>
          <p className="text-xs text-muted-foreground">{t('statsSubtitle')}</p>
        </div>
        <span
          className={
            hasRealData
              ? 'px-2.5 py-1 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 font-semibold text-xs rounded-full flex items-center gap-1.5'
              : 'px-2.5 py-1 bg-muted text-muted-foreground font-semibold text-xs rounded-full flex items-center gap-1.5'
          }
        >
          <span
            className={
              hasRealData
                ? 'h-1.5 w-1.5 rounded-full bg-emerald-500'
                : 'h-1.5 w-1.5 rounded-full bg-muted-foreground/60'
            }
          />
          {hasRealData ? t('liveTelemetry') : 'Awaiting postback telemetry'}
        </span>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="p-3.5 bg-muted/20 border border-border/40 rounded-xl space-y-1">
          <span className="text-xs text-muted-foreground">{t('metricViews')}</span>
          <p className="text-lg font-bold font-mono tabular-nums text-foreground">
            {formatCount(telemetry?.views)}
          </p>
          <span className="text-[10px] text-muted-foreground font-medium">
            {hasRealData ? 'Persisted telemetry' : 'No postback data yet'}
          </span>
        </div>

        <div className="p-3.5 bg-muted/20 border border-border/40 rounded-xl space-y-1">
          <span className="text-xs text-muted-foreground">{t('metricClicks')}</span>
          <p className="text-lg font-bold font-mono tabular-nums text-foreground">
            {formatCount(telemetry?.clicks)}
          </p>
          <span className="text-[10px] text-muted-foreground font-medium">
            {hasRealData ? 'Tracked clicks' : 'Connect affiliate postback'}
          </span>
        </div>

        <div className="p-3.5 bg-muted/20 border border-border/40 rounded-xl space-y-1">
          <span className="text-xs text-muted-foreground">{t('metricConversions')}</span>
          <p className="text-lg font-bold font-mono tabular-nums text-foreground">
            {formatCount(telemetry?.conversions)}
          </p>
          <span className="text-[10px] text-muted-foreground font-medium">
            {hasRealData ? 'Verified postbacks' : '0 verified conversions'}
          </span>
        </div>

        <div className="p-3.5 bg-primary/5 border border-primary/20 rounded-xl space-y-1">
          <span className="text-xs text-primary-text font-medium">
            {isCrypto ? t('metricRebates') : t('metricMrr')}
          </span>
          <p className="text-lg font-bold font-mono tabular-nums text-primary-text">
            {formatRevenue(telemetry?.revenueUsd)}
          </p>
          <span className="text-[10px] text-muted-foreground font-medium">
            {hasRealData ? 'Reported postback total' : 'Not yet settled'}
          </span>
        </div>
      </div>
    </div>
  );
}
