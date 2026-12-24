/**
 * Social Publisher UI Components Vitest Suite
 * Verifies rendering of Safe-Zone player, Channel credentials grid, and Cockpit.
 *
 * Layer: UI Test | Zero :any.
 * @module components/social-publisher/__tests__/social-publisher-components.test
 */

import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { VerticalSafeZonePlayer } from '../vertical-safe-zone-player';
import { ChannelCredentialsGrid, type ChannelCardData } from '../channel-credentials-grid';
import { SocialPublisherCockpit } from '../social-publisher-cockpit';

vi.mock('@/navigation', () => ({
  Link: ({
    href,
    children,
    ...rest
  }: {
    href: string;
    children: React.ReactNode;
    [key: string]: unknown;
  }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

describe('Social Publisher UI Components', () => {
  describe('VerticalSafeZonePlayer', () => {
    it('renders placeholder state in Vietnamese when no video URL is provided', () => {
      const handlePlatformChange = vi.fn();
      render(
        <VerticalSafeZonePlayer
          locale="vi"
          activePlatform="TIKTOK_V2"
          onPlatformChange={handlePlatformChange}
          title="Thử nghiệm video 9:16"
          caption="#growth #ai"
        />,
      );

      expect(screen.getByText('Thử nghiệm video 9:16')).toBeDefined();
      expect(screen.getByText('Vùng an toàn 9:16')).toBeDefined();
      expect(screen.getByText('TikTok')).toBeDefined();
    });

    it('toggles safe zone guides on and off in English', () => {
      const handlePlatformChange = vi.fn();
      render(
        <VerticalSafeZonePlayer
          locale="en"
          activePlatform="YOUTUBE_SHORTS"
          onPlatformChange={handlePlatformChange}
        />,
      );

      const toggleBtn = screen.getByText('Safe 9:16');
      fireEvent.click(toggleBtn);
      expect(screen.getByText('Raw')).toBeDefined();
    });
  });

  describe('ChannelCredentialsGrid', () => {
    const mockChannels: ChannelCardData[] = [
      {
        platform: 'YOUTUBE_SHORTS',
        channelId: 'yt_123',
        channelName: 'Alpha Shorts',
        connected: true,
        status: 'HEALTHY',
        dailyPostsUsed: 2,
        dailyPostsMax: 10,
        tokenExpiresAt: Date.now() + 86400000 * 5,
        killSwitchActive: false,
      },
      {
        platform: 'TIKTOK_V2',
        channelId: 'tt_456',
        channelName: 'Beta TikTok',
        connected: true,
        status: 'KILL_SWITCH_ACTIVE',
        dailyPostsUsed: 4,
        dailyPostsMax: 8,
        tokenExpiresAt: Date.now() + 86400000,
        killSwitchActive: true,
      },
    ];

    it('renders channel cards with status badges and settings link when onReconnect is absent', () => {
      render(<ChannelCredentialsGrid channels={mockChannels} />);

      expect(screen.getByText('Alpha Shorts')).toBeDefined();
      expect(screen.getByText('Beta TikTok')).toBeDefined();
      expect(screen.getByText('Đang tạm dừng')).toBeDefined();
      expect(screen.getByText('Đang hoạt động')).toBeDefined();
      const settingsLinks = screen.getAllByRole('link', { name: /Cài đặt kênh/i });
      expect(settingsLinks.length).toBe(2);
    });

    it('triggers kill switch toggle callback when clicked', () => {
      const handleKillSwitch = vi.fn();
      render(
        <ChannelCredentialsGrid
          channels={mockChannels}
          onToggleKillSwitch={handleKillSwitch}
        />,
      );

      const lockButtons = screen.getAllByRole('button', { name: /Tạm dừng|Mở lại/i });
      fireEvent.click(lockButtons[0]);
      expect(handleKillSwitch).toHaveBeenCalledWith('yt_123', false);
    });
  });

  describe('SocialPublisherCockpit', () => {
    it('renders dispatch form in Vietnamese and surfaces validation errors in role="alert"', async () => {
      render(<SocialPublisherCockpit locale="vi" />);

      expect(screen.getByText('Xuất bản đa kênh trực tiếp')).toBeDefined();
      const submitBtn = screen.getByRole('button', { name: /Lên lịch đăng bài/i });
      fireEvent.click(submitBtn);

      const alertEl = await screen.findByRole('alert');
      expect(alertEl.textContent).toContain('Vui lòng nhập tiêu đề video.');
    });

    it('renders pure English copy when locale="en"', async () => {
      render(<SocialPublisherCockpit locale="en" />);

      expect(screen.getByText('Direct Multi-Channel Publishing')).toBeDefined();
      const submitBtn = screen.getByRole('button', { name: /Schedule Publish/i });
      fireEvent.click(submitBtn);

      const alertEl = await screen.findByRole('alert');
      expect(alertEl.textContent).toContain('Please enter a video title.');
    });
  });
});
