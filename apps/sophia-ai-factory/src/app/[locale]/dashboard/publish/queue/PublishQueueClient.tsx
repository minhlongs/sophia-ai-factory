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

const DISTRIBUTE_TIMEOUT_MS = 20_000;

interface ConnectedChannelAccount {
  id: string;
  provider: string;
  display_name?: string | null;
  status?: string | null;
}

interface RawChannelAccountDto {
  id?: string;
  channelId?: string;
  provider: string;
  display_name?: string | null;
  displayName?: string | null;
  status?: string | null;
}

export function PublishQueueClient() {
  const t = useTranslations('publish.queue');
  const common = useTranslations('common');
  const locale = useLocale();
  const searchParams = useSearchParams();
  const selectedVideoId = searchParams.get('videoId')?.trim() || '';
  const selectedCampaignId = searchParams.get('campaignId')?.trim() || '';

  const [accounts, setAccounts] = useState<ConnectedChannelAccount[]>([]);
  const [channelsLoading, setChannelsLoading] = useState(false);
  const [channelsError, setChannelsError] = useState<string | null>(null);
  const [selectedChannelIds, setSelectedChannelIds] = useState<string[]>([]);
  const [caption, setCaption] = useState('#ad ');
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
  } = usePublishQueue(locale, {
    videoId: selectedVideoId || undefined,
    campaignId: selectedCampaignId || undefined,
  });

  useEffect(() => {
    if (!selectedVideoId) return;
    let active = true;
    const loadChannels = async () => {
      setChannelsLoading(true);
      setChannelsError(null);
      try {
        const res = await fetch('/api/v1/integrations/channels', { credentials: 'include' });
        const data = (await res.json().catch(() => ({}))) as {
          accounts?: RawChannelAccountDto[];
          error?: string;
        };
        if (!active) return;
        if (!res.ok) {
          setChannelsError(
            data.error ||
              (locale === 'vi'
                ? `Không thể tải danh sách kênh kết nối (HTTP ${res.status})`
                : `Failed to load connected channels (HTTP ${res.status})`),
          );
          setAccounts([]);
          return;
        }
        const activeAccounts: ConnectedChannelAccount[] = (data.accounts ?? [])
          .map((a) => ({
            id: a.channelId ?? a.id ?? '',
            provider: a.provider,
            display_name: a.displayName ?? a.display_name ?? null,
            status: a.status ?? null,
          }))
          .filter((a) => Boolean(a.id) && (!a.status || a.status === 'active'));
        setAccounts(activeAccounts);
        setSelectedChannelIds((prev) =>
          prev.filter((id) => activeAccounts.some((a) => a.id === id)),
        );
      } catch (err) {
        if (!active) return;
        setChannelsError(
          err instanceof Error
            ? err.message
            : (locale === 'vi'
              ? 'Lỗi mạng khi tải danh sách kênh kết nối'
              : 'Network error while loading connected channels'),
        );
        setAccounts([]);
      } finally {
        if (active) setChannelsLoading(false);
      }
    };
    void loadChannels();
    return () => {
      active = false;
    };
  }, [selectedVideoId, locale]);

  const toggleChannelId = (channelId: string) => {
    setSelectedChannelIds((prev) =>
      prev.includes(channelId) ? prev.filter((id) => id !== channelId) : [...prev, channelId],
    );
  };

  const handleDistribute = async () => {
    if (!selectedVideoId || selectedChannelIds.length === 0) return;
    setDistributing(true);
    setDistributeError(null);
    setDistributedJobIds([]);

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), DISTRIBUTE_TIMEOUT_MS);

    try {
      const res = await fetch(`/api/v1/videos/${encodeURIComponent(selectedVideoId)}/distribute`, {
        method: 'POST',
        credentials: 'include',
        signal: controller.signal,
        headers: { 'Content-Type': 'application/json', ...getCsrfHeaders() },
        body: JSON.stringify({
          channelIds: selectedChannelIds,
          caption: caption.trim() || '#ad',
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { jobIds?: string[]; error?: string };
      if (!res.ok) {
        setDistributeError(
          data.error ||
            (locale === 'vi'
              ? `Lên lịch phân phối thất bại (HTTP ${res.status})`
              : `Distribution failed (HTTP ${res.status})`),
        );
        return;
      }
      setDistributedJobIds(data.jobIds ?? []);
      await fetchJobs();
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        setDistributeError(
          locale === 'vi'
            ? 'Yêu cầu lên lịch phân phối quá thời gian chờ (20 giây). Vui lòng thử lại.'
            : 'Distribution request timed out after 20s. Please try again.',
        );
      } else {
        setDistributeError(
          err instanceof Error
            ? err.message
            : (locale === 'vi' ? 'Lỗi mạng khi lên lịch phân phối' : 'Network error'),
        );
      }
    } finally {
      clearTimeout(timeoutId);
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
                  {selectedCampaignId ? ` • Campaign ID: ${selectedCampaignId}` : ''}
                </p>
              </div>
            </div>

            {channelsLoading && (
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>
                  {locale === 'vi' ? 'Đang tải các kênh đã kết nối…' : 'Loading connected channels…'}
                </span>
              </div>
            )}

            {channelsError && (
              <div
                role="alert"
                className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive"
              >
                {channelsError}
              </div>
            )}

            {!channelsLoading && !channelsError && accounts.length === 0 && (
              <p className="text-xs text-muted-foreground">
                {locale === 'vi'
                  ? 'Chưa có kênh nào đang hoạt động trong workspace này. Vui lòng kết nối kênh trước.'
                  : 'No active channels connected in this workspace. Connect a channel first.'}
              </p>
            )}

            {accounts.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {accounts.map((account) => {
                  const checked = selectedChannelIds.includes(account.id);
                  const label = account.display_name
                    ? `${account.provider.toUpperCase()} • ${account.display_name}`
                    : `${account.provider.toUpperCase()} • ${account.id.slice(0, 8)}`;
                  return (
                    <button
                      key={account.id}
                      type="button"
                      data-testid={`composer-channel-${account.id}`}
                      onClick={() => toggleChannelId(account.id)}
                      className={`rounded-full px-3 py-1.5 text-xs font-semibold border transition-colors ${
                        checked
                          ? 'bg-primary text-primary-foreground border-primary'
                          : 'bg-background text-muted-foreground border-border hover:text-foreground'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            )}

            <textarea
              data-testid="composer-caption-input"
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              rows={2}
              placeholder={
                locale === 'vi'
                  ? '#ad Mô tả & thông tin tiếp thị liên kết...'
                  : '#ad Caption & affiliate disclosure...'
              }
              className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground"
            />
            {distributeError && (
              <div
                role="alert"
                className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive"
              >
                {distributeError}
              </div>
            )}
            {distributedJobIds.length > 0 && (
              <div className="flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300">
                <CheckCircle2 className="h-4 w-4" />
                <span>
                  {locale === 'vi'
                    ? `Đã lên lịch ${distributedJobIds.length} tác vụ: ${distributedJobIds.join(', ')}`
                    : `Scheduled ${distributedJobIds.length} job(s): ${distributedJobIds.join(', ')}`}
                </span>
              </div>
            )}
            <Button
              data-testid="composer-schedule-btn"
              disabled={distributing || selectedChannelIds.length === 0}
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
          <div
            role="alert"
            className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg text-red-700 flex items-center justify-between"
          >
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
