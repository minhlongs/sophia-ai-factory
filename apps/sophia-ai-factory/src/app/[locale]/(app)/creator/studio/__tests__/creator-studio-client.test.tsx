import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

const state = vi.hoisted(() => ({
  v2Enabled: true,
  data: null as Record<string, unknown> | null,
}));

vi.mock('@/land/sop-marketplace/availability', () => ({
  get CREATOR_MARKETPLACE_V2_ENABLED() {
    return state.v2Enabled;
  },
}));

vi.mock('@/components/sop-marketplace/marketplace-unavailable-notice', () => ({
  MarketplaceUnavailableNotice: () => <div data-testid="marketplace-unavailable" />,
}));

vi.mock('@/components/stitch/v2/u17/u17-screen-switch', () => ({
  U17ScreenSwitch: (props: {
    locale: string;
    metrics: { averageRatingFormatted: string; totalUses: number };
    onOpenTemplateModal: () => void;
    onOpenWithdrawModal: () => void;
    errorAlertSlot: React.ReactNode;
    tabsSlot: React.ReactNode;
    modalsSlot: React.ReactNode;
  }) => (
    <div data-testid="u17-screen-switch" data-locale={props.locale}>
      <span data-testid="rating">{props.metrics.averageRatingFormatted}</span>
      <span data-testid="total-uses">{props.metrics.totalUses}</span>
      <button type="button" onClick={props.onOpenTemplateModal}>
        u17-open-template
      </button>
      <button type="button" onClick={props.onOpenWithdrawModal}>
        u17-open-withdraw
      </button>
      {props.errorAlertSlot}
      {props.tabsSlot}
      {props.modalsSlot}
    </div>
  ),
}));

vi.mock('../components', () => ({
  useCreatorStudioData: () => state.data,
}));

vi.mock('../studio-tabs-and-modals', () => ({
  StudioTabsSection: (props: { onOpenTemplateModal: () => void }) => (
    <button type="button" onClick={props.onOpenTemplateModal}>
      tabs-open-template
    </button>
  ),
  StudioModalsSection: (props: {
    vnQrEnabled: boolean;
    onCloseTemplateModal: () => void;
    onCloseWithdrawModal: () => void;
    onCloseQrModal: () => void;
  }) => (
    <div>
      <span data-testid="vnqr-enabled">{String(props.vnQrEnabled)}</span>
      <button type="button" onClick={props.onCloseTemplateModal}>
        close-template
      </button>
      <button type="button" onClick={props.onCloseWithdrawModal}>
        close-withdraw
      </button>
      <button type="button" onClick={props.onCloseQrModal}>
        close-qr
      </button>
    </div>
  ),
}));

import { CreatorStudioClient } from '../creator-studio-client';

function makeStudioData(overrides: Record<string, unknown> = {}) {
  return {
    stats: {
      grossEarningsCents: 10000,
      creatorRoyaltyCents: 7000,
      availableBalanceCents: 5000,
      averageRating: 4.8,
      totalReviews: 12,
    },
    templates: [{ useCount: 3 }, { useCount: 2 }],
    withdrawals: [{}],
    loading: false,
    errorMsg: null,
    isTemplateModalOpen: false,
    setIsTemplateModalOpen: vi.fn(),
    submittingTemplate: false,
    templateForm: {},
    setTemplateForm: vi.fn(),
    isWithdrawModalOpen: false,
    setIsWithdrawModalOpen: vi.fn(),
    submittingWithdraw: false,
    withdrawForm: {},
    setWithdrawForm: vi.fn(),
    activeQrModal: null,
    setActiveQrModal: vi.fn(),
    handleCreateTemplate: vi.fn(),
    handleCreateWithdrawal: vi.fn(),
    ...overrides,
  };
}

describe('CreatorStudioClient', () => {
  beforeEach(() => {
    state.v2Enabled = true;
    state.data = makeStudioData();
  });

  afterEach(cleanup);

  it('renders metrics, error alert, and wires every studio callback', () => {
    const data = makeStudioData({ errorMsg: 'Studio failure' });
    state.data = data;

    render(<CreatorStudioClient locale="vi" vnQrEnabled />);

    expect(screen.getByTestId('u17-screen-switch').getAttribute('data-locale')).toBe('vi');
    expect(screen.getByTestId('rating').textContent).toBe('4.8');
    expect(screen.getByTestId('total-uses').textContent).toBe('5');
    expect(screen.getByTestId('vnqr-enabled').textContent).toBe('true');
    expect(screen.getByRole('alert').textContent).toContain('Studio failure');

    fireEvent.click(screen.getByText('u17-open-template'));
    fireEvent.click(screen.getByText('u17-open-withdraw'));
    fireEvent.click(screen.getByText('tabs-open-template'));
    fireEvent.click(screen.getByText('close-template'));
    fireEvent.click(screen.getByText('close-withdraw'));
    fireEvent.click(screen.getByText('close-qr'));

    expect(data.setIsTemplateModalOpen).toHaveBeenCalledWith(true);
    expect(data.setIsTemplateModalOpen).toHaveBeenCalledWith(false);
    expect(data.setIsWithdrawModalOpen).toHaveBeenCalledWith(true);
    expect(data.setIsWithdrawModalOpen).toHaveBeenCalledWith(false);
    expect(data.setActiveQrModal).toHaveBeenCalledWith(null);
  });

  it('renders without error alert, defaults rating to 5.0, and supports English without VN rails', () => {
    state.data = makeStudioData({
      stats: {
        grossEarningsCents: 0,
        creatorRoyaltyCents: 0,
        availableBalanceCents: 0,
        averageRating: 0,
        totalReviews: 0,
      },
    });

    render(<CreatorStudioClient locale="en" vnQrEnabled={false} />);

    expect(screen.getByTestId('u17-screen-switch').getAttribute('data-locale')).toBe('en');
    expect(screen.getByTestId('rating').textContent).toBe('5.0');
    expect(screen.getByTestId('vnqr-enabled').textContent).toBe('false');
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('renders the marketplace unavailable notice when creator marketplace v2 is disabled', () => {
    state.v2Enabled = false;

    render(<CreatorStudioClient locale="vi" vnQrEnabled={false} />);

    expect(screen.getByTestId('marketplace-unavailable')).toBeDefined();
    expect(screen.queryByTestId('u17-screen-switch')).toBeNull();
  });
});
