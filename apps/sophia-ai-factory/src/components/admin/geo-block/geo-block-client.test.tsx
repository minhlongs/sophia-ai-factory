import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { GeoBlockClient } from './geo-block-client';

const INITIAL_STATE = {
  enabled: false,
  allowlist: [{ cidr: '14.161.22.0/24', label: 'HQ', addedAt: '2026-12-15T10:00:00.000Z' }],
  seedCount: 1,
  blockAffiliateRedirects: false,
  currentIp: '14.161.99.5',
  currentCountry: 'VN',
  currentIpAllowed: false,
};

describe('GeoBlockClient', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal('fetch', fetchMock);
    document.cookie = 'csrf-token=test-csrf-token-123; path=/';
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    document.cookie = 'csrf-token=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/';
  });

  it('loads status, sends x-csrf-token and auto-whitelists current VN IP on toggle, and validates CIDR form', async () => {
    fetchMock
      .mockResolvedValueOnce({
        ok: true,
        json: async () => INITIAL_STATE,
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          ...INITIAL_STATE,
          enabled: true,
          currentIpAllowed: true,
          allowlist: [
            ...INITIAL_STATE.allowlist,
            { cidr: '14.161.99.5', label: 'Auto-added Admin IP' },
          ],
        }),
      });

    render(<GeoBlockClient locale="en" />);

    expect(await screen.findByText('14.161.99.5')).toBeTruthy();
    expect(screen.getByText('Not Whitelisted')).toBeTruthy();

    const switches = screen.getAllByRole('switch');
    fireEvent.click(switches[0]);

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(2);
    });

    const putCall = fetchMock.mock.calls[1];
    expect(putCall[1].headers).toMatchObject({
      'Content-Type': 'application/json',
      'x-csrf-token': 'test-csrf-token-123',
    });
    const sentBody = JSON.parse(putCall[1].body as string);
    expect(sentBody.enabled).toBe(true);
    expect(sentBody.autoWhitelistCurrentIp).toBe(true);

    // Invalid CIDR shows inline role="alert"
    const input = screen.getByPlaceholderText(/14\.161\.22\.10/);
    fireEvent.change(input, { target: { value: 'invalid-cidr' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add to Allowlist' }));

    expect(await screen.findByRole('alert')).toBeTruthy();
  });

  it('supports adding current IP and removing an entry in Vietnamese locale', async () => {
    fetchMock
      .mockResolvedValueOnce({
        ok: true,
        json: async () => INITIAL_STATE,
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          ...INITIAL_STATE,
          allowlist: [
            ...INITIAL_STATE.allowlist,
            { cidr: '14.161.99.5', label: 'IP Quản trị hiện tại' },
          ],
          currentIpAllowed: true,
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          ...INITIAL_STATE,
          allowlist: [{ cidr: '14.161.99.5', label: 'IP Quản trị hiện tại' }],
          currentIpAllowed: true,
        }),
      });

    render(<GeoBlockClient locale="vi" />);

    const addMineBtn = await screen.findByRole('button', { name: 'Thêm IP hiện tại của tôi' });
    fireEvent.click(addMineBtn);

    await waitFor(() => {
      expect(screen.getByText('Đã cập nhật cấu hình VN Geo-Block thành công.')).toBeTruthy();
    });

    const removeButtons = screen.getAllByRole('button', { name: 'Xóa' });
    fireEvent.click(removeButtons[0]);

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(3);
    });
  });

  it('surfaces detail/error from requireAdminWithRecentAuth step-up errors', async () => {
    fetchMock.mockResolvedValueOnce({
      ok: false,
      status: 401,
      json: async () => ({
        error: 'RECENT_AUTH_REQUIRED',
        detail: 'Please re-authenticate within the last 15 minutes.',
      }),
    });

    render(<GeoBlockClient locale="en" />);

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('Please re-authenticate within the last 15 minutes.');
  });

  it('opens AdminStepUpDialog on 401 no-challenge, completes email OTP step-up, and auto-retries PUT', async () => {
    fetchMock
      // 1. Initial GET
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => INITIAL_STATE,
      })
      // 2. First PUT rejected with 401 no-challenge
      .mockResolvedValueOnce({
        ok: false,
        status: 401,
        json: async () => ({
          error: 'Re-authentication required',
          reason: 'no-challenge',
          detail: 'Please confirm your password, MFA code, or email OTP to continue.',
        }),
      })
      // 3. POST /api/auth/admin-challenge { action: 'send_otp' }
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ ok: true, action: 'send_otp', expiresInSeconds: 300 }),
      })
      // 4. POST /api/auth/admin-challenge { otpCode: '654321' }
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ ok: true }),
      })
      // 5. Auto-retried PUT succeeds
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          ...INITIAL_STATE,
          enabled: true,
          currentIpAllowed: true,
        }),
      });

    render(<GeoBlockClient locale="en" />);
    expect(await screen.findByText('14.161.99.5')).toBeTruthy();

    fireEvent.click(screen.getAllByRole('switch')[0]);

    // Step-up dialog opens
    expect(await screen.findByRole('dialog')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Send 6-Digit Email Code' }));
    expect(await screen.findByText(/6-digit verification code was sent/i)).toBeTruthy();

    fireEvent.change(screen.getByPlaceholderText('Enter 6-digit email code'), {
      target: { value: '654321' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Verify & Continue' }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(5);
    });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(fetchMock.mock.calls[2][0]).toBe('/api/auth/admin-challenge');
    expect(JSON.parse(fetchMock.mock.calls[2][1].body as string)).toEqual({ action: 'send_otp' });
    expect(fetchMock.mock.calls[3][0]).toBe('/api/auth/admin-challenge');
    expect(JSON.parse(fetchMock.mock.calls[3][1].body as string)).toEqual({ otpCode: '654321' });
    expect(fetchMock.mock.calls[4][0]).toBe('/api/admin/geo-block');
  });
});
