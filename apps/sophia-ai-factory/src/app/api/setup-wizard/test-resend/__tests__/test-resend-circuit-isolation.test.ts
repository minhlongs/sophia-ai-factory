/**
 * Circuit-Breaker Isolation Regression Suite for Setup Wizard Email & HeyGen Helpers
 *
 * Verifies:
 * 1. `sendResendTestEmail`: Configuration / unverified sender errors return `422`
 *    WITHOUT opening the circuit breaker (`shouldAllowRequest` stays `true`), so a
 *    setup/config issue never locks out retries or other tenants for 5 minutes.
 * 2. `sendResendTestEmail`: Transient upstream / network errors record failures scoped to
 *    the caller's `keyRef` (`user:${id}`) without tripping other tenants' breakers.
 * 3. `registerHeyGenWebhook`: Network exceptions scope circuit-breaker state to
 *    `keyRef` (`user:${id}`), keeping other tenants' HeyGen auto-registration open.
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { reset as resetCircuit, shouldAllowRequest } from '@/seed/security/circuit-breaker';

const { mockIsConfigured, mockSendCloudflareEmail } = vi.hoisted(() => ({
  mockIsConfigured: vi.fn(),
  mockSendCloudflareEmail: vi.fn(),
}));

vi.mock('@/seed/email/cloudflare-email-client', () => ({
  isCloudflareEmailConfigured: mockIsConfigured,
  sendCloudflareEmail: mockSendCloudflareEmail,
}));

import {
  RESEND_TEST_WIZARD_SERVICE,
  sendResendTestEmail,
} from '../test-resend-helpers';
import { registerHeyGenWebhook } from '@/land/heygen/webhook-registrar';

describe('Setup Wizard Cloudflare Email & HeyGen circuit-breaker isolation', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.clearAllMocks();
    mockIsConfigured.mockResolvedValue(true);
    resetCircuit(RESEND_TEST_WIZARD_SERVICE);
    resetCircuit(RESEND_TEST_WIZARD_SERVICE, 'user:tenant_a');
    resetCircuit(RESEND_TEST_WIZARD_SERVICE, 'user:tenant_b');
    resetCircuit('heygen');
    resetCircuit('heygen', 'user:tenant_a');
    resetCircuit('heygen', 'user:tenant_b');
  });

  it('does NOT open the email circuit breaker when binding is unconfigured or sender is unverified', async () => {
    mockIsConfigured.mockResolvedValueOnce(false);
    const resUnconfigured = await sendResendTestEmail(undefined, 'ceo@sophia.test', 'user:tenant_a');
    expect(resUnconfigured.status).toBe(422);

    mockSendCloudflareEmail.mockResolvedValueOnce({
      success: false,
      error: 'E_SENDER_NOT_VERIFIED',
      provider: 'cloudflare-email',
    });
    const resUnverified = await sendResendTestEmail(undefined, 'ceo@sophia.test', 'user:tenant_a');
    expect(resUnverified.status).toBe(422);

    expect(shouldAllowRequest(RESEND_TEST_WIZARD_SERVICE, 'user:tenant_a')).toBe(true);
    expect(shouldAllowRequest(RESEND_TEST_WIZARD_SERVICE, 'user:tenant_b')).toBe(true);
    expect(shouldAllowRequest(RESEND_TEST_WIZARD_SERVICE)).toBe(true);
  });

  it('scopes email delivery network circuit-breaker failures per user keyRef without blocking other tenants', async () => {
    mockSendCloudflareEmail.mockRejectedValue(new Error('ECONNRESET'));

    for (let i = 0; i < 5; i += 1) {
      const res = await sendResendTestEmail(undefined, 'a@sophia.test', 'user:tenant_a');
      expect(res.status).toBe(502);
    }

    const sixth = await sendResendTestEmail(undefined, 'a@sophia.test', 'user:tenant_a');
    expect(sixth.status).toBe(503);

    expect(shouldAllowRequest(RESEND_TEST_WIZARD_SERVICE, 'user:tenant_a')).toBe(false);
    expect(shouldAllowRequest(RESEND_TEST_WIZARD_SERVICE, 'user:tenant_b')).toBe(true);
    expect(shouldAllowRequest(RESEND_TEST_WIZARD_SERVICE)).toBe(true);
  });

  it('scopes HeyGen webhook registration network failures per user keyRef without blocking other tenants', async () => {
    globalThis.fetch = vi.fn().mockRejectedValue(new Error('ETIMEDOUT'));

    for (let i = 0; i < 6; i += 1) {
      const res = await registerHeyGenWebhook(
        'hg_key_a',
        'https://sophia-ai-factory.agencyos-openclaw.workers.dev/api/webhooks/heygen',
        'user:tenant_a',
      );
      expect(res.success).toBe(false);
    }

    expect(shouldAllowRequest('heygen', 'user:tenant_a')).toBe(false);
    expect(shouldAllowRequest('heygen', 'user:tenant_b')).toBe(true);
    expect(shouldAllowRequest('heygen')).toBe(true);

    globalThis.fetch = originalFetch;
  });
});
