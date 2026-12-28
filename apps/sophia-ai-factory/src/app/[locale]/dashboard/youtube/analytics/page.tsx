/**
 * YouTube Analytics — performance insights (24h / 7d / 30d metrics).
 * Server Component: aggregates snapshots by measurement window.
 */

import { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { getCurrentUser } from '@/seed/auth/better-auth-session';
import { OpcFiveStageAutopilotRail } from '@/components/opc/opc-five-stage-autopilot-rail';
import { OpcPostPublishPatrolConsole } from '@/components/opc/opc-post-publish-patrol-console';
import { listSnapshots, parseJson } from '../data';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('youtube');
  return { title: t('navAnalytics'), description: t('performance') };
}

interface MetricSummary {
  count: number;
  totalViews: number;
  totalImpressions: number;
  totalWatchMinutes: number;
  avgCTR: number;
  avgRetention: number;
  avgEngagement: number;
}

function summarize(snapshots: Array<{ metrics: string }>): MetricSummary {
  const summary: MetricSummary = {
    count: 0,
    totalViews: 0,
    totalImpressions: 0,
    totalWatchMinutes: 0,
    avgCTR: 0,
    avgRetention: 0,
    avgEngagement: 0,
  };
  for (const snap of snapshots) {
    const metrics = parseJson(snap.metrics, {} as Record<string, number>);
    summary.count += 1;
    summary.totalViews += Number(metrics.views) || 0;
    summary.totalImpressions += Number(metrics.impressions) || 0;
    summary.totalWatchMinutes +=
      Number(metrics.estimatedMinutesWatched ?? metrics.watchMinutes) || 0;
    summary.avgCTR += Number(metrics.ctr) || 0;
    summary.avgRetention += Number(metrics.retention) || 0;
    summary.avgEngagement += Number(metrics.engagementRate) || 0;
  }
  if (summary.count > 0) {
    summary.avgCTR /= summary.count;
    summary.avgRetention /= summary.count;
    summary.avgEngagement /= summary.count;
  }
  return summary;
}

function MetricCard({ label, value, helper }: { label: string; value: string; helper?: string }) {
  return (
    <div className="rounded-lg border border-border bg-background p-4">
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <p className="mt-1 text-lg font-semibold tabular-nums lining-nums text-foreground">{value}</p>
      {helper && <p className="mt-1 text-[11px] text-muted-foreground">{helper}</p>}
    </div>
  );
}

export default async function YoutubeAnalyticsPage(props?: {
  params?: Promise<{ locale?: string }>;
}) {
  const resolvedParams = props?.params ? await props.params : undefined;
  const locale = resolvedParams?.locale === 'en' ? 'en' : 'vi';
  const t = await getTranslations('youtube');
  const user = await getCurrentUser();

  if (!user) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-6">
        <p className="text-sm text-destructive">{t('loading')}</p>
      </div>
    );
  }

  const snapshots = await listSnapshots(user.id, 200);

  const windows: Array<{ label: string; key: string }> = [
    { label: t('window24h'), key: '24h' },
    { label: t('window7d'), key: '7d' },
    { label: t('window30d'), key: '30d' },
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-6">
      <OpcFiveStageAutopilotRail locale={locale} activeStage={4} />

      <header>
        <h1 className="text-2xl font-bold text-foreground">{t('performance')}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{t('overviewDescription')}</p>
      </header>

      <OpcPostPublishPatrolConsole locale={locale} />

      {snapshots.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border bg-card p-8 text-center">
          <p className="text-sm text-muted-foreground">{t('noAnalytics')}</p>
        </div>
      ) : (
        <div className="space-y-6">
          {windows.map((window) => {
            const windowSnapshots = snapshots.filter(
              (s) => s.measurementWindow === window.key,
            );
            const summary = summarize(windowSnapshots);

            return (
              <section key={window.key} className="rounded-lg border border-border bg-background p-4">
                <h2 className="text-sm font-semibold text-foreground">{window.label}</h2>
                <p className="mt-1 text-xs text-muted-foreground">
                  {summary.count} snapshot{summary.count === 1 ? '' : 's'}
                </p>
                <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                  <MetricCard label={t('views')} value={summary.totalViews.toLocaleString()} />
                  <MetricCard label={t('impressions')} value={summary.totalImpressions.toLocaleString()} />
                  <MetricCard label={t('ctr')} value={`${summary.avgCTR.toFixed(2)}%`} />
                  <MetricCard label={t('retention')} value={`${summary.avgRetention.toFixed(1)}%`} />
                  <MetricCard
                    label={t('watchMinutes')}
                    value={Math.round(summary.totalWatchMinutes).toLocaleString()}
                  />
                  <MetricCard label={t('engagement')} value={`${summary.avgEngagement.toFixed(2)}%`} />
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}