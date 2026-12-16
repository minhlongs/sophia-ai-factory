import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { GeoBlockPassesPanel } from './geo-block-passes-panel';
import { GEO_BLOCK_COPY, type GeoBlockPass } from './geo-block-copy';

describe('GeoBlockPassesPanel', () => {
  const fetchMock = vi.fn();
  const writeTextMock = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal('fetch', fetchMock);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: writeTextMock },
      configurable: true,
    });
    writeTextMock.mockResolvedValue(undefined);
    document.cookie = 'csrf-token=pass-csrf-token-456; path=/';
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    document.cookie = 'csrf-token=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/';
  });

  it('creates a bypass link with CSRF header, shows generated URL, and copies to clipboard', async () => {
    const createdPass: GeoBlockPass = {
      id: 'pass-new-1',
      label: 'locnguyen - My Tho',
      createdAt: '2026-12-15T10:00:00.000Z',
      expiresAt: '2027-01-14T10:00:00.000Z',
      revokedAt: null,
    };
    const redeemUrl =
      'https://sophia-ai-factory.agencyos-openclaw.workers.dev/api/geo-bypass/redeem?token=pass-new-1.abc';

    fetchMock.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ pass: createdPass, redeemUrl }),
    });

    const onPassesChange = vi.fn();
    render(
      <GeoBlockPassesPanel
        passes={[]}
        copy={GEO_BLOCK_COPY.en}
        onPassesChange={onPassesChange}
      />,
    );

    fireEvent.change(screen.getByPlaceholderText('locnguyen - My Tho'), {
      target: { value: 'locnguyen - My Tho' },
    });
    fireEvent.change(screen.getByLabelText('Expiry'), { target: { value: '90' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create Bypass Link' }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('/api/admin/geo-block/passes');
    expect(init.method).toBe('POST');
    expect(init.headers).toMatchObject({
      'Content-Type': 'application/json',
      'x-csrf-token': 'pass-csrf-token-456',
    });
    expect(JSON.parse(init.body as string)).toEqual({
      label: 'locnguyen - My Tho',
      expiryDays: 90,
    });
    expect(onPassesChange).toHaveBeenCalledWith([createdPass]);

    expect(await screen.findByText(redeemUrl)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Copy Link' }));
    await waitFor(() => {
      expect(writeTextMock).toHaveBeenCalledWith(redeemUrl);
    });
    expect(await screen.findByRole('button', { name: 'Copied!' })).toBeTruthy();
  });

  it('renders Active, Expired, and Revoked badges and revokes an active pass with CSRF header', async () => {
    const passes: GeoBlockPass[] = [
      {
        id: 'pass-active',
        label: 'Active VIP',
        createdAt: '2026-12-15T00:00:00.000Z',
        expiresAt: null,
        revokedAt: null,
      },
      {
        id: 'pass-expired',
        label: 'Old Trial',
        createdAt: '2020-01-01T00:00:00.000Z',
        expiresAt: '2020-02-01T00:00:00.000Z',
        revokedAt: null,
      },
      {
        id: 'pass-revoked',
        label: 'Revoked User',
        createdAt: '2026-12-01T00:00:00.000Z',
        expiresAt: null,
        revokedAt: '2026-12-10T00:00:00.000Z',
      },
    ];

    const updatedPasses = passes.map((p) =>
      p.id === 'pass-active' ? { ...p, revokedAt: '2026-12-15T12:00:00.000Z' } : p,
    );
    fetchMock.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ ok: true, passes: updatedPasses }),
    });

    const onPassesChange = vi.fn();
    render(
      <GeoBlockPassesPanel
        passes={passes}
        copy={GEO_BLOCK_COPY.vi}
        onPassesChange={onPassesChange}
      />,
    );

    expect(screen.getByText('Active')).toBeTruthy();
    expect(screen.getByText('Expired')).toBeTruthy();
    expect(screen.getByText('Revoked')).toBeTruthy();

    const revokeButtons = screen.getAllByRole('button', { name: 'Thu hồi' });
    expect(revokeButtons).toHaveLength(1);
    fireEvent.click(revokeButtons[0]);

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('/api/admin/geo-block/passes?id=pass-active');
    expect(init.method).toBe('DELETE');
    expect(init.headers).toMatchObject({ 'x-csrf-token': 'pass-csrf-token-456' });
    expect(onPassesChange).toHaveBeenCalledWith(updatedPasses);
  });

  it('displays inline role="alert" when creation or revocation fails', async () => {
    fetchMock.mockResolvedValueOnce({
      ok: false,
      json: async () => ({ error: 'SIGNING_SECRET_UNAVAILABLE', message: 'Secret missing' }),
    });

    render(
      <GeoBlockPassesPanel passes={[]} copy={GEO_BLOCK_COPY.en} onPassesChange={vi.fn()} />,
    );

    fireEvent.change(screen.getByPlaceholderText('locnguyen - My Tho'), {
      target: { value: 'Fail Case' },
    });
    fireEvent.change(screen.getByLabelText('Expiry'), { target: { value: 'never' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create Bypass Link' }));

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('Secret missing');
  });

  it('invokes onRequireStepUp when create or revoke returns 401 no-challenge', async () => {
    const activePass: GeoBlockPass = {
      id: 'pass-stepup-1',
      label: 'StepUp Test',
      createdAt: '2026-12-16T00:00:00.000Z',
      expiresAt: null,
      revokedAt: null,
    };
    const onRequireStepUp = vi.fn();

    fetchMock
      .mockResolvedValueOnce({
        ok: false,
        status: 401,
        json: async () => ({ error: 'Re-authentication required', reason: 'no-challenge' }),
      })
      .mockResolvedValueOnce({
        ok: false,
        status: 403,
        json: async () => ({ error: 'Re-authentication required', reason: 'expired' }),
      });

    render(
      <GeoBlockPassesPanel
        passes={[activePass]}
        copy={GEO_BLOCK_COPY.en}
        onPassesChange={vi.fn()}
        onRequireStepUp={onRequireStepUp}
      />,
    );

    fireEvent.change(screen.getByPlaceholderText('locnguyen - My Tho'), {
      target: { value: 'Needs StepUp' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Create Bypass Link' }));
    await waitFor(() => expect(onRequireStepUp).toHaveBeenCalledTimes(1));

    fireEvent.click(screen.getByRole('button', { name: 'Revoke' }));
    await waitFor(() => expect(onRequireStepUp).toHaveBeenCalledTimes(2));
  });
});
