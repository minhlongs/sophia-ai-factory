import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

vi.mock('@/seed/security/use-csrf-token', () => ({
  getCsrfHeaders: () => ({ 'x-csrf-token': 'test-csrf-token' }),
}));

import { SocialRelayByokCard } from '../social-relay-byok-card';

describe('SocialRelayByokCard', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('validates short API keys inline with role=alert without calling POST', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(
      new Response(JSON.stringify({ configured: false }), { status: 200 }),
    );
    vi.stubGlobal('fetch', fetchMock);

    render(<SocialRelayByokCard />);

    fireEvent.change(screen.getByLabelText(/Social Relay API Key/i), {
      target: { value: 'short' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save Relay Key/i }));

    expect((await screen.findByRole('alert')).textContent).toMatch(/at least 8 characters/i);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('saves Social Relay BYOK key with CSRF header, clears input, and supports removal', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ configured: false }), { status: 200 }))
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            ok: true,
            configured: true,
            provider: 'late',
            maskedKey: 'lat...9999',
            profileId: 'acc-1',
          }),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(new Response(JSON.stringify({ ok: true, configured: false }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);

    render(<SocialRelayByokCard />);

    fireEvent.change(screen.getByLabelText(/Relay Provider/i), { target: { value: 'late' } });
    fireEvent.change(screen.getByLabelText(/Profile \/ Account ID/i), { target: { value: 'acc-1' } });
    const keyInput = screen.getByLabelText(/Social Relay API Key/i) as HTMLInputElement;
    fireEvent.change(keyInput, { target: { value: 'late_live_secret_9999' } });
    fireEvent.click(screen.getByRole('button', { name: /Save Relay Key/i }));

    expect((await screen.findByTestId('social-relay-connected-badge')).textContent).toContain('lat...9999');
    expect(keyInput.value).toBe('');

    const postCall = fetchMock.mock.calls[1];
    expect(postCall?.[0]).toBe('/api/setup-wizard/social-relay');
    expect((postCall?.[1] as RequestInit).method).toBe('POST');
    expect((postCall?.[1] as RequestInit).headers).toMatchObject({
      'Content-Type': 'application/json',
      'x-csrf-token': 'test-csrf-token',
    });

    fireEvent.click(screen.getByRole('button', { name: /Remove Relay/i }));
    await waitFor(() => {
      expect(screen.queryByTestId('social-relay-connected-badge')).toBeNull();
    });
    const deleteCall = fetchMock.mock.calls[2];
    expect((deleteCall?.[1] as RequestInit).method).toBe('DELETE');
    expect((deleteCall?.[1] as RequestInit).headers).toMatchObject({
      'x-csrf-token': 'test-csrf-token',
    });
  });

  it('surfaces API save error in inline role=alert banner', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ configured: false }), { status: 200 }))
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ error: 'Storage unavailable' }), { status: 503 }),
      );
    vi.stubGlobal('fetch', fetchMock);

    render(<SocialRelayByokCard />);
    fireEvent.change(screen.getByLabelText(/Social Relay API Key/i), {
      target: { value: 'up_live_12345678' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save Relay Key/i }));

    expect((await screen.findByRole('alert')).textContent).toContain('Storage unavailable');
  });

  it('supports postiz and custom_webhook with HTTPS webhookUrl validation', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ configured: false }), { status: 200 }))
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            ok: true,
            configured: true,
            provider: 'custom_webhook',
            maskedKey: 'whs...9999',
            webhookUrl: 'https://n8n.example.com/webhook/sophia',
          }),
          { status: 200 },
        ),
      );
    vi.stubGlobal('fetch', fetchMock);

    render(<SocialRelayByokCard />);

    fireEvent.change(screen.getByLabelText(/Relay Provider/i), { target: { value: 'custom_webhook' } });
    fireEvent.change(screen.getByLabelText(/Social Relay API Key/i), {
      target: { value: 'whsec_secret_123456' },
    });
    // Missing webhook URL fails inline without POST
    fireEvent.click(screen.getByRole('button', { name: /Save Relay Key/i }));
    expect((await screen.findByRole('alert')).textContent).toMatch(/HTTPS Webhook URL/i);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    fireEvent.change(screen.getByLabelText(/Webhook URL/i), {
      target: { value: 'https://n8n.example.com/webhook/sophia' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save Relay Key/i }));

    expect((await screen.findByTestId('social-relay-connected-badge')).textContent).toContain('whs...9999');
    const postBody = JSON.parse(String((fetchMock.mock.calls[1]?.[1] as RequestInit).body));
    expect(postBody).toEqual({
      provider: 'custom_webhook',
      apiKey: 'whsec_secret_123456',
      webhookUrl: 'https://n8n.example.com/webhook/sophia',
      signingSecret: 'whsec_secret_123456',
    });
  });
});
