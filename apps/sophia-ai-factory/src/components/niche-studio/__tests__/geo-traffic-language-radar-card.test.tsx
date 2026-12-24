import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { GLOBAL_VIDEO_LOCALES } from '@/seed/i18n/global-video-languages';

const mockGetWorkspaceGeoTrafficLanguagesAction = vi.fn();

vi.mock('@/forest/actions/geo-traffic-language-actions', () => ({
  getWorkspaceGeoTrafficLanguagesAction: () => mockGetWorkspaceGeoTrafficLanguagesAction(),
}));

import { GeoTrafficLanguageRadarCard } from '../geo-traffic-language-radar-card';

describe('GeoTrafficLanguageRadarCard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders live country traffic banner, EPC, and triggers 1-click pivot callback in Vietnamese UI', async () => {
    const onSelect = vi.fn();
    mockGetWorkspaceGeoTrafficLanguagesAction.mockResolvedValueOnce({
      success: true,
      data: {
        totalGeoClicks: 30,
        recommendedPivotLocale: 'de',
        topCountries: [
          {
            countryCode: 'DE',
            clicks: 18,
            sharePct: 60,
            conversions: 3,
            revenueUsd: 45,
            epcUsd: 2.5,
            nativeLocale: 'de',
            languageLabelVi: 'Tiếng Đức',
            languageLabelEn: 'German',
            flagEmoji: '🇩🇪',
          },
          {
            countryCode: 'JP',
            clicks: 12,
            sharePct: 40,
            conversions: 0,
            revenueUsd: 0,
            epcUsd: 0,
            nativeLocale: 'ja',
            languageLabelVi: 'Tiếng Nhật',
            languageLabelEn: 'Japanese',
            flagEmoji: '🇯🇵',
          },
        ],
      },
    });

    render(
      <GeoTrafficLanguageRadarCard
        uiLocale="vi"
        selectedVideoLocale="vi"
        onSelectVideoLocale={onSelect}
      />,
    );

    const pivotBtn = await screen.findByTestId('geo-traffic-pivot-cta');
    expect(pivotBtn.textContent).toContain('Chuyển ngôn ngữ Video theo đỉnh Traffic:');
    expect(pivotBtn.textContent).toContain('Deutsch');
    expect(pivotBtn.className).toContain('min-h-[44px]');

    const deBadge = screen.getByTestId('geo-country-badge-DE');
    expect(deBadge.textContent).toContain('DE');
    expect(deBadge.textContent).toContain('60%');
    expect(deBadge.textContent).toContain('18 clicks');
    expect(deBadge.textContent).toContain('Tiếng Đức');
    expect(deBadge.textContent).toContain('$2.50');

    fireEvent.click(pivotBtn);
    expect(onSelect).toHaveBeenCalledWith('de');

    fireEvent.click(screen.getByTestId('geo-country-badge-JP'));
    expect(onSelect).toHaveBeenCalledWith('ja');
  });

  it('renders all 12 native language pills with 44px touch targets and English UI copy', async () => {
    const onSelect = vi.fn();
    mockGetWorkspaceGeoTrafficLanguagesAction.mockResolvedValueOnce({
      success: true,
      data: {
        totalGeoClicks: 10,
        recommendedPivotLocale: 'ko',
        topCountries: [
          {
            countryCode: 'KR',
            clicks: 10,
            sharePct: 100,
            conversions: 1,
            revenueUsd: 15,
            epcUsd: 1.5,
            nativeLocale: 'ko',
            languageLabelVi: 'Tiếng Hàn',
            languageLabelEn: 'Korean',
            flagEmoji: '🇰🇷',
          },
        ],
      },
    });

    render(
      <GeoTrafficLanguageRadarCard
        uiLocale="en"
        selectedVideoLocale="en"
        onSelectVideoLocale={onSelect}
      />,
    );

    const pivotBtn = await screen.findByTestId('geo-traffic-pivot-cta');
    expect(pivotBtn.textContent).toContain('1-Click Pivot Video Language to Top Traffic:');
    expect(pivotBtn.textContent).toContain('한국어');

    for (const code of GLOBAL_VIDEO_LOCALES) {
      const pill = screen.getByTestId(`video-lang-pill-${code}`);
      expect(pill.className).toContain('min-h-[44px]');
      expect(pill.getAttribute('aria-pressed')).toBe(code === 'en' ? 'true' : 'false');
    }

    fireEvent.click(screen.getByTestId('video-lang-pill-pt'));
    expect(onSelect).toHaveBeenCalledWith('pt');
  });

  it('mounts safely without crashing when server action is unmocked (undefined) or rejects', async () => {
    const onSelect = vi.fn();
    mockGetWorkspaceGeoTrafficLanguagesAction.mockReturnValueOnce(undefined);

    const { rerender } = render(
      <GeoTrafficLanguageRadarCard
        uiLocale="en"
        selectedVideoLocale="en"
        onSelectVideoLocale={onSelect}
      />,
    );

    await waitFor(() => {
      expect(screen.getByTestId('geo-traffic-language-radar-card')).toBeTruthy();
    });
    expect(screen.queryByTestId('geo-traffic-live-banner')).toBeNull();

    mockGetWorkspaceGeoTrafficLanguagesAction.mockRejectedValueOnce(new Error('network error'));
    rerender(
      <GeoTrafficLanguageRadarCard
        uiLocale="vi"
        selectedVideoLocale="ja"
        onSelectVideoLocale={onSelect}
      />,
    );
    expect(screen.getByTestId('video-lang-pill-ja').getAttribute('aria-pressed')).toBe('true');
  });
});
