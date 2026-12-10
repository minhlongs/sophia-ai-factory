/**
 * Win-back email — Day 60 after subscription cancelled.
 * Sent once. If user does not respond, the optional Day-90 reactivation
 * (separate template, not yet implemented) is the final touch.
 *
 * @module lib/email/templates/win-back
 */

import { htmlWrapper, ctaButton, htmlToText, BASE_URL } from './shared-layout';

export interface WinBackData {
  ownerFullName: string;
  locale: string;
  /** ISO date when subscription was cancelled (used in copy "since {date}") */
  cancelledAt: string;
  /** Optional discount code to entice return — e.g. 'COMEBACK30'. */
  discountCode?: string;
  /** Discount percent for copy display, e.g. 30 = 30% off first month. */
  discountPercent?: number;
}

export interface RenderedEmail {
  html: string;
  text: string;
  subject: string;
}

const WIN_BACK_COPY = {
  vi: {
    localeSegment: 'vi',
    defaultSubject: 'Chúng tôi nhớ bạn — Sophia có gì mới',
    discountSubject: (pct: number) => `Quay lại Sophia với ${pct}% off — chỉ tháng đầu`,
    greeting: (name: string) => `Xin chào ${name},`,
    intro:
      'Đã 60 ngày từ khi bạn rời Sophia AI Factory. Chúng tôi không gửi email lung tung — chỉ ping một lần để cập nhật những gì mới và xem bạn có muốn quay lại không.',
    updatesTitle: 'Cập nhật từ khi bạn rời:',
    updates: [
      'Affiliate engine — kiếm 30% recurring khi giới thiệu creator',
      'Multi-channel publishing — TikTok, YouTube, Telegram',
      'Voice library mở rộng — 10+ giọng đọc preset',
      'Thanh toán fiat qua Stripe Connect (USDT vẫn instant)',
    ],
    discountHeading: 'Mã giảm giá đặc biệt:',
    discountDetail: (pct: number) => `${pct}% off tháng đầu — áp dụng tại checkout`,
    ctaLabel: 'Xem Lại Pricing',
    noThanks: 'Không quan tâm? Bạn có thể bỏ qua email này — chúng tôi không spam thêm.',
    cancelledMeta: (date: string) => `Tài khoản hủy: ${date}.`,
  },
  en: {
    localeSegment: 'en',
    defaultSubject: "We miss you — what's new at Sophia",
    discountSubject: (pct: number) => `Come back to Sophia — ${pct}% off your first month`,
    greeting: (name: string) => `Hello ${name},`,
    intro:
      "It's been 60 days since you left Sophia AI Factory. We don't spam — this is a single ping to share what's new and see if you'd like to come back.",
    updatesTitle: 'Since you left:',
    updates: [
      'Affiliate engine — earn 30% recurring on creator referrals',
      'Multi-channel publishing — TikTok, YouTube, Telegram',
      'Expanded voice library — 10+ voice presets',
      'Fiat payouts via Stripe Connect (USDT still instant)',
    ],
    discountHeading: 'Your special code:',
    discountDetail: (pct: number) => `${pct}% off your first month — apply at checkout`,
    ctaLabel: 'See Pricing',
    noThanks: "Not interested? Feel free to ignore — we won't keep emailing you.",
    cancelledMeta: (date: string) => `Subscription cancelled on ${date}.`,
  },
} as const;

function buildDiscountBlock(
  copy: (typeof WIN_BACK_COPY)['vi'] | (typeof WIN_BACK_COPY)['en'],
  discountCode: string,
  discountPercent: number,
): string {
  return `
    <div style="background:rgba(124,58,237,0.10);border:1px solid rgba(124,58,237,0.25);border-radius:8px;padding:20px;margin:0 0 16px;text-align:center">
      <p style="margin:0 0 6px;font-size:13px;color:#a1a1aa">${copy.discountHeading}</p>
      <p style="margin:0;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:22px;font-weight:700;letter-spacing:0.08em;color:#c084fc">${discountCode}</p>
      <p style="margin:8px 0 0;font-size:13px;color:#d4d4d8">${copy.discountDetail(discountPercent)}</p>
    </div>`;
}

export function renderWinBack(data: WinBackData): RenderedEmail {
  const copy = data.locale.startsWith('vi') ? WIN_BACK_COPY.vi : WIN_BACK_COPY.en;
  const pricingUrl = `${BASE_URL}/${copy.localeSegment}/pricing?utm_source=email&utm_campaign=winback&utm_medium=lifecycle`;
  const hasDiscount = Boolean(data.discountCode && data.discountPercent);

  const subject = hasDiscount
    ? copy.discountSubject(data.discountPercent as number)
    : copy.defaultSubject;

  const discountBlock = hasDiscount
    ? buildDiscountBlock(copy, data.discountCode as string, data.discountPercent as number)
    : '';

  const content = `
    <p style="margin:0 0 16px">${copy.greeting(data.ownerFullName)}</p>
    <p style="margin:0 0 24px;line-height:1.6">${copy.intro}</p>
    <p style="font-size:13px;color:#a1a1aa;margin:0 0 8px"><strong>${copy.updatesTitle}</strong></p>
    <ul style="color:#d4d4d8;font-size:13px;padding-left:20px;margin:0 0 20px;line-height:2">
      ${copy.updates.map((s) => `<li>${s}</li>`).join('')}
    </ul>
    ${discountBlock}
    ${ctaButton(copy.ctaLabel, pricingUrl, 'linear-gradient(135deg,#7c3aed,#06b6d4)')}
    <hr style="border:none;border-top:1px solid rgba(255,255,255,0.1);margin:24px 0">
    <p style="color:#71717a;font-size:12px;margin:0 0 4px">${copy.cancelledMeta(data.cancelledAt)}</p>
    <p style="color:#71717a;font-size:12px;margin:0">${copy.noThanks}</p>`;

  const html = htmlWrapper(content, 'rgba(124,58,237,0.10)');
  return { html, text: htmlToText(html), subject };
}
