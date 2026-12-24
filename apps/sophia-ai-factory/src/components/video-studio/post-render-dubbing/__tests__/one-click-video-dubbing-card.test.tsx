import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import type { DispatchLocalizedVideoDubBatchResult } from '@/forest/actions/post-render-dubbing-actions';

const mockDispatchLocalizedVideoDubBatchAction = vi.fn<
  (input: unknown) => Promise<DispatchLocalizedVideoDubBatchResult>
>();

vi.mock('@/forest/actions/post-render-dubbing-actions', () => ({
  dispatchLocalizedVideoDubBatchAction: (input: unknown) =>
    mockDispatchLocalizedVideoDubBatchAction(input),
}));

import { OneClickVideoDubbingCard } from '../one-click-video-dubbing-card';

describe('OneClickVideoDubbingCard', () => {
  const defaultProps = {
    basePlanId: 'nvp_cursor_01',
    productName: 'Cursor IDE',
    productUrl: 'https://cursor.com',
    niche: 'saas_global' as const,
    affiliateCode: 'alex_aff_99',
    vanityCoupon: 'CURSOR20',
    sourceLocale: 'vi' as const,
    personaId: 'persona_alex',
    locale: 'vi' as const,
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders 12 global markets, caps selection at 4, locks voice gender, and dispatches with copyable tracking links (VI)', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });

    let resolveAction!: (val: DispatchLocalizedVideoDubBatchResult) => void;
    mockDispatchLocalizedVideoDubBatchAction.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveAction = resolve;
        }),
    );

    render(<OneClickVideoDubbingCard {...defaultProps} />);

    // Default selects EN + JA (2/4). Add KO + DE to reach 4/4.
    const koBtn = screen.getByRole('button', { name: /^KO$/i });
    const deBtn = screen.getByRole('button', { name: /^DE$/i });
    const esBtn = screen.getByRole('button', { name: /^ES$/i });
    expect(koBtn.className).toContain('min-h-[44px]');

    fireEvent.click(koBtn);
    fireEvent.click(deBtn);
    expect(screen.getByText('4/4')).toBeTruthy();
    expect(esBtn).toHaveProperty('disabled', true);

    // Lock male KOL voice
    const maleBtn = screen.getByRole('button', { name: /Giữ giọng Nam KOL/i });
    fireEvent.click(maleBtn);
    expect(maleBtn.getAttribute('aria-pressed')).toBe('true');

    // Trigger 1-Click dispatch
    const cta = screen.getByRole('button', {
      name: /Lồng Tiếng & Nhân Bản Link Tracking \(1-Click\)/i,
    });
    expect(cta.className).toContain('min-h-[44px]');
    fireEvent.click(cta);

    expect(cta).toHaveProperty('disabled', true);
    expect(cta.getAttribute('aria-busy')).toBe('true');
    expect(screen.getByRole('status').textContent).toContain('Đang khởi chạy');

    resolveAction({
      success: true,
      dispatchedCount: 4,
      failedCount: 0,
      totalEstimatedByokCostUsd: 1.52,
      results: [
        {
          targetLocale: 'en',
          subId: 'nvp_cursor_01_dub_en',
          success: true,
          planId: 'plan_en_1',
          trackedUrl: 'https://aff.mekongmind.com/api/track/trk_en_1',
        },
        {
          targetLocale: 'ja',
          subId: 'nvp_cursor_01_dub_ja',
          success: true,
          planId: 'plan_ja_1',
          trackedUrl: 'https://aff.mekongmind.com/api/track/trk_ja_1',
        },
        {
          targetLocale: 'ko',
          subId: 'nvp_cursor_01_dub_ko',
          success: true,
          planId: 'plan_ko_1',
          trackedUrl: 'https://aff.mekongmind.com/api/track/trk_ko_1',
        },
        {
          targetLocale: 'de',
          subId: 'nvp_cursor_01_dub_de',
          success: true,
          planId: 'plan_de_1',
          trackedUrl: 'https://aff.mekongmind.com/api/track/trk_de_1',
        },
      ],
    });

    expect(await screen.findByText(/plan_en_1/i)).toBeTruthy();
    expect(screen.getByRole('status').textContent).toContain('Đã khởi chạy');
    expect(mockDispatchLocalizedVideoDubBatchAction).toHaveBeenCalledWith(
      expect.objectContaining({
        targetLocales: ['en', 'ja', 'ko', 'de'],
        speakerGender: 'male',
        personaId: 'persona_alex',
      }),
    );

    const copyButtons = screen.getAllByRole('button', { name: /Chép link/i });
    expect(copyButtons[0]?.className).toContain('min-h-[44px]');
    fireEvent.click(copyButtons[0]!);
    await waitFor(() => {
      expect(writeText).toHaveBeenCalledWith('https://aff.mekongmind.com/api/track/trk_en_1');
    });
  });

  it('renders inline role="alert" on server error and unexpected network exception (EN)', async () => {
    mockDispatchLocalizedVideoDubBatchAction
      .mockResolvedValueOnce({
        success: false,
        code: 'DUB_BATCH_FAILED',
        error: 'Budget cap exceeded',
      })
      .mockRejectedValueOnce(new Error('Network offline'));

    render(<OneClickVideoDubbingCard {...defaultProps} sourceLocale="en" locale="en" />);

    const cta = screen.getByRole('button', {
      name: /Dub Video & Clone Tracking Links \(1-Click\)/i,
    });
    fireEvent.click(cta);

    const alert1 = await screen.findByRole('alert');
    expect(alert1.textContent).toContain('Budget cap exceeded');
    expect(screen.getByRole('status').textContent).toContain('Action needed');

    fireEvent.click(cta);
    const alert2 = await screen.findByRole('alert');
    expect(alert2.textContent).toContain('Unable to reach');
  });

  it('discards stale in-flight responses and removes new sourceLocale from selection on prop change', async () => {
    let resolveFirst!: (val: DispatchLocalizedVideoDubBatchResult) => void;
    mockDispatchLocalizedVideoDubBatchAction.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveFirst = resolve;
        }),
    );

    const { rerender } = render(<OneClickVideoDubbingCard {...defaultProps} />);
    expect(screen.getByText('2/4')).toBeTruthy();

    fireEvent.click(
      screen.getByRole('button', { name: /Lồng Tiếng & Nhân Bản Link Tracking \(1-Click\)/i }),
    );

    // Switch active video & change sourceLocale to 'ja' (which was previously selected)
    rerender(<OneClickVideoDubbingCard {...defaultProps} basePlanId="nvp_other_02" sourceLocale="ja" />);
    expect(screen.getByText('1/4')).toBeTruthy();
    expect(screen.getByRole('status').textContent).toContain('1-Key FAL Sẵn sàng');

    resolveFirst({
      success: true,
      dispatchedCount: 2,
      failedCount: 0,
      totalEstimatedByokCostUsd: 0.76,
      results: [
        {
          targetLocale: 'en',
          subId: 'nvp_cursor_01_dub_en',
          success: true,
          planId: 'stale_plan_en',
          trackedUrl: 'https://aff.mekongmind.com/api/track/stale',
        },
      ],
    });

    await waitFor(() => {
      expect(screen.queryByText(/stale_plan_en/i)).toBeNull();
      expect(screen.getByRole('status').textContent).toContain('1-Key FAL Sẵn sàng');
    });
  });
});
