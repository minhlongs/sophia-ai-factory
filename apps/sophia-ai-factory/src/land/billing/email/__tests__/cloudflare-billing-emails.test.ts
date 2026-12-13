/**
 * Unit tests for Cloudflare Email Service billing & monitoring senders.
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';

const { mockIsConfigured, mockSendCloudflareEmail, mockSingle, mockInsert, mockUpdate, mockResolveBranding } =
  vi.hoisted(() => ({
    mockIsConfigured: vi.fn(),
    mockSendCloudflareEmail: vi.fn(),
    mockSingle: vi.fn(),
    mockInsert: vi.fn(),
    mockUpdate: vi.fn(),
    mockResolveBranding: vi.fn(),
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
  getD1: vi.fn(),
  createServerClient: () => ({
    from: () => ({
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      single: mockSingle,
      insert: mockInsert,
      update: vi.fn(() => ({ eq: mockUpdate })),
    }),
  }),
}));

vi.mock('../email-tracking-service', () => ({
  logEmailDelivery: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('../tenant-branding-resolver', () => ({
  resolveEmailBranding: mockResolveBranding,
  appendEmailFooter: (html: string) => html,
  buildLogoImgTag: (url: string) => `<img src="${url}" />`,
}));

import { getResendClient, sendBillingEmail } from '../email-resend-client';
import { getResend } from '../resend-client';
import { sendBundleOutageApologyEmail } from '../send-bundle-outage-apology-email';
import { sendBundleRenderFailedEmail } from '../send-bundle-render-failed-email';
import { sendOneTimeBundleReadyEmail } from '../send-one-time-bundle-ready-email';
import {
  sendRefundApprovedEmail,
  sendRefundCompletedEmail,
  sendRefundReceivedEmail,
  sendRefundRejectedEmail,
} from '../send-refund-emails';
import { sendReceiptEmail } from '../receipt-email-sender';
import { sendReconcileAlert } from '@/land/monitoring/reconcile-alert';

beforeEach(() => {
  vi.clearAllMocks();
  mockIsConfigured.mockResolvedValue(true);
  mockSendCloudflareEmail.mockResolvedValue({
    success: true,
    messageId: 'cf-msg-1',
    provider: 'cloudflare-email',
  });
  mockSingle.mockResolvedValue({ data: null, error: null });
  mockInsert.mockResolvedValue({ data: null, error: null });
  mockUpdate.mockResolvedValue({ data: null, error: null });
  mockResolveBranding.mockResolvedValue({ fromName: 'Agency', footerMarkdown: null, logoUrl: 'https://cdn.test/logo.png' });
});

describe('deprecated Resend getters', () => {
  it('return null for backward compatibility', () => {
    expect(getResendClient()).toBeNull();
    expect(getResend()).toBeNull();
  });
});

describe('sendBillingEmail', () => {
  const ctx = {
    userId: 'u1',
    userEmail: 'ceo@test.com',
    userName: 'CEO',
    licenseNonce: 'nonce-12345678',
    tier: 'PREMIUM' as const,
    amount: 399,
    currency: 'USD',
  };

  it('logs and returns success when Cloudflare Email Service is unconfigured in non-production', async () => {
    mockIsConfigured.mockResolvedValueOnce(false);
    const res = await sendBillingEmail('payment_failed', ctx);
    expect(res).toEqual({ success: true });
    expect(mockSendCloudflareEmail).not.toHaveBeenCalled();
  });

  it('returns email_not_configured failure when Cloudflare Email Service is unconfigured in production', async () => {
    const prevEnv = process.env.NODE_ENV;
    (process.env as Record<string, string | undefined>).NODE_ENV = 'production';
    try {
      mockIsConfigured.mockResolvedValueOnce(false);
      const res = await sendBillingEmail('payment_failed', ctx);
      expect(res).toEqual({ success: false, error: 'email_not_configured' });
      expect(mockSendCloudflareEmail).not.toHaveBeenCalled();
    } finally {
      (process.env as Record<string, string | undefined>).NODE_ENV = prevEnv;
    }
  });

  it('sends via Cloudflare Email Service and returns messageId', async () => {
    const res = await sendBillingEmail('payment_failed', ctx);
    expect(res).toEqual({ success: true, emailId: 'cf-msg-1' });
    expect(mockSendCloudflareEmail).toHaveBeenCalledTimes(1);
  });

  it('returns failure when Cloudflare Email Service returns error', async () => {
    mockSendCloudflareEmail.mockResolvedValueOnce({
      success: false,
      error: 'E_DELIVERY_FAILED',
      provider: 'cloudflare-email',
    });
    const res = await sendBillingEmail('payment_failed', ctx);
    expect(res.success).toBe(false);
    expect(res.error).toContain('E_DELIVERY_FAILED');
  });
});

describe('bundle lifecycle email senders', () => {
  it('sendBundleOutageApologyEmail handles skip, no email, unconfigured, success, and failure', async () => {
    const openedAt = 1700000000;
    mockSingle.mockResolvedValueOnce({ data: { id: 'existing' } });
    expect(await sendBundleOutageApologyEmail({
      purchaseId: 'p1', userId: 'u1', userEmail: 'a@test.com', openedAt,
    })).toEqual({ success: true, skipped: true });

    expect(await sendBundleOutageApologyEmail({
      purchaseId: 'p2', userId: 'u1', openedAt,
    })).toEqual({ success: true });

    mockIsConfigured.mockResolvedValueOnce(false);
    expect(await sendBundleOutageApologyEmail({
      purchaseId: 'p3', userId: 'u1', userEmail: 'a@test.com', openedAt,
    })).toEqual({ success: true });

    expect(await sendBundleOutageApologyEmail({
      purchaseId: 'p4', userId: 'u1', userEmail: 'a@test.com', openedAt,
    })).toEqual({ success: true });

    mockSendCloudflareEmail.mockResolvedValueOnce({ success: false, error: 'boom', provider: 'cloudflare-email' });
    const failRes = await sendBundleOutageApologyEmail({
      purchaseId: 'p5', userId: 'u1', userEmail: 'a@test.com', openedAt,
    });
    expect(failRes.success).toBe(false);
  });

  it('sendBundleRenderFailedEmail handles skip, no email, unconfigured, success, and failure', async () => {
    mockSingle.mockResolvedValueOnce({ data: { id: 'existing' } });
    expect(await sendBundleRenderFailedEmail({ purchaseId: 'p1', userId: 'u1', userEmail: 'a@test.com' }))
      .toEqual({ success: true });

    expect(await sendBundleRenderFailedEmail({ purchaseId: 'p2', userId: 'u1' })).toEqual({ success: true });

    mockIsConfigured.mockResolvedValueOnce(false);
    expect(await sendBundleRenderFailedEmail({ purchaseId: 'p3', userId: 'u1', userEmail: 'a@test.com' }))
      .toEqual({ success: true });

    expect(await sendBundleRenderFailedEmail({ purchaseId: 'p4', userId: 'u1', userEmail: 'a@test.com' }))
      .toEqual({ success: true });

    mockSendCloudflareEmail.mockResolvedValueOnce({ success: false, error: 'fail', provider: 'cloudflare-email' });
    expect((await sendBundleRenderFailedEmail({ purchaseId: 'p5', userId: 'u1', userEmail: 'a@test.com' })).success)
      .toBe(false);
  });

  it('sendOneTimeBundleReadyEmail handles skip, unconfigured, success, and failure', async () => {
    const base = {
      purchaseId: 'p1',
      userId: 'u1',
      userEmail: 'a@test.com',
      skuLabel: 'Starter',
      videoUrl: 'https://cdn.test/v.mp4',
      videoTitle: 'Demo',
      creditsRemaining: 5,
      locale: 'en' as const,
    };

    mockSingle.mockResolvedValueOnce({ data: { id: 'existing' } });
    expect(await sendOneTimeBundleReadyEmail(base)).toEqual({ success: true });

    mockIsConfigured.mockResolvedValueOnce(false);
    expect(await sendOneTimeBundleReadyEmail(base)).toEqual({ success: true, emailId: undefined });

    expect(await sendOneTimeBundleReadyEmail(base)).toEqual({ success: true, emailId: 'cf-msg-1' });

    mockSendCloudflareEmail.mockResolvedValueOnce({ success: false, error: 'err', provider: 'cloudflare-email' });
    expect((await sendOneTimeBundleReadyEmail(base)).success).toBe(false);
  });
});

describe('sendRefund* emails, sendReceiptEmail, and sendReconcileAlert', () => {
  const refundCtx = {
    userEmail: 'u@test.com',
    purchaseId: 'purch-123',
    amountUsd: 99,
    reason: 'Duplicate charge',
    locale: 'en' as const,
  };

  it('sends all 4 refund email types and handles unconfigured/failure', async () => {
    await sendRefundReceivedEmail(refundCtx);
    await sendRefundApprovedEmail(refundCtx);
    await sendRefundRejectedEmail(refundCtx);
    await sendRefundCompletedEmail(refundCtx);
    expect(mockSendCloudflareEmail).toHaveBeenCalledTimes(5);

    mockIsConfigured.mockResolvedValueOnce(false);
    await sendRefundApprovedEmail(refundCtx);
    expect(mockSendCloudflareEmail).toHaveBeenCalledTimes(5);

    mockSendCloudflareEmail.mockResolvedValueOnce({ success: false, error: 'smtp err', provider: 'cloudflare-email' });
    await expect(sendRefundCompletedEmail(refundCtx)).rejects.toThrow('smtp err');
  });

  it('sendReceiptEmail handles unconfigured, success with branding, and failure', async () => {
    const receipt = {
      email: 'buyer@test.com',
      tier: 'PREMIUM',
      period: 'monthly' as const,
      amountUsd: 399,
      paymentId: 'pay_12345678',
      paymentMethod: 'nowpayments' as const,
      orderId: 'ord_1',
      locale: 'en',
    };

    mockIsConfigured.mockResolvedValueOnce(false);
    await sendReceiptEmail(receipt);
    expect(mockSendCloudflareEmail).not.toHaveBeenCalled();

    await sendReceiptEmail(receipt);
    expect(mockSendCloudflareEmail).toHaveBeenCalledTimes(1);
    expect(mockUpdate).toHaveBeenCalledTimes(1);

    mockSendCloudflareEmail.mockResolvedValueOnce({ success: false, error: 'bounce', provider: 'cloudflare-email' });
    await sendReceiptEmail(receipt);
    expect(mockUpdate).toHaveBeenCalledTimes(1);
  });

  it('sendReconcileAlert handles unconfigured, success, and failure', async () => {
    const reconcile = {
      orphanCount: 1,
      paidCount: 10,
      deliveredCount: 9,
      permanentFailCount: 0,
      orphans: [{ id: 'orphan_1234567890', sku: 'STARTER', userId: 'u1', paidAt: 1700000000 }],
    };

    mockIsConfigured.mockResolvedValueOnce(false);
    await sendReconcileAlert(reconcile);
    expect(mockSendCloudflareEmail).not.toHaveBeenCalled();

    await sendReconcileAlert(reconcile);
    expect(mockSendCloudflareEmail).toHaveBeenCalledTimes(1);

    mockSendCloudflareEmail.mockResolvedValueOnce({ success: false, error: 'err', provider: 'cloudflare-email' });
    await sendReconcileAlert(reconcile);
  });
});
