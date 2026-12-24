import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';

let mockLocale = 'en';
const mockPush = vi.fn();

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
  useLocale: () => mockLocale,
}));

vi.mock('@/navigation', () => ({
  Link: ({
    href,
    children,
    ...rest
  }: {
    href: string;
    children: React.ReactNode;
    'aria-label'?: string;
    className?: string;
  }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
  useRouter: () => ({
    push: mockPush,
  }),
}));

import CampaignsPage from '../campaigns-page';
import type { Campaign } from '../campaigns-page-types';

const sampleCampaigns: Campaign[] = [
  {
    id: 'camp-live-1',
    title: 'AI Video Review',
    status: 'live',
    channel: 'YouTube Search',
    channels: ['youtube'],
    thumbnail: null,
    metrics: { clicks: '12.4K', revenue: '$847', cvr: '3.2%', conversions: 10 },
    progress: 80,
    progressLabel: 'Progress',
    lastPublished: '1h ago',
    action: 'View',
    actionLabel: 'viewDetails',
  },
];

describe('CampaignsPage WarRoomVerdictBadge integration', () => {
  it('mounts WarRoomVerdictBadge for each campaign in English locale', () => {
    mockLocale = 'en';
    render(<CampaignsPage initialCampaigns={sampleCampaigns} totalCampaigns={1} />);

    expect(screen.getByRole('status')).toBeTruthy();
    expect(screen.getByText('Ready to launch')).toBeTruthy();
  });

  it('mounts WarRoomVerdictBadge in Vietnamese locale when locale is vi', () => {
    mockLocale = 'vi';
    render(<CampaignsPage initialCampaigns={sampleCampaigns} totalCampaigns={1} />);

    expect(screen.getByRole('status')).toBeTruthy();
    expect(screen.getByText('Nên chạy ngay')).toBeTruthy();
  });

  it('routes default Create Campaign CTA to /video-studio', () => {
    mockPush.mockClear();
    render(<CampaignsPage initialCampaigns={sampleCampaigns} totalCampaigns={1} />);
    fireEvent.click(screen.getByRole('button', { name: /actions\.createCampaign/i }));
    expect(mockPush).toHaveBeenCalledWith('/video-studio');
  });
});
