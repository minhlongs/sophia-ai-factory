import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { InlineHandoverRenderPanel } from '../inline-handover-render-panel';
import type { CampaignApprovalItem } from '@/components/approval-queue/campaign-queue-api';
import { createNicheVideoCampaignPlan } from '@/tree/video/blueprints/niche-video-service';
import { buildNicheSyndicationPackage } from '@/tree/video/syndication/niche-syndication-builder';

const mockFetchCampaignApprovals = vi.fn();
const mockSubmitCampaignApprovalAction = vi.fn();
const mockTickCampaignApprovals = vi.fn().mockResolvedValue(undefined);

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

function makeApproval(overrides: Partial<CampaignApprovalItem> = {}): CampaignApprovalItem {
  return {
    id: 'appr_1',
    campaignId: 'plan_1',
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

describe('InlineHandoverRenderPanel', () => {
  const writeTextMock = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: writeTextMock },
      configurable: true,
    });
    writeTextMock.mockResolvedValue(undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('supports 1-click Approve & Render, copies shortlink & caption pack, and handles approve errors', async () => {
    const planRes = createNicheVideoCampaignPlan({
      niche: 'saas_global',
      blueprintId: 'saas_roi_automation_demo',
      productName: 'Linear App',
      productUrl: 'https://linear.app',
      jurisdiction: 'GLOBAL',
      affiliateCode: 'LIN20',
      locale: 'en',
    });
    const syndication = planRes.ok ? buildNicheSyndicationPackage(planRes.value, 'en') : null;

    mockFetchCampaignApprovals
      .mockResolvedValueOnce([makeApproval()])
      .mockResolvedValueOnce([
        makeApproval({
          status: 'executed',
          latestRun: {
            runId: 'run_1',
            state: 'render_queued',
            failureReason: null,
            updatedAt: Date.now(),
          },
        }),
      ]);
    mockSubmitCampaignApprovalAction.mockResolvedValueOnce({ status: 'approved' });
    const onStatusChanged = vi.fn();

    render(
      <InlineHandoverRenderPanel
        workspaceId="ws_1"
        context={{
          planId: 'plan_1',
          approvalId: 'appr_1',
          trackedUrl: 'https://aff.mekongmind.com/api/track/trk_1',
          productName: 'Linear App',
          brollMode: 'motion_pro_i2v',
        }}
        syndication={syndication}
        locale="en"
        onStatusChanged={onStatusChanged}
      />,
    );

    const approveBtn = await screen.findByRole('button', { name: /1-Click Approve & Render MP4/i });
    expect(screen.getByText('Rendering De-AI 30fps')).toBeTruthy();
    fireEvent.click(approveBtn);

    await waitFor(() => {
      expect(mockSubmitCampaignApprovalAction).toHaveBeenCalledWith('appr_1', 'approve');
      expect(onStatusChanged).toHaveBeenCalledTimes(1);
    });

    fireEvent.click(screen.getByRole('button', { name: /Copy Link/i }));
    await waitFor(() => {
      expect(writeTextMock).toHaveBeenCalledWith('https://aff.mekongmind.com/api/track/trk_1');
    });

    fireEvent.click(screen.getByRole('button', { name: /Copy Pack/i }));
    await waitFor(() => {
      expect(writeTextMock).toHaveBeenCalledTimes(2);
    });
  });

  it('renders playable MP4, download link, and publish_skipped_no_channel notice when rendered without YouTube OAuth', async () => {
    mockFetchCampaignApprovals.mockResolvedValueOnce([
      makeApproval({
        status: 'executed',
        latestRun: {
          runId: 'run_2',
          state: 'rendered',
          failureReason: 'publish_skipped_no_channel',
          updatedAt: Date.now(),
        },
        artifact: {
          artifactId: 'art_2',
          videoUrl: 'https://v3b.fal.media/files/b/demo/final.mp4',
          durationSec: 32,
          byteSize: 4096000,
          verifiedAt: Date.now(),
        },
      }),
    ]);

    render(
      <InlineHandoverRenderPanel
        workspaceId="ws_1"
        context={{
          planId: 'plan_1',
          approvalId: 'appr_1',
          trackedUrl: 'https://aff.mekongmind.com/api/track/trk_2',
          productName: 'Linear App',
          brollMode: 'standard_4beat',
        }}
        syndication={null}
        locale="vi"
      />,
    );

    expect(
      await screen.findByText(/MP4 đã render thành công/i),
    ).toBeTruthy();
    expect(screen.getByText('Đang dựng De-AI 30fps')).toBeTruthy();
    const downloadLink = screen.getByRole('link', { name: /Tải Video MP4/i });
    expect(downloadLink.getAttribute('href')).toBe('https://v3b.fal.media/files/b/demo/final.mp4');
  });

  it('surfaces inline role="alert" error when 1-click approve fails', async () => {
    mockFetchCampaignApprovals.mockResolvedValueOnce([makeApproval()]);
    mockSubmitCampaignApprovalAction.mockRejectedValueOnce(new Error('KILL_SWITCH_ACTIVE'));

    render(
      <InlineHandoverRenderPanel
        workspaceId="ws_1"
        context={{
          planId: 'plan_1',
          approvalId: 'appr_1',
          trackedUrl: 'https://aff.mekongmind.com/api/track/trk_3',
          productName: 'Linear App',
          brollMode: 'standard_4beat',
        }}
        syndication={null}
        locale="en"
      />,
    );

    fireEvent.click(await screen.findByRole('button', { name: /1-Click Approve & Render MP4/i }));
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('KILL_SWITCH_ACTIVE');
  });

  it('mounts AutoCommercialFinisherCard when artifact.videoUrl is ready while preserving Cloud MP4 download', async () => {
    mockFetchCampaignApprovals.mockResolvedValueOnce([
      makeApproval({
        status: 'executed',
        latestRun: {
          runId: 'run_finisher_1',
          state: 'rendered',
          failureReason: null,
          updatedAt: Date.now(),
        },
        artifact: {
          artifactId: 'art_finisher_1',
          videoUrl: 'https://v3b.fal.media/files/b/demo/master-ready.mp4',
          durationSec: 22,
          byteSize: 5242880,
          verifiedAt: Date.now(),
        },
      }),
    ]);

    render(
      <InlineHandoverRenderPanel
        workspaceId="ws_1"
        context={{
          planId: 'plan_finisher_1',
          approvalId: 'appr_1',
          trackedUrl: 'https://aff.mekongmind.com/api/track/trk_finisher',
          productName: 'Linear App',
          productUrl: 'https://linear.app',
          vanityCoupon: 'LINEAR30',
          brollMode: 'motion_pro_i2v',
        }}
        syndication={null}
        locale="en"
      />,
    );

    expect(await screen.findByRole('region', { name: /Commercial Master Finisher/i })).toBeTruthy();
    expect(screen.getByRole('button', { name: /PiP Corner KOL/i })).toBeTruthy();
    expect(screen.getByRole('button', { name: /60\/40 Split-Screen/i })).toBeTruthy();
    const directDownload = screen.getByRole('link', { name: /Download MP4 \(1080×1920\)/i });
    expect(directDownload.getAttribute('href')).toBe(
      'https://v3b.fal.media/files/b/demo/master-ready.mp4',
    );
  });

  it('rejects non-http(s) artifact.videoUrl values to prevent XSS href injection', async () => {
    mockFetchCampaignApprovals.mockResolvedValueOnce([
      makeApproval({
        status: 'executed',
        latestRun: {
          runId: 'run_xss_1',
          state: 'rendered',
          failureReason: null,
          updatedAt: Date.now(),
        },
        artifact: {
          artifactId: 'art_xss_1',
          videoUrl: 'javascript:alert(1)',
          durationSec: 22,
          byteSize: 1024,
          verifiedAt: Date.now(),
        },
      }),
    ]);

    render(
      <InlineHandoverRenderPanel
        workspaceId="ws_1"
        context={{
          planId: 'plan_xss_1',
          approvalId: 'appr_1',
          trackedUrl: 'https://aff.mekongmind.com/api/track/trk_xss',
          productName: 'Linear App',
          brollMode: 'standard_4beat',
        }}
        syndication={null}
        locale="en"
      />,
    );

    await waitFor(() => {
      expect(mockFetchCampaignApprovals).toHaveBeenCalled();
    });
    expect(screen.queryByRole('link', { name: /Download MP4/i })).toBeNull();
    expect(screen.queryByRole('region', { name: /Commercial Master Finisher/i })).toBeNull();
  });

  it('invokes onStatusChanged once when polled approval reaches terminal rendered state', async () => {
    const onStatusChanged = vi.fn();
    mockFetchCampaignApprovals.mockResolvedValueOnce([
      makeApproval({
        status: 'executed',
        latestRun: {
          runId: 'run_terminal_1',
          state: 'rendered',
          failureReason: null,
          updatedAt: Date.now(),
        },
        artifact: {
          artifactId: 'art_terminal_1',
          videoUrl: 'https://v3b.fal.media/files/b/demo/terminal.mp4',
          durationSec: 20,
          byteSize: 2048000,
          verifiedAt: Date.now(),
        },
      }),
    ]);

    const { rerender } = render(
      <InlineHandoverRenderPanel
        workspaceId="ws_1"
        context={{
          planId: 'plan_terminal_1',
          approvalId: 'appr_1',
          trackedUrl: 'https://aff.mekongmind.com/api/track/trk_term',
          productName: 'Linear App',
          brollMode: 'standard_4beat',
        }}
        syndication={null}
        locale="en"
        onStatusChanged={onStatusChanged}
      />,
    );

    await waitFor(() => {
      expect(onStatusChanged).toHaveBeenCalledTimes(1);
    });

    // Re-rendering with same terminal artifact must not double-fire
    rerender(
      <InlineHandoverRenderPanel
        workspaceId="ws_1"
        context={{
          planId: 'plan_terminal_1',
          approvalId: 'appr_1',
          trackedUrl: 'https://aff.mekongmind.com/api/track/trk_term',
          productName: 'Linear App',
          brollMode: 'standard_4beat',
        }}
        syndication={null}
        locale="en"
        onStatusChanged={onStatusChanged}
      />,
    );
    expect(onStatusChanged).toHaveBeenCalledTimes(1);
  });
});
