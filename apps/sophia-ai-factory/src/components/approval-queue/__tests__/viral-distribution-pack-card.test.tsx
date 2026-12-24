/**
 * Component tests for ViralDistributionPackCard and its integration inside PublishApprovalCard.
 * Covers expand/collapse, 5-check Viral Readiness checklist & score, all 3 platform tabs
 * (YouTube Shorts +0m, TikTok FYP +30m, IG Reels Save-Bait +60m), 1-click Copy actions,
 * and bilingual VI/EN rendering inside PublishApprovalCard.
 * @module components/approval-queue/__tests__/viral-distribution-pack-card.test
 */

import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { ViralDistributionPackCard } from '../viral-distribution-pack-card';
import { PublishApprovalCard } from '../publish-approval-card';
import type { PublishApprovalItem } from '../publish-queue-api';

const TEST_MESSAGES = {
  approvals: {
    reason: 'Reason',
    reasonPlaceholder: 'Enter a reason (optional)',
    publish: {
      pendingBadge: 'Waiting for you',
      unknownPlatform: 'Unknown channel',
      channelLabel: 'Channel',
      mediaLabel: 'Video to publish',
      requestedAt: 'Requested at',
      expiresAt: 'Expires at',
      approvePublish: 'Approve & publish',
      rejectPublish: 'Reject',
      youtubeSyntheticLabel: 'Disclose AI-generated or altered content on YouTube',
      previewVideoLabel: 'Unwatermarked video preview',
    },
  },
};

const SAMPLE_ITEM: PublishApprovalItem = {
  id: 'pub_pack_1',
  tenantId: 'org_1',
  channelId: 'yt_channel_primary',
  platform: 'youtube',
  mediaRef: 'https://cdn.example.com/tenants/org_1/videos/acme_launch/final.mp4',
  createdAt: Math.floor(Date.now() / 1000) - 600,
  expiresAt: Math.floor(Date.now() / 1000) + 3600,
};

describe('ViralDistributionPackCard', () => {
  const writeTextMock = vi.fn<(text: string) => Promise<void>>();

  beforeEach(() => {
    vi.clearAllMocks();
    writeTextMock.mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: writeTextMock },
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('toggles expand/collapse and displays all 5 viral readiness checks and 3 platform tabs with copy actions in English', async () => {
    render(
      <ViralDistributionPackCard
        platform="youtube"
        channelId="yt_channel_primary"
        mediaRef={SAMPLE_ITEM.mediaRef}
        locale="en"
      />,
    );

    const toggle = screen.getByTestId('viral-distribution-pack-toggle');
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(screen.getByTestId('viral-readiness-score').textContent).toContain('100/100');
    expect(screen.queryByTestId('viral-pack-tab-youtube')).toBeNull();

    // Expand
    fireEvent.click(toggle);
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByText(/Hook-First No-#ad-Prefix/i)).toBeDefined();
    expect(screen.getByText(/Tri-Modal Niche SEO Tags/i)).toBeDefined();
    expect(screen.getByText(/Official AIGC \/ Synthetic Media/i)).toBeDefined();
    expect(screen.getByText(/Zero Raw URL Penalty/i)).toBeDefined();
    expect(screen.getByText(/Staggered \+0m \/ \+30m \/ \+60m/i)).toBeDefined();

    // Copy YouTube Shorts (+0m)
    expect(screen.getByTestId('viral-pack-tab-youtube').textContent).toContain('+0m');
    fireEvent.click(screen.getByTestId('viral-pack-copy-youtube'));
    await waitFor(() => expect(writeTextMock).toHaveBeenCalledTimes(1));
    expect(writeTextMock.mock.calls[0]?.[0]).toContain('#Shorts');
    expect(writeTextMock.mock.calls[0]?.[0]).toMatch(/#[a-z0-9]+/i);
    expect(writeTextMock.mock.calls[0]?.[0]).toContain('#ad');
    expect(screen.getByRole('status').textContent).toBe('Copied!');

    // Switch to TikTok FYP (+30m) and copy
    const tiktokTab = screen.getByTestId('viral-pack-tab-tiktok');
    expect(tiktokTab.textContent).toContain('+30m');
    fireEvent.click(tiktokTab);
    fireEvent.click(screen.getByTestId('viral-pack-copy-tiktok'));
    await waitFor(() => expect(writeTextMock).toHaveBeenCalledTimes(2));
    expect(writeTextMock.mock.calls[1]?.[0]).toContain('is_aigc=true');
    expect(writeTextMock.mock.calls[1]?.[0]).toContain('#ad');
    expect(writeTextMock.mock.calls[1]?.[0]).not.toMatch(/https?:\/\//);

    // Switch to IG Reels Save-Bait (+60m) and copy
    const igTab = screen.getByTestId('viral-pack-tab-instagram');
    expect(igTab.textContent).toContain('+60m');
    fireEvent.click(igTab);
    fireEvent.click(screen.getByTestId('viral-pack-copy-instagram'));
    await waitFor(() => expect(writeTextMock).toHaveBeenCalledTimes(3));
    expect(writeTextMock.mock.calls[2]?.[0]).toContain('Save this 3-step launch checklist');
    expect(writeTextMock.mock.calls[2]?.[0]).toContain('#ad');
    expect(writeTextMock.mock.calls[2]?.[0]).not.toMatch(/https?:\/\//);

    // Collapse
    fireEvent.click(toggle);
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByTestId('viral-pack-tab-youtube')).toBeNull();
  });

  it('renders Vietnamese copy and accessible status feedback inside PublishApprovalCard', async () => {
    render(
      <NextIntlClientProvider locale="vi" messages={TEST_MESSAGES}>
        <PublishApprovalCard item={SAMPLE_ITEM} busy={false} onDecide={vi.fn()} />
      </NextIntlClientProvider>,
    );

    expect(screen.getByText('Chuẩn Viral Đa Nền Tảng')).toBeDefined();
    const toggle = screen.getByTestId('viral-distribution-pack-toggle');
    fireEvent.click(toggle);

    expect(screen.getByText(/5 tiêu chí thuật toán trước khi đăng/)).toBeDefined();
    fireEvent.click(screen.getByTestId('viral-pack-copy-youtube'));
    await waitFor(() => expect(screen.getByRole('status').textContent).toBe('Đã sao chép!'));
  });

  it('renders English copy inside PublishApprovalCard and handles clipboard failure gracefully', async () => {
    writeTextMock.mockRejectedValueOnce(new Error('Clipboard blocked'));

    render(
      <NextIntlClientProvider locale="en" messages={TEST_MESSAGES}>
        <PublishApprovalCard
          item={{ ...SAMPLE_ITEM, platform: 'instagram' }}
          busy={false}
          onDecide={vi.fn()}
        />
      </NextIntlClientProvider>,
    );

    expect(screen.getByText('Multi-Platform Viral Pack')).toBeDefined();
    fireEvent.click(screen.getByTestId('viral-distribution-pack-toggle'));
    expect(screen.getByTestId('viral-pack-panel-instagram')).toBeDefined();

    fireEvent.click(screen.getByTestId('viral-pack-copy-instagram'));
    await waitFor(() =>
      expect(screen.getByRole('status').textContent).toBe('Clipboard copy unavailable.'),
    );
  });
});
