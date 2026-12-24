import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

const mocks = vi.hoisted(() => ({
  locale: 'vi',
  handleTestAndSave: vi.fn(),
  handleRevoke: vi.fn(),
}));

vi.mock('next-intl', () => ({
  useLocale: () => mocks.locale,
}));

vi.mock('../api-keys-manager-handlers', () => ({
  handleTestAndSave: mocks.handleTestAndSave,
  handleRevoke: mocks.handleRevoke,
}));

import { ApiKeysManager } from '../api-keys-manager';

describe('ApiKeysManager', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.locale = 'vi';
  });

  it('renders Vietnamese 1-Key architecture strip, 3-cloud failover section, collapsed optional overrides, and hides unconfigured legacy keys', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ providers: ['fal-ai', 'wavespeed', 'openrouter'] }),
      }),
    );

    render(<ApiKeysManager />);

    await waitFor(() => {
      expect(screen.getByText(/2\/3 trụ cột sẵn sàng/i)).toBeTruthy();
    });

    expect(screen.getByTestId('byok-architecture-strip')).toBeTruthy();
    expect(screen.getByText(/Chuẩn nén tiết kiệm FAL-RTK/i)).toBeTruthy();
    expect(screen.getByTestId('provider-key-card-fal-ai')).toBeTruthy();
    expect(screen.getByTestId('provider-key-card-wavespeed')).toBeTruthy();
    expect(screen.getByTestId('provider-key-card-replicate')).toBeTruthy();

    // Optional overrides collapsed by default with active count badge
    expect(screen.queryByTestId('provider-key-card-openrouter')).toBeNull();
    const optionalToggle = screen.getByRole('button', { name: /3\. Khóa ghi đè tùy chọn/i });
    expect(optionalToggle.getAttribute('aria-expanded')).toBe('false');
    expect(optionalToggle.textContent).toContain('1 đang bật');

    fireEvent.click(optionalToggle);
    expect(optionalToggle.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByTestId('provider-key-card-openrouter')).toBeTruthy();
    expect(screen.getByTestId('provider-key-card-heygen')).toBeTruthy();

    // Deprecated legacy keys hidden when unconfigured
    expect(screen.queryByTestId('byok-section-deprecated')).toBeNull();
    expect(screen.queryByTestId('provider-key-card-d-id')).toBeNull();
    expect(screen.queryByTestId('provider-key-card-muapi')).toBeNull();

    // Expandable 60s $10 fal.ai buying guide
    const guideBtn = screen.getByRole('button', { name: /Hướng dẫn 60 giây/i });
    expect(guideBtn.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(guideBtn);
    expect(guideBtn.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByText(/fal\.ai\/dashboard\/billing/i)).toBeTruthy();
  });

  it('renders English copy and shows collapsed deprecated drawer when legacy keys are configured', async () => {
    mocks.locale = 'en';
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ providers: ['d-id', 'muapi'] }),
      }),
    );
    mocks.handleRevoke.mockResolvedValue({ ok: true, message: 'Revoked d-id key.' });

    render(<ApiKeysManager />);

    await waitFor(() => {
      expect(screen.getByTestId('byok-section-deprecated')).toBeTruthy();
    });

    expect(screen.getByText(/FAL-RTK Cost-Saver Compiler/i)).toBeTruthy();
    expect(screen.getByText(/0\/3 pillars ready/i)).toBeTruthy();

    const deprecatedToggle = screen.getByRole('button', { name: /Deprecated Legacy Keys/i });
    expect(deprecatedToggle.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(deprecatedToggle);
    expect(deprecatedToggle.getAttribute('aria-expanded')).toBe('true');

    expect(screen.getByTestId('provider-key-card-d-id')).toBeTruthy();
    expect(screen.getByTestId('provider-key-card-muapi')).toBeTruthy();

    const revokeDidBtn = screen.getByRole('button', { name: /Revoke D-ID/i });
    fireEvent.click(revokeDidBtn);

    await waitFor(() => {
      expect(mocks.handleRevoke).toHaveBeenCalledWith('d-id', 'en');
      expect(screen.getByText('Revoked d-id key.')).toBeTruthy();
    });
  });

  it('allows connecting and saving a WaveSpeedAI Pillar #2 key', async () => {
    mocks.locale = 'en';
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ providers: ['fal-ai'] }),
      }),
    );
    mocks.handleTestAndSave.mockResolvedValue({ ok: true, message: 'Connected wavespeed!' });

    render(<ApiKeysManager />);

    const wsCard = await screen.findByTestId('provider-key-card-wavespeed');
    const connectBtn = wsCard.querySelector('button');
    expect(connectBtn).not.toBeNull();
    fireEvent.click(connectBtn as HTMLButtonElement);

    const input = screen.getByPlaceholderText(/Enter WaveSpeedAI/i);
    fireEvent.change(input, { target: { value: 'ws_live_1234567890abcdef' } });

    const saveBtn = screen.getByRole('button', { name: /Test & Save/i });
    fireEvent.click(saveBtn);

    await waitFor(() => {
      expect(mocks.handleTestAndSave).toHaveBeenCalledWith(
        'wavespeed',
        'ws_live_1234567890abcdef',
        'en',
      );
      expect(screen.getByText('Connected wavespeed!')).toBeTruthy();
    });
  });
});
