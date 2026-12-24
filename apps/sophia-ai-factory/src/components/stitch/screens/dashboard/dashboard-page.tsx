'use client';

import React, { useState } from 'react';
import { Download, Loader2, Plus } from 'lucide-react';
import { Button } from '@/components/stitch';
import { useLocale, useTranslations } from 'next-intl';
import { StudioCommandPalette } from '@/components/studio-kit/studio-command-palette';
import type { DashboardData, DashboardMetric } from '@/forest/dashboard/types';
import type { SystemReadiness } from '@/tree/readiness/readiness-checker';
import { DashboardNextStepBanner } from '@/forest/dashboard/dashboard-next-step-banner';
import { DashboardOnboardingBanner } from './dashboard-onboarding-banner';
import { DashboardControlDeckBanner } from './dashboard-control-deck-banner';
import { LocalEngineSetupGuide } from '@/components/dashboard/local-engine-setup-guide';
import { DashboardMetricsGrid } from './dashboard-metrics-grid';
import { DashboardRevenueChart } from './dashboard-revenue-chart';
import { DashboardAffiliatesCard } from './dashboard-affiliates-card';
import { DashboardSourcesDrawer } from './dashboard-sources-drawer';
import {
  DashboardTransactionsCard,
  type DashboardTransactionItem,
} from './dashboard-transactions-card';
import { DataStateBoundary } from '@/components/stitch/ui/data-state-boundary';

interface DashboardPageProps {
  initialData?: DashboardData;
  /**
   * True when the dashboard aggregator failed. Kept separate from
   * `initialData` being absent because of a successful load of an account that
   * simply has no data yet: a failed load must not render as zero KPIs.
   */
  loadFailed?: boolean;
  readiness?: SystemReadiness | null;
}

interface DashboardHeaderProps {
  t: (key: string) => string;
  studioLocale: 'vi' | 'en';
  exportStatus: 'idle' | 'loading' | 'success' | 'error';
  exportMessage: string | null;
  onExportData: () => void;
}

function DashboardHeader({
  t,
  studioLocale,
  exportStatus,
  exportMessage,
  onExportData,
}: DashboardHeaderProps) {
  return (
    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 min-w-0">
      <div className="min-w-0">
        <p className="eyebrow !mb-1.5">
          <span className="dot" aria-hidden="true" />
          <span>{t('eyebrow')}</span>
        </p>
        <h1 className="text-2xl font-bold text-foreground dark:text-white tracking-tight">{t('title')}</h1>
        <p className="text-sm text-muted-foreground mt-0.5">{t('subtitle')}</p>
      </div>
      <div className="flex flex-col items-end gap-2 shrink-0">
        <div className="flex flex-wrap items-center gap-3">
          <Button
            type="button"
            variant="outline"
            onClick={onExportData}
            disabled={exportStatus === 'loading'}
            iconLeft={
              exportStatus === 'loading' ? (
                <Loader2 className="w-4 h-4 shrink-0 animate-spin" />
              ) : (
                <Download className="w-4 h-4 shrink-0" />
              )
            }
            className="whitespace-nowrap min-h-[44px]"
            data-testid="dashboard-export-data-btn"
          >
            {exportStatus === 'loading'
              ? studioLocale === 'vi'
                ? 'Đang xuất…'
                : 'Exporting…'
              : t('actions.exportData')}
          </Button>
          <Button
            href="/dashboard/monetization"
            iconLeft={<Plus className="w-4 h-4 shrink-0" />}
            className="whitespace-nowrap min-h-[44px]"
          >
            {t('actions.addProduct')}
          </Button>
        </div>
        {exportStatus === 'success' && exportMessage && (
          <p
            role="status"
            data-testid="dashboard-export-status"
            className="text-xs text-emerald-700 dark:text-emerald-400"
          >
            {exportMessage}
          </p>
        )}
        {exportStatus === 'error' && exportMessage && (
          <p
            role="alert"
            data-testid="dashboard-export-error"
            className="text-xs text-destructive"
          >
            {exportMessage}
          </p>
        )}
      </div>
    </div>
  );
}

export default function DashboardPage({ initialData, loadFailed, readiness }: DashboardPageProps) {
  const rawLocale = useLocale();
  const studioLocale: 'vi' | 'en' = rawLocale === 'en' ? 'en' : 'vi';
  let t: (key: string) => string;
  try {
    const hookT = useTranslations('stitch.dashboard');
    t = (key: string) => hookT(key);
  } catch {
    t = (key: string) => key;
  }

  // A failed load is not an empty account. Rendering the zero fallback here
  // would tell a customer their numbers are zero when we simply do not know.
  const metrics: DashboardMetric[] | undefined = loadFailed
    ? undefined
    : initialData?.metrics;

  // Zero-mock affiliates: empty if none provided
  const topAffiliates = initialData?.topAffiliates || [];

  // Same rule as the metrics: no recent activity data after a failed load is
  // "unknown", not "nothing happened".
  const recentTransactions: DashboardTransactionItem[] | undefined = loadFailed
    ? undefined
    : initialData?.recentActivities?.map((a) => ({
        id: a.id,
        date: a.date,
        customer: a.description,
        amount: a.amount || (a.type === 'campaign' ? 'AI Video Mission' : '$0.00'),
        status: a.status,
      }));

  const [exportStatus, setExportStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [exportMessage, setExportMessage] = useState<string | null>(null);

  const handleExportData = async () => {
    setExportStatus('loading');
    setExportMessage(null);
    try {
      const res = await fetch('/api/v1/analytics/export?format=csv', {
        method: 'GET',
        credentials: 'same-origin',
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { message?: string; error?: string };
        const fallback =
          studioLocale === 'vi'
            ? 'Không thể xuất dữ liệu CSV. Vui lòng thử lại.'
            : 'Unable to export CSV data. Please try again.';
        setExportStatus('error');
        setExportMessage(body.message || body.error || fallback);
        return;
      }

      const csvText = await res.text();
      const disposition = res.headers.get('Content-Disposition') || '';
      const filenameMatch = disposition.match(/filename="?([^";]+)"?/i);
      const filename = filenameMatch?.[1] || `sophia-analytics-${new Date().toISOString().slice(0, 10)}.csv`;

      const blob = new Blob([csvText], { type: 'text/csv;charset=utf-8;' });
      const objectUrl = URL.createObjectURL(blob);
      try {
        const link = document.createElement('a');
        link.href = objectUrl;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        link.remove();
      } finally {
        URL.revokeObjectURL(objectUrl);
      }

      setExportStatus('success');
      setExportMessage(
        studioLocale === 'vi'
          ? `Đã xuất báo cáo ${filename}.`
          : `Exported ${filename}.`,
      );
    } catch {
      setExportStatus('error');
      setExportMessage(
        studioLocale === 'vi'
          ? 'Lỗi kết nối khi xuất dữ liệu CSV.'
          : 'Network error while exporting CSV data.',
      );
    }
  };

  return (
    <div className="space-y-6" data-testid="dashboard-overview-content">
      {/* Dashboard Page Header */}
      <DashboardHeader
        t={t}
        studioLocale={studioLocale}
        exportStatus={exportStatus}
        exportMessage={exportMessage}
        onExportData={handleExportData}
      />

      {/* Single context-aware action banner (never stack two redundant banners) */}
      {readiness?.readyForMissions ? (
        <DashboardNextStepBanner readiness={readiness} initialData={initialData} />
      ) : (
        <DashboardOnboardingBanner readiness={readiness} />
      )}

      {loadFailed && (
        <DataStateBoundary
          state="error"
          isVi={studioLocale === 'vi'}
          testId="dashboard-load-error-boundary"
        />
      )}

      <DataStateBoundary state="live" testId="dashboard-data-boundary">
        {/* Spatial Bento Executive KPI Grid */}
        <DashboardMetricsGrid metrics={metrics} />

        {/* Promoted Above-the-Fold: Realtime 34-Engine A-to-Z Pipeline Runner */}
        <div id="live-pipeline" className="mt-6">
          <StudioCommandPalette locale={studioLocale} />
        </div>

        {/* Analytics & Activity Bento (below-the-fold containment) */}
        <div className="mwg-offscreen-section grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8 mt-6">
          <DashboardRevenueChart
            // Keep "the server reported nothing" distinct from "the load failed":
            // an empty array is a real verified-empty period, whereas `undefined`
            // makes the chart say the figure is unavailable instead of $0.
            data={loadFailed ? undefined : initialData?.revenueData}
          />
          <DashboardAffiliatesCard affiliates={topAffiliates} />
        </div>

        {/* Recent Activity Table */}
        <div className="mwg-offscreen-section">
          <DashboardTransactionsCard transactions={recentTransactions} />
        </div>
      </DataStateBoundary>

      <details
        data-testid="dashboard-advanced-tools"
        className="rounded-2xl border border-border bg-muted/20 p-4"
      >
        <summary className="cursor-pointer text-sm font-medium text-muted-foreground">
          {t('advanced.localEngineLabel')}
        </summary>
        <div className="mt-4 space-y-4">
          <DashboardSourcesDrawer
            t={t}
            dataTruthState={
              loadFailed
                ? 'error'
                : initialData?.metrics && initialData.metrics.length > 0
                  ? 'live'
                  : 'verified_empty'
            }
          />
          <DashboardControlDeckBanner />
          <LocalEngineSetupGuide />
        </div>
      </details>
    </div>
  );
}
