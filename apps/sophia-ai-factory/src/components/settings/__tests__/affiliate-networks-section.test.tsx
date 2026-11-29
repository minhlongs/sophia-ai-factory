import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';

let currentLocale = 'en';

vi.mock('next-intl', () => ({
  useLocale: () => currentLocale,
}));

import { AffiliateNetworksSection } from '../affiliate-networks-section';

function jsonResponse(body: unknown, ok = true, status = ok ? 200 : 500): Response {
  return {
    ok,
    status,
    json: () => Promise.resolve(body),
  } as unknown as Response;
}

describe('AffiliateNetworksSection', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    currentLocale = 'en';
    document.cookie = 'csrf-token=test-csrf-123; path=/';
    vi.restoreAllMocks();
  });

  afterEach(() => {
    cleanup();
    global.fetch = originalFetch;
    document.cookie = 'csrf-token=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/';
  });

  it('loads networks, renders connected and disconnected states, and handles missing networks array', async () => {
    global.fetch = vi
      .fn()
      .mockResolvedValueOnce(
        jsonResponse({
          networks: [{ network: 'accesstrade', connected: true, status: 'active' }],
        }),
      );

    render(<AffiliateNetworksSection />);
    expect(screen.getByText('Loading connection status…')).toBeDefined();

    await waitFor(() => {
      expect(screen.getByText('Connected')).toBeDefined();
    });

    expect(screen.getAllByText('Not connected')).toHaveLength(4);
    expect(screen.getByPlaceholderText('•••••••••••• (write-only)')).toBeDefined();
    expect(screen.getByLabelText('Disconnect AccessTrade')).toBeDefined();
  });

  it('shows load errors for HTTP error with message, HTTP fallback, and network failure in en and vi', async () => {
    global.fetch = vi.fn().mockResolvedValueOnce(jsonResponse({ error: 'Workspace forbidden' }, false, 403));

    const { unmount } = render(<AffiliateNetworksSection />);
    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toContain('Workspace forbidden');
    });
    unmount();

    global.fetch = vi.fn().mockResolvedValueOnce(jsonResponse({}, false, 500));
    const { unmount: unmount2 } = render(<AffiliateNetworksSection />);
    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toContain('Failed to load affiliate networks.');
    });
    unmount2();

    global.fetch = vi.fn().mockRejectedValueOnce(new Error('offline'));
    const { unmount: unmount3 } = render(<AffiliateNetworksSection />);
    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toContain('Network error loading affiliate networks.');
    });
    unmount3();

    currentLocale = 'vi';
    global.fetch = vi.fn().mockResolvedValueOnce(jsonResponse({}, false, 500));
    const { unmount: unmount4 } = render(<AffiliateNetworksSection />);
    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toContain('Không thể tải danh sách mạng tiếp thị liên kết.');
    });
    unmount4();

    global.fetch = vi.fn().mockRejectedValueOnce(new Error('offline'));
    render(<AffiliateNetworksSection />);
    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toContain('Lỗi kết nối khi tải mạng tiếp thị liên kết.');
    });
  });

  it('validates empty key input before posting in en and vi', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({}));
    global.fetch = fetchMock;

    const { unmount } = render(<AffiliateNetworksSection />);
    await waitFor(() => {
      expect(screen.getAllByRole('button', { name: 'Save' })).toHaveLength(5);
    });

    fireEvent.click(screen.getAllByRole('button', { name: 'Save' })[0]);
    expect(screen.getByRole('alert').textContent).toContain('Please enter a valid key.');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    unmount();

    currentLocale = 'vi';
    render(<AffiliateNetworksSection />);
    await waitFor(() => {
      expect(screen.getAllByRole('button', { name: 'Lưu' })).toHaveLength(5);
    });

    fireEvent.click(screen.getAllByRole('button', { name: 'Lưu' })[0]);
    expect(screen.getByRole('alert').textContent).toContain('Vui lòng nhập mã xác thực.');
  });

  it('saves a network key with CSRF header, clears input, shows status, and handles save errors', async () => {
    let resolvePost: ((res: Response) => void) | null = null;
    const fetchMock = vi.fn().mockImplementation((url: string, init?: RequestInit) => {
      if (init?.method === 'POST') {
        return new Promise<Response>((resolve) => {
          resolvePost = resolve;
        });
      }
      return Promise.resolve(jsonResponse({ networks: [] }));
    });
    global.fetch = fetchMock;

    render(<AffiliateNetworksSection />);
    await waitFor(() => {
      expect(screen.getByPlaceholderText('AccessTrade API Key')).toBeDefined();
    });

    const input = screen.getByPlaceholderText('AccessTrade API Key') as HTMLInputElement;
    fireEvent.change(input, { target: { value: '  secret-key-1  ' } });
    fireEvent.click(screen.getAllByRole('button', { name: 'Save' })[0]);

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Saving…' })).toBeDefined();
    });

    (resolvePost as unknown as ((r: Response) => void) | undefined)?.(jsonResponse({ ok: true }));

    await waitFor(() => {
      expect(screen.getByRole('status').textContent).toContain('Encrypted and saved successfully.');
    });
    expect(input.value).toBe('');

    const postCall = fetchMock.mock.calls.find((c) => c[1]?.method === 'POST');
    expect(postCall).toBeDefined();
    expect((postCall?.[1]?.headers as Record<string, string>)['x-csrf-token']).toBe('test-csrf-123');
    expect(JSON.parse(postCall?.[1]?.body as string)).toEqual({
      network: 'accesstrade',
      payload: { api_key: 'secret-key-1' },
    });

    // Save HTTP error with explicit error message
    fetchMock.mockResolvedValueOnce(jsonResponse({ error: 'Invalid API key format' }, false, 400));
    fireEvent.change(input, { target: { value: 'bad-key' } });
    fireEvent.click(screen.getAllByRole('button', { name: 'Save' })[0]);
    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toContain('Invalid API key format');
    });

    // Save HTTP error fallback
    fetchMock.mockResolvedValueOnce(jsonResponse({}, false, 500));
    fireEvent.click(screen.getAllByRole('button', { name: 'Save' })[0]);
    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toContain('Failed to save connection.');
    });

    // Save network error
    fetchMock.mockRejectedValueOnce(new Error('timeout'));
    fireEvent.click(screen.getAllByRole('button', { name: 'Save' })[0]);
    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toContain('Network error saving connection.');
    });
  });

  it('disconnects a connected network and handles disconnect errors in en and vi', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        jsonResponse({ networks: [{ network: 'awin', connected: true }] }),
      )
      .mockResolvedValueOnce(jsonResponse({ error: 'Delete rejected' }, false, 500))
      .mockResolvedValueOnce(jsonResponse({}, false, 500))
      .mockRejectedValueOnce(new Error('net down'))
      .mockResolvedValueOnce(jsonResponse({ ok: true }))
      .mockResolvedValueOnce(jsonResponse({ networks: [] }));
    global.fetch = fetchMock;

    const { unmount } = render(<AffiliateNetworksSection />);
    await waitFor(() => {
      expect(screen.getByLabelText('Disconnect Awin')).toBeDefined();
    });

    fireEvent.click(screen.getByLabelText('Disconnect Awin'));
    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toContain('Delete rejected');
    });

    fireEvent.click(screen.getByLabelText('Disconnect Awin'));
    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toContain('Failed to disconnect.');
    });

    fireEvent.click(screen.getByLabelText('Disconnect Awin'));
    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toContain('Network error disconnecting.');
    });

    fireEvent.click(screen.getByLabelText('Disconnect Awin'));
    await waitFor(() => {
      expect(screen.getByRole('status').textContent).toContain('Disconnected.');
    });
    unmount();

    // Vietnamese save + disconnect feedback paths
    currentLocale = 'vi';
    document.cookie = 'csrf-token=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/';
    const viFetch = vi
      .fn()
      .mockResolvedValueOnce(
        jsonResponse({ networks: [{ network: 'awin', connected: true }] }),
      )
      .mockResolvedValueOnce(jsonResponse({}, false, 500))
      .mockRejectedValueOnce(new Error('net'))
      .mockResolvedValueOnce(jsonResponse({ ok: true }))
      .mockResolvedValueOnce(jsonResponse({ networks: [{ network: 'awin', connected: true }] }))
      .mockResolvedValueOnce(jsonResponse({}, false, 500))
      .mockRejectedValueOnce(new Error('net'))
      .mockResolvedValueOnce(jsonResponse({ ok: true }))
      .mockResolvedValueOnce(jsonResponse({ networks: [] }));
    global.fetch = viFetch;

    render(<AffiliateNetworksSection />);
    await waitFor(() => {
      expect(screen.getByLabelText('Ngắt kết nối Awin')).toBeDefined();
    });

    const awinInput = screen.getByPlaceholderText('•••••••••••• (write-only)');
    fireEvent.change(awinInput, { target: { value: 'tok-vi' } });
    fireEvent.click(screen.getAllByRole('button', { name: 'Lưu' })[4]);
    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toContain('Lưu kết nối thất bại.');
    });

    fireEvent.click(screen.getAllByRole('button', { name: 'Lưu' })[4]);
    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toContain('Lỗi mạng khi lưu kết nối.');
    });

    fireEvent.click(screen.getAllByRole('button', { name: 'Lưu' })[4]);
    await waitFor(() => {
      expect(screen.getByRole('status').textContent).toContain('Đã mã hóa và lưu kết nối thành công.');
    });

    fireEvent.click(screen.getByLabelText('Ngắt kết nối Awin'));
    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toContain('Ngắt kết nối thất bại.');
    });

    fireEvent.click(screen.getByLabelText('Ngắt kết nối Awin'));
    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toContain('Lỗi mạng khi ngắt kết nối.');
    });

    fireEvent.click(screen.getByLabelText('Ngắt kết nối Awin'));
    await waitFor(() => {
      expect(screen.getByRole('status').textContent).toContain('Đã ngắt kết nối.');
    });
  });
});
