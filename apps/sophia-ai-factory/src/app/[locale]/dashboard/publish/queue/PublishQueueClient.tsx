'use client';

import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useTranslations, useLocale } from 'next-intl';
import { RefreshCw, Loader2, AlertTriangle, Send, CheckCircle2 } from 'lucide-react';
import { Button } from '@/seed/components/ui/button';
import { getCsrfHeaders } from '@/seed/security/use-csrf-token';
import {
  QueueApprovalBanner,
  QueueTable,
  QueueLegend,
} from './modules';
import { usePublishQueue } from './use-publish-queue';

const COMPOSER_PROVIDERS = ['youtube', 'facebook', 'tiktok', 'instagram', 'linkedin'] as const;

export function PublishQueueClient() {
  const t = useTranslations('publish.queue');
  const common = useTranslations('common');
  const locale = useLocale();
  const searchParams = useSearchParams();
  const selectedVideoId = searchParams.get('videoId')?.trim() || '';

  const [selectedProviders, setSelectedProviders] = useState<string[]>(['youtube', 'facebook']);
  const [caption, setCaption] = useState('#ad ');
  const [connectedProviders, setConnectedProviders] = useState<string[]>([]);
  const [distributing, setDistributing] = useState(false);
  const [distributeError, setDistributeError] = useState<string | null>(null);
  const [distributedJobIds, setDistributedJobIds] = useState<string[]>([]);

  const {
    jobs,
    isLoading,
    error,
    showApprovalBanner,
    approvingJobId,
    fetchJobs,
    handleApprove,
    handleRetry,
  } = usePublishQueue(locale);

  useEffect(() => {
    if (!selectedVideoId) return;
    let active = true;
    fetch('/api/v1/integrations/channels', { credentials: 'include' })
      .then((res) => (res.ok ? (res.json() as Promise<{ channels?: Array<{ provider?: string }> }>) : null))
      .then((data) => {
        if (!active || !data?.channels) return;
        setConnectedProviders(
          data.channels.map((c) => String(c.provider || '').toLowerCase()).filter(Boolean),
        );
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [selectedVideoId]);

  const toggleProvider = (provider: string) => {
    setSelectedProviders((prev) =>
      prev.includes(provider) ? prev.filter((p) => p !== provider) : [...prev, provider],
    );
  };

  const handleDistribute = async () => {
    if (!selectedVideoId || selectedProviders.length === 0) return;
    setDistributing(true);
    setDistributeError(null);
    setDistributedJobIds([]);
    try {
      const res = await fetch(`/api/v1/videos/${encodeURIComponent(selectedVideoId)}/distribute`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', ...getCsrfHeaders() },
        body: JSON.stringify({
          channelProviders: selectedProviders,
          caption: caption.trim() || '#ad',
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { jobIds?: string[]; error?: string };
      if (!res.ok) {
        setDistributeError(data.error || `Distribution failed (HTTP ${res.status})`);
        return;
      }
      setDistributedJobIds(data.jobIds ?? []);
      await fetchJobs();
    } catch (err) {
      setDistributeError(err instanceof Error ? err.message : 'Network error');
    } finally {
      setDistributing(false);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
          <p className="text-muted-foreground">{t('loading') || 'Loading publish queue...'}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-7xl mx-auto px-4 py-8">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-3xl font-bold text-foreground">{t('title') || 'Publish Queue'}</h1>
            <p className="text-muted-foreground mt-1">
              {t('subtitle') || 'Monitor and manage omnichannel publish jobs (YouTube, TikTok, Instagram, Facebook, LinkedIn)'}
            </p>
          </div>
          <Button variant="outline" onClick={fetchJobs} className="flex items-center gap-2">
            <RefreshCw className="w-4 h-4" />
            {common('refresh') || 'Refresh'}
          </Button>
        </div>

        {selectedVideoId && (
          <section
            data-testid="distribution-video-composer"
            className="mb-6 rounded-2xl border border-primary/30 bg-card p-5 shadow-sm space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-foreground">
                  {locale === 'vi' ? 'Lên lịch phân phối đa kênh' : 'Schedule Omnichannel Distribution'}
                </h2>
                <p className="text-xs text-muted-foreground font-mono">
                  Video ID: {selectedVideoId}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {COMPOSER_PROVIDERS.map((provider) => {
                const checked = selectedProviders.includes(provider);
                const isConnected = connectedProviders.includes(provider);
                return (
                  <button
                    key={provider}
                    type="button"
                    data-testid={`composer-provider-${provider}`}
                    onClick={() => toggleProvider(provider)}
                    className={`rounded-full px-3 py-1.5 text-xs font-semibold border transition-colors ${
                      checked
                        ? 'bg-primary text-primary-foreground border-primary'
                        : 'bg-background text-muted-foreground border-border hover:text-foreground'
                    }`}
                  >
                    {provider.toUpperCase()} {isConnected ? '• Connected' : ''}
                  </button>
                );
              })}
            </div>
            <textarea
              data-testid="composer-caption-input"
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              rows={2}
              placeholder="#ad Caption & affiliate disclosure..."
              className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground"
            />
            {distributeError && (
              <div role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                {distributeError}
              </div>
            )}
            {distributedJobIds.length > 0 && (
              <div className="flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300">
                <CheckCircle2 className="h-4 w-4" />
                <span>Scheduled {distributedJobIds.length} job(s): {distributedJobIds.join(', ')}</span>
              </div>
            )}
            <Button
              data-testid="composer-schedule-btn"
              disabled={distributing || selectedProviders.length === 0}
              onClick={() => void handleDistribute()}
              className="flex items-center gap-2"
            >
              {distributing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              {distributing
                ? (locale === 'vi' ? 'Đang lên lịch…' : 'Scheduling…')
                : (locale === 'vi' ? 'Lên lịch phân phối' : 'Schedule Distribution')}
            </Button>
          </section>
        )}

        {showApprovalBanner && (
          <QueueApprovalBanner
            title={t('approvalBanner.title')}
            message={t('approvalBanner.message')}
            note={t('approvalBanner.note')}
          />
        )}

        {error && (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg text-red-700 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-5 h-5" />
              <span>{error}</span>
            </div>
            <Button variant="outline" size="sm" onClick={fetchJobs}>
              {common('retry') || 'Retry'}
            </Button>
          </div>
        )}

        <div className="bg-card border border-border rounded-xl overflow-hidden">
          <QueueTable
            jobs={jobs}
            locale={locale}
            approvingJobId={approvingJobId}
            onApprove={handleApprove}
            onRetry={handleRetry}
            t={t}
          />
        </div>

        <QueueLegend t={t} />
      </div>
    </div>
  );
}
