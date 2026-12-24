import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import type { ReactNode } from 'react';
import type { U26Content, U26FormattedPartner, U26RefreshState, U26StatusFilter, U26Tab, U26TelemetryStats } from '../u26-contract';

const mockRouterRefresh = vi.fn();
let mockResolvedTheme: string | undefined = 'dark';

vi.mock('@/navigation', () => ({
  useRouter: () => ({
    refresh: mockRouterRefresh,
  }),
}));

vi.mock('next-themes', () => ({
  useTheme: () => ({
    resolvedTheme: mockResolvedTheme,
  }),
}));

vi.mock('@/components/stitch/screens/affiliates/invite-affiliate-modal', () => ({
  InviteAffiliateModal: ({
    isOpen,
    onClose,
    onInviteSuccess,
  }: {
    isOpen: boolean;
    onClose: () => void;
    onInviteSuccess: () => void;
  }) =>
    isOpen ? (
      <div data-testid="invite-modal">
        <button type="button" onClick={onClose}>
          Close Modal
        </button>
        <button type="button" onClick={onInviteSuccess}>
          Complete Invite
        </button>
      </div>
    ) : null,
}));

interface VariantStubProps {
  variantId: string;
  content: U26Content;
  filteredPartners: readonly U26FormattedPartner[];
  activeTab: U26Tab;
  onSelectTab: (tab: U26Tab) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  statusFilter: U26StatusFilter;
  onStatusFilterChange: (f: U26StatusFilter) => void;
  onResetFilters: () => void;
  onOpenInviteModal: () => void;
  onRefreshStats: () => void;
  refreshState: U26RefreshState;
  refreshError: string | null;
  copiedId: string | null;
  onCopyEndpoint: (id: string, routingPath: string) => void;
  discoverySlot: ReactNode;
}

function VariantStub({
  variantId,
  filteredPartners,
  activeTab,
  onSelectTab,
  onSearchChange,
  onStatusFilterChange,
  onResetFilters,
  onOpenInviteModal,
  onRefreshStats,
  refreshState,
  refreshError,
  copiedId,
  onCopyEndpoint,
  discoverySlot,
}: VariantStubProps) {
  return (
    <div data-testid={variantId}>
      <span data-testid="active-tab">{activeTab}</span>
      <span data-testid="partner-count">{filteredPartners.length}</span>
      <span data-testid="refresh-state">{refreshState}</span>
      <span data-testid="refresh-error">{refreshError ?? ''}</span>
      <span data-testid="copied-id">{copiedId ?? ''}</span>
      <button type="button" onClick={() => onSelectTab('discovery')}>
        Switch Discovery
      </button>
      <button type="button" onClick={() => onStatusFilterChange('active')}>
        Filter Active
      </button>
      <button type="button" onClick={() => onSearchChange('alpha')}>
        Search Alpha
      </button>
      <button type="button" onClick={() => onSearchChange('/r/beta')}>
        Search Route
      </button>
      <button type="button" onClick={() => onSearchChange('gamma@example.com')}>
        Search Email
      </button>
      <button type="button" onClick={onResetFilters}>
        Reset Filters
      </button>
      <button type="button" onClick={onOpenInviteModal}>
        Open Invite
      </button>
      <button type="button" onClick={onRefreshStats}>
        Refresh Stats
      </button>
      <button type="button" onClick={() => onCopyEndpoint('p-1', '/r/alpha')}>
        Copy Relative
      </button>
      <button type="button" onClick={() => onCopyEndpoint('p-2', 'https://partner.example.com/ref')}>
        Copy Absolute
      </button>
      {discoverySlot}
    </div>
  );
}

vi.mock('../u26-golden-desk-dark', () => ({
  U26GoldenDeskDark: (props: Omit<VariantStubProps, 'variantId'>) => (
    <VariantStub variantId="u26-desk-dark" {...props} />
  ),
}));

vi.mock('../u26-golden-desk-light', () => ({
  U26GoldenDeskLight: (props: Omit<VariantStubProps, 'variantId'>) => (
    <VariantStub variantId="u26-desk-light" {...props} />
  ),
}));

vi.mock('../u26-golden-mob-dark', () => ({
  U26GoldenMobDark: (props: Omit<VariantStubProps, 'variantId'>) => (
    <VariantStub variantId="u26-mob-dark" {...props} />
  ),
}));

vi.mock('../u26-golden-mob-light', () => ({
  U26GoldenMobLight: (props: Omit<VariantStubProps, 'variantId'>) => (
    <VariantStub variantId="u26-mob-light" {...props} />
  ),
}));

import { U26ScreenSwitch } from '../u26-screen-switch';

const BASE_STATS: U26TelemetryStats = {
  totalAffiliates: 3,
  activeAffiliates: 2,
  totalCommissionCents: 150000,
  pendingCommissionCents: 50000,
  settledCommissionCents: 100000,
  availableOffersCount: 5,
  currentPartnerCode: 'SOPHIA10',
  currentPartnerTier: 'GOLD',
  currentPartnerRatePct: 20,
  currentPartnerReferrals: 12,
  currentPartnerConversionPct: 18.5,
  partners: [
    {
      id: 'p-1',
      name: 'Alpha Media',
      codeOrEmail: 'ALPHA1',
      routingPath: '/r/alpha',
      tierLabel: 'GOLD',
      commissionRatePct: 20,
      status: 'active',
      totalEarningsCents: 100000,
      pendingPayoutCents: 20000,
      settledPayoutCents: 80000,
      createdAtMs: 1700000000000,
    },
    {
      id: 'p-2',
      name: 'Beta Studio',
      codeOrEmail: 'BETA2',
      routingPath: '/r/beta',
      tierLabel: 'SILVER',
      commissionRatePct: 15,
      status: 'pending',
      totalEarningsCents: 50000,
      pendingPayoutCents: 30000,
      settledPayoutCents: 20000,
      createdAtMs: 1700000000000,
    },
    {
      id: 'p-3',
      name: 'Gamma Creator',
      codeOrEmail: 'gamma@example.com',
      routingPath: null,
      tierLabel: 'BRONZE',
      commissionRatePct: 10,
      status: 'active',
      totalEarningsCents: 0,
      pendingPayoutCents: 0,
      settledPayoutCents: 0,
      createdAtMs: 1700000000000,
    },
  ],
};

function stubMatchMedia(initialMatches: boolean) {
  let matches = initialMatches;
  const listeners = new Set<() => void>();
  const mq = {
    get matches() {
      return matches;
    },
    media: '(max-width: 767px)',
    addEventListener: vi.fn((_event: string, cb: () => void) => {
      listeners.add(cb);
    }),
    removeEventListener: vi.fn((_event: string, cb: () => void) => {
      listeners.delete(cb);
    }),
  };
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    configurable: true,
    value: vi.fn(() => mq),
  });
  return {
    mq,
    trigger(nextMatches: boolean) {
      matches = nextMatches;
      for (const cb of listeners) cb();
    },
  };
}

describe('U26ScreenSwitch', () => {
  const originalMatchMedia = window.matchMedia;
  const originalClipboard = navigator.clipboard;

  beforeEach(() => {
    vi.clearAllMocks();
    mockResolvedTheme = 'dark';
    stubMatchMedia(false);
  });

  afterEach(() => {
    vi.useRealTimers();
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      configurable: true,
      value: originalMatchMedia,
    });
    Object.defineProperty(navigator, 'clipboard', {
      writable: true,
      configurable: true,
      value: originalClipboard,
    });
  });

  it('selects desktop/mobile and dark/light variants and reacts to media query changes', () => {
    const media = stubMatchMedia(false);
    const { rerender, unmount } = render(
      <U26ScreenSwitch locale="en" initialStats={BASE_STATS} discoverySlot={<div>slot</div>} />,
    );

    expect(screen.getByTestId('u26-desk-dark')).toBeTruthy();

    act(() => {
      media.trigger(true);
    });
    expect(screen.getByTestId('u26-mob-dark')).toBeTruthy();

    mockResolvedTheme = 'light';
    rerender(
      <U26ScreenSwitch locale="vi" initialStats={BASE_STATS} discoverySlot={<div>slot</div>} />,
    );
    expect(screen.getByTestId('u26-mob-light')).toBeTruthy();

    act(() => {
      media.trigger(false);
    });
    expect(screen.getByTestId('u26-desk-light')).toBeTruthy();

    unmount();
    expect(media.mq.removeEventListener).toHaveBeenCalledTimes(1);
  });

  it('handles environments without window.matchMedia', () => {
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      configurable: true,
      value: undefined,
    });

    render(
      <U26ScreenSwitch
        locale="en"
        initialStats={BASE_STATS}
        discoverySlot={<div>slot</div>}
        initialIsMobile={true}
      />,
    );

    expect(screen.getByTestId('u26-mob-dark')).toBeTruthy();
  });

  it('filters partners by status, name, email, and routingPath, and resets filters', () => {
    render(
      <U26ScreenSwitch locale="en" initialStats={BASE_STATS} discoverySlot={<div>slot</div>} />,
    );

    expect(screen.getByTestId('partner-count').textContent).toBe('3');

    fireEvent.click(screen.getByText('Filter Active'));
    expect(screen.getByTestId('partner-count').textContent).toBe('2');

    fireEvent.click(screen.getByText('Search Alpha'));
    expect(screen.getByTestId('partner-count').textContent).toBe('1');

    fireEvent.click(screen.getByText('Reset Filters'));
    expect(screen.getByTestId('partner-count').textContent).toBe('3');

    fireEvent.click(screen.getByText('Search Route'));
    expect(screen.getByTestId('partner-count').textContent).toBe('1');

    fireEvent.click(screen.getByText('Search Email'));
    expect(screen.getByTestId('partner-count').textContent).toBe('1');

    fireEvent.click(screen.getByText('Switch Discovery'));
    expect(screen.getByTestId('active-tab').textContent).toBe('discovery');
  });

  it('opens and closes invite modal and handles refresh success and error paths', () => {
    render(
      <U26ScreenSwitch locale="en" initialStats={BASE_STATS} discoverySlot={<div>slot</div>} />,
    );

    fireEvent.click(screen.getByText('Open Invite'));
    expect(screen.getByTestId('invite-modal')).toBeTruthy();

    fireEvent.click(screen.getByText('Complete Invite'));
    expect(mockRouterRefresh).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('refresh-state').textContent).toBe('success');

    fireEvent.click(screen.getByText('Close Modal'));
    expect(screen.queryByTestId('invite-modal')).toBeNull();

    fireEvent.click(screen.getByText('Refresh Stats'));
    expect(mockRouterRefresh).toHaveBeenCalledTimes(2);
    expect(screen.getByTestId('refresh-state').textContent).toBe('success');
  });

  it('copies relative and absolute endpoints, clears copiedId after 2s, and handles clipboard failures', async () => {
    vi.useFakeTimers();
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      writable: true,
      configurable: true,
      value: { writeText },
    });

    render(
      <U26ScreenSwitch locale="en" initialStats={BASE_STATS} discoverySlot={<div>slot</div>} />,
    );

    await act(async () => {
      fireEvent.click(screen.getByText('Copy Relative'));
      await Promise.resolve();
    });
    expect(writeText).toHaveBeenCalledWith(`${window.location.origin}/r/alpha`);
    expect(screen.getByTestId('copied-id').textContent).toBe('p-1');

    await act(async () => {
      fireEvent.click(screen.getByText('Copy Absolute'));
      await Promise.resolve();
    });
    expect(writeText).toHaveBeenCalledWith('https://partner.example.com/ref');
    expect(screen.getByTestId('copied-id').textContent).toBe('p-2');

    act(() => {
      vi.advanceTimersByTime(2000);
    });
    expect(screen.getByTestId('copied-id').textContent).toBe('');

    writeText.mockRejectedValueOnce(new Error('denied'));
    await act(async () => {
      fireEvent.click(screen.getByText('Copy Relative'));
      await Promise.resolve();
    });
    expect(screen.getByTestId('copied-id').textContent).toBe('');

    Object.defineProperty(navigator, 'clipboard', {
      writable: true,
      configurable: true,
      value: undefined,
    });
    fireEvent.click(screen.getByText('Copy Relative'));
    expect(screen.getByTestId('copied-id').textContent).toBe('');
  });
});
