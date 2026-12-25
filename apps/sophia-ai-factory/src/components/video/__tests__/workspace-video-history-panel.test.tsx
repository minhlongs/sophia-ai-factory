import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { WorkspaceVideoHistoryPanel } from '../workspace-video-history-panel';
import { CampaignApprovalCard } from '@/components/approval-queue/campaign-approval-card';
import type { CampaignApprovalItem } from '@/components/approval-queue/campaign-queue-api';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

describe('WorkspaceVideoHistoryPanel & CampaignApprovalCard MP4 preview', () => {
  const mp4Url = 'https://v3b.fal.media/files/b/0ab6ea66/zGz4c-fx4YFT29bBQR0tp_output.mp4';

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('fetches /api/videos and renders inline <video> preview + Download MP4 CTA', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          videos: [
            {
              id: 'art_run_fdf2dfa0bff2429bb4e5',
              title: 'Linear AI Workflow',
              status: 'completed',
              display_status: 'rendered_pending_publish',
              video_url: mp4Url,
              duration_sec: 28,
              byte_size: 4200000,
              campaign_id: 'nvp_89ce7cc1078d43be',
              affiliate_target_url: 'https://linear.app/?ref=sophia',
              created_at: '2026-12-18T12:00:00.000Z',
              source: 'niche_studio',
            },
          ],
        }),
      }),
    );

    const { container } = render(<WorkspaceVideoHistoryPanel locale="vi" />);

    await waitFor(() => {
      expect(screen.getByText('Linear AI Workflow')).toBeDefined();
    });

    const videoEl = container.querySelector('video');
    expect(videoEl).not.toBeNull();
    expect(videoEl?.getAttribute('src')).toBe(mp4Url);
    expect(screen.getByText('Đã tạo MP4 (Chờ nối kênh đăng)')).toBeDefined();
    const downloadLink = screen.getByRole('link', { name: /Mở \/ Tải MP4/i });
    expect(downloadLink.getAttribute('href')).toBe(mp4Url);
  });

  it('renders ZAi CLI · MCP badge when video source is zai_cli', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          videos: [
            {
              id: 'art_zai_run_01',
              title: 'Cometly Attribution 5-Act Master',
              status: 'completed',
              display_status: 'rendered',
              video_url: mp4Url,
              duration_sec: 28,
              byte_size: 5120000,
              campaign_id: 'camp_zai_01',
              created_at: '2026-12-26T01:00:00.000Z',
              source: 'zai_cli',
            },
          ],
        }),
      }),
    );

    render(<WorkspaceVideoHistoryPanel locale="en" />);

    await waitFor(() => {
      expect(screen.getByText('Cometly Attribution 5-Act Master')).toBeDefined();
    });
    expect(screen.getByText('ZAi CLI · MCP')).toBeDefined();
  });

  it('renders inline <video> player and Download MP4 link on CampaignApprovalCard when artifact exists', () => {
    const item: CampaignApprovalItem = {
      id: 'app_56f172d31f184223',
      campaignId: 'nvp_89ce7cc1078d43be',
      niche: 'saas_global',
      jurisdiction: 'GLOBAL',
      status: 'executed',
      approvalPayloadHash: 'abcdef1234567890abcdef',
      approvedBy: 'user_1',
      approvedAt: 1766000000000,
      expiresAt: 1766086400000,
      revokedBy: null,
      revokedAt: null,
      executedAt: 1766000005000,
      rejectionReason: null,
      createdAt: 1766000000000,
      payload: {
        affiliateTargetUrl: 'https://linear.app/?ref=sophia',
        maxRenderCostCents: 150,
      },
      latestRun: {
        runId: 'run_fdf2dfa0bff2429bb4e5',
        state: 'blocked',
        displayStatus: 'rendered_pending_publish',
        failureReason: 'CREDENTIALS_MISSING',
        updatedAt: 1766000005000,
      },
      artifact: {
        artifactId: 'art_run_fdf2dfa0bff2429bb4e5',
        videoUrl: mp4Url,
        durationSec: 28,
        byteSize: 4200000,
        verifiedAt: 1766000004000,
      },
    };

    const { container } = render(
      <CampaignApprovalCard item={item} busy={false} actionError={null} onAction={vi.fn()} />,
    );

    const videoEl = container.querySelector('video');
    expect(videoEl).not.toBeNull();
    expect(videoEl?.getAttribute('src')).toBe(mp4Url);
    expect(screen.getByText('campaign.mp4PendingPublish')).toBeDefined();
    const downloadLink = screen.getByRole('link', { name: 'campaign.downloadMp4' });
    expect(downloadLink.getAttribute('href')).toBe(mp4Url);
  });
});
