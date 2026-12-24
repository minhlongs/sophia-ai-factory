/**
 * Tests: Seed Email Sender Registry & Cold-Isolate Cloudflare Fallback
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const { mockSendCloudflareEmail } = vi.hoisted(() => ({
  mockSendCloudflareEmail: vi.fn(),
}));

vi.mock('@/seed/email/cloudflare-email-client', () => ({
  sendCloudflareEmail: mockSendCloudflareEmail,
}));

vi.mock('@/seed/utils/logger-utility', () => ({
  logger: {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
    debug: vi.fn(),
  },
}));

import { registerEmailSender, sendSeedEmail } from '../email-sender';

describe('sendSeedEmail', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    registerEmailSender(null);
  });

  afterEach(() => {
    registerEmailSender(null);
  });

  it('falls back directly to sendCloudflareEmail on cold isolates when no sender is registered', async () => {
    mockSendCloudflareEmail.mockResolvedValueOnce({
      success: true,
      messageId: 'cf-msg-123',
      provider: 'cloudflare-email',
    });

    const result = await sendSeedEmail({
      to: 'founder@example.com',
      subject: 'Verify your account',
      html: '<p>Hello</p>',
      from: 'Sophia AI <noreply@mekongmind.com>',
      replyTo: 'support@mekongmind.com',
    });

    expect(result).toEqual({
      success: true,
      messageId: 'cf-msg-123',
      error: undefined,
    });
    expect(mockSendCloudflareEmail).toHaveBeenCalledWith({
      to: 'founder@example.com',
      from: 'Sophia AI <noreply@mekongmind.com>',
      subject: 'Verify your account',
      html: '<p>Hello</p>',
      replyTo: 'support@mekongmind.com',
    });
  });

  it('returns success: false instead of silent dry-run success when Cloudflare fallback fails', async () => {
    mockSendCloudflareEmail.mockResolvedValueOnce({
      success: false,
      error: 'Cloudflare Email Service not configured',
      provider: 'dry-run',
    });

    const result = await sendSeedEmail({
      to: 'founder@example.com',
      subject: 'OTP Code',
      html: '<p>123456</p>',
    });

    expect(result).toEqual({
      success: false,
      messageId: undefined,
      error: 'Cloudflare Email Service not configured',
    });
  });

  it('catches thrown errors from Cloudflare fallback and returns success: false', async () => {
    mockSendCloudflareEmail.mockRejectedValueOnce(new Error('binding crashed'));

    const result = await sendSeedEmail({
      to: 'founder@example.com',
      subject: 'OTP Code',
      html: '<p>123456</p>',
    });

    expect(result).toEqual({
      success: false,
      error: 'binding crashed',
    });
  });

  it('uses the registered tree-layer sender when one is registered', async () => {
    const customSender = vi.fn().mockResolvedValue({
      success: true,
      messageId: 'tree-msg-99',
    });
    registerEmailSender(customSender);

    const result = await sendSeedEmail({
      to: 'founder@example.com',
      subject: 'Welcome',
      html: '<p>Hi</p>',
    });

    expect(result).toEqual({ success: true, messageId: 'tree-msg-99' });
    expect(customSender).toHaveBeenCalledOnce();
    expect(mockSendCloudflareEmail).not.toHaveBeenCalled();
  });
});
