import { OPTION_A_PILOT_COPY } from '@/seed/config/tiers/option-a-pilot-contract';

/**
 * Receipt email template — renders bilingual HTML + plain text.
 * Vietnamese law requires VAT 10% notice on digital services.
 * @module billing/email/receipt-email-template
 */

export interface ReceiptInput {
  email: string
  userName?: string
  tier: string
  period: 'monthly' | 'yearly' | 'lifetime' | 'pilot_14d'
  amountUsd: number
  amountVnd?: number
  paymentId: string
  paymentMethod: 'nowpayments' | 'payos' | 'manual_bank'
  orderId: string
  activationStatus?: 'ACTIVE_14D'
  locale?: string
}

const TIER_NAMES: Record<string, { en: string; vi: string }> = {
  BASIC: { en: 'Starter', vi: 'Starter' },
  PREMIUM: { en: 'Growth', vi: 'Growth' },
  ENTERPRISE: { en: 'Premium', vi: 'Premium' },
  MASTER: { en: 'Master', vi: 'Master' },
}

const PERIOD_LABELS: Record<string, { en: string; vi: string }> = {
  monthly: { en: 'Monthly', vi: 'Hàng tháng' },
  yearly: { en: 'Yearly', vi: 'Hàng năm' },
  lifetime: { en: 'Lifetime', vi: 'Trọn đời' },
  pilot_14d: { en: '14-Day Paid Pilot', vi: 'Gói Thử nghiệm 14 Ngày' },
}

export interface ReceiptOutput {
  subject: string
  html: string
  text: string
}

function validatePilotReceipt(input: ReceiptInput): boolean {
  const isPilot = input.period === 'pilot_14d'
  if (!isPilot) return false
  if (input.activationStatus !== 'ACTIVE_14D') {
    throw new Error('Pilot receipt requires ACTIVE_14D activation')
  }
  const requiresVnd = input.paymentMethod === 'manual_bank' || input.paymentMethod === 'payos'
  if (requiresVnd && (!Number.isSafeInteger(input.amountVnd) || (input.amountVnd ?? 0) <= 0)) {
    throw new Error('Pilot receipt requires actual settled VND amount')
  }
  return true
}

function formatReceiptAmount(input: ReceiptInput, isPilot: boolean, isVi: boolean): string {
  const resolvedVnd = typeof input.amountVnd === 'number' && input.amountVnd > 0 ? input.amountVnd : null
  if (!resolvedVnd) return `$${input.amountUsd.toFixed(2)} USD`
  const vndFormatted = resolvedVnd.toLocaleString(isVi ? 'vi-VN' : 'en-US')
  return isPilot ? `${vndFormatted} VND` : `${vndFormatted} VND ($${input.amountUsd.toFixed(2)} USD)`
}

function resolvePayMethodLabel(method: ReceiptInput['paymentMethod'], isVi: boolean): string {
  if (method === 'payos') return 'PayOS VND'
  if (method === 'manual_bank') {
    return isVi ? 'Chuyển khoản ngân hàng thủ công (VND)' : 'Manual Bank Transfer (VND)'
  }
  return 'NOWPayments (USDT/Crypto)'
}

const RECEIPT_COPY = {
  vi: {
    lang: 'vi',
    heading: 'Hóa đơn thanh toán',
    thanks: 'Cảm ơn bạn đã sử dụng Sophia AI Factory!',
    orderId: 'Mã đơn hàng',
    paymentId: 'Mã thanh toán',
    plan: 'Gói dịch vụ',
    period: 'Chu kỳ',
    method: 'Phương thức',
    date: 'Ngày',
    total: 'Tổng cộng',
    needHelp: 'Cần hỗ trợ?',
    support: 'Hỗ trợ',
    vatHtml: `<p style="font-size:12px;color:#888;">Lưu ý: Dịch vụ số tại Việt Nam chịu thuế VAT 10% theo quy định pháp luật. Giá trên đã bao gồm VAT. Hóa đơn này là xác nhận thanh toán, không phải hóa đơn VAT chính thức.</p>`,
    vatText: 'Lưu ý thuế VAT: Dịch vụ số 10% VAT (đã bao gồm trong giá). Không phải hóa đơn VAT chính thức.',
    subject: (tierName: string) => `Hóa đơn — Sophia AI Factory — Gói ${tierName}`,
  },
  en: {
    lang: 'en',
    heading: 'Payment Receipt',
    thanks: 'Thank you for choosing Sophia AI Factory!',
    orderId: 'Order ID',
    paymentId: 'Payment ID',
    plan: 'Plan',
    period: 'Billing period',
    method: 'Payment method',
    date: 'Date',
    total: 'Total',
    needHelp: 'Need help?',
    support: 'Support',
    vatHtml: `<p style="font-size:12px;color:#888;">VAT Notice: Digital services in Vietnam are subject to 10% VAT per Vietnamese law. The amount above is inclusive of VAT. This receipt is a payment confirmation, not an official VAT invoice.</p>`,
    vatText: 'VAT Notice: Digital services 10% VAT included. This is not an official VAT invoice.',
    subject: (tierName: string) => `Receipt — Sophia AI Factory — ${tierName} Plan`,
  },
} as const

export function renderReceipt(input: ReceiptInput): ReceiptOutput {
  const localeKey = input.locale === 'vi' ? 'vi' : 'en'
  const isVi = localeKey === 'vi'
  const copy = RECEIPT_COPY[localeKey]
  const tierName = TIER_NAMES[input.tier]?.[localeKey] ?? input.tier
  const periodLabel = PERIOD_LABELS[input.period]?.[localeKey] ?? input.period
  const paymentIdShort = input.paymentId.slice(0, 8)
  const isPilot = validatePilotReceipt(input)
  const amountFormatted = formatReceiptAmount(input, isPilot, isVi)
  const date = new Date().toLocaleDateString(isVi ? 'vi-VN' : 'en-US', { dateStyle: 'long' })
  const payMethodLabel = resolvePayMethodLabel(input.paymentMethod, isVi)
  const pilotCopy = OPTION_A_PILOT_COPY[localeKey]
  const pilotScopeNotice = isPilot ? `<p>${pilotCopy.scope}</p><p>${pilotCopy.refund}</p>` : ''
  const subject = copy.subject(tierName)

  const html = `<!DOCTYPE html>
<html lang="${copy.lang}">
<head><meta charset="utf-8"><title>${subject}</title></head>
<body style="font-family:Arial,sans-serif;background:#0a0a0a;color:#e0e0e0;padding:40px 20px;margin:0;">
  <div style="max-width:560px;margin:0 auto;background:#111;border:1px solid #333;border-radius:12px;padding:32px;">
    <h1 style="color:#7c3aed;margin-top:0;">${copy.heading}</h1>
    <p style="color:#aaa;">${copy.thanks}</p>

    <table style="width:100%;border-collapse:collapse;margin:24px 0;">
      <tr style="border-bottom:1px solid #333;">
        <td style="padding:10px 0;color:#888;">${copy.orderId}</td>
        <td style="padding:10px 0;text-align:right;font-family:monospace;">${input.orderId.slice(-16)}</td>
      </tr>
      <tr style="border-bottom:1px solid #333;">
        <td style="padding:10px 0;color:#888;">${copy.paymentId}</td>
        <td style="padding:10px 0;text-align:right;font-family:monospace;">${paymentIdShort}***</td>
      </tr>
      <tr style="border-bottom:1px solid #333;">
        <td style="padding:10px 0;color:#888;">${copy.plan}</td>
        <td style="padding:10px 0;text-align:right;font-weight:bold;color:#7c3aed;">${tierName}</td>
      </tr>
      <tr style="border-bottom:1px solid #333;">
        <td style="padding:10px 0;color:#888;">${copy.period}</td>
        <td style="padding:10px 0;text-align:right;">${periodLabel}</td>
      </tr>
      <tr style="border-bottom:1px solid #333;">
        <td style="padding:10px 0;color:#888;">${copy.method}</td>
        <td style="padding:10px 0;text-align:right;">${payMethodLabel}</td>
      </tr>
      <tr style="border-bottom:1px solid #333;">
        <td style="padding:10px 0;color:#888;">${copy.date}</td>
        <td style="padding:10px 0;text-align:right;">${date}</td>
      </tr>
      <tr>
        <td style="padding:10px 0;font-weight:bold;">${copy.total}</td>
        <td style="padding:10px 0;text-align:right;font-weight:bold;color:#10b981;">${amountFormatted}</td>
      </tr>
    </table>

    ${pilotScopeNotice}
    ${copy.vatHtml}

    <hr style="border:none;border-top:1px solid #333;margin:24px 0;">
    <p style="font-size:13px;color:#666;">
      ${copy.needHelp}
      <a href="mailto:support@mekongmind.com" style="color:#7c3aed;">support@mekongmind.com</a>
    </p>
    <p style="font-size:12px;color:#444;">Sophia AI Factory — AgencyOS</p>
  </div>
</body>
</html>`

  const text = [
    subject,
    '',
    copy.thanks,
    '',
    `${copy.orderId}: ${input.orderId.slice(-16)}`,
    `${copy.paymentId}: ${paymentIdShort}***`,
    `${copy.plan}: ${tierName}`,
    `${copy.period}: ${periodLabel}`,
    `${copy.method}: ${payMethodLabel}`,
    `${copy.date}: ${date}`,
    `${copy.total}: ${amountFormatted}`,
    '',
    isPilot ? `${pilotCopy.scope} ${pilotCopy.refund}` : '',
    copy.vatText,
    '',
    `${copy.support}: support@mekongmind.com`,
    'Sophia AI Factory — AgencyOS',
  ].join('\n')

  return { subject, html, text }
}
