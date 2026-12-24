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

function normalizeActiveAccounts(raw: RawChannelAccountDto[]): ConnectedChannelAccount[] {
  return raw
    .map((a) => ({
      id: a.channelId ?? a.id ?? '',
      provider: a.provider,
      display_name: a.displayName ?? a.display_name ?? null,
      status: a.status ?? null,
    }))
    .filter((a) => Boolean(a.id) && (!a.status || a.status === 'active'));
}

function retainExistingChannelIds(
  prev: string[],
  activeAccounts: ConnectedChannelAccount[],
): string[] {
  const validIds = new Set(activeAccounts.map((a) => a.id));
  return prev.filter((id) => validIds.has(id));
}

function formatDistributeError(err: unknown, locale: string): string {
  if (err instanceof Error && err.name === 'AbortError') {
    return locale === 'vi'
      ? 'Yêu cầu lên lịch phân phối quá thời gian chờ (20 giây). Vui lòng thử lại.'
      : 'Distribution request timed out after 20s. Please try again.';
  }
  if (err instanceof Error) return err.message;
  return locale === 'vi' ? 'Lỗi mạng khi lên lịch phân phối' : 'Network error';
}

async function postVideoDistribution(
  videoId: string,
  channelIds: string[],
  caption: string,
  locale: string,
): Promise<{ jobIds: string[]; error: string | null }> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), DISTRIBUTE_TIMEOUT_MS);

  try {
    const res = await fetch(`/api/v1/videos/${encodeURIComponent(videoId)}/distribute`, {
      method: 'POST',
      credentials: 'include',
      signal: controller.signal,
      headers: { 'Content-Type': 'application/json', ...getCsrfHeaders() },
      body: JSON.stringify({
        channelIds,
        caption: caption.trim() || '#ad',
      }),
    });
    const data = (await res.json().catch(() => ({}))) as { jobIds?: string[]; error?: string };
    if (!res.ok) {
      const fallback = locale === 'vi'
        ? `Lên lịch phân phối thất bại (HTTP ${res.status})`
        : `Distribution failed (HTTP ${res.status})`;
      return { jobIds: [], error: data.error || fallback };
    }
    return { jobIds: data.jobIds ?? [], error: null };
  } catch (err) {
    return { jobIds: [], error: formatDistributeError(err, locale) };
  } finally {
    clearTimeout(timeoutId);
  }
}

function useConnectedChannels(selectedVideoId: string, locale: string) {
  const [accounts, setAccounts] = useState<ConnectedChannelAccount[]>([]);
  const [channelsLoading, setChannelsLoading] = useState(false);
  const [channelsError, setChannelsError] = useState<string | null>(null);
  const [selectedChannelIds, setSelectedChannelIds] = useState<string[]>([]);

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
          const fallback = locale === 'vi'
            ? `Không thể tải danh sách kênh kết nối (HTTP ${res.status})`
            : `Failed to load connected channels (HTTP ${res.status})`;
          setChannelsError(data.error || fallback);
          setAccounts([]);
          return;
        }
        const activeAccounts = normalizeActiveAccounts(data.accounts ?? []);
        setAccounts(activeAccounts);
        setSelectedChannelIds((prev) => retainExistingChannelIds(prev, activeAccounts));
      } catch (err) {
        if (!active) return;
        const fallback = locale === 'vi'
          ? 'Lỗi mạng khi tải danh sách kênh kết nối'
          : 'Network error while loading connected channels';
        setChannelsError(err instanceof Error ? err.message : fallback);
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

  return { accounts, channelsLoading, channelsError, selectedChannelIds, toggleChannelId };
}

function VideoDistributionComposer({
  locale,
  selectedVideoId,
  selectedCampaignId,
  accounts,
  channelsLoading,
  channelsError,
  selectedChannelIds,
  caption,
  distributing,
  distributeError,
  distributedJobIds,
  onToggleChannel,
  onCaptionChange,
  onDistribute,
}: {
  locale: string;
  selectedVideoId: string;
  selectedCampaignId: string;
  accounts: ConnectedChannelAccount[];
  channelsLoading: boolean;
  channelsError: string | null;
  selectedChannelIds: string[];
  caption: string;
  distributing: boolean;
  distributeError: string | null;
  distributedJobIds: string[];
  onToggleChannel: (channelId: string) => void;
  onCaptionChange: (value: string) => void;
  onDistribute: () => void;
}) {
  const isVi = locale === 'vi';
  const scheduleLabel = distributing
    ? (isVi ? 'Đang lên lịch…' : 'Scheduling…')
    : (isVi ? 'Lên lịch phân phối' : 'Schedule Distribution');

  return (
    <section
      data-testid="distribution-video-composer"
      className="rounded-2xl border border-outline-variant/40 bg-surface-container-low p-5 space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-headline text-base font-semibold text-on-surface">
            {isVi ? 'Lên lịch phân phối đa kênh' : 'Schedule Omnichannel Distribution'}
          </h3>
          <p className="text-xs text-on-surface-variant font-mono">
            {isVi ? 'Mã video' : 'Video ID'}: {selectedVideoId}
            {selectedCampaignId
              ? ` • ${isVi ? 'Mã chiến dịch' : 'Campaign ID'}: ${selectedCampaignId}`
              : ''}
          </p>
        </div>
      </div>

      {channelsLoading && (
        <div className="flex items-center gap-2 text-xs text-on-surface-variant">
          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          <span>{isVi ? 'Đang tải các kênh đã kết nối…' : 'Loading connected channels…'}</span>
        </div>
      )}

      {channelsError && (
        <div
          role="alert"
          className="rounded-xl border border-error/30 bg-error-container px-3 py-2 text-xs text-on-error-container"
        >
          {channelsError}
        </div>
      )}

      {!channelsLoading && !channelsError && accounts.length === 0 && (
        <p className="text-xs text-on-surface-variant">
          {isVi
            ? 'Chưa có kênh nào đang hoạt động trong không gian làm việc này. Vui lòng kết nối kênh trước.'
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
                aria-pressed={checked}
                onClick={() => onToggleChannel(account.id)}
                className={`min-h-[44px] rounded-full px-4 py-2 text-xs font-semibold border transition-colors ${
                  checked
                    ? 'bg-primary-container text-on-primary-container border-outline-variant/50'
                    : 'bg-surface-container-lowest text-on-surface-variant border-outline-variant hover:text-on-surface'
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
        onChange={(e) => onCaptionChange(e.target.value)}
        rows={2}
        placeholder={
          isVi
            ? '#ad Mô tả & thông tin tiếp thị liên kết...'
            : '#ad Caption & affiliate disclosure...'
        }
        className="min-h-[44px] w-full rounded-xl border border-outline-variant bg-surface-container-lowest px-3 py-2 text-sm text-on-surface placeholder:text-on-surface-variant"
      />
      {distributeError && (
        <div
          role="alert"
          className="rounded-xl border border-error/30 bg-error-container px-3 py-2 text-xs text-on-error-container"
        >
          {distributeError}
        </div>
      )}
      {distributedJobIds.length > 0 && (
        <div className="flex items-center gap-2 rounded-xl border border-outline-variant/40 bg-secondary-container px-3 py-2 text-xs text-on-secondary-container">
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            {isVi
              ? `Đã lên lịch ${distributedJobIds.length} tác vụ: ${distributedJobIds.join(', ')}`
              : `Scheduled ${distributedJobIds.length} job(s): ${distributedJobIds.join(', ')}`}
          </span>
        </div>
      )}
      <Button
        data-testid="composer-schedule-btn"
        disabled={distributing || selectedChannelIds.length === 0}
        onClick={onDistribute}
        className="min-h-[44px] flex items-center gap-2 rounded-full bg-primary-container text-on-primary-container hover:opacity-90"
      >
        {distributing ? (
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
        ) : (
          <Send className="h-4 w-4" aria-hidden="true" />
        )}
        {scheduleLabel}
      </Button>
    </section>
  );
}

export function PublishQueueClient({ embedded = false }: { embedded?: boolean } = {}) {
  const t = useTranslations('publish.queue');
  const common = useTranslations('common');
  const locale = useLocale();
  const searchParams = useSearchParams();
  const selectedVideoId = searchParams.get('videoId')?.trim() || '';
  const selectedCampaignId = searchParams.get('campaignId')?.trim() || '';

  const [caption, setCaption] = useState('#ad ');
  const [distributing, setDistributing] = useState(false);
  const [distributeError, setDistributeError] = useState<string | null>(null);
  const [distributedJobIds, setDistributedJobIds] = useState<string[]>([]);

  const {
    accounts,
    channelsLoading,
    channelsError,
    selectedChannelIds,
    toggleChannelId,
  } = useConnectedChannels(selectedVideoId, locale);

  const {
    jobs,
    isLoading,
    error,
    showApprovalBanner,
    approvingJobId,
    retryingJobId,
    fetchJobs,
    handleApprove,
    handleRetry,
  } = usePublishQueue(locale, {
    videoId: selectedVideoId || undefined,
    campaignId: selectedCampaignId || undefined,
  });

  const handleDistribute = async () => {
    if (!selectedVideoId || selectedChannelIds.length === 0) return;
    setDistributing(true);
    setDistributeError(null);
    setDistributedJobIds([]);

    const result = await postVideoDistribution(
      selectedVideoId,
      selectedChannelIds,
      caption,
      locale,
    );
    setDistributing(false);
    if (result.error) {
      setDistributeError(result.error);
      return;
    }
    setDistributedJobIds(result.jobIds);
    await fetchJobs();
  };

  if (isLoading) {
    return (
      <div className="font-body py-12 flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="w-8 h-8 animate-spin text-secondary" aria-hidden="true" />
          <p className="text-sm text-on-surface-variant">{t('loading') || 'Loading publish queue...'}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="font-body w-full space-y-6 p-2 sm:p-4 text-on-surface">
      <div className={`flex flex-wrap items-center gap-4 ${embedded ? 'justify-end' : 'justify-between'}`}>
        {!embedded && (
          <div className="min-w-0">
            <h2 className="font-headline text-xl font-semibold tracking-tight text-on-surface">
              {t('title') || 'Publish Queue'}
            </h2>
            <p className="text-sm text-on-surface-variant mt-1">
              {t('subtitle') || 'Monitor and manage omnichannel publish jobs (YouTube, TikTok, Instagram, Facebook, LinkedIn)'}
            </p>
          </div>
        )}
        <Button
          variant="outline"
          onClick={fetchJobs}
          className="min-h-[44px] flex items-center gap-2 rounded-full border-outline-variant bg-surface-container-high text-on-surface hover:bg-surface-container-highest"
        >
          <RefreshCw className="w-4 h-4" aria-hidden="true" />
          {common('refresh') || 'Refresh'}
        </Button>
      </div>

      {selectedVideoId && (
        <VideoDistributionComposer
          locale={locale}
          selectedVideoId={selectedVideoId}
          selectedCampaignId={selectedCampaignId}
          accounts={accounts}
          channelsLoading={channelsLoading}
          channelsError={channelsError}
          selectedChannelIds={selectedChannelIds}
          caption={caption}
          distributing={distributing}
          distributeError={distributeError}
          distributedJobIds={distributedJobIds}
          onToggleChannel={toggleChannelId}
          onCaptionChange={setCaption}
          onDistribute={() => void handleDistribute()}
        />
      )}

      {!embedded && showApprovalBanner && (
        <QueueApprovalBanner
          title={t('approvalBanner.title')}
          message={t('approvalBanner.message')}
          note={t('approvalBanner.note')}
        />
      )}

      {error && (
        <div
          role="alert"
          className="rounded-2xl border border-error/30 bg-error-container p-4 text-on-error-container flex flex-wrap items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 shrink-0" aria-hidden="true" />
            <span className="text-sm font-medium">{error}</span>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={fetchJobs}
            className="min-h-[44px] rounded-full border-outline-variant bg-surface-container-lowest text-on-surface hover:bg-surface-container-high"
          >
            {common('retry') || 'Retry'}
          </Button>
        </div>
      )}

      <div className="bg-surface-container-lowest border border-outline-variant/30 rounded-2xl overflow-hidden">
        <QueueTable
          jobs={jobs}
          locale={locale}
          approvingJobId={approvingJobId}
          retryingJobId={retryingJobId}
          onApprove={handleApprove}
          onRetry={handleRetry}
          t={t}
        />
      </div>

      {!embedded && <QueueLegend t={t} />}
    </div>
  );
}
