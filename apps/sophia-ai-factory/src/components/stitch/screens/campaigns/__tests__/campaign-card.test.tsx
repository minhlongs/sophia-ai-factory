import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { CampaignCard } from '../campaign-card';
import type { Campaign } from '../campaigns-page-types';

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
}));

vi.mock('../campaign-card-details', () => ({
  CampaignCardDetails: ({ campaign }: { campaign: Campaign }) => (
    <div data-testid="campaign-card-details">{campaign.id}</div>
  ),
}));

const t = (key: string) => `campaigns.${key}`;

const baseCampaign: Campaign = {
  id: 'camp/123',
  title: 'Q4 Viral Launch',
  status: 'live',
  channel: 'YouTube Shorts',
  channels: ['youtube', 'tiktok'],
  thumbnail: 'https://cdn.example.com/thumb.jpg',
  metrics: {
    clicks: '42.5K',
    revenue: '$1,250',
    cvr: '4.8%',
  },
  progress: 80,
  progressLabel: '8/10 videos',
  lastPublished: '2h ago',
  action: 'pause',
  actionLabel: 'Pause',
};

describe('CampaignCard', () => {
  it('renders active campaign with thumbnail, channel icons, and encoded queue link', () => {
    render(<CampaignCard campaign={baseCampaign} t={t} />);

    expect(screen.getByRole('article', { name: 'Q4 Viral Launch' })).toBeTruthy();
    expect(screen.getByText('Q4 Viral Launch')).toBeTruthy();
    expect(screen.getByText('YouTube Shorts')).toBeTruthy();

    const moreLink = screen.getByRole('link', {
      name: 'campaigns.aria.moreOptions Q4 Viral Launch',
    });
    expect(moreLink.getAttribute('href')).toBe('/dashboard/publish/queue?campaignId=camp%2F123');

    const img = document.querySelector('img');
    expect(img?.getAttribute('src')).toBe('https://cdn.example.com/thumb.jpg');
    expect(screen.getByLabelText('campaigns.aria.channelIcons')).toBeTruthy();
    expect(screen.getByTestId('campaign-card-details').textContent).toBe('camp/123');
  });

  it('renders paused campaign with fallback thumbnail placeholder and no channel icons when empty', () => {
    const pausedCampaign: Campaign = {
      ...baseCampaign,
      id: 'camp-paused',
      title: 'Paused Draft',
      status: 'paused',
      thumbnail: null,
      channels: [],
    };

    render(<CampaignCard campaign={pausedCampaign} t={t} />);

    expect(screen.getByText('Paused Draft')).toBeTruthy();
    expect(screen.getByText('campaigns.placeholder.thumbnail')).toBeTruthy();
    expect(screen.queryByLabelText('campaigns.aria.channelIcons')).toBeNull();
  });

  it('renders done campaign with neutral badge styling', () => {
    const doneCampaign: Campaign = {
      ...baseCampaign,
      id: 'camp-done',
      title: 'Completed Promo',
      status: 'done',
    };

    render(<CampaignCard campaign={doneCampaign} t={t} />);

    expect(screen.getByText('Completed Promo')).toBeTruthy();
    expect(screen.getByText('campaigns.status.done')).toBeTruthy();
  });

  it('renders WarRoomVerdictBadge with INSUFFICIENT_DATA when conversions are unobserved', () => {
    const { rerender } = render(<CampaignCard campaign={baseCampaign} t={t} locale="vi" />);
    expect(screen.getByRole('status')).toBeTruthy();
    expect(screen.getByText('Chưa đủ dữ liệu')).toBeTruthy();

    rerender(<CampaignCard campaign={baseCampaign} t={t} locale="en" />);
    expect(screen.getByText('Insufficient data')).toBeTruthy();
  });

  it('renders INSUFFICIENT_DATA WarRoomVerdictBadge without fake break-even views for draft with no revenue', () => {
    const draftCampaign: Campaign = {
      ...baseCampaign,
      id: 'camp-draft',
      title: 'Empty Draft',
      status: 'draft',
      channel: 'Motivational',
      channels: [],
      metrics: { clicks: '-', revenue: '-', cvr: '-' },
    };

    render(<CampaignCard campaign={draftCampaign} t={t} locale="en" />);
    expect(screen.getByText('Insufficient data')).toBeTruthy();
    expect(screen.getByText('Not enough data to estimate break-even views')).toBeTruthy();
  });
});
