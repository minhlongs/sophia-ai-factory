/**
 * Owned B2B SaaS Stack Vault & 4-Rung OPC Revenue Ladder Section (FE4).
 *
 * Mounted on `/dashboard/monetization` with tenant-scoped D1 telemetry
 * (`NO_FAKE_REVENUE = TRUE`, PII-masked emails only, `Google Sans Flex tabular-nums`).
 *
 * @module components/opc/opc-owned-b2b-vault-section
 */

import React from 'react';
import Link from 'next/link';
import type {
  MaskedB2bLeadRow,
  MaskedUsdInvoiceRow,
  OpcWorkspaceSummary,
} from '@/forest/b2b-vault/opc-workspace-summary';
import type { AnonymizedB2bVaultDemandSignal } from '@/tree/affiliate/b2b-vault';
import { OpcSandboxReferralCard } from './opc-sandbox-referral-card';

export interface OpcOwnedB2bVaultSectionProps {
  readonly locale: 'vi' | 'en';
  readonly summary: OpcWorkspaceSummary;
}

const FOUR_RUNGS = [
  { rung: 'Rung 0', vi: 'Video 4K Đa Kênh · CAC $0', en: '4K Multi-Platform Video · $0 CAC' },
  { rung: 'Rung 1', vi: 'Link TCO B2B (/s/...) & Watchdog', en: 'Owned B2B TCO Permalinks & Watchdog' },
  { rung: 'Rung 2', vi: '347 Kèo SaaS Direct-Brand Recurring', en: '347 Direct-Brand Recurring SaaS Stack' },
  { rung: 'Rung 3', vi: 'Sophia Pure-USD Partner 30% / $499.90 MASTER', en: 'Sophia Pure-USD Partner 30% / $499.90 MASTER' },
] as const;

function formatLeadTierLabel(tier: string): string {
  if (tier === 'tier_a_whale') return 'Tier A Whale';
  if (tier === 'tier_b_pro') return 'Tier B Pro';
  return 'Tier C';
}

function B2bVaultEmptyState({ locale }: { locale: 'vi' | 'en' }) {
  const isVi = locale === 'vi';
  return (
    <div
      data-testid="b2b-vault-empty-state"
      className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-dashed border-border bg-card p-6"
    >
      <div className="space-y-1">
        <p className="text-sm font-bold text-foreground">
          {isVi
            ? 'Chưa có kịch bản TCO B2B nào thuộc workspace của bạn'
            : 'No B2B TCO scenarios captured for your workspace yet'}
        </p>
        <p className="text-xs text-muted-foreground">
          {isVi
            ? 'Gắn mã giới thiệu từ Video Studio vào trang Review/TCO để thu tệp doanh nghiệp 100% sở hữu riêng.'
            : 'Share your tracking link from Video Studio on Review/TCO pages to capture 100% owned B2B leads.'}
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Link
          href={`/${locale}/review/sophia-ai-factory`}
          className="inline-flex min-h-[44px] items-center rounded-xl border border-border bg-background px-4 py-2 text-xs font-semibold text-foreground hover:bg-muted/50"
        >
          {isVi ? 'Xem trang Review & TCO mẫu' : 'Open Review & TCO Page'}
        </Link>
        <Link
          href={`/${locale}/video-studio`}
          className="inline-flex min-h-[44px] items-center rounded-xl bg-primary px-4 py-2 text-xs font-bold text-primary-foreground hover:opacity-90"
        >
          {isVi ? 'Mở Video Studio' : 'Open Video Studio'}
        </Link>
      </div>
    </div>
  );
}

function B2bLeadsTable({
  locale,
  leads,
}: {
  locale: 'vi' | 'en';
  leads: readonly MaskedB2bLeadRow[];
}) {
  const isVi = locale === 'vi';
  return (
    <div className="overflow-x-auto rounded-2xl border border-border bg-card p-4 shadow-sm lg:col-span-8">
      <h3 className="mb-3 text-sm font-bold text-foreground">
        {isVi ? 'Tệp Doanh Nghiệp B2B (Đã Che Email)' : 'Owned Corporate Leads (PII-Masked)'}
      </h3>
      <table className="w-full text-left text-xs">
        <thead>
          <tr className="border-b border-border text-muted-foreground">
            <th className="py-2 pr-3 font-medium">Email / Domain</th>
            <th className="py-2 pr-3 font-medium">Tier</th>
            <th className="py-2 pr-3 font-medium">{isVi ? 'Xác nhận' : 'Opt-In'}</th>
            <th className="py-2 pr-3 font-medium">Watchdog</th>
            <th className="py-2 pr-3 font-medium">Cross-Sell</th>
            <th className="py-2 font-medium">TCO Link</th>
          </tr>
        </thead>
        <tbody>
          {leads.map((lead) => (
            <tr key={lead.leadId} className="border-b border-border/60 last:border-0">
              <td className="py-2.5 pr-3">
                <span className="font-mono font-semibold text-foreground">{lead.maskedEmail}</span>
                <span className="ml-2 rounded bg-muted px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
                  {lead.emailDomain}
                </span>
              </td>
              <td className="py-2.5 pr-3">
                <span className="rounded-full bg-primary/15 px-2 py-0.5 font-semibold text-primary">
                  {formatLeadTierLabel(lead.leadTier)}
                </span>
              </td>
              <td className="py-2.5 pr-3 text-muted-foreground">
                {lead.consentVerified ? (isVi ? 'Đã xác nhận' : 'Verified') : (isVi ? 'Chờ duyệt' : 'Pending')}
              </td>
              <td className="py-2.5 pr-3 font-mono text-[11px] text-muted-foreground">
                {lead.watchPriceDrift ? 'ON' : 'OFF'}
              </td>
              <td className="py-2.5 pr-3 font-mono text-[11px] text-muted-foreground">
                S{lead.lastCrossSellStage}
              </td>
              <td className="py-2.5">
                {lead.latestScenarioId ? (
                  <Link
                    href={`/${locale}/s/${lead.latestScenarioId}`}
                    className="font-mono text-[11px] font-semibold text-primary underline"
                  >
                    /{locale}/s/{lead.latestScenarioId}
                  </Link>
                ) : (
                  <span className="text-muted-foreground">—</span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function B2bDemandSidebar({
  locale,
  signals,
  invoices,
}: {
  locale: 'vi' | 'en';
  signals: readonly AnonymizedB2bVaultDemandSignal[];
  invoices: readonly MaskedUsdInvoiceRow[];
}) {
  const isVi = locale === 'vi';
  return (
    <div className="space-y-4 lg:col-span-4">
      <div className="rounded-2xl border border-border bg-card p-4 shadow-sm">
        <h3 className="mb-2.5 text-sm font-bold text-foreground">
          {isVi ? 'Top Kèo SaaS Nhu Cầu Whale Cao' : 'Top Whale-Demand SaaS Slugs'}
        </h3>
        {signals.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            {isVi ? 'Chưa có tín hiệu nhu cầu.' : 'No demand signals recorded yet.'}
          </p>
        ) : (
          <ul className="space-y-2 text-xs">
            {signals.map((sig) => (
              <li
                key={sig.slug}
                className="flex items-center justify-between rounded-lg border border-border/70 bg-background px-3 py-2"
              >
                <span className="font-mono font-semibold text-foreground">{sig.slug}</span>
                <span className="font-mono text-[11px] font-bold text-primary">
                  {sig.demandBoostMultiplier.toFixed(2)}x · {sig.whaleScenarioCount}W
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      {invoices.length > 0 && (
        <div className="rounded-2xl border border-border bg-card p-4 shadow-sm">
          <h3 className="mb-2.5 text-sm font-bold text-foreground">
            {isVi ? 'Yêu Cầu Hóa Đơn USD Gần Đây' : 'Recent Pure-USD Invoice Requests'}
          </h3>
          <ul className="space-y-2 text-xs">
            {invoices.map((inv) => (
              <li
                key={inv.invoiceRequestId}
                className="rounded-lg border border-border/70 bg-background px-3 py-2"
              >
                <p className="font-semibold text-foreground">
                  {inv.companyName} · <span className="font-mono text-primary">{inv.tierCode}</span>
                </p>
                <p className="font-mono text-[11px] text-muted-foreground">
                  {inv.maskedEmail} · {inv.status}
                </p>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

export function OpcOwnedB2bVaultSection({ locale, summary }: OpcOwnedB2bVaultSectionProps) {
  const isVi = locale === 'vi';
  const kpiCards = [
    {
      id: 'scenarios',
      label: isVi ? 'Kịch bản TCO đã tạo (/s/...)' : 'Saved TCO Scenarios (/s/...)',
      value: String(summary.totalSavedScenarios),
      sub: isVi ? 'Permalink B2B sở hữu riêng' : 'Owned B2B scenario permalinks',
    },
    {
      id: 'leads',
      label: isVi ? 'Tệp B2B Đã Xác Nhận (Whale / Pro)' : 'Verified B2B Leads (Whale / Pro)',
      value: String(summary.verifiedLeadsCount),
      sub: `${summary.whaleLeadsCount} Whale · ${summary.proLeadsCount} Pro`,
    },
    {
      id: 'watchdog',
      label: isVi ? 'Watchdog Biến Động Giá 24/7 & Bán Chéo 7 Ngách' : '24/7 Price-Drift Watchdogs & 7-Niche Cross-Sell',
      value: String(summary.activeWatchdogLeadsCount),
      sub: `S1:${summary.stage1SentCount} · S2:${summary.stage2SentCount} · S3:${summary.stage3SentCount}`,
    },
    {
      id: 'invoices',
      label: isVi ? 'Yêu Cầu Hóa Đơn B2B Pure-USD' : 'B2B Pure-USD Invoice Requests',
      value: String(summary.usdInvoiceRequestsCount),
      sub: 'Direct USDT / USD Invoice',
    },
  ];
  const isEmpty =
    summary.totalSavedScenarios === 0 &&
    summary.recentMaskedLeads.length === 0 &&
    summary.recentUsdInvoices.length === 0;

  return (
    <section
      data-testid="opc-owned-b2b-vault-section"
      aria-label={isVi ? 'Kho Tệp B2B Stack Vault & Thang Giá Trị 4 Bậc' : 'Owned B2B Stack Vault & 4-Rung Value Ladder'}
      className="mx-auto max-w-7xl space-y-5 px-4 py-6 sm:px-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-foreground">
            {isVi
              ? 'Kho Tệp B2B Stack Vault & Thang Giá Trị OPC 4 Bậc'
              : 'Owned B2B SaaS Stack Vault & 4-Rung OPC Revenue Ladder'}
          </h2>
          <p className="text-xs text-muted-foreground">
            {isVi
              ? 'Email khách hàng được che giấu tự động (PII-masked) và cách ly theo từng workspace.'
              : 'Corporate lead emails are automatically PII-masked and strictly tenant-isolated.'}
          </p>
        </div>
        <span className="rounded-full border border-primary/30 bg-primary/10 px-3 py-1 font-mono text-[11px] font-semibold text-primary">
          {isVi ? 'DỮ LIỆU THỰC D1 · NO FAKE REVENUE' : 'LIVE D1 TRUTH · NO FAKE REVENUE'}
        </span>
      </div>

      <ol className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
        {FOUR_RUNGS.map((item) => (
          <li key={item.rung} className="rounded-xl border border-border bg-card p-3 shadow-sm">
            <span className="font-mono text-[11px] font-bold text-primary">{item.rung}</span>
            <p className="mt-1 text-xs font-semibold text-foreground">{isVi ? item.vi : item.en}</p>
          </li>
        ))}
      </ol>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {kpiCards.map((card) => (
          <div
            key={card.id}
            data-testid={`b2b-vault-kpi-${card.id}`}
            className="rounded-2xl border border-border bg-card p-4 shadow-sm"
          >
            <p className="text-xs font-medium text-muted-foreground">{card.label}</p>
            <p className="mt-2 text-2xl font-bold tabular-nums lining-nums text-foreground">{card.value}</p>
            <p className="mt-1 font-mono text-[11px] text-muted-foreground">{card.sub}</p>
          </div>
        ))}
      </div>

      {isEmpty ? (
        <B2bVaultEmptyState locale={locale} />
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <B2bLeadsTable locale={locale} leads={summary.recentMaskedLeads} />
          <B2bDemandSidebar
            locale={locale}
            signals={summary.topDemandSignals}
            invoices={summary.recentUsdInvoices}
          />
        </div>
      )}

      <OpcSandboxReferralCard locale={locale} />
    </section>
  );
}
