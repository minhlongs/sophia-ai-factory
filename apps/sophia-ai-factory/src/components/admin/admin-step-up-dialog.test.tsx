import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import {
  AdminStepUpDialog,
  isStepUpRequiredResponse,
} from './admin-step-up-dialog';

describe('isStepUpRequiredResponse', () => {
  it('returns true for 401/403 with step-up reasons or error codes', () => {
    expect(isStepUpRequiredResponse(401, { reason: 'no-challenge' })).toBe(true);
    expect(isStepUpRequiredResponse(403, { reason: 'expired' })).toBe(true);
    expect(isStepUpRequiredResponse(403, { reason: 'invalid' })).toBe(true);
    expect(isStepUpRequiredResponse(401, { error: 'Re-authentication required' })).toBe(true);
    expect(isStepUpRequiredResponse(403, { error: 'RECENT_AUTH_REQUIRED' })).toBe(true);
    expect(isStepUpRequiredResponse(401, { error: 'recent_auth_required' })).toBe(true);
  });

  it('returns false for non-401/403 statuses or unrelated error payloads', () => {
    expect(isStepUpRequiredResponse(200, { reason: 'no-challenge' })).toBe(false);
    expect(isStepUpRequiredResponse(500, { reason: 'expired' })).toBe(false);
    expect(isStepUpRequiredResponse(401, { reason: 'wrong_password' })).toBe(false);
    expect(isStepUpRequiredResponse(403, { error: 'Forbidden: admin role required' })).toBe(false);
  });
});

describe('AdminStepUpDialog', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal('fetch', fetchMock);
    document.cookie = 'csrf-token=dialog-csrf-123; path=/';
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    document.cookie = 'csrf-token=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/';
  });

  it('returns null when open is false and renders Vietnamese copy when locale is vi', () => {
    const { container, rerender } = render(
      <AdminStepUpDialog open={false} locale="vi" onClose={vi.fn()} onVerified={vi.fn()} />,
    );
    expect(container.firstChild).toBeNull();

    rerender(
      <AdminStepUpDialog open locale="vi" onClose={vi.fn()} onVerified={vi.fn()} />,
    );
    expect(screen.getByRole('dialog')).toBeTruthy();
    expect(screen.getByText('Xác thực lại quyền Quản trị')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Gửi mã 6 số qua Email' })).toBeTruthy();
  });

  it('handles send_otp success, API error response, and network throw', async () => {
    fetchMock
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ ok: true }),
      })
      .mockResolvedValueOnce({
        ok: false,
        json: async () => ({ error: 'Please wait before requesting another code' }),
      })
      .mockRejectedValueOnce(new Error('Offline'));

    render(
      <AdminStepUpDialog open locale="en" onClose={vi.fn()} onVerified={vi.fn()} />,
    );

    const sendBtn = screen.getByRole('button', { name: 'Send 6-Digit Email Code' });

    fireEvent.click(sendBtn);
    expect(await screen.findByRole('status')).toBeTruthy();

    fireEvent.click(sendBtn);
    expect((await screen.findByRole('alert')).textContent).toContain(
      'Please wait before requesting another code',
    );

    fireEvent.click(sendBtn);
    expect((await screen.findByRole('alert')).textContent).toContain(
      'Verification failed. Please check your code and try again.',
    );
  });

  it('switches tabs and submits otpCode, mfaCode, and password payloads', async () => {
    const onVerified = vi.fn();
    const onClose = vi.fn();
    fetchMock
      .mockResolvedValueOnce({ ok: true, json: async () => ({ ok: true }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ ok: true }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ ok: true }) });

    render(
      <AdminStepUpDialog open locale="en" onClose={onClose} onVerified={onVerified} />,
    );

    // 1. Email OTP submit
    fireEvent.change(screen.getByPlaceholderText('Enter 6-digit email code'), {
      target: { value: '123456' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Verify & Continue' }));
    await waitFor(() => expect(onVerified).toHaveBeenCalledTimes(1));
    expect(JSON.parse(fetchMock.mock.calls[0][1].body as string)).toEqual({ otpCode: '123456' });

    // 2. Switch to Authenticator MFA and submit
    fireEvent.click(screen.getByRole('button', { name: 'Authenticator' }));
    expect(screen.queryByRole('button', { name: 'Send 6-Digit Email Code' })).toBeNull();
    fireEvent.change(screen.getByPlaceholderText('Enter 6-digit authenticator code'), {
      target: { value: '654321' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Verify & Continue' }));
    await waitFor(() => expect(onVerified).toHaveBeenCalledTimes(2));
    expect(JSON.parse(fetchMock.mock.calls[1][1].body as string)).toEqual({ mfaCode: '654321' });

    // 3. Switch to Password and submit
    fireEvent.click(screen.getByRole('button', { name: 'Password' }));
    fireEvent.change(screen.getByPlaceholderText('Enter admin password'), {
      target: { value: 's3cret-pass' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Verify & Continue' }));
    await waitFor(() => expect(onVerified).toHaveBeenCalledTimes(3));
    expect(JSON.parse(fetchMock.mock.calls[2][1].body as string)).toEqual({
      password: 's3cret-pass',
    });

    // 4. Cancel calls onClose
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('displays error alert on submit failure response and network throw', async () => {
    const onVerified = vi.fn();
    fetchMock
      .mockResolvedValueOnce({
        ok: false,
        json: async () => ({ error: 'OTP code incorrect' }),
      })
      .mockRejectedValueOnce(new Error('Network down'));

    render(
      <AdminStepUpDialog open locale="en" onClose={vi.fn()} onVerified={onVerified} />,
    );

    const input = screen.getByPlaceholderText('Enter 6-digit email code');
    const submitBtn = screen.getByRole('button', { name: 'Verify & Continue' });

    fireEvent.change(input, { target: { value: '000000' } });
    fireEvent.click(submitBtn);
    expect((await screen.findByRole('alert')).textContent).toContain('OTP code incorrect');

    fireEvent.click(submitBtn);
    expect((await screen.findByRole('alert')).textContent).toContain(
      'Verification failed. Please check your code and try again.',
    );
    expect(onVerified).not.toHaveBeenCalled();
  });
});
