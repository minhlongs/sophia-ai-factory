import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { NicheCampaignForm } from '../niche-campaign-form';
import {
  InlineHandoverRenderPanel,
  type DispatchedHandoverContext,
} from '../inline-handover-render-panel';
import {
  previewNicheVideoPlanAction,
  dispatchNicheVideoCampaignAction,
} from '@/forest/actions/niche-video-actions';
import { dispatchNicheWaterfallPackAction } from '@/forest/actions/niche-waterfall-pack-actions';
import { createNicheVideoCampaignPlan } from '@/tree/video/blueprints/niche-video-service';
import type { CampaignApprovalItem } from '@/components/approval-queue/campaign-queue-api';

const mockFetchCampaignApprovals = vi.fn();
const mockSubmitCampaignApprovalAction = vi.fn();
const mockTickCampaignApprovals = vi.fn().mockResolvedValue(undefined);

vi.mock('@/forest/actions/opc-readiness-actions', () => ({
  getOpcGate1ReadinessAction: vi.fn(),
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
  previewNicheVideoPlanAction: vi.fn(),
  dispatchNicheVideoCampaignAction: vi.fn(),
}));

vi.mock('@/forest/actions/niche-waterfall-pack-actions', () => ({
  dispatchNicheWaterfallPackAction: vi.fn(),
}));

vi.mock('@/components/approval-queue/campaign-queue-api', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('@/components/approval-queue/campaign-queue-api')>();
  return {
    ...actual,
    fetchCampaignApprovals: (...args: unknown[]) => mockFetchCampaignApprovals(...args),
    submitCampaignApprovalAction: (...args: unknown[]) => mockSubmitCampaignApprovalAction(...args),
    tickCampaignApprovals: (...args: unknown[]) => mockTickCampaignApprovals(...args),
  };
});

const mockT = (key: string) => `trans_${key}`;

function makeApproval(overrides: Partial<CampaignApprovalItem>): CampaignApprovalItem {
  return {
    id: 'appr_default',
    campaignId: 'plan_default',
    niche: 'saas_global',
    jurisdiction: 'GLOBAL',
    status: 'pending_ceo',
    approvalPayloadHash: 'hash_1',
    approvedBy: null,
    approvedAt: null,
    expiresAt: null,
    revokedBy: null,
    revokedAt: null,
    executedAt: null,
    rejectionReason: null,
    createdAt: Date.now(),
    payload: null,
    latestRun: null,
    artifact: null,
    ...overrides,
  };
}

describe('Tab 1 1-Long + 3-Short Waterfall Pack UI', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ personas: [] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      ),
    );
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('selects 1-Long + 3-Short via quick pill button, dispatches waterfall pack, and forwards all 4 items', async () => {
    const samplePlanRes = createNicheVideoCampaignPlan({
      niche: 'saas_global',
      blueprintId: 'saas_problem_agitation_solution',
      productName: 'Linear App',
      productUrl: 'https://linear.app',
      affiliateCode: 'LIN20',
    });
    if (!samplePlanRes.ok) throw new Error('Expected sample plan');

    vi.mocked(previewNicheVideoPlanAction).mockResolvedValue({
      success: true,
      data: samplePlanRes.value,
    });
    vi.mocked(dispatchNicheWaterfallPackAction).mockResolvedValue({
      success: true,
      data: {
        primary: {
          slotId: 'pillar_16x9',
          role: 'youtube_pillar_long',
          badge: '1 DÀI · 16:9 YOUTUBE',
          title: 'Linear App 16:9',
          aspectRatio: '16:9',
          blueprintId: 'saas_problem_agitation_solution',
          subId: 'linear_long_16x9',
          funnelRoleNote: 'Pillar 16:9',
          planId: 'plan_long',
          workspaceId: 'ws_1',
          approvalId: 'appr_long',
          trackedUrl: 'https://aff.mekongmind.com/api/track/long',
          dispatched: true,
        },
        items: [
          {
            slotId: 'pillar_16x9',
            role: 'youtube_pillar_long',
            badge: '1 DÀI · 16:9 YOUTUBE',
            title: 'Linear App 16:9',
            aspectRatio: '16:9',
            blueprintId: 'saas_problem_agitation_solution',
            subId: 'linear_long_16x9',
            funnelRoleNote: 'Pillar 16:9',
            planId: 'plan_long',
            workspaceId: 'ws_1',
            approvalId: 'appr_long',
            trackedUrl: 'https://aff.mekongmind.com/api/track/long',
            dispatched: true,
          },
          {
            slotId: 'short_9x16_h1',
            role: 'viral_short_hook_1',
            badge: 'SHORT #1 · 9:16 HOOK NỖI ĐAU',
            title: 'Short 1',
            aspectRatio: '9:16',
            blueprintId: 'saas_problem_agitation_solution',
            subId: 'linear_s1_pain',
            funnelRoleNote: 'Short 1',
            planId: 'plan_s1',
            workspaceId: 'ws_1',
            approvalId: 'appr_s1',
            trackedUrl: 'https://aff.mekongmind.com/api/track/s1',
            dispatched: true,
          },
          {
            slotId: 'short_9x16_h2',
            role: 'viral_short_hook_2',
            badge: 'SHORT #2 · 9:16 SO SÁNH VS',
            title: 'Short 2',
            aspectRatio: '9:16',
            blueprintId: 'saas_tool_battle_vs',
            subId: 'linear_s2_vs',
            funnelRoleNote: 'Short 2',
            planId: 'plan_s2',
            workspaceId: 'ws_1',
            approvalId: 'appr_s2',
            trackedUrl: 'https://aff.mekongmind.com/api/track/s2',
            dispatched: true,
          },
          {
            slotId: 'short_9x16_h3',
            role: 'viral_short_hook_3',
            badge: 'SHORT #3 · 9:16 BẰNG CHỨNG ROI',
            title: 'Short 3',
            aspectRatio: '9:16',
            blueprintId: 'saas_fast_listicle_top_tools',
            subId: 'linear_s3_proof',
            funnelRoleNote: 'Short 3',
            planId: 'plan_s3',
            workspaceId: 'ws_1',
            approvalId: 'appr_s3',
            trackedUrl: 'https://aff.mekongmind.com/api/track/s3',
            dispatched: true,
          },
        ],
        waterfallPlan: {} as never,
      },
    });

    const onDispatched = vi.fn();
    const onDispatchedDetails = vi.fn();

    render(
      <NicheCampaignForm
        onPlanGenerated={vi.fn()}
        onDispatched={onDispatched}
        onDispatchedDetails={onDispatchedDetails}
        locale="vi"
        t={mockT}
      />,
    );

    const quickPillBtn = screen.getByTestId('quick-select-waterfall-pack-btn');
    fireEvent.click(quickPillBtn);
    expect(screen.getByTestId('waterfall-pack-mode-hint')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'trans_btnGenerate' }));

    await waitFor(() => {
      expect(dispatchNicheWaterfallPackAction).toHaveBeenCalledTimes(1);
    });
    expect(dispatchNicheVideoCampaignAction).not.toHaveBeenCalled();
    expect(onDispatched).toHaveBeenCalledWith('plan_long');
    const detailsArg = onDispatchedDetails.mock.calls.at(-1)?.[0] as DispatchedHandoverContext;
    expect(detailsArg.aspectRatio).toBe('16:9');
    expect(detailsArg.waterfallItems).toHaveLength(4);
  });

  it('forwards aspectRatio 16:9 when single_16x9 output pack mode is selected', async () => {
    const samplePlanRes = createNicheVideoCampaignPlan({
      niche: 'saas_global',
      blueprintId: 'saas_problem_agitation_solution',
      productName: 'Linear App',
      productUrl: 'https://linear.app',
      affiliateCode: 'LIN20',
    });
    if (!samplePlanRes.ok) throw new Error('Expected sample plan');

    vi.mocked(previewNicheVideoPlanAction).mockResolvedValue({
      success: true,
      data: samplePlanRes.value,
    });
    vi.mocked(dispatchNicheVideoCampaignAction).mockResolvedValue({
      success: true,
      data: {
        planId: 'plan_16x9',
        approvalId: 'appr_16x9',
        trackedUrl: 'https://aff.mekongmind.com/api/track/16x9',
        dispatched: true,
      },
    });

    render(
      <NicheCampaignForm
        onPlanGenerated={vi.fn()}
        onDispatched={vi.fn()}
        locale="en"
        t={mockT}
      />,
    );

    const modeSelect = screen.getByLabelText('Output Format & Video Funnel Mode');
    fireEvent.change(modeSelect, { target: { value: 'single_16x9' } });
    fireEvent.click(screen.getByRole('button', { name: 'trans_btnGenerate' }));

    await waitFor(() => {
      expect(dispatchNicheVideoCampaignAction).toHaveBeenCalledTimes(1);
    });
    const dispatchedPayload = vi.mocked(dispatchNicheVideoCampaignAction).mock.calls[0]?.[0];
    expect(dispatchedPayload?.aspectRatio).toBe('16:9');
  });

  it('InlineHandoverRenderPanel approves all 4 waterfall slots in 1 click, renders download links, and copies slot shortlinks', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });

    const waterfallContext: DispatchedHandoverContext = {
      planId: 'plan_long',
      approvalId: 'appr_long',
      trackedUrl: 'https://aff.mekongmind.com/api/track/long',
      productName: 'Linear App',
      brollMode: 'standard_4beat',
      aspectRatio: '16:9',
      waterfallItems: [
        {
          slotId: 'pillar_16x9',
          badge: '1 DÀI · 16:9 YOUTUBE',
          aspectRatio: '16:9',
          planId: 'plan_long',
          approvalId: 'appr_long',
          trackedUrl: 'https://aff.mekongmind.com/api/track/long',
          subId: 'lin_long_16x9',
          funnelRoleNote: 'Pillar 16:9 destination',
        },
        {
          slotId: 'short_9x16_h1',
          badge: 'SHORT #1 · 9:16 HOOK NỖI ĐAU',
          aspectRatio: '9:16',
          planId: 'plan_s1',
          approvalId: 'appr_s1',
          trackedUrl: 'https://aff.mekongmind.com/api/track/s1',
          subId: 'lin_s1_pain',
          funnelRoleNote: 'Pain hook',
        },
        {
          slotId: 'short_9x16_h2',
          badge: 'SHORT #2 · 9:16 SO SÁNH VS',
          aspectRatio: '9:16',
          planId: 'plan_s2',
          approvalId: 'appr_s2',
          trackedUrl: 'https://aff.mekongmind.com/api/track/s2',
          subId: 'lin_s2_vs',
          funnelRoleNote: 'VS hook',
        },
        {
          slotId: 'short_9x16_h3',
          badge: 'SHORT #3 · 9:16 BẰNG CHỨNG ROI',
          aspectRatio: '9:16',
          planId: 'plan_s3',
          approvalId: 'appr_s3',
          trackedUrl: 'https://aff.mekongmind.com/api/track/s3',
          subId: 'lin_s3_proof',
          funnelRoleNote: 'ROI proof hook',
        },
      ],
    };

    mockFetchCampaignApprovals
      .mockResolvedValueOnce([
        makeApproval({ id: 'appr_long', campaignId: 'plan_long', status: 'pending_ceo' }),
        makeApproval({ id: 'appr_s1', campaignId: 'plan_s1', status: 'pending_ceo' }),
        makeApproval({ id: 'appr_s2', campaignId: 'plan_s2', status: 'pending_ceo' }),
        makeApproval({ id: 'appr_s3', campaignId: 'plan_s3', status: 'pending_ceo' }),
      ])
      .mockResolvedValueOnce([
        makeApproval({
          id: 'appr_long',
          campaignId: 'plan_long',
          status: 'executed',
          latestRun: { runId: 'r0', state: 'rendered', failureReason: null, updatedAt: Date.now() },
          artifact: {
            artifactId: 'art_0',
            videoUrl: 'https://cdn.example.com/long_16x9.mp4',
            durationSec: 45,
          } as never,
        }),
        makeApproval({
          id: 'appr_s1',
          campaignId: 'plan_s1',
          status: 'executed',
          latestRun: { runId: 'r1', state: 'render_queued', failureReason: null, updatedAt: Date.now() },
        }),
        makeApproval({
          id: 'appr_s2',
          campaignId: 'plan_s2',
          status: 'approved',
        }),
        makeApproval({
          id: 'appr_s3',
          campaignId: 'plan_s3',
          status: 'executed',
          latestRun: { runId: 'r3', state: 'failed', failureReason: 'timeout', updatedAt: Date.now() },
        }),
      ]);

    mockSubmitCampaignApprovalAction.mockResolvedValue({ status: 'approved' });

    render(
      <InlineHandoverRenderPanel
        workspaceId="ws_1"
        context={waterfallContext}
        syndication={null}
        locale="vi"
      />,
    );

    expect(screen.getByTestId('waterfall-pack-handover-grid')).toBeTruthy();
    expect(screen.getByTestId('waterfall-related-video-tip').textContent).toContain('Video Liên Quan');

    const approveAllBtn = await screen.findByRole('button', {
      name: /Duyệt & Render Cả 4 MP4 Ngay/i,
    });
    fireEvent.click(approveAllBtn);

    await waitFor(() => {
      expect(mockSubmitCampaignApprovalAction).toHaveBeenCalledTimes(4);
    });
    expect(mockSubmitCampaignApprovalAction.mock.calls.map((c) => c[0])).toEqual([
      'appr_long',
      'appr_s1',
      'appr_s2',
      'appr_s3',
    ]);

    const downloadLink = await screen.findByTestId('waterfall-slot-download-pillar_16x9');
    expect(downloadLink.getAttribute('href')).toBe('https://cdn.example.com/long_16x9.mp4');
    expect(screen.getByTestId('waterfall-slot-status-short_9x16_h1').textContent).toContain(
      'Đang dựng',
    );
    expect(screen.getByTestId('waterfall-slot-status-short_9x16_h2').textContent).toContain(
      'Đã duyệt',
    );
    expect(screen.getByTestId('waterfall-slot-status-short_9x16_h3').textContent).toContain(
      'Cần kiểm tra',
    );

    const copyButtons = screen.getAllByRole('button', { name: 'Chép Link' });
    fireEvent.click(copyButtons[1]);
    await waitFor(() => {
      expect(writeText).toHaveBeenCalledWith('https://aff.mekongmind.com/api/track/s1');
    });
  });

  it('InlineHandoverRenderPanel renders English labels for waterfall pack states and error/pause feedback', async () => {
    const waterfallContext: DispatchedHandoverContext = {
      planId: 'plan_long_en',
      approvalId: 'appr_long_en',
      trackedUrl: 'https://aff.mekongmind.com/api/track/long_en',
      productName: 'Linear App',
      brollMode: 'motion_pro_i2v',
      aspectRatio: '16:9',
      waterfallItems: [
        {
          slotId: 'pillar_16x9',
          badge: '1 LONG · 16:9 YOUTUBE',
          aspectRatio: '16:9',
          planId: 'plan_long_en',
          approvalId: 'appr_long_en',
          trackedUrl: 'https://aff.mekongmind.com/api/track/long_en',
          subId: 'lin_long_16x9',
          funnelRoleNote: 'Pillar 16:9',
        },
        {
          slotId: 'short_9x16_h1',
          badge: 'SHORT #1 · 9:16 PAIN HOOK',
          aspectRatio: '9:16',
          planId: 'plan_s1_en',
          approvalId: 'appr_s1_en',
          trackedUrl: 'https://aff.mekongmind.com/api/track/s1_en',
          subId: 'lin_s1_pain',
          funnelRoleNote: 'Pain hook',
        },
      ],
    };

    mockFetchCampaignApprovals.mockResolvedValue([
      makeApproval({
        id: 'appr_long_en',
        campaignId: 'plan_long_en',
        status: 'executed',
        latestRun: { runId: 'r0', state: 'rendered', failureReason: null, updatedAt: Date.now() },
        artifact: {
          artifactId: 'art_0',
          videoUrl: 'https://cdn.example.com/long_en.mp4',
          durationSec: 45,
        } as never,
      }),
      makeApproval({
        id: 'appr_s1_en',
        campaignId: 'plan_s1_en',
        status: 'pending_ceo',
      }),
    ]);

    render(
      <InlineHandoverRenderPanel
        workspaceId="ws_1"
        context={waterfallContext}
        syndication={null}
        locale="en"
      />,
    );

    await waitFor(() => {
      expect(screen.getByTestId('waterfall-slot-status-pillar_16x9').textContent).toContain(
        'MP4 Ready',
      );
    });
    expect(screen.getByTestId('waterfall-slot-status-short_9x16_h1').textContent).toContain(
      'Staged',
    );
    expect(screen.getByText('Download MP4')).toBeTruthy();
    expect(screen.getByTestId('waterfall-related-video-tip').textContent).toContain(
      'YouTube Related Video Tip',
    );
    expect(
      screen.getByRole('button', { name: /1-Click Approve & Render All 2 MP4s/i }),
    ).toBeTruthy();
  });

  it('blocks unsafe javascript: videoUrl hrefs and maps rejected approvals to Action needed', async () => {
    const waterfallContext: DispatchedHandoverContext = {
      planId: 'plan_xss',
      approvalId: 'appr_xss',
      trackedUrl: 'https://aff.mekongmind.com/api/track/xss',
      productName: 'Linear App',
      brollMode: 'standard_4beat',
      aspectRatio: '16:9',
      waterfallItems: [
        {
          slotId: 'pillar_16x9',
          badge: '1 LONG · 16:9 YOUTUBE',
          aspectRatio: '16:9',
          planId: 'plan_xss',
          approvalId: 'appr_xss',
          trackedUrl: 'https://aff.mekongmind.com/api/track/xss',
          subId: 'lin_long_16x9',
          funnelRoleNote: 'Pillar 16:9',
        },
        {
          slotId: 'short_9x16_h1',
          badge: 'SHORT #1 · 9:16 PAIN HOOK',
          aspectRatio: '9:16',
          planId: 'plan_rej',
          approvalId: 'appr_rej',
          trackedUrl: 'https://aff.mekongmind.com/api/track/rej',
          subId: 'lin_s1_pain',
          funnelRoleNote: 'Pain hook',
        },
      ],
    };

    mockFetchCampaignApprovals.mockResolvedValue([
      makeApproval({
        id: 'appr_xss',
        campaignId: 'plan_xss',
        status: 'executed',
        artifact: {
          artifactId: 'art_xss',
          videoUrl: 'javascript:alert(1)',
          durationSec: 15,
        } as never,
      }),
      makeApproval({
        id: 'appr_rej',
        campaignId: 'plan_rej',
        status: 'rejected',
      }),
    ]);

    render(
      <InlineHandoverRenderPanel
        workspaceId="ws_1"
        context={waterfallContext}
        syndication={null}
        locale="en"
      />,
    );

    await waitFor(() => {
      expect(screen.getByTestId('waterfall-slot-status-short_9x16_h1').textContent).toContain(
        'Action needed',
      );
    });
    expect(screen.queryByTestId('waterfall-slot-download-pillar_16x9')).toBeNull();
    expect(screen.getByTestId('waterfall-slot-status-pillar_16x9').textContent).toContain(
      'Rendering',
    );
  });
});
