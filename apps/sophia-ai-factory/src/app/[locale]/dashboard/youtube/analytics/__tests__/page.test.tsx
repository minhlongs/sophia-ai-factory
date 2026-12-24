import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import YoutubeAnalyticsPage, { generateMetadata } from '../page';

const mockGetCurrentUser = vi.fn();
const mockListSnapshots = vi.fn();

vi.mock('next-intl/server', () => ({
  getTranslations: vi.fn(async () => (key: string) => `yt.${key}`),
}));

vi.mock('@/seed/auth/better-auth-session', () => ({
  getCurrentUser: () => mockGetCurrentUser(),
}));

vi.mock('../../data', () => ({
  listSnapshots: (...args: unknown[]) => mockListSnapshots(...args),
  parseJson: <T,>(raw: string, fallback: T): T => {
    try {
      return JSON.parse(raw) as T;
    } catch {
      return fallback;
    }
  },
}));

describe('YoutubeAnalyticsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('generates localized metadata', async () => {
    const meta = await generateMetadata();
    expect(meta).toEqual({
      title: 'yt.navAnalytics',
      description: 'yt.performance',
    });
  });

  it('renders loading fallback when user is unauthenticated', async () => {
    mockGetCurrentUser.mockResolvedValue(null);
    const ui = await YoutubeAnalyticsPage();
    render(ui);

    expect(screen.getByText('yt.loading')).toBeTruthy();
    expect(mockListSnapshots).not.toHaveBeenCalled();
  });

  it('renders empty state when user has no analytics snapshots', async () => {
    mockGetCurrentUser.mockResolvedValue({ id: 'u-yt-1' });
    mockListSnapshots.mockResolvedValue([]);

    const ui = await YoutubeAnalyticsPage();
    render(ui);

    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('yt.performance');
    expect(screen.getByText('yt.noAnalytics')).toBeTruthy();
  });

  it('aggregates 24h, 7d, and 30d snapshots and formats averages accurately', async () => {
    mockGetCurrentUser.mockResolvedValue({ id: 'u-yt-2' });
    mockListSnapshots.mockResolvedValue([
      {
        measurementWindow: '24h',
        metrics: JSON.stringify({
          views: 1000,
          impressions: 5000,
          ctr: 4.5,
          retention: 55.2,
          engagementRate: 6.4,
        }),
      },
      {
        measurementWindow: '24h',
        metrics: JSON.stringify({
          views: 2000,
          impressions: 10000,
          ctr: 5.5,
          retention: 64.8,
          engagementRate: 7.6,
        }),
      },
      {
        measurementWindow: '7d',
        metrics: 'invalid-json',
      },
    ]);

    const ui = await YoutubeAnalyticsPage();
    render(ui);

    expect(screen.getByText('yt.window24h')).toBeTruthy();
    expect(screen.getByText('yt.window7d')).toBeTruthy();
    expect(screen.getByText('yt.window30d')).toBeTruthy();
    expect(screen.getByText('2 snapshots')).toBeTruthy();
    expect(screen.getByText('1 snapshot')).toBeTruthy();
    expect(screen.getByText('0 snapshots')).toBeTruthy();
    expect(screen.getByText('3,000')).toBeTruthy();
    expect(screen.getByText('15,000')).toBeTruthy();
    expect(screen.getByText('5.00%')).toBeTruthy();
    expect(screen.getByText('60.0%')).toBeTruthy();
    expect(screen.getByText('7.00%')).toBeTruthy();
  });
});
