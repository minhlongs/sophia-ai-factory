/**
 * 4-Slot 1-Long (16:9) + 3-Short (9:16) Waterfall Pack Handover Progress & Download Grid.
 *
 * Renders each slot's live approval/render stage, playable/downloadable MP4 link
 * once rendered, individual `sub_id` tracking shortlink copy button, and the
 * YouTube Shorts -> "Video Liên Quan (Related Video)" cross-linking tip.
 *
 * @module components/niche-studio/waterfall-pack-handover-grid
 */

'use client';

import React from 'react';
import { Check, Copy, Download, ExternalLink, Loader2 } from 'lucide-react';
import type { CampaignApprovalItem } from '@/components/approval-queue/campaign-queue-api';

export interface WaterfallHandoverSlotItem {
  slotId: string;
  badge: string;
  aspectRatio: '16:9' | '9:16';
  planId: string;
  approvalId?: string;
  trackedUrl: string;
  subId: string;
  funnelRoleNote: string;
}

interface WaterfallPackHandoverGridProps {
  items: readonly WaterfallHandoverSlotItem[];
  approvalsBySlotId: Readonly<Record<string, CampaignApprovalItem | undefined>>;
  copiedKey: string | null;
  isVi: boolean;
  onCopyUrl: (slotId: string, trackedUrl: string) => void;
}

interface SlotStatusDisplay {
  label: string;
  isActive: boolean;
  isReady: boolean;
  isFailed: boolean;
}

type SlotStageKey = 'ready' | 'failed' | 'rendering' | 'approved' | 'staged';

const SLOT_STATUS_CONFIG: Record<
  SlotStageKey,
  { vi: string; en: string; isActive: boolean; isReady: boolean; isFailed: boolean }
> = {
  ready: { vi: 'MP4 Sẵn sàng', en: 'MP4 Ready', isActive: false, isReady: true, isFailed: false },
  failed: { vi: 'Cần kiểm tra', en: 'Action needed', isActive: false, isReady: false, isFailed: true },
  rendering: { vi: 'Đang dựng', en: 'Rendering', isActive: true, isReady: false, isFailed: false },
  approved: { vi: 'Đã duyệt', en: 'Approved', isActive: true, isReady: false, isFailed: false },
  staged: { vi: 'Chờ duyệt', en: 'Staged', isActive: false, isReady: false, isFailed: false },
};

function toSafeHttpUrl(rawUrl?: string | null): string | null {
  if (!rawUrl) return null;
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? parsed.toString() : null;
  } catch {
    return null;
  }
}

function resolveSlotStageKey(approval: CampaignApprovalItem | undefined): SlotStageKey {
  if (!approval) return 'staged';
  const runState = approval.latestRun?.state;
  const safeVideoUrl = toSafeHttpUrl(approval.artifact?.videoUrl);
  if (runState === 'rendered' || runState === 'published' || safeVideoUrl) return 'ready';
  if (
    runState === 'failed' ||
    runState === 'blocked' ||
    approval.status === 'rejected' ||
    approval.status === 'revoked' ||
    approval.status === 'expired'
  ) {
    return 'failed';
  }
  if (runState === 'render_queued' || approval.status === 'executed') return 'rendering';
  if (approval.status === 'approved') return 'approved';
  return 'staged';
}

function resolveSlotStatus(
  approval: CampaignApprovalItem | undefined,
  isVi: boolean,
): SlotStatusDisplay {
  const cfg = SLOT_STATUS_CONFIG[resolveSlotStageKey(approval)];
  return {
    label: isVi ? cfg.vi : cfg.en,
    isActive: cfg.isActive,
    isReady: cfg.isReady,
    isFailed: cfg.isFailed,
  };
}

export function WaterfallPackHandoverGrid({
  items,
  approvalsBySlotId,
  copiedKey,
  isVi,
  onCopyUrl,
}: WaterfallPackHandoverGridProps) {
  const readyCount = items.filter(
    (item) => resolveSlotStageKey(approvalsBySlotId[item.slotId]) === 'ready',
  ).length;

  return (
    <div
      data-testid="waterfall-pack-handover-grid"
      className="rounded-xl border border-primary/30 bg-background/70 p-4 space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h4 className="text-xs font-bold uppercase tracking-wider text-foreground">
            {isVi
              ? 'Phễu 4 Video: 1 Dài (16:9) + 3 Ngắn (9:16 H1/H2/H3)'
              : '4-Video Conversion Waterfall: 1 Long (16:9) + 3 Shorts (9:16 H1/H2/H3)'}
          </h4>
          <p className="text-[11px] text-muted-foreground tabular-nums">
            {isVi
              ? `Tiến độ sẵn sàng MP4: ${readyCount}/${items.length} video`
              : `MP4 readiness progress: ${readyCount}/${items.length} videos`}
          </p>
        </div>
        <span className="rounded-full border border-primary/30 bg-primary/10 px-2.5 py-1 font-mono text-[11px] font-semibold text-primary tabular-nums">
          {readyCount}/{items.length} READY
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {items.map((item) => {
          const approval = approvalsBySlotId[item.slotId];
          const status = resolveSlotStatus(approval, isVi);
          const videoUrl = toSafeHttpUrl(approval?.artifact?.videoUrl);
          const isCopied = copiedKey === `slot-${item.slotId}`;

          return (
            <article
              key={item.slotId}
              data-testid={`waterfall-slot-${item.slotId}`}
              className="rounded-xl border border-border bg-card p-3.5 space-y-2.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="rounded-md bg-primary/15 px-2 py-0.5 font-mono text-[11px] font-bold text-primary">
                    {item.badge}
                  </span>
                  <span className="rounded-md border border-border bg-muted/40 px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
                    {item.aspectRatio}
                  </span>
                </div>
                <span
                  data-testid={`waterfall-slot-status-${item.slotId}`}
                  className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
                    status.isReady
                      ? 'border-primary/40 bg-primary/15 text-primary'
                      : status.isFailed
                        ? 'border-destructive/40 bg-destructive/10 text-destructive'
                        : 'border-border bg-muted/40 text-muted-foreground'
                  }`}
                >
                  {status.isActive && <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />}
                  {status.label}
                </span>
              </div>

              <p className="text-[11px] text-muted-foreground leading-relaxed">
                {item.funnelRoleNote}
              </p>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-border/60">
                <span className="font-mono text-[11px] text-foreground break-all">
                  sub_id={item.subId}
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onCopyUrl(item.slotId, item.trackedUrl)}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-border bg-background px-3 py-1.5 text-[11px] font-semibold text-foreground hover:bg-muted/50"
                  >
                    {isCopied ? (
                      <Check className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    {isCopied
                      ? isVi
                        ? 'Đã chép link'
                        : 'Link Copied'
                      : isVi
                        ? 'Chép Link'
                        : 'Copy Link'}
                  </button>
                  {videoUrl && (
                    <a
                      href={videoUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      download={`${item.subId}.mp4`}
                      data-testid={`waterfall-slot-download-${item.slotId}`}
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-[11px] font-bold text-primary-foreground hover:opacity-90"
                    >
                      <Download className="h-3.5 w-3.5" aria-hidden="true" />
                      {isVi ? 'Tải MP4' : 'Download MP4'}
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </a>
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </div>

      <div
        data-testid="waterfall-related-video-tip"
        className="rounded-lg border border-primary/25 bg-primary/5 px-3 py-2 text-[11px] text-foreground leading-relaxed"
      >
        {isVi
          ? '💡 Mẹo YouTube Video Liên Quan (Related Video): Đăng video 1 Dài (16:9) trước kèm link affiliate trong mô tả, rồi chọn chính video 16:9 đó làm "Video Liên Quan" trên cả 3 Short 9:16 (H1/H2/H3) để kéo toàn bộ traffic về 1 đích chốt đơn.'
          : '💡 YouTube Related Video Tip: Publish the 1 Long (16:9) pillar first with your tracked link in the description, then attach it as the "Related Video" on all 3 Shorts (H1/H2/H3) to funnel Shorts views into clickable conversions.'}
      </div>
    </div>
  );
}
