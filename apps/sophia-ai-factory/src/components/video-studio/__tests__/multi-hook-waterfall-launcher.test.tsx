import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MultiHookMatrixCard } from '../shorts-clipper/multi-hook-matrix-card';
import { dispatchNicheWaterfallPackAction } from '@/forest/actions/niche-waterfall-pack-actions';

vi.mock('@/forest/actions/niche-waterfall-pack-actions', () => ({
  dispatchNicheWaterfallPackAction: vi.fn(),
}));

describe('MultiHookMatrixCard 1-Click 1-Long + 3-Short Launcher', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    cleanup();
  });

  it('validates productUrl and affiliateCode inline before calling dispatchNicheWaterfallPackAction', () => {
    render(<MultiHookMatrixCard locale="vi" />);

    const launchBtn = screen.getByTestId('matrix-waterfall-launch-btn');
    fireEvent.click(launchBtn);

    expect(screen.getByTestId('matrix-waterfall-error').textContent).toContain('https://');
    expect(dispatchNicheWaterfallPackAction).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText('Link sản phẩm (https://...)'), {
      target: { value: 'https://linear.app' },
    });
    fireEvent.click(launchBtn);

    expect(screen.getByTestId('matrix-waterfall-error').textContent).toContain('Affiliate');
    expect(dispatchNicheWaterfallPackAction).not.toHaveBeenCalled();
  });

  it('dispatches 4-video waterfall pack and renders queued slot summary on success (en)', async () => {
    vi.mocked(dispatchNicheWaterfallPackAction).mockResolvedValueOnce({
      success: true,
      data: {
        primary: {
          slotId: 'pillar_16x9',
          role: 'youtube_pillar_long',
          badge: '1 LONG · 16:9 YOUTUBE',
          title: 'Sophia AI Studio 16:9',
          aspectRatio: '16:9',
          blueprintId: 'saas_problem_agitation_solution',
          subId: 'camp_q4_demo_long_16x9',
          funnelRoleNote: 'Pillar',
          planId: 'plan_long_1',
          trackedUrl: 'https://aff.mekongmind.com/api/track/long1',
          dispatched: true,
        },
        items: [
          {
            slotId: 'pillar_16x9',
            role: 'youtube_pillar_long',
            badge: '1 LONG · 16:9 YOUTUBE',
            title: 'Sophia AI Studio 16:9',
            aspectRatio: '16:9',
            blueprintId: 'saas_problem_agitation_solution',
            subId: 'camp_q4_demo_long_16x9',
            funnelRoleNote: 'Pillar',
            planId: 'plan_long_1',
            trackedUrl: 'https://aff.mekongmind.com/api/track/long1',
            dispatched: true,
          },
          {
            slotId: 'short_9x16_h1',
            role: 'viral_short_hook_1',
            badge: 'SHORT #1 · 9:16 PAIN HOOK',
            title: 'Short 1',
            aspectRatio: '9:16',
            blueprintId: 'saas_problem_agitation_solution',
            subId: 'camp_q4_demo_s1_pain',
            funnelRoleNote: 'Short 1',
            planId: 'plan_s1',
            trackedUrl: 'https://aff.mekongmind.com/api/track/s1',
            dispatched: true,
          },
          {
            slotId: 'short_9x16_h2',
            role: 'viral_short_hook_2',
            badge: 'SHORT #2 · 9:16 VS HOOK',
            title: 'Short 2',
            aspectRatio: '9:16',
            blueprintId: 'saas_tool_battle_vs',
            subId: 'camp_q4_demo_s2_vs',
            funnelRoleNote: 'Short 2',
            planId: 'plan_s2',
            trackedUrl: 'https://aff.mekongmind.com/api/track/s2',
            dispatched: true,
          },
          {
            slotId: 'short_9x16_h3',
            role: 'viral_short_hook_3',
            badge: 'SHORT #3 · 9:16 ROI PROOF',
            title: 'Short 3',
            aspectRatio: '9:16',
            blueprintId: 'saas_fast_listicle_top_tools',
            subId: 'camp_q4_demo_s3_proof',
            funnelRoleNote: 'Short 3',
            planId: 'plan_s3',
            trackedUrl: 'https://aff.mekongmind.com/api/track/s3',
            dispatched: true,
          },
        ],
        waterfallPlan: {} as never,
      },
    });

    render(<MultiHookMatrixCard locale="en" />);

    fireEvent.change(screen.getByLabelText('Product URL (https://...)'), {
      target: { value: 'https://linear.app' },
    });
    fireEvent.change(screen.getByLabelText('Affiliate Partner Code'), {
      target: { value: 'PARTNER99' },
    });
    fireEvent.click(screen.getByTestId('matrix-waterfall-launch-btn'));

    await waitFor(() => {
      expect(dispatchNicheWaterfallPackAction).toHaveBeenCalledWith(
        expect.objectContaining({
          niche: 'saas_global',
          productUrl: 'https://linear.app',
          affiliateCode: 'PARTNER99',
          locale: 'en',
        }),
      );
    });

    const successBox = await screen.findByTestId('matrix-waterfall-success');
    expect(successBox.textContent).toContain('Queued 4 videos');
    expect(successBox.textContent).toContain('camp_q4_demo_long_16x9');
    expect(successBox.textContent).toContain('camp_q4_demo_s3_proof');
  });

  it('shows inline role=alert error when server action rejects or returns failure', async () => {
    vi.mocked(dispatchNicheWaterfallPackAction).mockResolvedValueOnce({
      success: false,
      error: 'BUDGET_CAP_EXCEEDED: Limit reached',
      code: 'BUDGET_CAP_EXCEEDED',
    });

    render(<MultiHookMatrixCard locale="en" />);

    fireEvent.change(screen.getByLabelText('Product URL (https://...)'), {
      target: { value: 'https://linear.app' },
    });
    fireEvent.change(screen.getByLabelText('Affiliate Partner Code'), {
      target: { value: 'PARTNER99' },
    });
    fireEvent.click(screen.getByTestId('matrix-waterfall-launch-btn'));

    const errBox = await screen.findByTestId('matrix-waterfall-error');
    expect(errBox.textContent).toContain('BUDGET_CAP_EXCEEDED');
  });
});
