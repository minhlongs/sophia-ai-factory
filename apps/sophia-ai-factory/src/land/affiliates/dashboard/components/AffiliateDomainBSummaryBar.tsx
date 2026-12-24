'use client';

import React from 'react';
import type { CockpitSummaryMetrics } from '../affiliate-cockpit-types';
import { INTERMEDIARY_MIDDLEMAN_SOURCES } from '../../reconciliation/direct-saas-reconciliation-ledger';
import { formatCockpitCurrency, getAffiliateCockpitCopy } from './affiliate-cockpit-copy';

interface AffiliateDomainBSummaryBarProps {
  metrics: CockpitSummaryMetrics;
  locale: 'en' | 'vi';
}

export function AffiliateDomainBSummaryBar({ metrics, locale }: AffiliateDomainBSummaryBarProps) {
  const cryptoCents = metrics.nicheBreakdown?.cryptoCexCommissionCents ?? 0;
  const saasCents = metrics.nicheBreakdown?.globalSaasCommissionCents ?? 0;
  const currencyEntries = Object.values(metrics.domainBSummary?.byCurrency ?? {});
  const hasLegacyIntermediary = Object.keys(metrics.domainBSummary?.byNetwork ?? {}).some((net) =>
    INTERMEDIARY_MIDDLEMAN_SOURCES.has(net.trim().toLowerCase()),
  );
  const t = getAffiliateCockpitCopy(locale);
  const saasLabel =
    locale === 'vi'
      ? hasLegacyIntermediary
        ? '💻 Direct Brand SaaS Affiliate (100% Tự Rút Từ Hãng · gồm dữ liệu trung gian cũ)'
        : '💻 Direct Brand SaaS Affiliate (100% Tự Rút Từ Hãng · 0 Sàn Trung Gian)'
      : hasLegacyIntermediary
        ? '💻 Direct Brand SaaS Affiliate (100% Self-Withdraw · incl. legacy middlemen)'
        : '💻 Direct Brand SaaS Affiliate (100% Self-Withdraw · 0 Middlemen)';

  return (
    <div
      data-testid="domain-b-reconciliation-bar"
      className="rounded-lg border border-indigo-500/20 bg-indigo-500/[0.04] p-4 space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
          <span
            data-testid="zero-payout-reconciliation-badge"
            className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 font-bold"
          >
            {locale === 'vi'
              ? 'ZERO PAYOUT • CHỈ ĐỐI SOÁT $ • TỰ RÚT TRỰC TIẾP TẠI WEB HÃNG SAAS'
              : 'ZERO PAYOUT • $ RECONCILIATION ONLY • SELF-WITHDRAW ON SAAS PORTAL'}
          </span>
          <span className="text-muted-foreground">
            {locale === 'vi'
              ? '0% phí nền tảng · Sophia không giữ tiền · 100% tự rút tại hãng'
              : '0% platform fee · Non-custodial · 100% direct vendor self-withdrawal'}
          </span>
        </div>
        <div className="flex items-center gap-2 font-mono text-[11px] text-muted-foreground">
          <span>
            {locale === 'vi'
              ? 'Chờ Hãng Duyệt → Đã Khớp Tại Hãng →'
              : 'Pending Vendor Review → Cleared on SaaS →'}
          </span>
          <span className="font-bold text-emerald-600 dark:text-emerald-400">
            {locale === 'vi' ? 'Tự Rút Tại Web Hãng' : 'Self-Withdrawn Receipt'}
          </span>
        </div>
      </div>

      {metrics.hasData === false && currencyEntries.length === 0 && cryptoCents === 0 && saasCents === 0 ? (
        <div
          data-testid="domain-b-empty-state"
          className="rounded-md border border-dashed border-border/60 bg-background/50 px-3 py-2 text-xs text-muted-foreground"
        >
          {t.emptyLedgerText}
        </div>
      ) : null}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
        <div className="flex items-center justify-between rounded-md border border-border/60 bg-background/70 px-3 py-2">
          <span className="text-xs font-medium text-foreground">
            ⚡ Crypto / CEX Affiliate (Non-Custodial)
          </span>
          <span className="font-mono text-sm font-bold text-indigo-600 dark:text-indigo-400">
            {formatCockpitCurrency(cryptoCents)}
          </span>
        </div>
        <div className="flex items-center justify-between rounded-md border border-border/60 bg-background/70 px-3 py-2">
          <span className="text-xs font-medium text-foreground">{saasLabel}</span>
          <span className="font-mono text-sm font-bold text-amber-600 dark:text-amber-400">
            {formatCockpitCurrency(saasCents)}
          </span>
        </div>
      </div>

      {currencyEntries.length > 0 && (
        <div className="space-y-1.5 pt-1" data-testid="domain-b-currency-breakdown">
          <p className="text-[11px] font-medium text-muted-foreground">{t.currencyGroupTitle}</p>
          <div className="flex flex-wrap gap-2">
            {currencyEntries.map((curr) => (
              <div
                key={curr.currency}
                className="inline-flex items-center gap-2 rounded-md border border-border/60 bg-background/80 px-2.5 py-1 text-xs font-mono"
              >
                <span className="font-bold text-foreground">{curr.currency}:</span>
                <span className="text-emerald-600 dark:text-emerald-400">
                  {formatCockpitCurrency(curr.effectiveCommissionCents, curr.currency)}
                </span>
                {curr.pendingCents > 0 && (
                  <span className="text-amber-600 dark:text-amber-400">
                    (Pending: {formatCockpitCurrency(curr.pendingCents, curr.currency)})
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
