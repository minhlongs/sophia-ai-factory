import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';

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
vi.mock('@/components/video-studio/heygen-v3-byok-studio', () => ({
  HeygenV3ByokStudio: ({ locale, userTier }: { locale: string; userTier?: string }) => (
    <div data-testid="heygen-v3-studio" data-locale={locale} data-tier={userTier} />
  ),
}));
vi.mock('../components/video-studio-form', () => ({
  VideoStudioForm: () => <div data-testid="muapi-studio-form" />,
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

  it('mounts HeygenV3ByokStudio for BASIC users without MuAPI blocker', async () => {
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

    const studio = screen.getByTestId('heygen-v3-studio');
    expect(studio.getAttribute('data-locale')).toBe('vi');
    expect(studio.getAttribute('data-tier')).toBe('BASIC');
    expect(screen.queryByTestId('muapi-studio-form')).toBeNull();
  });

  it('includes collapsible MuAPI Studio for PREMIUM users with MuAPI key', async () => {
    mockGetCurrentUser.mockResolvedValueOnce({ id: 'u-pro', email: 'pro@example.com' });
    mockGetVideoStudioUserContext.mockResolvedValueOnce({
      userId: 'u-pro',
      email: 'pro@example.com',
      tier: 'PREMIUM',
      isPaidTier: true,
      hasMuApiKey: true,
    });

    const element = await VideoStudioPage({ params: Promise.resolve({ locale: 'en' }) });
    render(element);

    expect(screen.getByTestId('heygen-v3-studio').getAttribute('data-locale')).toBe('en');
    expect(screen.getByTestId('muapi-studio-form')).toBeTruthy();
  });
});
