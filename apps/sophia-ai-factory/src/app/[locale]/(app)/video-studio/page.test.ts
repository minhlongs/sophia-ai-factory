import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/seed/auth/better-auth-session', () => ({
  getCurrentUser: vi.fn(),
}));
vi.mock('./actions', () => ({
  getVideoStudioUserContext: vi.fn(),
}));
vi.mock('./components/video-studio-form', () => ({
  VideoStudioForm: vi.fn(() => null as never),
}));

import VideoStudioPage, { generateMetadata } from './page';
import { getCurrentUser } from '@/seed/auth/better-auth-session';
import { getVideoStudioUserContext } from './actions';

const mockGetCurrentUser = vi.mocked(getCurrentUser);
const mockGetVideoStudioUserContext = vi.mocked(getVideoStudioUserContext);

beforeEach(() => {
  vi.clearAllMocks();
  mockGetCurrentUser.mockResolvedValue({
    id: 'user-1',
    email: 'user@example.com',
  } as never);
  mockGetVideoStudioUserContext.mockResolvedValue({
    userId: 'user-1',
    email: 'user@example.com',
    tier: 'PREMIUM',
    isPaidTier: true,
    hasMuApiKey: true,
  } as never);
});

describe('VideoStudioPage', () => {
  it('redirects to login when user is not authenticated (en)', async () => {
    mockGetCurrentUser.mockResolvedValue(null);

    const params = Promise.resolve({ locale: 'en' } as { locale: string });

    await expect(VideoStudioPage({ params } as never)).rejects.toThrow(
      '/en/login?next=/en/video-studio',
    );
  });

  it('redirects to Vietnamese login when user is not authenticated (vi)', async () => {
    mockGetCurrentUser.mockResolvedValue(null);

    const params = Promise.resolve({ locale: 'vi' } as { locale: string });

    await expect(VideoStudioPage({ params } as never)).rejects.toThrow(
      '/vi/login?next=/vi/video-studio',
    );
  });

  it('returns a page element when authenticated (en)', async () => {
    const params = Promise.resolve({ locale: 'en' } as { locale: string });
    const result = await VideoStudioPage({ params } as never);

    expect(mockGetVideoStudioUserContext).toHaveBeenCalledTimes(1);
    expect(result).toBeTruthy();
  });

  it('returns a page element when authenticated (vi)', async () => {
    const params = Promise.resolve({ locale: 'vi' } as { locale: string });
    const result = await VideoStudioPage({ params } as never);

    expect(mockGetVideoStudioUserContext).toHaveBeenCalledTimes(1);
    expect(result).toBeTruthy();
  });

  it('generates localized metadata for en and vi', async () => {
    const enMeta = await generateMetadata({ params: Promise.resolve({ locale: 'en' }) });
    const viMeta = await generateMetadata({ params: Promise.resolve({ locale: 'vi' }) });

    expect(enMeta.title).toContain('Video Studio');
    expect(enMeta.alternates?.canonical).toBe('/en/video-studio');
    expect(viMeta.title).toContain('Video Studio');
    expect(viMeta.alternates?.canonical).toBe('/vi/video-studio');
  });
});
