import React from 'react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { ByokKeyForm } from '../byok-key-form';

// Mock next-intl translations
vi.mock('next-intl', () => ({
  useTranslations: () => (key: string, values?: any) => {
    if (key === 'saved') return `Saved key for ${values?.provider}`;
    if (key === 'cleared') return `Cleared key for ${values?.provider}`;
    return key;
  },
}));

// Mock ByokHelpTip
vi.mock('@/components/onboarding/byok-help-tip', () => ({
  ByokHelpTip: () => <div data-testid="help-tip" />,
}));

describe('ByokKeyForm', () => {
  it('renders all provider cards', () => {
    render(<ByokKeyForm configured={['openrouter', 'anthropic']} />);

    // Check headers/labels
    expect(screen.getByText('OpenRouter')).toBeTruthy();
    expect(screen.getByText('Anthropic')).toBeTruthy();
    expect(screen.getByText('ElevenLabs')).toBeTruthy();
    expect(screen.getByText('D-ID')).toBeTruthy();
    expect(screen.getByText('MuAPI')).toBeTruthy();
    expect(screen.getByText('Apollo.io')).toBeTruthy();
    expect(screen.getByText('Hunter.io')).toBeTruthy();
  });

  it('displays status badges correctly based on configured state', () => {
    render(<ByokKeyForm configured={['openrouter']} />);

    // OpenRouter is configured -> should say "Active"
    // Other providers not configured -> should say "Inactive"
    const activeBadges = screen.getAllByText('Active');
    const inactiveBadges = screen.getAllByText('Inactive');

    expect(activeBadges.length).toBe(1);
    expect(inactiveBadges.length).toBe(6);
  });

  it('renders masked key indicator for configured provider', () => {
    render(<ByokKeyForm configured={['anthropic']} />);
    // Under configured, we display masked indicator
    expect(screen.getByText('••••••••••••')).toBeTruthy();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders optional Pro Video BYOK enhancers section with configured state', () => {
    render(<ByokKeyForm configured={['openrouter', 'shotstack']} locale="en" />);
    expect(screen.getByRole('region', { name: /Optional Pro Video BYOK Enhancers/i })).toBeTruthy();
    expect(screen.getByRole('heading', { name: /ScreenshotOne/i })).toBeTruthy();
    expect(screen.getByRole('heading', { name: /Urlbox/i })).toBeTruthy();
    expect(screen.getByRole('heading', { name: /Shotstack/i })).toBeTruthy();
    expect(screen.getByRole('heading', { name: /Creatomate/i })).toBeTruthy();
    expect(screen.getAllByText('Configured').length).toBe(1);
    expect(screen.getAllByText('Optional').length).toBe(3);
  });

  it('saves and deletes a Pro Video BYOK key and shows Vietnamese validation alerts', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ ok: true }),
    });
    vi.stubGlobal('fetch', fetchMock);

    render(<ByokKeyForm configured={[]} locale="vi" />);
    const shotstackInput = screen.getByLabelText(/Shotstack/i);

    fireEvent.change(shotstackInput, { target: { value: 'https://shotstack.io/keys' } });
    expect(screen.getByRole('alert').textContent).toContain('thay vì đường dẫn URL');

    fireEvent.change(shotstackInput, { target: { value: 'shotstack_valid_key_123456' } });
    fireEvent.submit(shotstackInput.closest('form')!);

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/user/byok',
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify({ provider: 'shotstack', key: 'shotstack_valid_key_123456' }),
        }),
      );
    });

    const deleteBtn = await screen.findByRole('button', { name: /Xóa khóa shotstack/i });
    fireEvent.click(deleteBtn);

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/user/byok',
        expect.objectContaining({
          method: 'DELETE',
          body: JSON.stringify({ provider: 'shotstack' }),
        }),
      );
    });
  });
});
