// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';

vi.mock('@/seed/security/use-csrf-token', () => ({
  getCsrfHeaders: () => ({ 'x-csrf-token': 'test-csrf' }),
}));

import { OperatorControlsPanel } from '../operator-controls-panel';
import { isStepUpAuthRequired } from '../operator-controls-helpers';

describe('OperatorControlsPanel & helpers', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('detects all step-up auth failure reasons', () => {
    expect(isStepUpAuthRequired(401, { reason: 'no-challenge' })).toBe(true);
    expect(isStepUpAuthRequired(403, { reason: 'expired' })).toBe(true);
    expect(isStepUpAuthRequired(403, { reason: 'invalid' })).toBe(true);
    expect(isStepUpAuthRequired(401, { reason: 'reauth_required' })).toBe(true);
    expect(isStepUpAuthRequired(500, { reason: 'no-challenge' })).toBe(false);
    expect(isStepUpAuthRequired(401, { reason: 'other' })).toBe(false);
  });

  it('toggles payout freeze and publishing quiescence cleanly in EN & handles errors', async () => {
    fetchMock
      .mockResolvedValueOnce(new Response(JSON.stringify({ success: true, frozen: true }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ success: true, active: true }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ error: 'Store down' }), { status: 503 }))
      .mockRejectedValueOnce(new Error('Offline'));

    render(
      <OperatorControlsPanel locale="en" initialPayoutFrozen={false} initialQuiescenceActive={false} />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Freeze Payouts Now' }));
    await waitFor(() => expect(screen.getByText(/now FROZEN/i)).toBeTruthy());

    fireEvent.click(screen.getByRole('button', { name: 'Pause Publishing' }));
    await waitFor(() => expect(screen.getByText(/now quiesced/i)).toBeTruthy());

    // Error response on unfreeze
    fireEvent.click(screen.getByRole('button', { name: 'Unfreeze Payouts' }));
    await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('Store down'));

    // Network failure on resume publishing
    fireEvent.click(screen.getByRole('button', { name: 'Resume Publishing' }));
    await waitFor(() => expect(screen.getByText('Offline')).toBeTruthy());
  });

  it('triggers inline ASVS step-up auth prompt on 401 no-challenge and auto-retries toggle', async () => {
    fetchMock
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ error: 'Re-auth required', reason: 'no-challenge' }), { status: 401 }),
      )
      .mockResolvedValueOnce(new Response(JSON.stringify({ error: 'Wrong password' }), { status: 401 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ ok: true }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ success: true, frozen: false }), { status: 200 }));

    render(
      <OperatorControlsPanel locale="vi" initialPayoutFrozen={true} initialQuiescenceActive={true} />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Mở khóa chi trả' }));
    await waitFor(() => expect(screen.getByPlaceholderText('Mật khẩu quản trị')).toBeTruthy());

    // Empty password validation
    fireEvent.click(screen.getByRole('button', { name: 'Xác nhận & Tiếp tục' }));
    expect(screen.getByRole('alert').textContent).toContain('nhập mật khẩu');

    // Wrong password
    fireEvent.change(screen.getByPlaceholderText('Mật khẩu quản trị'), { target: { value: 'bad-pass' } });
    fireEvent.click(screen.getByRole('button', { name: 'Xác nhận & Tiếp tục' }));
    await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('Wrong password'));

    // Valid password -> auto-retries togglePayoutFreeze
    fireEvent.change(screen.getByPlaceholderText('Mật khẩu quản trị'), { target: { value: 'good-pass' } });
    fireEvent.click(screen.getByRole('button', { name: 'Xác nhận & Tiếp tục' }));
    await waitFor(() => expect(screen.getByText(/MỞ KHÓA lệnh chi trả USDT/i)).toBeTruthy());
  });

  it('triggers step-up prompt on quiescence 403 invalid and supports cancel', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ error: 'Invalid token', reason: 'invalid' }), { status: 403 }),
    );

    render(
      <OperatorControlsPanel locale="en" initialPayoutFrozen={false} initialQuiescenceActive={false} />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Pause Publishing' }));
    await waitFor(() => expect(screen.getByPlaceholderText('Admin password')).toBeTruthy());

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByPlaceholderText('Admin password')).toBeNull();
  });

  it('previews and executes USDT dual-rail batch using totalUsdtAmount & handles errors', async () => {
    fetchMock
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            success: true,
            batch: { batchId: 'BATCH_1', itemCount: 2, items: [{}, {}], totalUsdtAmount: 245.5 },
          }),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(new Response(JSON.stringify({ success: true }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ error: 'Frozen' }), { status: 423 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ error: 'Preview failed' }), { status: 500 }));

    render(
      <OperatorControlsPanel locale="en" initialPayoutFrozen={false} initialQuiescenceActive={false} />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Preview' }));
    await waitFor(() => expect(screen.getByText('2 items · $245.50 USDT')).toBeTruthy());

    fireEvent.click(screen.getByRole('button', { name: 'Execute' }));
    await waitFor(() => expect(screen.getByText(/dispatched successfully/i)).toBeTruthy());

    fireEvent.click(screen.getByRole('button', { name: 'Execute' }));
    await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('Frozen'));

    fireEvent.click(screen.getByRole('button', { name: 'Preview' }));
    await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('Preview failed'));
  });
});
