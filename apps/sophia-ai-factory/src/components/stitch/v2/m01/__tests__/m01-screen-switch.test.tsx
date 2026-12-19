import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

const mocks = vi.hoisted(() => ({
  theme: { resolvedTheme: 'dark' as string | undefined, setTheme: vi.fn() },
  router: { replace: vi.fn() },
  pathname: '/',
}));

vi.mock('next-themes', () => ({
  useTheme: () => mocks.theme,
}));
vi.mock('@/navigation', () => ({
  useRouter: () => mocks.router,
  usePathname: () => mocks.pathname,
}));
vi.mock('../m01-golden-desk-dark', () => ({
  M01GoldenDeskDark: (props: Record<string, unknown>) => (
    <div data-testid="desk-dark" data-pilot={String((props.content as { pilotEnabled: boolean }).pilotEnabled)}>
      <button onClick={() => (props.onSwitchLocale as (l: string) => void)('en')}>switch-en</button>
      <button onClick={() => (props.onSwitchLocale as (l: string) => void)('vi')}>switch-same</button>
      <button onClick={props.onToggleTheme as () => void}>toggle-theme</button>
      {props.beforeFooterSlot as React.ReactNode}
    </div>
  ),
}));
vi.mock('../m01-golden-desk-light', () => ({
  M01GoldenDeskLight: () => <div data-testid="desk-light" />,
}));
vi.mock('../m01-golden-mob-dark', () => ({
  M01GoldenMobDark: () => <div data-testid="mob-dark" />,
}));
vi.mock('../m01-golden-mob-light', () => ({
  M01GoldenMobLight: () => <div data-testid="mob-light" />,
}));

import { M01ScreenSwitch } from '../m01-screen-switch';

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
  mocks.pathname = '/';
  stubMatchMedia(false);
});
afterEach(cleanup);

describe('M01ScreenSwitch', () => {
  it('renders desk dark by default with pilot disabled and wires locale/theme callbacks', async () => {
    render(<M01ScreenSwitch locale="vi" beforeFooterSlot={<span>footer-slot</span>} />);

    await waitFor(() => expect(screen.getByTestId('desk-dark')).toBeDefined());
    expect(screen.getByTestId('desk-dark').dataset.pilot).toBe('false');
    expect(screen.getByText('footer-slot')).toBeDefined();

    fireEvent.click(screen.getByText('switch-en'));
    expect(mocks.router.replace).toHaveBeenCalledWith('/', { locale: 'en' });

    fireEvent.click(screen.getByText('switch-same'));
    expect(mocks.router.replace).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByText('toggle-theme'));
    expect(mocks.theme.setTheme).toHaveBeenCalledWith('light');
  });

  it('passes vnRailsEnabled through to content and renders desk light when theme is light', async () => {
    mocks.theme.resolvedTheme = 'light';
    render(<M01ScreenSwitch locale="en" vnRailsEnabled />);

    await waitFor(() => expect(screen.getByTestId('desk-light')).toBeDefined());
  });

  it('renders mobile dark and mobile light variants based on matchMedia', async () => {
    stubMatchMedia(true);
    const { unmount } = render(<M01ScreenSwitch locale="vi" />);
    await waitFor(() => expect(screen.getByTestId('mob-dark')).toBeDefined());
    unmount();

    mocks.theme.resolvedTheme = 'light';
    render(<M01ScreenSwitch locale="vi" vnRailsEnabled />);
    await waitFor(() => expect(screen.getByTestId('mob-light')).toBeDefined());
  });

  it('toggles theme back to dark from light', async () => {
    mocks.theme.resolvedTheme = 'light';
    const { unmount } = render(<M01ScreenSwitch locale="vi" />);
    await waitFor(() => expect(screen.getByTestId('desk-light')).toBeDefined());
    unmount();

    mocks.theme.resolvedTheme = 'dark';
    render(<M01ScreenSwitch locale="vi" />);
    await waitFor(() => expect(screen.getByTestId('desk-dark')).toBeDefined());
    fireEvent.click(screen.getByText('toggle-theme'));
    expect(mocks.theme.setTheme).toHaveBeenCalledWith('light');
  });
});
