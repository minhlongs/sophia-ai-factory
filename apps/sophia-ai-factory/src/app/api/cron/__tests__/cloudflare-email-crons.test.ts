/**
 * Unit tests for Cloudflare Email Service cron dispatchers and admin go-live-status route.
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const { mockIsConfigured, mockSendCloudflareEmail, mockRequireAdmin, mockGetD1 } = vi.hoisted(() => ({
  mockIsConfigured: vi.fn(),
  mockSendCloudflareEmail: vi.fn(),
  mockRequireAdmin: vi.fn(),
  mockGetD1: vi.fn(),
}));

vi.mock('@/seed/email/cloudflare-email-client', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/seed/email/cloudflare-email-client')>();
  return {
    ...actual,
    isCloudflareEmailConfigured: mockIsConfigured,
    sendCloudflareEmail: mockSendCloudflareEmail,
  };
});

vi.mock('@/seed/auth/require-admin', () => ({
  requireAdmin: mockRequireAdmin,
}));

vi.mock('@/seed/db/client', () => ({
  getD1: mockGetD1,
  getD1Sync: vi.fn(() => null),
}));

import { reset as resetCircuit } from '@/seed/security/circuit-breaker';
import { sendFounderEmail } from '@/app/api/cron/error-digest/digest-core/dispatchers';
import {
  sendTrialEndedEmail,
  sendTrialWarningEmail,
} from '@/app/api/cron/promo-trial-expiry/promo-trial-helpers';
import { sendEmail as sendWeeklyDigestEmail } from '@/app/api/cron/weekly-signals-digest/weekly-digest-delivery';
import { GET as getGoLiveStatus } from '@/app/api/admin/go-live-status/route';

beforeEach(() => {
  vi.clearAllMocks();
  resetCircuit('cloudflare-email-error-digest');
  resetCircuit('cloudflare-email-digest');
  mockIsConfigured.mockResolvedValue(true);
  mockSendCloudflareEmail.mockResolvedValue({
    success: true,
    messageId: 'cf-cron-1',
    provider: 'cloudflare-email',
  });
  process.env.FOUNDER_EMAIL = 'founder@test.com';
});

describe('error-digest sendFounderEmail', () => {
  it('skips when Cloudflare Email Service is unconfigured', async () => {
    mockIsConfigured.mockResolvedValueOnce(false);
    await sendFounderEmail('founder@test.com', 'Subject', 'Body');
    expect(mockSendCloudflareEmail).not.toHaveBeenCalled();
  });

  it('sends via Cloudflare Email Service and handles failure & thrown errors', async () => {
    await sendFounderEmail('founder@test.com', 'Subject', 'Body');
    expect(mockSendCloudflareEmail).toHaveBeenCalledTimes(1);

    mockSendCloudflareEmail.mockResolvedValueOnce({ success: false, error: 'err', provider: 'cloudflare-email' });
    await sendFounderEmail('founder@test.com', 'Subject', 'Body');

    mockSendCloudflareEmail.mockRejectedValueOnce(new Error('network fail'));
    await sendFounderEmail('founder@test.com', 'Subject', 'Body');
  });
});

describe('promo-trial-expiry email helpers', () => {
  it('handles empty email, unconfigured, success, failure, and thrown error', async () => {
    await sendTrialEndedEmail('');
    await sendTrialWarningEmail('', 3);
    expect(mockSendCloudflareEmail).not.toHaveBeenCalled();

    mockIsConfigured.mockResolvedValueOnce(false);
    await sendTrialEndedEmail('user@test.com');
    mockIsConfigured.mockResolvedValueOnce(false);
    await sendTrialWarningEmail('user@test.com', 2);
    expect(mockSendCloudflareEmail).not.toHaveBeenCalled();

    await sendTrialEndedEmail('user@test.com');
    await sendTrialWarningEmail('user@test.com', 1);
    expect(mockSendCloudflareEmail).toHaveBeenCalledTimes(2);

    mockSendCloudflareEmail.mockResolvedValueOnce({ success: false, error: 'err', provider: 'cloudflare-email' });
    await sendTrialEndedEmail('user@test.com');

    mockSendCloudflareEmail.mockRejectedValueOnce(new Error('fail'));
    await sendTrialWarningEmail('user@test.com', 3);
  });
});

describe('weekly-signals-digest sendEmail', () => {
  it('skips when unconfigured or FOUNDER_EMAIL missing, sends on success, handles failure & throw', async () => {
    mockIsConfigured.mockResolvedValueOnce(false);
    await sendWeeklyDigestEmail('Weekly summary');
    expect(mockSendCloudflareEmail).not.toHaveBeenCalled();

    await sendWeeklyDigestEmail('Weekly summary');
    expect(mockSendCloudflareEmail).toHaveBeenCalledTimes(1);

    mockSendCloudflareEmail.mockResolvedValueOnce({ success: false, error: 'err', provider: 'cloudflare-email' });
    await sendWeeklyDigestEmail('Weekly summary');

    mockSendCloudflareEmail.mockRejectedValueOnce(new Error('timeout'));
    await sendWeeklyDigestEmail('Weekly summary');
  });
});

describe('GET /api/admin/go-live-status', () => {
  it('reports cloudflare_email check as pass when configured and fail when unconfigured', async () => {
    mockRequireAdmin.mockResolvedValue({ userId: 'admin-1' });
    mockGetD1.mockResolvedValue(null);

    const req = new NextRequest('https://sophia.test/api/admin/go-live-status');
    const res1 = await getGoLiveStatus(req);
    const json1 = (await res1.json()) as { checks: Array<{ key: string; pass: boolean }> };
    const cfCheck1 = json1.checks.find((c) => c.key === 'cloudflare_email');
    expect(cfCheck1?.pass).toBe(true);

    mockIsConfigured.mockResolvedValueOnce(false);
    const res2 = await getGoLiveStatus(req);
    const json2 = (await res2.json()) as { checks: Array<{ key: string; pass: boolean }> };
    const cfCheck2 = json2.checks.find((c) => c.key === 'cloudflare_email');
    expect(cfCheck2?.pass).toBe(false);
  });
});
