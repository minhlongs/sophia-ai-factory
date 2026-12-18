import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup, within } from '@testing-library/react';

let currentLocale = 'en';

vi.mock('next-intl', () => ({
  useLocale: () => currentLocale,
}));

vi.mock('@/seed/security/use-csrf-token', () => ({
  getCsrfHeaders: () => ({ 'x-csrf-token': 'csrf-conn-token' }),
}));

import { SettingsConnectionsSection } from '../settings-connections-section';

function jsonResponse(body: unknown, ok = true, status = ok ? 200 : 500): Response {
  return {
    ok,
    status,
    json: () => Promise.resolve(body),
  } as unknown as Response;
}

function createRoutedFetch(
  channelsHandler: (url: string, init?: RequestInit) => Promise<Response>,
) {
  return vi.fn().mockImplementation((url: string, init?: RequestInit) => {
    if (url.startsWith('/api/user/byok')) {
      return Promise.resolve(jsonResponse({ providers: [] }));
    }
    if (url.startsWith('/api/setup-wizard/social-relay')) {
      return Promise.resolve(jsonResponse({ configured: false }));
    }
    return channelsHandler(url, init);
  });
}

describe('SettingsConnectionsSection', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    currentLocale = 'en';
    vi.restoreAllMocks();
  });

  afterEach(() => {
    cleanup();
    global.fetch = originalFetch;
  });

  it('renders connected accounts across active, expired, and custom statuses with provider counts plus BYOK YouTube OAuth and Social Relay cards', async () => {
    global.fetch = createRoutedFetch(() =>
      Promise.resolve(
        jsonResponse({
          accounts: [
            {
              channelId: 'ch-1',
              provider: 'youtube',
              externalAccountId: 'yt-ext-1',
              displayName: 'Main YouTube',
              status: 'active',
              expiresAt: null,
            },
            {
              channelId: 'ch-2',
              provider: 'youtube',
              externalAccountId: 'yt-ext-2',
              displayName: null,
              status: 'expired',
              expiresAt: 1700000000,
            },
            {
              channelId: 'ch-3',
              provider: 'tiktok',
              externalAccountId: null,
              displayName: null,
              status: 'revoked',
              expiresAt: null,
            },
          ],
        }),
      ),
    );

    render(<SettingsConnectionsSection />);
    expect(screen.getByText('Loading channel connections…')).toBeDefined();

    await waitFor(() => {
      expect(screen.getByTestId('connected-account-ch-1')).toBeDefined();
    });

    expect(within(screen.getByTestId('connected-account-ch-1')).getByText('Main YouTube')).toBeDefined();
    expect(within(screen.getByTestId('connected-account-ch-1')).getByText('YOUTUBE • ACTIVE')).toBeDefined();

    expect(within(screen.getByTestId('connected-account-ch-2')).getByText('yt-ext-2')).toBeDefined();
    expect(
      within(screen.getByTestId('connected-account-ch-2')).getByText('YOUTUBE • REAUTHORIZATION_REQUIRED'),
    ).toBeDefined();

    expect(within(screen.getByTestId('connected-account-ch-3')).getByText('tiktok')).toBeDefined();
    expect(within(screen.getByTestId('connected-account-ch-3')).getByText('TIKTOK • REVOKED')).toBeDefined();

    expect(within(screen.getByTestId('connection-card-youtube')).getByText('2 accounts connected')).toBeDefined();
    expect(within(screen.getByTestId('connection-card-tiktok')).getByText('1 account connected')).toBeDefined();
    expect(within(screen.getByTestId('connection-card-facebook')).getByText('NOT_CONNECTED')).toBeDefined();
    expect(screen.getByTestId('youtube-byok-oauth-card')).toBeDefined();
    expect(screen.getByTestId('social-relay-byok-card')).toBeDefined();
  });

  it('handles non-array accounts response and load errors (HTTP + non-Error) in en and vi', async () => {
    const channelQueue = [
      () => Promise.resolve(jsonResponse({ accounts: 'invalid' })),
      () => Promise.resolve(jsonResponse({ error: 'Unauthorized workspace' }, false, 401)),
      () => Promise.resolve(jsonResponse({}, false, 503)),
      () => Promise.reject('raw-failure'),
    ];
    global.fetch = createRoutedFetch(() => (channelQueue.shift() ?? (() => Promise.resolve(jsonResponse({ accounts: [] }))))());

    const { unmount } = render(<SettingsConnectionsSection />);
    await waitFor(() => {
      expect(screen.getByTestId('connection-card-youtube')).toBeDefined();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toContain('Unauthorized workspace');
    });

    fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toContain('Failed to load connections (HTTP 503)');
    });

    fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toContain('Failed to load connections');
    });
    unmount();

    currentLocale = 'vi';
    const viQueue = [
      () => Promise.resolve(jsonResponse({}, false, 502)),
      () => Promise.reject('raw-vi-failure'),
    ];
    global.fetch = createRoutedFetch(() => (viQueue.shift() ?? (() => Promise.resolve(jsonResponse({ accounts: [] }))))());

    render(<SettingsConnectionsSection />);
    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toContain('Không thể tải danh sách kênh (HTTP 502)');
    });

    fireEvent.click(screen.getByRole('button', { name: 'Làm mới' }));
    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toContain('Không thể tải danh sách kênh');
    });
  });

  it('disconnects an account with busy state, inline error handling, and success status in en and vi', async () => {
    let resolveDelete: ((res: Response) => void) | null = null;
    const account = {
      channelId: 'ch-10',
      provider: 'facebook',
      externalAccountId: 'fb-10',
      displayName: 'Brand Page',
      status: 'active',
      expiresAt: null,
    };

    let deleteAttempt = 0;
    global.fetch = vi.fn().mockImplementation((_url: string, init?: RequestInit) => {
      if (init?.method === 'DELETE') {
        deleteAttempt += 1;
        if (deleteAttempt === 1) {
          return Promise.resolve(jsonResponse({ error: 'Token revoke failed' }, false, 500));
        }
        if (deleteAttempt === 2) {
          return Promise.resolve(jsonResponse({}, false, 504));
        }
        if (deleteAttempt === 3) {
          return Promise.reject('string-rejection');
        }
        return new Promise<Response>((resolve) => {
          resolveDelete = resolve;
        });
      }
      return Promise.resolve(jsonResponse({ accounts: deleteAttempt >= 4 ? [] : [account] }));
    });

    const { unmount } = render(<SettingsConnectionsSection />);
    await waitFor(() => {
      expect(screen.getByTestId('connected-account-ch-10')).toBeDefined();
    });

    const disconnectBtn = within(screen.getByTestId('connected-account-ch-10')).getByRole('button', {
      name: 'Disconnect',
    });

    fireEvent.click(disconnectBtn);
    await waitFor(() => {
      expect(within(screen.getByTestId('connected-account-ch-10')).getByRole('alert').textContent).toContain(
        'Token revoke failed',
      );
    });

    fireEvent.click(disconnectBtn);
    await waitFor(() => {
      expect(within(screen.getByTestId('connected-account-ch-10')).getByRole('alert').textContent).toContain(
        'Disconnect failed (HTTP 504)',
      );
    });

    fireEvent.click(disconnectBtn);
    await waitFor(() => {
      expect(within(screen.getByTestId('connected-account-ch-10')).getByRole('alert').textContent).toContain(
        'Disconnect failed',
      );
    });

    fireEvent.click(disconnectBtn);
    await waitFor(() => {
      expect(screen.getByText('Working…')).toBeDefined();
    });

    (resolveDelete as unknown as ((r: Response) => void) | undefined)?.(jsonResponse({ ok: true }));
    await waitFor(() => {
      expect(screen.getByRole('status').textContent).toContain('Disconnected Brand Page.');
    });
    unmount();

    // Vietnamese disconnect happy + error paths with null displayName
    currentLocale = 'vi';
    const viAccount = {
      channelId: 'ch-vi',
      provider: 'instagram',
      externalAccountId: null,
      displayName: null,
      status: 'expired',
      expiresAt: null,
    };
    const viQueue = [
      () => Promise.resolve(jsonResponse({ accounts: [viAccount] })),
      () => Promise.resolve(jsonResponse({}, false, 500)),
      () => Promise.reject('vi-err'),
      () => Promise.resolve(jsonResponse({ ok: true })),
      () => Promise.resolve(jsonResponse({ accounts: [] })),
    ];
    global.fetch = createRoutedFetch(() => (viQueue.shift() ?? (() => Promise.resolve(jsonResponse({ accounts: [] }))))());

    render(<SettingsConnectionsSection />);
    await waitFor(() => {
      expect(screen.getByTestId('connected-account-ch-vi')).toBeDefined();
    });

    expect(
      within(screen.getByTestId('connected-account-ch-vi')).getByText('INSTAGRAM • Cần ủy quyền lại'),
    ).toBeDefined();

    const viBtn = within(screen.getByTestId('connected-account-ch-vi')).getByRole('button', {
      name: 'Ngắt kết nối',
    });

    fireEvent.click(viBtn);
    await waitFor(() => {
      expect(within(screen.getByTestId('connected-account-ch-vi')).getByRole('alert').textContent).toContain(
        'Ngắt kết nối thất bại (HTTP 500)',
      );
    });

    fireEvent.click(viBtn);
    await waitFor(() => {
      expect(within(screen.getByTestId('connected-account-ch-vi')).getByRole('alert').textContent).toContain(
        'Ngắt kết nối thất bại',
      );
    });

    fireEvent.click(viBtn);
    await waitFor(() => {
      expect(screen.getByRole('status').textContent).toContain('Đã ngắt kết nối instagram.');
    });
  });
});
