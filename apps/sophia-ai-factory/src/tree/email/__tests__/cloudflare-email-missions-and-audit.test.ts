/**
 * Unit tests for Cloudflare Email Service missions, audit connectivity, partner helpers, and BI digest.
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';

const { mockIsConfigured, mockSendCloudflareEmail, mockSingle } = vi.hoisted(() => ({
  mockIsConfigured: vi.fn(),
  mockSendCloudflareEmail: vi.fn(),
  mockSingle: vi.fn(),
}));

vi.mock('@/seed/email/cloudflare-email-client', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/seed/email/cloudflare-email-client')>();
  return {
    ...actual,
    isCloudflareEmailConfigured: mockIsConfigured,
    sendCloudflareEmail: mockSendCloudflareEmail,
  };
});

vi.mock('@/seed/db/client', () => ({
  createServerClient: () => ({
    from: () => ({
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      single: mockSingle,
    }),
  }),
}));

import { reset as resetCircuit } from '@/seed/security/circuit-breaker';
import { handle as handleEmailCampaign } from '@/tree/email/missions/email-campaign';
import { handle as handleEmailTest } from '@/tree/email/missions/email-test';
import { runProviderChecks } from '@/tree/audit/checks/provider-connectivity';
import { runSecurityChecks } from '@/tree/audit/checks/security-audit';
import { sendOnboardingVideoEmail } from '@/tree/email/onboarding-emails';
import { requestResendDomainApi } from '@/tree/partners/resend/provision-domain-helpers';
import { fetchResendDomainVerification } from '@/tree/partners/resend/verify-domain-helpers';
import { sendEmailDigest } from '@/forest/bi/digest/email-digest-service';

beforeEach(() => {
  vi.clearAllMocks();
  resetCircuit('email');
  resetCircuit('cloudflare-email-test');
  mockIsConfigured.mockResolvedValue(true);
  mockSendCloudflareEmail.mockResolvedValue({
    success: true,
    messageId: 'cf-m-1',
    provider: 'cloudflare-email',
  });
  mockSingle.mockResolvedValue({ data: { email: 'user@test.com' }, error: null });
});

describe('email:campaign mission handler', () => {
  it('validates inputs, handles unconfigured, and dispatches via Cloudflare Email Service', async () => {
    expect((await handleEmailCampaign({ userId: 'u1', params: {} } as never)).ok).toBe(false);
    expect((await handleEmailCampaign({ userId: 'u1', params: { recipients: ['a@t.com'] } } as never)).ok).toBe(false);

    mockIsConfigured.mockResolvedValueOnce(false);
    expect(
      (await handleEmailCampaign({ userId: 'u1', params: { recipients: ['a@t.com'], body: '<p>Hi</p>' } } as never)).ok,
    ).toBe(false);

    mockSendCloudflareEmail
      .mockResolvedValueOnce({ success: true, messageId: 'm1', provider: 'cloudflare-email' })
      .mockResolvedValueOnce({ success: false, error: 'bounce', provider: 'cloudflare-email' })
      .mockRejectedValueOnce(new Error('net'));

    const res = await handleEmailCampaign({
      userId: 'u1',
      params: { recipients: ['a@t.com', 'b@t.com', 'c@t.com'], body: '<p>Hi</p>' },
    } as never);
    expect(res.ok).toBe(true);
    expect(res.data).toMatchObject({ total: 3, sent: 1, failed: 2, provider: 'cloudflare-email' });
  });
});

describe('email:test mission handler', () => {
  it('resolves user email from DB, handles unconfigured, success, failure, and throw', async () => {
    mockSingle.mockResolvedValueOnce({ data: null });
    expect((await handleEmailTest({ userId: 'u1', params: {} } as never)).ok).toBe(false);

    mockIsConfigured.mockResolvedValueOnce(false);
    expect((await handleEmailTest({ userId: 'u1', params: { to: 'a@t.com' } } as never)).ok).toBe(false);

    const okRes = await handleEmailTest({ userId: 'u1', params: {} } as never);
    expect(okRes.ok).toBe(true);
    expect(okRes.data).toMatchObject({ to: 'user@test.com', status: 'delivered', provider: 'cloudflare-email' });

    mockSendCloudflareEmail.mockResolvedValueOnce({ success: false, error: 'err', provider: 'cloudflare-email' });
    expect((await handleEmailTest({ userId: 'u1', params: { to: 'a@t.com' } } as never)).ok).toBe(false);

    mockSendCloudflareEmail.mockRejectedValueOnce(new Error('boom'));
    expect((await handleEmailTest({ userId: 'u1', params: { to: 'a@t.com' } } as never)).ok).toBe(false);
  });
});

describe('provider-connectivity & legacy partner helpers', () => {
  it('checks Cloudflare Email readiness in runProviderChecks', async () => {
    const origFetch = globalThis.fetch;
    globalThis.fetch = vi.fn().mockResolvedValue({ status: 200 }) as unknown as typeof fetch;

    const auditEnv = { PROD_URL: 'https://test.local', d1: null as unknown as D1Database };
    const checksOk = await runProviderChecks(auditEnv);
    expect(checksOk[0].evidence).not.toContain('Cloudflare Email:');

    mockIsConfigured.mockResolvedValueOnce(false);
    const checksFail = await runProviderChecks(auditEnv);
    expect(checksFail[0].evidence).toContain('Cloudflare Email:');

    globalThis.fetch = origFetch;
  });

  it('returns null from retired Resend domain API helpers without fetching', async () => {
    const fetchSpy = vi.fn();
    expect(await requestResendDomainApi('example.com', 'us-east-1', 'key', fetchSpy as unknown as typeof fetch)).toBeNull();
    expect(await fetchResendDomainVerification('dom-1', 'key', fetchSpy as unknown as typeof fetch)).toBeNull();
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});

describe('sendEmailDigest via Cloudflare Email Service', () => {
  it('sends multi-recipient executive digest and handles failure/throw', async () => {
    const metrics = {
      orgId: 'org-1',
      periodStart: 1,
      periodEnd: 2,
      mrr: 1000,
      arr: 12000,
      activeSeats: 5,
      totalVideosGenerated: 20,
      avgViralScore: 88,
      affiliateRoi: 3.2,
    } as never;

    const ok = await sendEmailDigest(metrics, { to: ['a@t.com', 'b@t.com'] });
    expect(ok).toMatchObject({ success: true, recipientCount: 2, provider: 'cloudflare-email' });

    mockSendCloudflareEmail.mockRejectedValueOnce(new Error('send err'));
    const fail = await sendEmailDigest(metrics, { to: 'c@t.com' });
    expect(fail.success).toBe(false);
  });
});

describe('security-audit & onboarding-emails coverage', () => {
  it('runs security-audit env check without requiring RESEND_API_KEY', async () => {
    const origFetch = globalThis.fetch;
    globalThis.fetch = vi.fn().mockResolvedValue({ status: 401 }) as unknown as typeof fetch;
    const checks = await runSecurityChecks({ PROD_URL: 'https://test.local', d1: null as unknown as D1Database });
    expect(checks.length).toBeGreaterThan(0);
    globalThis.fetch = origFetch;
  });

  it('logs dry-run warning in sendOnboardingVideoEmail when Cloudflare Email Service is unconfigured', async () => {
    mockSingle.mockResolvedValueOnce({ data: { email: 'new@test.com', name: 'New' }, error: null });
    mockSendCloudflareEmail.mockResolvedValueOnce({
      success: false,
      provider: 'dry-run',
      error: 'Cloudflare Email Service not configured',
    });
    const ok = await sendOnboardingVideoEmail('u1', 'vid-1');
    expect(ok).toBe(false);
  });
});
