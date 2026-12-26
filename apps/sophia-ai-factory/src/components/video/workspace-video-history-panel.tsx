'use client';

/**
 * Workspace Video History Panel — displays unified generated MP4 videos
 * from both Sun Tzu Niche Studio (`affiliate_media_artifacts`) and Video Studio (`videos`).
 *
 * Uses semantic DS-MKT-01 tokens only (zero raw hex colors), >= 44px touch targets,
 * and JetBrains Mono for technical IDs, durations, and file sizes.
 *
 * @module components/video/workspace-video-history-panel
 */

import React, { useCallback, useEffect, useState } from 'react';
import { ChevronDown, ChevronUp, ExternalLink, Film, RefreshCw } from 'lucide-react';

export interface WorkspaceVideoHistoryEntry {
  id: string;
  title?: string | null;
  status?: string | null;
  display_status?: string | null;
  video_url?: string | null;
  duration_sec?: number | null;
  byte_size?: number | null;
  campaign_id?: string | null;
  affiliate_target_url?: string | null;
  created_at?: string | number | null;
  source?: 'niche_studio' | 'video_studio' | 'zai_cli' | string;
}

export interface WorkspaceVideoHistoryPanelProps {
  locale: 'vi' | 'en';
  refreshKey?: string | number;
}

function formatBytes(bytes: number | null | undefined): string | null {
  if (typeof bytes !== 'number' || !Number.isFinite(bytes) || bytes <= 0) return null;
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

function formatCreatedAt(raw: string | number | null | undefined, locale: 'vi' | 'en'): string {
  if (!raw) return '—';
  const dt = new Date(raw);
  if (Number.isNaN(dt.getTime())) return '—';
  return new Intl.DateTimeFormat(locale === 'vi' ? 'vi-VN' : 'en-US', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(dt);
}

function resolveVideoFormatBadge(
  video: WorkspaceVideoHistoryEntry,
  isVi: boolean,
): { readonly ratio: '16:9' | '9:16'; readonly label: string } | null {
  const title = video.title ?? '';
  const isLongFormat =
    title.includes('16:9') || title.includes('[Long') || (video.duration_sec ?? 0) >= 65;
  if (isLongFormat) {
    return {
      ratio: '16:9',
      label: isVi ? 'Dài · Chốt Đơn' : 'Long · Closer',
    };
  }
  if (video.source === 'zai_cli') {
    return {
      ratio: '9:16',
      label: isVi ? 'Ngắn · Thu Phễu' : 'Short · Funnel',
    };
  }
  return null;
}

function VideoHistoryCard({
  video,
  locale,
  isVi,
}: {
  video: WorkspaceVideoHistoryEntry;
  locale: 'vi' | 'en';
  isVi: boolean;
}) {
  const playableUrl =
    typeof video.video_url === 'string' && video.video_url.startsWith('https://')
      ? video.video_url
      : null;
  const isPendingPublish = video.display_status === 'rendered_pending_publish';
  const sizeLabel = formatBytes(video.byte_size);
  const formatBadge = resolveVideoFormatBadge(video, isVi);

  return (
    <article className="rounded-xl border border-border bg-muted/30 p-4 flex flex-col gap-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-foreground leading-snug truncate">
            {video.title || video.campaign_id || video.id}
          </h3>
          <p className="font-mono text-[11px] text-muted-foreground mt-0.5 truncate">
            {video.campaign_id ?? video.id}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          {formatBadge && (
            <span className="inline-flex items-center gap-1 rounded-full border border-border bg-secondary/15 px-2.5 py-0.5 text-[11px] font-medium text-foreground">
              <span className="font-mono text-[10px]">{formatBadge.ratio}</span>
              <span>{formatBadge.label}</span>
            </span>
          )}
          {video.source === 'zai_cli' && (
            <span className="rounded-full bg-muted px-2 py-0.5 font-mono text-[10px] font-medium text-foreground">
              ZAi CLI · MCP
            </span>
          )}
          <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-[11px] font-medium text-primary">
            {isPendingPublish
              ? isVi
                ? 'Đã tạo MP4 (Chờ nối kênh đăng)'
                : 'MP4 Ready (Connect Publish Channel)'
              : isVi
                ? 'MP4 Sẵn Sàng'
                : 'MP4 Ready'}
          </span>
        </div>
      </div>

      {playableUrl && (
        <video
          controls
          preload="metadata"
          src={playableUrl}
          className="w-full max-h-[300px] rounded-lg border border-border bg-background"
        />
      )}

      <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-muted-foreground">
        <span>{formatCreatedAt(video.created_at, locale)}</span>
        {typeof video.duration_sec === 'number' && video.duration_sec > 0 && (
          <span>• {video.duration_sec}s</span>
        )}
        {sizeLabel && <span>• {sizeLabel}</span>}
      </div>

      {video.affiliate_target_url && (
        <p className="font-mono text-[11px] text-muted-foreground truncate">
          {video.affiliate_target_url}
        </p>
      )}

      {playableUrl && (
        <div className="mt-auto pt-1">
          <a
            href={playableUrl}
            target="_blank"
            rel="noopener noreferrer"
            download
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground hover:opacity-95 transition-opacity"
          >
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            {isVi ? 'Mở / Tải MP4' : 'Open / Download MP4'}
          </a>
        </div>
      )}
    </article>
  );
}

export function WorkspaceVideoHistoryPanel({
  locale,
  refreshKey,
}: WorkspaceVideoHistoryPanelProps) {
  const isVi = locale === 'vi';
  const [videos, setVideos] = useState<WorkspaceVideoHistoryEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(true);

  const loadVideos = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/videos?limit=20&offset=0', {
        credentials: 'include',
        cache: 'no-store',
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const data = (await res.json()) as { videos?: WorkspaceVideoHistoryEntry[] };
      setVideos(Array.isArray(data.videos) ? data.videos : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadVideos();
  }, [loadVideos, refreshKey]);

  const title = isVi ? 'Lịch Sử Video Đã Tạo' : 'Generated Videos History';
  const subtitle = isVi
    ? 'Tất cả video MP4 đã render từ Sun Tzu Niche Studio, Video Studio và ZAi CLI (MCP) trong workspace của bạn.'
    : 'All rendered MP4 videos from Sun Tzu Niche Studio, Video Studio, and ZAi CLI (MCP) across your workspace.';

  return (
    <section
      aria-label={title}
      className="rounded-2xl border border-border bg-card p-5 shadow-sm space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <Film className="mt-0.5 h-5 w-5 text-primary shrink-0" aria-hidden="true" />
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-semibold leading-snug text-foreground">{title}</h2>
              <span className="rounded-full bg-primary/10 px-2.5 py-0.5 font-mono text-xs font-semibold text-primary">
                {videos.length}
              </span>
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed mt-0.5">{subtitle}</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              void loadVideos();
            }}
            disabled={loading}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-border bg-background px-3.5 py-2 text-xs font-medium text-foreground hover:bg-muted/30 disabled:opacity-50 transition-colors"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            {isVi ? 'Làm mới' : 'Refresh'}
          </button>
          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            aria-expanded={expanded}
            className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-border bg-background px-3 py-2 text-xs font-medium text-foreground hover:bg-muted/30 transition-colors"
          >
            {expanded ? (
              <>
                <ChevronUp className="h-4 w-4" aria-hidden="true" />
                {isVi ? 'Thu gọn' : 'Collapse'}
              </>
            ) : (
              <>
                <ChevronDown className="h-4 w-4" aria-hidden="true" />
                {isVi ? 'Mở rộng' : 'Expand'}
              </>
            )}
          </button>
        </div>
      </div>

      {expanded && (
        <>
          {loading && videos.length === 0 && (
            <p className="py-6 text-center text-sm text-muted-foreground">
              {isVi ? 'Đang tải lịch sử video…' : 'Loading video history…'}
            </p>
          )}

          {!loading && error && (
            <div
              role="alert"
              className="rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive"
            >
              {isVi ? 'Không tải được lịch sử video: ' : 'Failed to load video history: '}
              {error}
            </div>
          )}

          {!loading && !error && videos.length === 0 && (
            <div className="rounded-xl border border-dashed border-border bg-muted/30 p-6 text-center text-sm text-muted-foreground">
              {isVi
                ? 'Chưa có video MP4 nào được tạo trong workspace này.'
                : 'No MP4 videos have been generated in this workspace yet.'}
            </div>
          )}

          {videos.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {videos.map((video) => (
                <VideoHistoryCard key={video.id} video={video} locale={locale} isVi={isVi} />
              ))}
            </div>
          )}
        </>
      )}
    </section>
  );
}
