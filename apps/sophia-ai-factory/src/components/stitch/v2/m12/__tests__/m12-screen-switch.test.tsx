import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';

const mocks = vi.hoisted(() => ({
  theme: { resolvedTheme: 'dark' as string | undefined, setTheme: vi.fn() },
}));

vi.mock('next-themes', () => ({ useTheme: () => mocks.theme }));

vi.mock('../m12-golden-desk-dark', () => ({
  M12GoldenDeskDark: ({ content }: { content: { clauses: Array<{ id: string }> } }) => (
    <div data-testid="desk-dark">
      {content.clauses.some((c) => c.id === 'terms-pilot-scope') ? 'pilot-on' : 'pilot-off'}
    </div>
  ),
}));
vi.mock('../m12-golden-desk-light', () => ({
  M12GoldenDeskLight: ({ content }: { content: { clauses: Array<{ id: string }> } }) => (
    <div data-testid="desk-light">
      {content.clauses.some((c) => c.id === 'terms-pilot-scope') ? 'pilot-on' : 'pilot-off'}
    </div>
  ),
}));
vi.mock('../m12-golden-mob-dark', () => ({
  M12GoldenMobDark: ({ content }: { content: { clauses: Array<{ id: string }> } }) => (
    <div data-testid="mob-dark">
      {content.clauses.some((c) => c.id === 'terms-pilot-scope') ? 'pilot-on' : 'pilot-off'}
    </div>
  ),
}));
vi.mock('../m12-golden-mob-light', () => ({
  M12GoldenMobLight: ({ content }: { content: { clauses: Array<{ id: string }> } }) => (
    <div data-testid="mob-light">
      {content.clauses.some((c) => c.id === 'terms-pilot-scope') ? 'pilot-on' : 'pilot-off'}
    </div>
  ),
}));

import { M12ScreenSwitch } from '../m12-screen-switch';

const contractData = {
  priceVnd: '1.990.000 VND',
  durationDays: 14,
  includedMcu: 50,
  guaranteedVideos: 5,
  supportEmail: 'support@example.com',
  termsVersion: '2026-12',
  standardSubscriptionWindowDays: 7,
  masterWindowDays: 14,
  optionAScopeCopy: 'Option A scope',
  optionARefundCopy: 'Refund copy',
};

function stubMatchMedia(matches: boolean) {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: vi.fn().mockReturnValue({
      matches,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }),
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.theme.resolvedTheme = 'dark';
  stubMatchMedia(false);
});
afterEach(cleanup);

describe('M12ScreenSwitch', () => {
  it('defaults to standby copy on desk dark and switches when vnRailsEnabled is true', async () => {
    const { unmount } = render(<M12ScreenSwitch locale="vi" contractData={contractData} />);
    await waitFor(() => expect(screen.getByTestId('desk-dark').textContent).toBe('pilot-off'));
    unmount();

    render(<M12ScreenSwitch locale="vi" contractData={contractData} vnRailsEnabled />);
    await waitFor(() => expect(screen.getByTestId('desk-dark').textContent).toBe('pilot-on'));
  });

  it('renders desk light when theme is light', async () => {
    mocks.theme.resolvedTheme = 'light';
    render(<M12ScreenSwitch locale="en" contractData={contractData} />);
    await waitFor(() => expect(screen.getByTestId('desk-light').textContent).toBe('pilot-off'));
  });

  it('renders mobile dark and mobile light variants', async () => {
    stubMatchMedia(true);
    const { unmount } = render(<M12ScreenSwitch locale="vi" contractData={contractData} />);
    await waitFor(() => expect(screen.getByTestId('mob-dark')).toBeDefined());
    unmount();

    mocks.theme.resolvedTheme = 'light';
    render(<M12ScreenSwitch locale="vi" contractData={contractData} />);
    await waitFor(() => expect(screen.getByTestId('mob-light')).toBeDefined());
  });
});
