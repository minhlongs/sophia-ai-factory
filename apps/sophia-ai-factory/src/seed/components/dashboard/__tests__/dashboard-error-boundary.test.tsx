import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import DashboardError from '../dashboard-error-boundary';

const mockUseParams = vi.fn();
vi.mock('next/navigation', () => ({
  useParams: () => mockUseParams(),
}));

describe('DashboardError', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUseParams.mockReturnValue({ locale: 'en' });
  });

  it('renders auth error with login link and dev digest attribute', () => {
    const err = Object.assign(new Error('Unauthorized access'), { digest: 'dig-123' });
    render(<DashboardError error={err} reset={vi.fn()} />);

    const alert = screen.getByRole('alert');
    expect(alert.getAttribute('data-error-digest')).toBe('dig-123');
    expect(screen.getByText('Session expired')).toBeTruthy();
    expect(screen.getByText('Sign In').closest('a')?.getAttribute('href')).toBe('/login');
  });

  it('renders network error with retry button that invokes reset', () => {
    const reset = vi.fn();
    render(<DashboardError error={new Error('Network fetch timeout')} reset={reset} />);

    expect(screen.getByText('Connection error')).toBeTruthy();
    fireEvent.click(screen.getByText('Retry'));
    expect(reset).toHaveBeenCalledTimes(1);
  });

  it('renders database error in Vietnamese when locale is vi', () => {
    mockUseParams.mockReturnValue({ locale: 'vi' });
    render(<DashboardError error={new Error('D1 database unavailable')} reset={vi.fn()} />);

    expect(screen.getByText('Lỗi cơ sở dữ liệu')).toBeTruthy();
    expect(screen.getByText('Thử lại')).toBeTruthy();
  });

  it('renders unknown error when message is unrecognized or empty', () => {
    mockUseParams.mockReturnValue({});
    render(<DashboardError error={new Error('')} reset={vi.fn()} />);

    expect(screen.getByText('Something went wrong')).toBeTruthy();
  });
});
