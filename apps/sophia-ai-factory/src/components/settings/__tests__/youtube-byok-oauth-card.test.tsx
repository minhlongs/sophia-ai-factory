import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';

let currentLocale = 'en';

vi.mock('next-intl', () => ({
  useLocale: () => currentLocale,
}));

vi.mock('@/seed/security/use-csrf-token', () => ({
  getCsrfHeaders: () => ({ 'x-csrf-token': 'csrf-yt-token' }),
}));

import { YouTubeByokOauthCard } from '../youtube-byok-oauth-card';

function jsonResponse(body: unknown, ok = true, status = ok ? 200 : 400): Response {
  return {
    ok,
    status,
    json: () => Promise.resolve(body),
  } as unknown as Response;
}

describe('YouTubeByokOauthCard', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    currentLocale = 'en';
    vi.restoreAllMocks();
  });

  afterEach(() => {
    cleanup();
    global.fetch = originalFetch;
  });

  it('renders copyable redirect URI, saves youtube_oauth JSON via /api/user/byok, and removes it', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({ providers: [] }))
      .mockResolvedValueOnce(jsonResponse({ ok: true }))
      .mockResolvedValueOnce(jsonResponse({ ok: true }));
    global.fetch = fetchMock;

    render(<YouTubeByokOauthCard />);

    expect(screen.getByTestId('youtube-byok-redirect-uri').textContent).toBe(
      'https://aff.mekongmind.com/api/oauth/youtube/callback',
    );

    fireEvent.change(screen.getByLabelText(/Google OAuth Client ID/i), {
      target: { value: '12345.apps.googleusercontent.com' },
    });
    fireEvent.change(screen.getByLabelText(/Google OAuth Client Secret/i), {
      target: { value: 'GOCSPX-secret-value' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save YouTube OAuth BYOK/i }));

    await waitFor(() => {
      expect(screen.getByTestId('youtube-byok-configured-badge')).toBeDefined();
    });

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/user/byok',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({
          provider: 'youtube_oauth',
          key: JSON.stringify({
            clientId: '12345.apps.googleusercontent.com',
            clientSecret: 'GOCSPX-secret-value',
          }),
        }),
      }),
    );

    fireEvent.click(screen.getByRole('button', { name: /Remove OAuth Key/i }));
    await waitFor(() => {
      expect(screen.queryByTestId('youtube-byok-configured-badge')).toBeNull();
    });
  });

  it('shows inline validation error when Client ID or Secret is empty in vi locale', async () => {
    currentLocale = 'vi';
    global.fetch = vi.fn().mockResolvedValueOnce(jsonResponse({ providers: ['youtube_oauth'] }));

    render(<YouTubeByokOauthCard />);
    await waitFor(() => {
      expect(screen.getByTestId('youtube-byok-configured-badge')).toBeDefined();
    });

    fireEvent.click(screen.getByRole('button', { name: /Cập nhật YouTube OAuth/i }));
    expect(screen.getByRole('alert').textContent).toContain('Client ID');
  });
});
