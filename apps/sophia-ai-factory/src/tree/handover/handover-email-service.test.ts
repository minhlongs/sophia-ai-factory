/**
 * Tests for handover email service (Cloudflare Email Service).
 *
 * Wraps Cloudflare Email Service + renderEmail registry for 4 lifecycle emails:
 * sendWelcomeEmail (admin wizard, RETURNS result), sendAutoHandoverWelcomeEmail,
 * sendTierUpgradeEmail, sendPromoCodeWelcomeEmail (all void, swallow errors).
 */

import { describe, it, expect, vi, beforeEach } from 'vitest'

const { mockIsConfigured, mockSendCloudflareEmail } = vi.hoisted(() => ({
  mockIsConfigured: vi.fn(),
  mockSendCloudflareEmail: vi.fn(),
}))

vi.mock('@/seed/email/cloudflare-email-client', () => ({
  isCloudflareEmailConfigured: mockIsConfigured,
  sendCloudflareEmail: mockSendCloudflareEmail,
}))

vi.mock('@/seed/utils/logger-utility', () => ({
  logger: {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
    debug: vi.fn(),
  },
}))

const { mockRenderEmail } = vi.hoisted(() => ({ mockRenderEmail: vi.fn() }))

vi.mock('@/tree/email', () => ({
  renderEmail: mockRenderEmail,
}))

vi.mock('@/tree/email/templates/shared-layout', () => ({
  SENDER_FROM: 'Sophia AI <noreply@test>',
}))

import {
  sendWelcomeEmail,
  sendAutoHandoverWelcomeEmail,
  sendTierUpgradeEmail,
  sendPromoCodeWelcomeEmail,
} from './handover-email-service'
import { logger } from '@/seed/utils/logger-utility'

beforeEach(() => {
  vi.clearAllMocks()
  mockIsConfigured.mockResolvedValue(true)
  mockRenderEmail.mockReturnValue({
    html: '<p>hi</p>',
    text: 'hi',
    subject: 'Welcome',
  })
  mockSendCloudflareEmail.mockResolvedValue({
    success: true,
    messageId: 'cf-email-1',
    provider: 'cloudflare-email',
  })
})

describe('sendWelcomeEmail (admin-wizard variant — returns result)', () => {
  const baseInput = {
    toEmail: 'user@example.com',
    ownerFullName: 'Jane',
    agencyName: 'Acme',
    tier: 'PREMIUM' as const,
    magicLinkUrl: 'https://magic.example/abc',
    locale: 'en',
    handoverMarkdown: '# welcome',
  }

  it('returns logged-only success when Cloudflare Email Service not configured (no send)', async () => {
    mockIsConfigured.mockResolvedValueOnce(false)
    const result = await sendWelcomeEmail(baseInput)
    expect(result).toEqual({ success: true, emailId: 'logged-only' })
    expect(mockSendCloudflareEmail).not.toHaveBeenCalled()
    expect(logger.info).toHaveBeenCalledWith(
      expect.stringContaining('Cloudflare Email Service not configured'),
      expect.objectContaining({ to: 'user@example.com' }),
    )
  })

  it('renders welcome-magic-link template with input fields', async () => {
    await sendWelcomeEmail(baseInput)
    expect(mockRenderEmail).toHaveBeenCalledWith('welcome-magic-link', {
      ownerFullName: 'Jane',
      tier: 'PREMIUM',
      magicLinkUrl: 'https://magic.example/abc',
      locale: 'en',
      agencyName: 'Acme',
    })
  })

  it('sends via Cloudflare Email Service with SENDER_FROM + rendered html/text/subject', async () => {
    await sendWelcomeEmail(baseInput)
    expect(mockSendCloudflareEmail).toHaveBeenCalledWith({
      from: 'Sophia AI <noreply@test>',
      to: ['user@example.com'],
      subject: 'Welcome',
      html: '<p>hi</p>',
      text: 'hi',
    })
  })

  it('returns success + emailId on Cloudflare Email success', async () => {
    const result = await sendWelcomeEmail(baseInput)
    expect(result).toEqual({ success: true, emailId: 'cf-email-1' })
  })

  it('returns error result when Cloudflare Email returns success: false', async () => {
    mockSendCloudflareEmail.mockResolvedValueOnce({
      success: false,
      error: 'invalid recipient',
      provider: 'cloudflare-email',
    })
    const result = await sendWelcomeEmail(baseInput)
    expect(result.success).toBe(false)
    expect(result.error).toContain('invalid recipient')
    expect(logger.error).toHaveBeenCalled()
  })

  it('returns error result when send throws', async () => {
    mockSendCloudflareEmail.mockRejectedValueOnce(new Error('network down'))
    const result = await sendWelcomeEmail(baseInput)
    expect(result).toEqual({ success: false, error: 'network down' })
    expect(logger.error).toHaveBeenCalled()
  })
})

describe('sendAutoHandoverWelcomeEmail (auto-payment variant — returns result)', () => {
  const baseInput = {
    toEmail: 'auto@example.com',
    ownerFullName: 'Auto User',
    tier: 'BASIC' as const,
    magicLinkUrl: 'https://magic.example/auto',
    locale: 'en',
  }

  it('skips send + returns failure when Cloudflare Email Service not configured', async () => {
    mockIsConfigured.mockResolvedValueOnce(false)
    const result = await sendAutoHandoverWelcomeEmail(baseInput)
    expect(result).toEqual({
      success: false,
      error: 'Cloudflare Email Service not configured',
    })
    expect(mockSendCloudflareEmail).not.toHaveBeenCalled()
    expect(logger.info).toHaveBeenCalledWith(
      expect.stringContaining('Auto welcome — Cloudflare Email Service not configured'),
      expect.objectContaining({ to: 'auto@example.com' }),
    )
  })

  it('renders welcome-magic-link without agencyName (auto framing) and returns success + emailId', async () => {
    const result = await sendAutoHandoverWelcomeEmail(baseInput)
    expect(result).toEqual({ success: true, emailId: 'cf-email-1' })
    expect(mockRenderEmail).toHaveBeenCalledWith('welcome-magic-link', {
      ownerFullName: 'Auto User',
      tier: 'BASIC',
      magicLinkUrl: 'https://magic.example/auto',
      locale: 'en',
    })
  })

  it('returns failure when Cloudflare Email Service returns success: false', async () => {
    mockSendCloudflareEmail.mockResolvedValueOnce({
      success: false,
      error: 'mailbox unavailable',
      provider: 'cloudflare-email',
    })
    const result = await sendAutoHandoverWelcomeEmail(baseInput)
    expect(result).toEqual({ success: false, error: 'mailbox unavailable' })
    expect(logger.warn).toHaveBeenCalledWith(
      expect.stringContaining('Auto welcome send failed'),
      expect.objectContaining({ to: 'auto@example.com', error: 'mailbox unavailable' }),
    )
  })

  it('catches send errors and returns failure (warn-level, no throw)', async () => {
    mockSendCloudflareEmail.mockRejectedValueOnce(new Error('timeout'))
    await expect(sendAutoHandoverWelcomeEmail(baseInput)).resolves.toEqual({
      success: false,
      error: 'timeout',
    })
    expect(logger.warn).toHaveBeenCalledWith(
      expect.stringContaining('Auto welcome send failed'),
      expect.objectContaining({ to: 'auto@example.com', error: 'timeout' }),
    )
  })
})

describe('sendTierUpgradeEmail', () => {
  const baseInput = {
    toEmail: 'up@example.com',
    ownerFullName: 'Up User',
    newTier: 'ENTERPRISE' as const,
    locale: 'en',
  }

  it('skips send when Cloudflare Email Service not configured', async () => {
    mockIsConfigured.mockResolvedValueOnce(false)
    await sendTierUpgradeEmail(baseInput)
    expect(mockSendCloudflareEmail).not.toHaveBeenCalled()
  })

  it('renders tier-upgrade template (not welcome-magic-link)', async () => {
    await sendTierUpgradeEmail(baseInput)
    expect(mockRenderEmail).toHaveBeenCalledWith('tier-upgrade', {
      ownerFullName: 'Up User',
      newTier: 'ENTERPRISE',
      locale: 'en',
    })
  })

  it('swallows send errors (warn-level, no throw)', async () => {
    mockSendCloudflareEmail.mockRejectedValueOnce(new Error('rate limit'))
    await expect(sendTierUpgradeEmail(baseInput)).resolves.toBeUndefined()
    expect(logger.warn).toHaveBeenCalledWith(
      expect.stringContaining('Tier upgrade send failed'),
      expect.objectContaining({ error: 'rate limit' }),
    )
  })
})

describe('sendPromoCodeWelcomeEmail (locale-branched, inline HTML)', () => {
  const baseInput = {
    toEmail: 'promo@example.com',
    ownerFullName: 'Promo User',
    promoCode: 'LAUNCH50',
    discountDescription: '50% off first month',
    tier: 'PREMIUM' as const,
    magicLinkUrl: 'https://magic.example/promo',
    locale: 'en',
  }

  it('skips send when Cloudflare Email Service not configured', async () => {
    mockIsConfigured.mockResolvedValueOnce(false)
    await sendPromoCodeWelcomeEmail(baseInput)
    expect(mockSendCloudflareEmail).not.toHaveBeenCalled()
  })

  it('uses English subject + greeting when locale is en', async () => {
    await sendPromoCodeWelcomeEmail(baseInput)
    const call = mockSendCloudflareEmail.mock.calls[0][0]
    expect(call.subject).toBe('Code LAUNCH50 activated — Sophia AI Factory')
    expect(call.html).toContain('Hello Promo User,')
    expect(call.html).toContain('Promo code <strong>LAUNCH50</strong>')
    expect(call.html).toContain('Access Sophia Now')
  })

  it('uses Vietnamese subject + greeting when locale starts with vi', async () => {
    await sendPromoCodeWelcomeEmail({ ...baseInput, locale: 'vi-VN' })
    const call = mockSendCloudflareEmail.mock.calls[0][0]
    expect(call.subject).toBe('Mã LAUNCH50 đã kích hoạt — Sophia AI Factory')
    expect(call.html).toContain('Xin chào Promo User,')
    expect(call.html).toContain('Mã khuyến mãi <strong>LAUNCH50</strong>')
    expect(call.html).toContain('Truy Cập Sophia Ngay')
  })

  it('embeds discountDescription verbatim in HTML', async () => {
    await sendPromoCodeWelcomeEmail(baseInput)
    expect(mockSendCloudflareEmail.mock.calls[0][0].html).toContain('50% off first month')
  })

  it('embeds magicLinkUrl as CTA href', async () => {
    await sendPromoCodeWelcomeEmail(baseInput)
    expect(mockSendCloudflareEmail.mock.calls[0][0].html).toContain('href="https://magic.example/promo"')
  })

  it('includes trial note when trialDaysGranted > 0 (en)', async () => {
    await sendPromoCodeWelcomeEmail({ ...baseInput, trialDaysGranted: 14 })
    expect(mockSendCloudflareEmail.mock.calls[0][0].html).toContain('<strong>14-day free trial</strong>')
  })

  it('includes Vietnamese trial note when locale is vi + trialDaysGranted > 0', async () => {
    await sendPromoCodeWelcomeEmail({ ...baseInput, locale: 'vi', trialDaysGranted: 7 })
    expect(mockSendCloudflareEmail.mock.calls[0][0].html).toContain('<strong>7 ngày</strong>')
  })

  it('omits trial note when trialDaysGranted is 0 or undefined', async () => {
    await sendPromoCodeWelcomeEmail(baseInput)
    expect(mockSendCloudflareEmail.mock.calls[0][0].html).not.toMatch(/free trial|dùng thử/)

    mockSendCloudflareEmail.mockClear()
    await sendPromoCodeWelcomeEmail({ ...baseInput, trialDaysGranted: 0 })
    expect(mockSendCloudflareEmail.mock.calls[0][0].html).not.toMatch(/free trial|dùng thử/)
  })

  it('embeds support email link', async () => {
    await sendPromoCodeWelcomeEmail(baseInput)
    expect(mockSendCloudflareEmail.mock.calls[0][0].html).toContain('mailto:support@mekongmind.com')
  })

  it('swallows send errors (warn-level, no throw)', async () => {
    mockSendCloudflareEmail.mockRejectedValueOnce(new Error('forbidden'))
    await expect(sendPromoCodeWelcomeEmail(baseInput)).resolves.toBeUndefined()
    expect(logger.warn).toHaveBeenCalledWith(
      expect.stringContaining('Promo welcome send failed'),
      expect.objectContaining({ error: 'forbidden' }),
    )
  })
})
