/**
 * Inline 1-Click Approve, Live Render Progress & Handover Pack Panel.
 *
 * Eliminates scrolling to the bottom approval queue: immediately after staging
 * a Sun Tzu campaign, lets the founder click once to Approve & Render, polls
 * real D1 run/artifact state via `/api/campaign-approvals`, and delivers the
 * playable 9:16 MP4, Download button, 1-click Copy `/api/track/[id]` link,
 * and Copy Caption/Hashtag Syndication Pack in one cohesive card.
 *
 * @module components/niche-studio/inline-handover-render-panel
 */

'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, Copy, Film, Loader2, Play, Sparkles } from 'lucide-react';
import {
  fetchCampaignApprovals,
  tickCampaignApprovals,
  type CampaignApprovalItem,
} from '@/components/approval-queue/campaign-queue-api';
import { OpusViralityScoreCard } from '@/components/video-studio/opus-smooth-inspector';
import { OneClickVideoDubbingCard } from '@/components/video-studio/post-render-dubbing';
import { evaluateOpusConversionScore99 } from '@/tree/video/opus-smoothness';
import type { NicheSyndicationPackage } from '@/tree/video/syndication/niche-syndication-types';
import { HandoverVideoPreview } from './handover-video-preview';
import { approveAndTickCampaignApproval } from './use-niche-timeline-render-trigger';
import {
  WaterfallPackHandoverGrid,
  type WaterfallHandoverSlotItem,
} from './waterfall-pack-handover-grid';

export type { WaterfallHandoverSlotItem } from './waterfall-pack-handover-grid';

export interface DispatchedHandoverContext {
  planId: string;
  workspaceId?: string;
  approvalId?: string;
  trackedUrl: string;
  productName: string;
  brollMode: 'standard_4beat' | 'motion_pro_i2v';
  vanityCoupon?: string | null;
  productUrl?: string;
  niche?: 'saas_global' | 'crypto_global';
  aspectRatio?: '9:16' | '16:9';
  waterfallItems?: ReadonlyArray<WaterfallHandoverSlotItem>;
}

interface InlineHandoverRenderPanelProps {
  workspaceId: string;
  context: DispatchedHandoverContext;
  syndication: NicheSyndicationPackage | null;
  locale: 'vi' | 'en';
  refreshNonce?: number;
  onStatusChanged?: () => void;
  onOpenFlowNle?: () => void;
}

const POLL_INTERVAL_MS = 5000;
const TERMINAL_STATES = new Set(['rendered', 'published', 'failed', 'blocked']);

function resolveStageIndex(item: CampaignApprovalItem | null): 0 | 1 | 2 | 3 {
  if (!item) return 0;
  const runState = item.latestRun?.state;
  if (runState === 'rendered' || runState === 'published' || item.artifact?.videoUrl) return 3;
  if (runState === 'render_queued' || item.status === 'executed') return 2;
  if (item.status === 'approved') return 1;
  return 0;
}

function buildCaptionPackText(
  syndication: NicheSyndicationPackage | null,
  context: DispatchedHandoverContext,
): string {
  const ytPost = syndication?.platforms?.youtube_shorts;
  const ttPost = syndication?.platforms?.tiktok;
  if (!ytPost) return `${context.productName}\n${context.trackedUrl}`;
  const tags = (ttPost?.hashtags ?? ytPost.hashtags)
    .map((h) => (h.startsWith('#') ? h : `#${h}`))
    .join(' ');
  return [ytPost.title, ytPost.description ?? ytPost.caption, tags, context.trackedUrl]
    .filter(Boolean)
    .join('\n\n');
}

function HandoverStageBar({
  stageIdx,
  shouldPoll,
  isVi,
}: {
  stageIdx: 0 | 1 | 2 | 3;
  shouldPoll: boolean;
  isVi: boolean;
}) {
  const stages = isVi
    ? ['Chờ duyệt', 'Đã duyệt', 'Đang dựng De-AI 30fps', 'MP4 Sẵn sàng']
    : ['Staged', 'Approved', 'Rendering De-AI 30fps', 'MP4 Ready'];

  return (
    <div className="grid grid-cols-4 gap-2">
      {stages.map((label, idx) => {
        const done = stageIdx >= idx;
        const active = stageIdx === idx && shouldPoll;
        return (
          <div
            key={label}
            className={`rounded-lg border px-2.5 py-2 text-center text-[11px] font-medium transition-colors ${
              done
                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                : 'border-border bg-muted/40 text-muted-foreground'
            }`}
          >
            <span className="inline-flex items-center gap-1">
              {active && <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />}
              {label}
            </span>
          </div>
        );
      })}
    </div>
  );
}

function HandoverCopyBox({
  label,
  copyLabel,
  copiedLabel,
  copied,
  onCopy,
  children,
}: {
  label: string;
  copyLabel: string;
  copiedLabel: string;
  copied: boolean;
  onCopy: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-lg border border-border bg-background p-3 space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          {label}
        </span>
        <button
          type="button"
          onClick={onCopy}
          className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-border px-2.5 py-1 text-[11px] font-medium text-foreground hover:bg-muted/50"
        >
          {copied ? (
            <Check className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" />
          ) : (
            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          {copied ? copiedLabel : copyLabel}
        </button>
      </div>
      {children}
    </div>
  );
}

function extractHostname(rawUrl?: string): string | undefined {
  if (!rawUrl) return undefined;
  try {
    return new URL(rawUrl).hostname;
  } catch {
    return undefined;
  }
}

function resolveApproveButtonLabel(
  isApproving: boolean,
  isVi: boolean,
  waterfallCount: number,
): string {
  if (waterfallCount > 1) {
    if (isApproving) {
      return isVi
        ? `Đang kích hoạt render ${waterfallCount} video...`
        : `Starting ${waterfallCount}-video render...`;
    }
    return isVi
      ? `Duyệt & Render Cả ${waterfallCount} MP4 Ngay (1-Click)`
      : `1-Click Approve & Render All ${waterfallCount} MP4s`;
  }
  if (isApproving) {
    return isVi ? 'Đang kích hoạt render...' : 'Starting render...';
  }
  return isVi ? 'Duyệt & Render MP4 Ngay (1-Click)' : '1-Click Approve & Render MP4';
}

function OneClickApproveButton({
  visible,
  isApproving,
  isVi,
  waterfallCount,
  onClick,
}: {
  visible: boolean;
  isApproving: boolean;
  isVi: boolean;
  waterfallCount: number;
  onClick: () => void;
}) {
  if (!visible) return null;
  const label = resolveApproveButtonLabel(isApproving, isVi, waterfallCount);

  return (
    <button
      type="button"
      disabled={isApproving}
      onClick={onClick}
      className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-xs font-bold text-primary-foreground hover:opacity-90 disabled:opacity-50 transition-opacity"
    >
      {isApproving ? (
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
      ) : (
        <Play className="h-4 w-4" aria-hidden="true" />
      )}
      {label}
    </button>
  );
}

function OpenFlowNleButton({
  onOpenFlowNle,
  isVi,
}: {
  onOpenFlowNle?: () => void;
  isVi: boolean;
}) {
  if (!onOpenFlowNle) return null;
  return (
    <button
      type="button"
      onClick={onOpenFlowNle}
      className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-border bg-background px-4 py-2.5 text-xs font-bold text-foreground hover:bg-muted/50 transition-colors"
    >
      <Film className="h-4 w-4 text-primary" aria-hidden="true" />
      {isVi ? 'Mở Bàn Dựng Flow NLE' : 'Open in Flow NLE'}
    </button>
  );
}

function HandoverCopyColumn({
  trackedUrl,
  captionPackText,
  copiedField,
  isVi,
  onCopy,
}: {
  trackedUrl: string;
  captionPackText: string;
  copiedField: 'link' | 'caption' | null;
  isVi: boolean;
  onCopy: (text: string, field: 'link' | 'caption') => void;
}) {
  const copiedText = isVi ? 'Đã sao chép' : 'Copied';
  return (
    <div className="space-y-3">
      <HandoverCopyBox
        label="Affiliate Tracking Shortlink"
        copyLabel={isVi ? 'Sao chép Link' : 'Copy Link'}
        copiedLabel={copiedText}
        copied={copiedField === 'link'}
        onCopy={() => onCopy(trackedUrl, 'link')}
      >
        <p className="font-mono text-xs text-foreground break-all">{trackedUrl}</p>
      </HandoverCopyBox>

      <HandoverCopyBox
        label={isVi ? 'Bộ Caption & Hashtag Đăng Bài' : 'Caption & Hashtag Pack'}
        copyLabel={isVi ? 'Sao chép Caption' : 'Copy Pack'}
        copiedLabel={copiedText}
        copied={copiedField === 'caption'}
        onCopy={() => onCopy(captionPackText, 'caption')}
      >
        <pre className="max-h-32 overflow-y-auto whitespace-pre-wrap text-[11px] text-muted-foreground font-sans">
          {captionPackText}
        </pre>
      </HandoverCopyBox>
    </div>
  );
}

function HandoverPanelHeader({
  context,
  runState,
  isVi,
  canOneClickApprove,
  isApproving,
  waterfallCount,
  onOpenFlowNle,
  onApprove,
}: {
  context: DispatchedHandoverContext;
  runState: string | null;
  isVi: boolean;
  canOneClickApprove: boolean;
  isApproving: boolean;
  waterfallCount: number;
  onOpenFlowNle?: () => void;
  onApprove: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="space-y-0.5">
        <div className="flex flex-wrap items-center gap-2">
          <Sparkles className="h-4 w-4 text-primary" aria-hidden="true" />
          <h3 className="text-sm font-bold text-foreground">
            {isVi ? 'Bàn Giao 1-Click — ' : '1-Click Handover — '}
            {context.productName}
          </h3>
          <span className="rounded-full bg-primary/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-primary">
            {context.brollMode === 'motion_pro_i2v' ? 'MOTION PRO I2V' : '4-BEAT FAST'}
          </span>
          {waterfallCount > 1 ? (
            <span className="rounded-full border border-primary/30 bg-primary/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-primary">
              1×16:9 + 3×9:16
            </span>
          ) : context.aspectRatio ? (
            <span className="rounded-full border border-border bg-muted/40 px-2 py-0.5 font-mono text-[10px] font-semibold text-foreground">
              {context.aspectRatio}
            </span>
          ) : null}
        </div>
        <p className="text-xs text-muted-foreground font-mono">
          {context.planId}
          {runState ? ` • ${runState}` : ''}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <OpenFlowNleButton onOpenFlowNle={onOpenFlowNle} isVi={isVi} />
        <OneClickApproveButton
          visible={canOneClickApprove}
          isApproving={isApproving}
          isVi={isVi}
          waterfallCount={waterfallCount}
          onClick={onApprove}
        />
      </div>
    </div>
  );
}

function mapApprovalsToWaterfallSlots(
  list: readonly CampaignApprovalItem[],
  waterfallItems: readonly WaterfallHandoverSlotItem[],
): Record<string, CampaignApprovalItem | undefined> {
  const nextMap: Record<string, CampaignApprovalItem | undefined> = {};
  for (const slot of waterfallItems) {
    nextMap[slot.slotId] =
      (slot.approvalId ? list.find((a) => a.id === slot.approvalId) : undefined) ??
      list.find((a) => a.campaignId === slot.planId);
  }
  return nextMap;
}

function hasAnyActiveWaterfallSlot(
  waterfallItems: readonly WaterfallHandoverSlotItem[] | undefined,
  approvalsBySlotId: Readonly<Record<string, CampaignApprovalItem | undefined>>,
): boolean {
  if (!waterfallItems || waterfallItems.length <= 1) return false;
  return waterfallItems.some((slot) => {
    const slotApproval = approvalsBySlotId[slot.slotId];
    if (!slotApproval) return false;
    const slotRunState = slotApproval.latestRun?.state;
    const slotTerminal = Boolean(
      (slotRunState && TERMINAL_STATES.has(slotRunState)) || slotApproval.artifact?.videoUrl,
    );
    return (
      (slotApproval.status === 'approved' || slotApproval.status === 'executed') && !slotTerminal
    );
  });
}

function collectPendingWaterfallApprovalIds(
  waterfallItems: readonly WaterfallHandoverSlotItem[] | undefined,
  approvalsBySlotId: Readonly<Record<string, CampaignApprovalItem | undefined>>,
): string[] {
  if (!waterfallItems || waterfallItems.length <= 1) return [];
  return waterfallItems
    .map((slot) => {
      const slotApproval = approvalsBySlotId[slot.slotId];
      const id = slotApproval?.id ?? slot.approvalId;
      const isPending = !slotApproval || slotApproval.status === 'pending_ceo';
      return id && isPending ? id : null;
    })
    .filter((id): id is string => Boolean(id));
}

function useHandoverClipboard(
  mountedRef: React.RefObject<boolean>,
  isVi: boolean,
  onError: (msg: string) => void,
) {
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  const handleCopy = (text: string, field: string) => {
    void navigator.clipboard
      .writeText(text)
      .then(() => {
        if (!mountedRef.current) return;
        setCopiedField(field);
        if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
        copyTimerRef.current = setTimeout(() => {
          if (mountedRef.current) setCopiedField(null);
        }, 2000);
      })
      .catch(() => {
        if (mountedRef.current) {
          onError(isVi ? 'Không thể sao chép vào clipboard' : 'Could not copy to clipboard');
        }
      });
  };

  return { copiedField, handleCopy };
}

async function approveApprovalIdsSequentially(
  approvalIds: readonly string[],
  workspaceId: string,
  isVi: boolean,
): Promise<string | null> {
  let pausedMessage: string | null = null;
  for (const approvalId of approvalIds) {
    const outcome = await approveAndTickCampaignApproval(approvalId, workspaceId);
    if (outcome.continuationPaused && !pausedMessage) {
      pausedMessage =
        outcome.pauseDetails ||
        (isVi
          ? 'Đã duyệt nhưng chưa thể tự động kích hoạt render (hãy kiểm tra điều khoản Affiliate / ngữ cảnh chiến dịch).'
          : 'Approved, but render continuation paused (verify affiliate offer terms or campaign context).');
    }
  }
  return pausedMessage;
}

function HandoverStatusBanners({
  isNoChannelRendered,
  errorMsg,
  isVi,
}: {
  isNoChannelRendered: boolean;
  errorMsg: string | null;
  isVi: boolean;
}) {
  return (
    <>
      {isNoChannelRendered && (
        <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-800 dark:text-emerald-200">
          {isVi
            ? 'MP4 đã render thành công (chưa kết nối YouTube OAuth — sẵn sàng tải về hoặc đăng thủ công).'
            : 'MP4 rendered cleanly (no YouTube OAuth connected — ready for download or manual posting).'}
        </div>
      )}
      {errorMsg && (
        <div
          role="alert"
          className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive"
        >
          {errorMsg}
        </div>
      )}
    </>
  );
}

function HandoverOpusAndDubbingRow({
  context,
  effectiveScriptText,
  durationSec,
  hasLiveUiProof,
  locale,
}: {
  context: DispatchedHandoverContext;
  effectiveScriptText: string;
  durationSec?: number;
  hasLiveUiProof: boolean;
  locale: 'vi' | 'en';
}) {
  const opusScoreResult = useMemo(() => {
    const firstSentence =
      effectiveScriptText.split(/(?<=[.!?])\s+/)[0]?.trim() || context.productName;
    return evaluateOpusConversionScore99({
      hookText: firstSentence,
      fullTranscript: effectiveScriptText,
      durationSec: durationSec ?? 32,
      hasLiveUiProof,
      vanityCoupon: context.vanityCoupon,
      locale,
    });
  }, [effectiveScriptText, context.productName, context.vanityCoupon, durationSec, hasLiveUiProof, locale]);

  return (
    <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 items-start pt-2 border-t border-border">
      <OpusViralityScoreCard result={opusScoreResult} locale={locale} />
      <OneClickVideoDubbingCard
        basePlanId={context.planId}
        productName={context.productName}
        productUrl={context.productUrl ?? context.trackedUrl}
        niche={context.niche ?? 'saas_global'}
        affiliateCode={context.vanityCoupon || 'PARTNER'}
        vanityCoupon={context.vanityCoupon}
        sourceLocale={locale}
        brollMode={context.brollMode}
        locale={locale}
      />
    </div>
  );
}

export function InlineHandoverRenderPanel({
  workspaceId,
  context,
  syndication,
  locale,
  refreshNonce,
  onStatusChanged,
  onOpenFlowNle,
}: InlineHandoverRenderPanelProps) {
  const isVi = locale === 'vi';
  const waterfallItems = context.waterfallItems;
  const hasWaterfallPack = Boolean(waterfallItems && waterfallItems.length > 1);
  const [approval, setApproval] = useState<CampaignApprovalItem | null>(null);
  const [approvalsBySlotId, setApprovalsBySlotId] = useState<
    Record<string, CampaignApprovalItem | undefined>
  >({});
  const [isApproving, setIsApproving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const mountedRef = useRef(true);
  const inFlightRef = useRef(false);
  const pendingRepollRef = useRef(false);
  const terminalNotifiedRef = useRef<string | null>(null);
  const { copiedField, handleCopy } = useHandoverClipboard(mountedRef, isVi, setErrorMsg);

  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; };
  }, []);

  const pollApproval = useCallback(async () => {
    if (inFlightRef.current) {
      pendingRepollRef.current = true;
      return;
    }
    inFlightRef.current = true;
    try {
      const list = await fetchCampaignApprovals(workspaceId);
      if (!mountedRef.current) return;
      const match =
        (context.approvalId ? list.find((a) => a.id === context.approvalId) : undefined) ??
        list.find((a) => a.campaignId === context.planId) ??
        null;
      if (match) setApproval(match);
      if (waterfallItems && waterfallItems.length > 1) {
        setApprovalsBySlotId(mapApprovalsToWaterfallSlots(list, waterfallItems));
      }
    } catch {
      // Transient polling errors stay non-fatal
    } finally {
      inFlightRef.current = false;
      if (pendingRepollRef.current && mountedRef.current) {
        pendingRepollRef.current = false;
        void pollApproval();
      }
    }
  }, [workspaceId, context.approvalId, context.planId, waterfallItems]);

  useEffect(() => { void pollApproval(); }, [pollApproval]);
  useEffect(() => { if (refreshNonce !== undefined && refreshNonce > 0) void pollApproval(); }, [refreshNonce, pollApproval]);

  const runState = approval?.latestRun?.state ?? null;
  const isTerminal = Boolean(
    (runState && TERMINAL_STATES.has(runState)) || approval?.artifact?.videoUrl,
  );
  const shouldPoll = Boolean(
    (approval && (approval.status === 'approved' || approval.status === 'executed') && !isTerminal) ||
      hasAnyActiveWaterfallSlot(waterfallItems, approvalsBySlotId),
  );

  useEffect(() => {
    if (!approval || !isTerminal) return;
    const terminalKey = `${approval.id}:${approval.artifact?.artifactId ?? runState ?? ''}`;
    if (terminalNotifiedRef.current === terminalKey) return;
    terminalNotifiedRef.current = terminalKey;
    onStatusChanged?.();
  }, [approval, isTerminal, runState, onStatusChanged]);

  useEffect(() => {
    if (!shouldPoll) return;
    const timer = setInterval(() => {
      void tickCampaignApprovals(workspaceId)
        .catch(() => undefined)
        .finally(() => {
          void pollApproval();
        });
    }, POLL_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [shouldPoll, workspaceId, pollApproval]);

  const effectiveApprovalId = approval?.id ?? context.approvalId;
  const pendingWaterfallApprovalIds = collectPendingWaterfallApprovalIds(
    waterfallItems,
    approvalsBySlotId,
  );
  const canOneClickApprove = hasWaterfallPack
    ? pendingWaterfallApprovalIds.length > 0
    : Boolean(effectiveApprovalId && (!approval || approval.status === 'pending_ceo'));
  const isNoChannelRendered =
    runState === 'rendered' && approval?.latestRun?.failureReason === 'publish_skipped_no_channel';

  const handleOneClickApprove = async () => {
    const targetApprovalIds = hasWaterfallPack
      ? pendingWaterfallApprovalIds
      : effectiveApprovalId
        ? [effectiveApprovalId]
        : [];
    if (targetApprovalIds.length === 0) return;

    setIsApproving(true);
    setErrorMsg(null);
    try {
      const pausedMessage = await approveApprovalIdsSequentially(targetApprovalIds, workspaceId, isVi);
      if (pausedMessage) setErrorMsg(pausedMessage);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      await pollApproval();
      onStatusChanged?.();
      setIsApproving(false);
    }
  };

  const captionPackText = buildCaptionPackText(syndication, context);
  const effectiveScriptText = approval?.payload?.scriptBody ?? captionPackText;
  return (
    <section
      id="inline-handover-render-panel"
      aria-label={isVi ? 'Bàn Giao 1-Click & Tiến Trình Render' : '1-Click Render & Handover Pack'}
      className="scroll-mt-6 rounded-xl border border-primary/40 bg-card p-5 shadow-sm space-y-4"
    >
      <HandoverPanelHeader
        context={context}
        runState={runState}
        isVi={isVi}
        canOneClickApprove={canOneClickApprove}
        isApproving={isApproving}
        waterfallCount={waterfallItems?.length ?? 1}
        onOpenFlowNle={onOpenFlowNle}
        onApprove={() => void handleOneClickApprove()}
      />

      <HandoverStageBar stageIdx={resolveStageIndex(approval)} shouldPoll={shouldPoll} isVi={isVi} />

      {hasWaterfallPack && waterfallItems && (
        <WaterfallPackHandoverGrid
          items={waterfallItems}
          approvalsBySlotId={approvalsBySlotId}
          copiedKey={copiedField}
          isVi={isVi}
          onCopyUrl={(slotId, url) => handleCopy(url, `slot-${slotId}`)}
        />
      )}

      <HandoverStatusBanners
        isNoChannelRendered={isNoChannelRendered}
        errorMsg={errorMsg}
        isVi={isVi}
      />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
        <HandoverCopyColumn
          trackedUrl={context.trackedUrl}
          captionPackText={captionPackText}
          copiedField={copiedField === 'link' || copiedField === 'caption' ? copiedField : null}
          isVi={isVi}
          onCopy={(text, field) => handleCopy(text, field)}
        />

        <HandoverVideoPreview
          videoUrl={approval?.artifact?.videoUrl ?? null}
          shouldPoll={shouldPoll}
          locale={locale}
          runId={approval?.latestRun?.runId ?? context.planId}
          productName={context.productName}
          productDomain={extractHostname(context.productUrl)}
          vanityCoupon={context.vanityCoupon}
          trackedUrl={context.trackedUrl}
          scriptText={effectiveScriptText}
          wordTimings={approval?.wordTimings}
          realUiScreenshots={approval?.realUiScreenshots}
          durationSec={approval?.artifact?.durationSec ?? undefined}
        />
      </div>

      <HandoverOpusAndDubbingRow
        context={context}
        effectiveScriptText={effectiveScriptText}
        durationSec={approval?.artifact?.durationSec ?? undefined}
        hasLiveUiProof={Boolean(approval?.realUiScreenshots?.length)}
        locale={locale}
      />
    </section>
  );
}
