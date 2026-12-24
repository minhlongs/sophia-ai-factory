/**
 * Hook wiring TimelineBrowserPreview's MP4 Render CTA to the real
 * 1-Key BYOK approval + D1-native render tick pipeline inside NicheStudioView.
 *
 * @module components/niche-studio/use-niche-timeline-render-trigger
 */

'use client';

import { useCallback, useRef, useState } from 'react';
import {
  isApprovalStateConflict,
  submitCampaignApprovalAction,
  tickCampaignApprovals,
  type CampaignApprovalActionResult,
} from '@/components/approval-queue/campaign-queue-api';
import type { DispatchedHandoverContext } from './inline-handover-render-panel';

export interface ApproveAndTickOutcome {
  continuationPaused: boolean;
  pauseDetails?: string;
}

export async function approveAndTickCampaignApproval(
  approvalId: string,
  workspaceId: string,
): Promise<ApproveAndTickOutcome> {
  let res: CampaignApprovalActionResult | undefined;
  try {
    res = await submitCampaignApprovalAction(approvalId, 'approve');
  } catch (approveErr) {
    if (!isApprovalStateConflict(approveErr)) throw approveErr;
    try {
      res = await submitCampaignApprovalAction(approvalId, 'resume');
    } catch (resumeErr) {
      const isAlreadyExecuted =
        isApprovalStateConflict(resumeErr) &&
        resumeErr instanceof Error &&
        /current:\s*executed/i.test(resumeErr.message);
      if (!isAlreadyExecuted) throw resumeErr;
    }
  }
  if (res && res.continuation === 'not_sent') {
    return { continuationPaused: true, pauseDetails: res.details };
  }
  if (workspaceId) {
    await tickCampaignApprovals(workspaceId).catch(() => undefined);
  }
  return { continuationPaused: false };
}

export function scrollElementIntoViewSmooth(elementId: string): void {
  if (typeof window === 'undefined') return;
  const run = () => {
    document.getElementById(elementId)?.scrollIntoView?.({
      behavior: 'smooth',
      block: 'start',
    });
  };
  if (typeof window.requestAnimationFrame === 'function') {
    window.requestAnimationFrame(run);
  } else {
    run();
  }
}

export interface UseNicheTimelineRenderTriggerParams {
  dispatchedHandover: DispatchedHandoverContext | null;
  effectiveWorkspaceId: string;
  dispatchError: string | null;
  locale: 'vi' | 'en';
  refreshReadiness: () => Promise<void>;
}

export function useNicheTimelineRenderTrigger({
  dispatchedHandover,
  effectiveWorkspaceId,
  dispatchError,
  locale,
  refreshReadiness,
}: UseNicheTimelineRenderTriggerParams) {
  const [isTimelineRendering, setIsTimelineRendering] = useState(false);
  const [timelineRenderStatus, setTimelineRenderStatus] = useState<string | null>(null);
  const [timelineRenderError, setTimelineRenderError] = useState<string | null>(null);
  const [handoverRefreshNonce, setHandoverRefreshNonce] = useState(0);
  const inFlightRef = useRef(false);
  const requestGenRef = useRef(0);

  const resetTimelineRenderFeedback = useCallback(() => {
    requestGenRef.current += 1;
    inFlightRef.current = false;
    setIsTimelineRendering(false);
    setTimelineRenderStatus(null);
    setTimelineRenderError(null);
  }, []);

  const approvalId = dispatchedHandover?.approvalId;

  const handleTimelineTriggerRender = useCallback(async () => {
    if (inFlightRef.current) return;
    const isVi = locale === 'vi';
    setTimelineRenderError(null);
    setTimelineRenderStatus(null);

    if (!approvalId) {
      setTimelineRenderError(
        dispatchError ||
          (isVi
            ? 'Chiến dịch chưa được đẩy vào hàng đợi duyệt. Hãy kiểm tra thông tin & nhấn Tạo Kịch Bản ở biểu mẫu phía trên trước khi render MP4.'
            : 'Campaign is not staged for approval yet. Complete the required fields and submit the campaign form above before rendering MP4.'),
      );
      scrollElementIntoViewSmooth('niche-campaign-form');
      return;
    }

    const gen = ++requestGenRef.current;
    inFlightRef.current = true;
    setIsTimelineRendering(true);
    try {
      const outcome = await approveAndTickCampaignApproval(approvalId, effectiveWorkspaceId);
      if (gen !== requestGenRef.current) return;
      setHandoverRefreshNonce((n) => n + 1);
      void refreshReadiness();
      if (outcome.continuationPaused) {
        setTimelineRenderError(
          outcome.pauseDetails ||
            (isVi
              ? 'Đã duyệt nhưng chưa thể tự động kích hoạt render (hãy kiểm tra điều khoản Affiliate / ngữ cảnh chiến dịch).'
              : 'Approved, but render continuation paused (verify affiliate offer terms or campaign context).'),
        );
        return;
      }
      setTimelineRenderStatus(
        isVi
          ? 'Đã duyệt & kích hoạt pipeline render MP4 1080×1920! Tiến trình trực tiếp đang cập nhật ở bảng Bàn Giao phía trên.'
          : 'Approved & triggered 1080×1920 MP4 render pipeline! Live progress is updating in the Handover panel above.',
      );
      scrollElementIntoViewSmooth('inline-handover-render-panel');
    } catch (err) {
      if (gen !== requestGenRef.current) return;
      setTimelineRenderError(err instanceof Error ? err.message : String(err));
    } finally {
      if (gen === requestGenRef.current) {
        inFlightRef.current = false;
        setIsTimelineRendering(false);
      }
    }
  }, [approvalId, dispatchError, effectiveWorkspaceId, locale, refreshReadiness]);

  return {
    isTimelineRendering,
    timelineRenderStatus,
    timelineRenderError,
    handoverRefreshNonce,
    resetTimelineRenderFeedback,
    handleTimelineTriggerRender,
  };
}
