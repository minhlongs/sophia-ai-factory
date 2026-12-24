/**
 * Unit tests for webhook HTTP sender.
 * Tests: timeout behaviour, signature header presence, success/failure paths.
 * @module lib/webhooks/__tests__/sender.test
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { sendWebhook } from '../sender';
import type { WebhookPayload } from '../types';

const samplePayload: WebhookPayload = {
  id: 'test-id-123',
  event: 'webhook.test',
  tenantId: 'tenant-abc',
  timestamp: '2026-05-03T00:00:00.000Z',
  data: { message: 'Hello from Sophia' },
};

describe('sendWebhook', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('includes X-Sophia-Signature header in POST request', async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      status: 200,
      text: async () => 'ok',
    });
    vi.stubGlobal('fetch', mockFetch);

    await sendWebhook(
      { url: 'https://example.com/hook', secret: 'test-secret' },
      'webhook.test',
      samplePayload,
    );

    const callArgs = mockFetch.mock.calls[0];
    const requestInit = callArgs[1] as RequestInit;
    const headers = requestInit.headers as Record<string, string>;

    expect(headers['X-Sophia-Signature']).toBeDefined();
    // New format: t=<unix>,v1=<64-char-hex>
    expect(headers['X-Sophia-Signature']).toMatch(/^t=\d+,v1=[0-9a-f]{64}$/);
  });

  it('includes X-Sophia-Event and X-Sophia-Delivery headers', async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      status: 200,
      text: async () => 'ok',
    });
    vi.stubGlobal('fetch', mockFetch);

    await sendWebhook(
      { url: 'https://example.com/hook', secret: 'secret' },
      'mission.completed',
      samplePayload,
    );

    const callArgs = mockFetch.mock.calls[0];
    const headers = (callArgs[1] as RequestInit).headers as Record<string, string>;

    expect(headers['X-Sophia-Event']).toBe('mission.completed');
    expect(headers['X-Sophia-Delivery']).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/,
    );
  });

  it('returns success=true for 2xx responses', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      status: 200,
      text: async () => 'acknowledged',
    }));

    const result = await sendWebhook(
      { url: 'https://example.com/hook', secret: 'secret' },
      'webhook.test',
      samplePayload,
    );

    expect(result.success).toBe(true);
    expect(result.httpStatus).toBe(200);
  });

  it('returns success=false for 4xx responses', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      status: 404,
      text: async () => 'not found',
    }));

    const result = await sendWebhook(
      { url: 'https://example.com/hook', secret: 'secret' },
      'webhook.test',
      samplePayload,
    );

    expect(result.success).toBe(false);
    expect(result.httpStatus).toBe(404);
    expect(result.error).toContain('404');
  });

  it('returns success=false with AbortError (simulated timeout)', async () => {
    // Simulate what happens when AbortController fires after 10s
    vi.stubGlobal('fetch', vi.fn().mockImplementation((_url: string, init: RequestInit) => {
      return new Promise<Response>((_resolve, reject) => {
        const signal = init.signal as AbortSignal | undefined;
        if (signal?.aborted) {
          const err = new Error('The operation was aborted');
          err.name = 'AbortError';
          reject(err);
          return;
        }
        if (signal) {
          signal.addEventListener('abort', () => {
            const err = new Error('The operation was aborted');
            err.name = 'AbortError';
            reject(err);
          });
          // Immediately trigger abort to avoid waiting real 10s
          Promise.resolve().then(() => {
            (signal as AbortSignal & { _abort?: () => void })._abort?.();
          });
        }
        // Abort from outside — simulate by rejecting after microtask
        Promise.resolve().then(() => {
          const err = new Error('The operation was aborted');
          err.name = 'AbortError';
          reject(err);
        });
      });
    }));

    const result = await sendWebhook(
      { url: 'https://example.com/slow', secret: 'secret' },
      'webhook.test',
      samplePayload,
    );

    expect(result.success).toBe(false);
    expect(result.error).toMatch(/timeout|abort/i);
  });

  it('returns success=false when fetch rejects (network error)', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('Network failure')));

    const result = await sendWebhook(
      { url: 'https://example.com/hook', secret: 'secret' },
      'webhook.test',
      samplePayload,
    );

    expect(result.success).toBe(false);
    expect(result.error).toContain('Network failure');
  });

  it('passes redirect: "manual" to fetch so redirects are never followed automatically', async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      status: 200,
      text: async () => 'ok',
    });
    vi.stubGlobal('fetch', mockFetch);

    await sendWebhook(
      { url: 'https://example.com/hook', secret: 'secret' },
      'webhook.test',
      samplePayload,
    );

    const requestInit = mockFetch.mock.calls[0][1] as RequestInit;
    expect(requestInit.redirect).toBe('manual');
  });

  it('treats 3xx redirect responses (301/302/303/307/308) as failed deliveries without following Location', async () => {
    for (const status of [301, 302, 303, 307, 308]) {
      const mockFetch = vi.fn().mockResolvedValue({
        status,
        headers: new Headers({ Location: 'http://169.254.169.254/latest/meta-data/' }),
        text: async () => 'Found',
      });
      vi.stubGlobal('fetch', mockFetch);

      const result = await sendWebhook(
        { url: 'https://example.com/redirect-hook', secret: 'secret' },
        'webhook.test',
        samplePayload,
      );

      expect(result.success).toBe(false);
      expect(result.httpStatus).toBe(status);
      expect(result.error).toMatch(/redirect/i);
      expect(mockFetch).toHaveBeenCalledTimes(1);
    }
  });

  it('treats opaqueredirect responses as failed deliveries', async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      type: 'opaqueredirect',
      status: 0,
      text: async () => '',
    });
    vi.stubGlobal('fetch', mockFetch);

    const result = await sendWebhook(
      { url: 'https://example.com/opaque-redirect', secret: 'secret' },
      'webhook.test',
      samplePayload,
    );

    expect(result.success).toBe(false);
    expect(result.error).toMatch(/redirect/i);
  });

  it('blocks SSRF target URLs before calling fetch', async () => {
    const blockedUrls = [
      'http://example.com/hook',
      'https://169.254.169.254/latest/meta-data/',
      'https://127.0.0.1/admin',
      'https://10.0.0.1/internal',
      'https://100.64.0.1/cgnat',
      'https://172.16.0.1/private',
      'https://192.168.1.1/router',
      'https://[::1]/loopback',
      'https://[::ffff:169.254.169.254]/meta',
      'https://[64:ff9b::169.254.169.254]/nat64',
      'https://[fc00::1]/ula',
      'https://[fe80::1]/link-local',
      'https://[ff02::1]/multicast',
      'https://localhost/hook',
      'https://metadata.google.internal/computeMetadata/v1/',
      'https://example.com./trailing-dot',
    ];

    const mockFetch = vi.fn();
    vi.stubGlobal('fetch', mockFetch);

    for (const url of blockedUrls) {
      const result = await sendWebhook(
        { url, secret: 'secret' },
        'webhook.test',
        samplePayload,
      );
      expect(result.success).toBe(false);
      expect(result.error).toMatch(/blocked/i);
    }

    expect(mockFetch).not.toHaveBeenCalled();
  });
});
