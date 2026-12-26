import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';

let currentLocale = 'en';

vi.mock('next-intl', () => ({
  useLocale: () => currentLocale,
}));

vi.mock('@/seed/security/use-csrf-token', () => ({
  getCsrfHeaders: () => ({ 'x-csrf-token': 'csrf-social-token' }),
}));

import { TikTokByokOauthCard } from '../tiktok-byok-oauth-card';
import { InstagramByokOauthCard } from '../instagram-byok-oauth-card';
import { ByokFallbackBanner } from '../byok-fallback-banner';

function jsonResponse(body: unknown, ok = true, status = ok ? 200 : 400): Response {
  return {
    ok,
    status,
    json: () => Promise.resolve(body),
  } as unknown as Response;
}

describe('TikTokByokOauthCard', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    currentLocale = 'en';
    vi.restoreAllMocks();
  });

  afterEach(() => {
    cleanup();
    global.fetch = originalFetch;
  });

  it('renders redirect URI & quick-connect links, saves tiktok_oauth JSON, shows badge, and removes key in en', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({ providers: [] }))
      .mockResolvedValueOnce(jsonResponse({ ok: true }))
      .mockResolvedValueOnce(jsonResponse({ ok: true }));
    global.fetch = fetchMock;

    const onChange = vi.fn();
    render(<TikTokByokOauthCard onChange={onChange} />);

    expect(screen.getByTestId('tiktok-byok-redirect-uri').textContent).toBe(
      'https://aff.mekongmind.com/api/oauth/tiktok/callback',
    );

    const draftLink = screen.getByRole('link', { name: /Inbox Draft Mode/i });
    expect(draftLink.getAttribute('href')).toBe('/api/oauth/tiktok/connect?mode=inbox_draft');
    const directLink = screen.getByRole('link', { name: /Connect TikTok Direct Post/i });
    expect(directLink.getAttribute('href')).toBe('/api/oauth/tiktok/connect');

    fireEvent.change(screen.getByLabelText(/TikTok Client Key/i), {
      target: { value: 'aw_tiktok_key_123' },
    });
    fireEvent.change(screen.getByLabelText(/TikTok Client Secret/i), {
      target: { value: 'tt-secret-456' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save TikTok OAuth BYOK/i }));

    await waitFor(() => {
      expect(screen.getByTestId('tiktok-byok-configured-badge')).toBeDefined();
    });

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/user/byok',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({ 'x-csrf-token': 'csrf-social-token' }),
        body: JSON.stringify({
          provider: 'tiktok_oauth',
          key: JSON.stringify({
            clientKey: 'aw_tiktok_key_123',
            clientSecret: 'tt-secret-456',
          }),
        }),
      }),
    );

    fireEvent.click(screen.getByRole('button', { name: /Remove OAuth Key/i }));
    await waitFor(() => {
      expect(screen.queryByTestId('tiktok-byok-configured-badge')).toBeNull();
    });
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/user/byok',
      expect.objectContaining({
        method: 'DELETE',
        body: JSON.stringify({ provider: 'tiktok_oauth' }),
      }),
    );
    expect(onChange).toHaveBeenCalledTimes(2);
  });

  it('shows configured badge, Vietnamese quick-connect copy, and inline validation error in vi', async () => {
    currentLocale = 'vi';
    global.fetch = vi.fn().mockResolvedValueOnce(jsonResponse({ providers: ['tiktok_oauth'] }));

    render(<TikTokByokOauthCard />);
    await waitFor(() => {
      expect(screen.getByTestId('tiktok-byok-configured-badge')).toBeDefined();
    });

    expect(
      screen.getByRole('link', { name: /Chế độ Nháp Hộp Thư/i }).getAttribute('href'),
    ).toBe('/api/oauth/tiktok/connect?mode=inbox_draft');

    fireEvent.click(screen.getByRole('button', { name: /Cập nhật TikTok OAuth/i }));
    expect(screen.getByRole('alert').textContent).toContain('TikTok Client Key');
  });
});

describe('InstagramByokOauthCard', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    currentLocale = 'en';
    vi.restoreAllMocks();
  });

  afterEach(() => {
    cleanup();
    global.fetch = originalFetch;
  });

  it('renders redirect URI, saves instagram_oauth JSON, shows badge, and removes key in en', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({ providers: [] }))
      .mockResolvedValueOnce(jsonResponse({ ok: true }))
      .mockResolvedValueOnce(jsonResponse({ ok: true }));
    global.fetch = fetchMock;

    const onChange = vi.fn();
    render(<InstagramByokOauthCard onChange={onChange} />);

    expect(screen.getByTestId('instagram-byok-redirect-uri').textContent).toBe(
      'https://aff.mekongmind.com/api/oauth/instagram/callback',
    );

    fireEvent.change(screen.getByLabelText(/Meta \/ Instagram App ID/i), {
      target: { value: '998877665544332' },
    });
    fireEvent.change(screen.getByLabelText(/Meta \/ Instagram App Secret/i), {
      target: { value: 'ig-app-secret-789' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save Instagram OAuth BYOK/i }));

    await waitFor(() => {
      expect(screen.getByTestId('instagram-byok-configured-badge')).toBeDefined();
    });

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/user/byok',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({ 'x-csrf-token': 'csrf-social-token' }),
        body: JSON.stringify({
          provider: 'instagram_oauth',
          key: JSON.stringify({
            appId: '998877665544332',
            appSecret: 'ig-app-secret-789',
          }),
        }),
      }),
    );

    fireEvent.click(screen.getByRole('button', { name: /Remove OAuth Key/i }));
    await waitFor(() => {
      expect(screen.queryByTestId('instagram-byok-configured-badge')).toBeNull();
    });
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/user/byok',
      expect.objectContaining({
        method: 'DELETE',
        body: JSON.stringify({ provider: 'instagram_oauth' }),
      }),
    );
    expect(onChange).toHaveBeenCalledTimes(2);
  });

  it('shows configured badge and inline validation error in vi', async () => {
    currentLocale = 'vi';
    global.fetch = vi.fn().mockResolvedValueOnce(jsonResponse({ providers: ['instagram_oauth'] }));

    render(<InstagramByokOauthCard />);
    await waitFor(() => {
      expect(screen.getByTestId('instagram-byok-configured-badge')).toBeDefined();
    });

    fireEvent.click(screen.getByRole('button', { name: /Cập nhật Instagram OAuth/i }));
    expect(screen.getByRole('alert').textContent).toContain('App ID');
  });
});

describe('ByokFallbackBanner', () => {
  beforeEach(() => {
    currentLocale = 'en';
    window.history.replaceState({}, '', '/en/settings');
  });

  afterEach(() => {
    cleanup();
    window.history.replaceState({}, '', '/en/settings');
  });

  it('renders nothing when no byok_fallback query param is present', () => {
    render(<ByokFallbackBanner />);
    expect(screen.queryByTestId('byok-fallback-banner')).toBeNull();
  });

  it('renders bilingual guidance banner when tiktok=byok_fallback or instagram=byok_fallback is present', async () => {
    window.history.replaceState({}, '', '/en/settings?tiktok=byok_fallback');
    const { unmount } = render(<ByokFallbackBanner />);
    await waitFor(() => {
      const banner = screen.getByRole('status');
      expect(banner.textContent).toContain('TikTok');
      expect(banner.textContent).toContain('AES-256-GCM');
    });
    unmount();

    currentLocale = 'vi';
    window.history.replaceState({}, '', '/vi/settings?instagram=byok_fallback');
    render(<ByokFallbackBanner />);
    await waitFor(() => {
      const banner = screen.getByRole('status');
      expect(banner.textContent).toContain('Instagram');
      expect(banner.textContent).toContain('AES-256-GCM');
    });
  });

  it('renders oauth-connected-banner when connected=youtube is in query params (en and vi)', async () => {
    window.history.replaceState({}, '', '/en/dashboard/settings?tab=connections&connected=youtube');
    const { unmount } = render(<ByokFallbackBanner />);
    await waitFor(() => {
      const banner = screen.getByTestId('oauth-connected-banner');
      expect(banner.getAttribute('role')).toBe('status');
      expect(banner.textContent).toContain('YouTube channel connected and encrypted in your workspace.');
    });
    unmount();

    currentLocale = 'vi';
    window.history.replaceState({}, '', '/vi/dashboard/settings?tab=connections&connected=tiktok');
    render(<ByokFallbackBanner />);
    await waitFor(() => {
      const banner = screen.getByTestId('oauth-connected-banner');
      expect(banner.getAttribute('role')).toBe('status');
      expect(banner.textContent).toContain('Đã kết nối kênh TikTok thành công');
    });
  });

  it('renders accessible oauth-error-banner (role="alert") when error query param is present (en and vi)', async () => {
    window.history.replaceState({}, '', '/en/dashboard/settings?tab=connections&error=oauth_denied');
    const { unmount } = render(<ByokFallbackBanner />);
    await waitFor(() => {
      const alertBanner = screen.getByTestId('oauth-error-banner');
      expect(alertBanner.getAttribute('role')).toBe('alert');
      expect(alertBanner.textContent).toContain('OAuth authorization was canceled');
    });
    unmount();

    currentLocale = 'vi';
    window.history.replaceState({}, '', '/vi/dashboard/settings?tab=connections&error=workspace_forbidden');
    render(<ByokFallbackBanner />);
    await waitFor(() => {
      const alertBanner = screen.getByTestId('oauth-error-banner');
      expect(alertBanner.getAttribute('role')).toBe('alert');
      expect(alertBanner.textContent).toContain('không có quyền kết nối kênh');
    });
  });

  it('handles youtube=byok_fallback and ignores untrusted connected/error spoof strings', async () => {
    window.history.replaceState(
      {},
      '',
      '/en/dashboard/settings?youtube=byok_fallback&connected=evil_provider&error=Visit%20attacker.example',
    );
    render(<ByokFallbackBanner />);
    await waitFor(() => {
      expect(screen.getByTestId('byok-fallback-banner').textContent).toContain('YouTube');
    });
    expect(screen.queryByTestId('oauth-connected-banner')).toBeNull();
    const alertBanner = screen.getByTestId('oauth-error-banner');
    expect(alertBanner.textContent).not.toContain('attacker.example');
    expect(alertBanner.textContent).toContain('Could not complete OAuth connection.');
  });
});
