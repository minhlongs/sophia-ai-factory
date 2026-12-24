import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';

const mockRedirect = vi.fn((_url: string) => {
  throw new Error('NEXT_REDIRECT');
});
const mockGetCurrentUser = vi.fn();
const mockGetVideoStudioUserContext = vi.fn();

vi.mock('next/navigation', () => ({
  redirect: (url: string) => mockRedirect(url),
}));
vi.mock('@/seed/auth/better-auth-session', () => ({
  getCurrentUser: () => mockGetCurrentUser(),
}));
vi.mock('../actions', () => ({
  getVideoStudioUserContext: () => mockGetVideoStudioUserContext(),
}));
vi.mock('@/components/niche-studio/niche-studio-view', () => ({
  NicheStudioView: ({
    adoptedContext,
  }: {
    adoptedContext?: { offerId: string; campaignId: string };
  }) => (
    <div
      data-testid="suntzu-niche-studio"
      data-offer-id={adoptedContext?.offerId ?? ''}
      data-campaign-id={adoptedContext?.campaignId ?? ''}
    />
  ),
}));
vi.mock('@/components/video-studio/heygen-v3-byok-studio', () => ({
  HeygenV3ByokStudio: ({ locale, userTier }: { locale: string; userTier?: string }) => (
    <div data-testid="heygen-v3-studio" data-locale={locale} data-tier={userTier} />
  ),
}));

import VideoStudioPage from '../page';

describe('VideoStudioPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('redirects unauthenticated visitors to login', async () => {
    mockGetCurrentUser.mockResolvedValueOnce(null);

    await expect(
      VideoStudioPage({ params: Promise.resolve({ locale: 'vi' }) }),
    ).rejects.toThrow('NEXT_REDIRECT');
    expect(mockRedirect).toHaveBeenCalledWith('/vi/login?next=/vi/video-studio');
  });

  it('mounts NicheStudioView by default and keeps HeyGen Quick Studio as legacy optional tab for BASIC users', async () => {
    mockGetCurrentUser.mockResolvedValueOnce({ id: 'u-basic', email: 'ceo@example.com' });
    mockGetVideoStudioUserContext.mockResolvedValueOnce({
      userId: 'u-basic',
      email: 'ceo@example.com',
      tier: 'BASIC',
      isPaidTier: false,
      hasMuApiKey: false,
    });

    const element = await VideoStudioPage({ params: Promise.resolve({ locale: 'vi' }) });
    render(element);

    // Tab 1 (default): 8-Node Sun Tzu KOL Factory
    expect(screen.getByTestId('suntzu-niche-studio')).toBeTruthy();

    // Tab 3: HeyGen Quick Studio clearly labeled as legacy optional
    const heygenTab = screen.getByRole('tab', { name: /HeyGen Quick Studio/i });
    expect(heygenTab.textContent).toContain('Tùy chọn cũ');
    fireEvent.click(heygenTab);
    const studio = screen.getByTestId('heygen-v3-studio');
    expect(studio.getAttribute('data-locale')).toBe('vi');
    expect(studio.getAttribute('data-tier')).toBe('BASIC');
  });

  it('hides legacy MuAPI Storyboard Studio for PREMIUM users and forwards adoptedContext searchParams', async () => {
    mockGetCurrentUser.mockResolvedValueOnce({ id: 'u-pro', email: 'pro@example.com' });
    mockGetVideoStudioUserContext.mockResolvedValueOnce({
      userId: 'u-pro',
      email: 'pro@example.com',
      tier: 'PREMIUM',
      isPaidTier: true,
      hasMuApiKey: true,
    });

    const element = await VideoStudioPage({
      params: Promise.resolve({ locale: 'en' }),
      searchParams: Promise.resolve({ offerId: 'offer-42', campaignId: 'camp-99' }),
    });
    render(element);

    const nicheStudio = screen.getByTestId('suntzu-niche-studio');
    expect(nicheStudio.getAttribute('data-offer-id')).toBe('offer-42');
    expect(nicheStudio.getAttribute('data-campaign-id')).toBe('camp-99');
    expect(screen.queryByText(/MuAPI Storyboard Studio/i)).toBeNull();

    const heygenTab = screen.getByRole('tab', { name: /HeyGen Quick Studio/i });
    expect(heygenTab.textContent).toContain('Legacy Optional');
    fireEvent.click(heygenTab);
    expect(screen.getByTestId('heygen-v3-studio').getAttribute('data-locale')).toBe('en');
  });

  it('normalizes duplicate array searchParams without throwing', async () => {
    mockGetCurrentUser.mockResolvedValueOnce({ id: 'u-pro', email: 'pro@example.com' });
    mockGetVideoStudioUserContext.mockResolvedValueOnce({
      userId: 'u-pro',
      email: 'pro@example.com',
      tier: 'PREMIUM',
      isPaidTier: true,
      hasMuApiKey: false,
    });

    const element = await VideoStudioPage({
      params: Promise.resolve({ locale: 'en' }),
      searchParams: Promise.resolve({
        offerId: [' offer-first ', 'offer-second'],
        campaignId: ['camp-first', 'camp-second'],
      }),
    });
    render(element);

    const nicheStudio = screen.getByTestId('suntzu-niche-studio');
    expect(nicheStudio.getAttribute('data-offer-id')).toBe('offer-first');
    expect(nicheStudio.getAttribute('data-campaign-id')).toBe('camp-first');
  });
});
