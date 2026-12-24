import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import {
  PinnedCommentCopyCard,
  resolvePinnedCommentUrl,
} from '../pinned-comment-copy-card';

describe('PinnedCommentCopyCard', () => {
  const writeTextMock = vi.fn<(text: string) => Promise<void>>();

  beforeEach(() => {
    vi.clearAllMocks();
    writeTextMock.mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: writeTextMock },
    });
  });

  it('renders EN copy with vanity coupon, trackedUrl, #ad tag, and copies via 1-click >= 44px button', async () => {
    render(
      <PinnedCommentCopyCard
        productName="Linear App"
        vanityCoupon="LINEAR30"
        trackedUrl="https://aff.mekongmind.com/c/linear-s2s"
        locale="en"
      />,
    );

    expect(screen.getByText(/Pinned First Comment CTA/i)).toBeTruthy();
    expect(screen.getByText('LINEAR30')).toBeTruthy();
    expect(
      screen.getByText(/Try Linear App here: https:\/\/aff\.mekongmind\.com\/c\/linear-s2s \| Use code LINEAR30 for your bonus\. #ad/),
    ).toBeTruthy();

    const copyBtn = screen.getByRole('button', { name: /1-Click Copy Pinned Comment/i });
    expect(copyBtn.className).toContain('min-h-[44px]');

    fireEvent.click(copyBtn);

    await waitFor(() => {
      expect(writeTextMock).toHaveBeenCalledWith(
        'Try Linear App here: https://aff.mekongmind.com/c/linear-s2s | Use code LINEAR30 for your bonus. #ad',
      );
      expect(screen.getByRole('status').textContent).toContain('Copied');
    });
  });

  it('renders VI copy with personaSlug fallback URL and copies cleanly', async () => {
    render(
      <PinnedCommentCopyCard
        productName="Notion AI"
        personaSlug="alex-nguyen-saas"
        locale="vi"
      />,
    );

    expect(screen.getByText(/Bình Luận Ghim Chuyển Đổi/i)).toBeTruthy();
    expect(
      screen.getByText(/Dùng thử Notion AI tại đây: https:\/\/aff\.mekongmind\.com\/c\/alex-nguyen-saas #ad/),
    ).toBeTruthy();

    const copyBtn = screen.getByRole('button', { name: /Sao Chép Bình Luận Ghim \(1-Click\)/i });
    expect(copyBtn.className).toContain('min-h-[44px]');

    fireEvent.click(copyBtn);

    await waitFor(() => {
      expect(writeTextMock).toHaveBeenCalledWith(
        'Dùng thử Notion AI tại đây: https://aff.mekongmind.com/c/alex-nguyen-saas #ad',
      );
      expect(screen.getByRole('status').textContent).toContain('Đã sao chép');
    });
  });

  it('derives slugified productName fallback URL and rejects non-http trackedUrl', () => {
    expect(
      resolvePinnedCommentUrl({
        trackedUrl: 'javascript:alert(1)',
        personaSlug: null,
        productName: 'Đặt Lịch CRM Pro!',
      }),
    ).toBe('https://aff.mekongmind.com/c/dat-lich-crm-pro');
  });

  it('shows inline role="alert" fallback when clipboard API rejects', async () => {
    writeTextMock.mockRejectedValueOnce(new Error('Permission denied'));

    render(
      <PinnedCommentCopyCard
        productName="Linear App"
        locale="en"
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /1-Click Copy Pinned Comment/i }));

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('Clipboard access was blocked');
    expect(screen.getByRole('status').textContent).toContain('Copy manually');
  });
});
