/**
 * Regression tests for wiring TimelineBrowserPreview's MP4 Render CTA
 * end-to-end inside NicheStudioView (approval + D1 tick + workspaceId fallback
 * + 409 resume recovery + dispatch blocker alert).
 *
 * @module components/niche-studio/__tests__/niche-studio-timeline-render-cta.test
 */

import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { NicheStudioView } from '../niche-studio-view';
import { createNicheVideoCampaignPlan } from '@/tree/video/blueprints/niche-video-service';
import type { CampaignApprovalApiError } from '@/components/approval-queue/campaign-queue-api';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
  useLocale: () => 'vi',
}));

const mockGetOpcGate1ReadinessAction = vi.fn();
const mockPreviewNicheVideoPlanAction = vi.fn();
const mockDispatchNicheVideoCampaignAction = vi.fn();
const mockFetchCampaignApprovals = vi.fn();
const mockSubmitCampaignApprovalAction = vi.fn();
const mockTickCampaignApprovals = vi.fn();

vi.mock('@/forest/actions/opc-readiness-actions', () => ({
  getOpcGate1ReadinessAction: (...args: unknown[]) => mockGetOpcGate1ReadinessAction(...args),
  saveNicheWorkspaceOfferAction: vi.fn(),
  connectNicheYoutubeChannelAction: vi.fn(),
  getWorkspaceBrollModeAction: vi.fn(async () => ({
    success: true,
    data: { mode: 'standard_4beat' as const },
  })),
  setWorkspaceBrollModeAction: vi.fn(async () => ({
    success: true,
    data: { mode: 'motion_pro_i2v' as const },
  })),
}));

vi.mock('@/forest/actions/niche-video-actions', () => ({
  previewNicheVideoPlanAction: (...args: unknown[]) => mockPreviewNicheVideoPlanAction(...args),
  dispatchNicheVideoCampaignAction: (...args: unknown[]) =>
    mockDispatchNicheVideoCampaignAction(...args),
}));

vi.mock('@/components/approval-queue/campaign-queue-api', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('@/components/approval-queue/campaign-queue-api')>();
  return {
    ...actual,
    fetchCampaignApprovals: (...args: unknown[]) => mockFetchCampaignApprovals(...args),
    submitCampaignApprovalAction: (...args: unknown[]) =>
      mockSubmitCampaignApprovalAction(...args),
    tickCampaignApprovals: (...args: unknown[]) => mockTickCampaignApprovals(...args),
  };
});

vi.mock('@/components/approval-queue/campaign-queue-view', () => ({
  CampaignApprovalQueue: ({ workspaceId }: { workspaceId: string }) => (
    <div data-testid="campaign-approval-queue">{workspaceId}</div>
  ),
}));

vi.mock('@/components/video/workspace-video-history-panel', () => ({
  WorkspaceVideoHistoryPanel: () => <div data-testid="workspace-video-history-panel" />,
}));

vi.mock('../zai-deal-radar-panel', () => ({
  ZaiDealRadarPanel: () => <div data-testid="zai-deal-radar-panel" />,
}));

describe('NicheStudioView TimelineBrowserPreview MP4 Render CTA', () => {
  const samplePlanResult = createNicheVideoCampaignPlan({
    niche: 'saas_global',
    blueprintId: 'saas_problem_agitation_solution',
    productName: 'LaunchControl',
    productUrl: 'https://launchcontrol.us',
    jurisdiction: 'GLOBAL',
    affiliateCode: 'LAUNCH20',
    locale: 'vi',
  });
  if (!samplePlanResult.ok) {
    throw new Error('Failed to build sample plan for timeline render CTA test');
  }
  const samplePlan = samplePlanResult.value;

  beforeEach(() => {
    vi.clearAllMocks();
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ personas: [] }),
    }) as unknown as typeof fetch;

    // Simulate readinessReport failing / not returning workspaceId so dispatch fallback is proven
    mockGetOpcGate1ReadinessAction.mockResolvedValue({
      success: false,
      error: 'Readiness temporarily unavailable',
    });
    mockPreviewNicheVideoPlanAction.mockResolvedValue({
      success: true,
      data: samplePlan,
    });
    mockFetchCampaignApprovals.mockResolvedValue([]);
    mockTickCampaignApprovals.mockResolvedValue(undefined);
  });

  it('mounts InlineHandoverRenderPanel via dispatch workspaceId fallback and triggers approve + tick on timeline CTA click', async () => {
    mockDispatchNicheVideoCampaignAction.mockResolvedValueOnce({
      success: true,
      data: {
        planId: samplePlan.planId,
        workspaceId: 'ws_from_dispatch_1',
        approvalId: 'appr_timeline_1',
        trackedUrl: 'https://aff.mekongmind.com/api/track/trk_1',
        dispatched: true,
      },
    });
    mockSubmitCampaignApprovalAction.mockResolvedValueOnce({
      status: 'approved',
      continuation: 'sent',
    });

    render(<NicheStudioView />);

    const submitBtn = screen.getByRole('button', { name: 'btnGenerate' });
    fireEvent.click(submitBtn);

    const triggerBtn = await screen.findByTestId('trigger-mp4-render-btn');
    expect(document.getElementById('inline-handover-render-panel')).not.toBeNull();
    expect(screen.queryByTestId('video-renderer-engine-select')).toBeNull();

    fireEvent.click(triggerBtn);

    await waitFor(() => {
      expect(mockSubmitCampaignApprovalAction).toHaveBeenCalledWith('appr_timeline_1', 'approve');
      expect(mockTickCampaignApprovals).toHaveBeenCalledWith('ws_from_dispatch_1');
    });

    const statusBanners = await screen.findAllByRole('status');
    expect(statusBanners.some((el) => el.textContent?.includes('render MP4 1080×1920'))).toBe(true);
  });

  it('recovers gracefully from 409 APPROVAL_STATE_CONFLICT via resume + tick with zero error banner', async () => {
    mockDispatchNicheVideoCampaignAction.mockResolvedValueOnce({
      success: true,
      data: {
        planId: samplePlan.planId,
        workspaceId: 'ws_conflict_1',
        approvalId: 'appr_conflict_1',
        trackedUrl: 'https://aff.mekongmind.com/api/track/trk_2',
        dispatched: true,
      },
    });

    const conflictErr: CampaignApprovalApiError = new Error('Approval already approved');
    conflictErr.httpStatus = 409;
    conflictErr.code = 'APPROVAL_STATE_CONFLICT';
    mockSubmitCampaignApprovalAction
      .mockRejectedValueOnce(conflictErr)
      .mockResolvedValueOnce({ status: 'approved', resumed: true, continuation: 'sent' });

    render(<NicheStudioView />);
    fireEvent.click(screen.getByRole('button', { name: 'btnGenerate' }));

    const triggerBtn = await screen.findByTestId('trigger-mp4-render-btn');
    fireEvent.click(triggerBtn);

    await waitFor(() => {
      expect(mockSubmitCampaignApprovalAction).toHaveBeenNthCalledWith(
        1,
        'appr_conflict_1',
        'approve',
      );
      expect(mockSubmitCampaignApprovalAction).toHaveBeenNthCalledWith(
        2,
        'appr_conflict_1',
        'resume',
      );
      expect(mockTickCampaignApprovals).toHaveBeenCalledWith('ws_conflict_1');
    });

    expect(screen.queryByRole('alert')).toBeNull();
    const statusBanners = await screen.findAllByRole('status');
    expect(statusBanners.length).toBeGreaterThan(0);
  });

  it('surfaces localized dispatch failure alert inside TimelineBrowserPreview and keeps alert visible on click', async () => {
    mockDispatchNicheVideoCampaignAction.mockResolvedValueOnce({
      success: false,
      code: 'AFFILIATE_CODE_REQUIRED',
      error: 'Affiliate code is required before dispatching campaign',
    });

    render(<NicheStudioView />);
    fireEvent.click(screen.getByRole('button', { name: 'btnGenerate' }));

    const timelineSection = await screen.findByTestId('timeline-browser-preview');
    await waitFor(() => {
      const alerts = timelineSection.querySelectorAll('[role="alert"]');
      expect(alerts.length).toBeGreaterThan(0);
    });

    const triggerBtn = screen.getByTestId('trigger-mp4-render-btn');
    fireEvent.click(triggerBtn);

    await waitFor(() => {
      const alerts = timelineSection.querySelectorAll('[role="alert"]');
      expect(alerts.length).toBeGreaterThan(0);
      expect(mockSubmitCampaignApprovalAction).not.toHaveBeenCalled();
    });
  });

  it('surfaces role="alert" (never false green status) when 409 approve fallback to resume fails with 422 TERMS_UNVERIFIED', async () => {
    mockDispatchNicheVideoCampaignAction.mockResolvedValueOnce({
      success: true,
      data: {
        planId: samplePlan.planId,
        workspaceId: 'ws_terms_1',
        approvalId: 'appr_terms_1',
        trackedUrl: 'https://aff.mekongmind.com/api/track/trk_3',
        dispatched: true,
      },
    });

    const conflictErr: CampaignApprovalApiError = new Error('Approval already approved');
    conflictErr.httpStatus = 409;
    conflictErr.code = 'APPROVAL_STATE_CONFLICT';
    const termsErr: CampaignApprovalApiError = new Error('Affiliate offer terms unverified');
    termsErr.httpStatus = 422;
    termsErr.code = 'TERMS_UNVERIFIED';

    mockSubmitCampaignApprovalAction
      .mockRejectedValueOnce(conflictErr)
      .mockRejectedValueOnce(termsErr);

    render(<NicheStudioView />);
    fireEvent.click(screen.getByRole('button', { name: 'btnGenerate' }));

    const triggerBtn = await screen.findByTestId('trigger-mp4-render-btn');
    fireEvent.click(triggerBtn);

    const timelineSection = screen.getByTestId('timeline-browser-preview');
    await waitFor(() => {
      const alertEl = timelineSection.querySelector('[role="alert"]');
      expect(alertEl?.textContent).toContain('Affiliate offer terms unverified');
    });
    expect(timelineSection.querySelector('[role="status"]')).toBeNull();
    expect(mockTickCampaignApprovals).not.toHaveBeenCalled();
  });
});
