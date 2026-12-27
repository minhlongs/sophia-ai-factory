import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { Link } from '@/navigation';
import { getDefaultPublicOrigin } from '@/seed/domain';
import { UNIFIED_TIERS } from '@/seed/config/tiers/unified-limits';

export const dynamic = 'force-dynamic';

const SUPPORT_EMAIL = 'support@mekongmind.com';
const TELEGRAM_BOT_URL = 'https://t.me/Sophia_Bbot';

interface ContactPageProps {
  params: Promise<{ locale: string }>;
  searchParams?: Promise<{
    intent?: string | string[];
    tier?: string | string[];
    ref?: string | string[];
  }>;
}

function firstQueryValue(value?: string | string[]): string {
  if (Array.isArray(value)) return (value[0] ?? '').trim();
  return typeof value === 'string' ? value.trim() : '';
}

function sanitizePartnerRef(raw: string): string | null {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
  return cleaned.length > 0 ? cleaned : null;
}

async function resolveReferralCookie(): Promise<string | null> {
  try {
    const store = await cookies();
    const raw =
      store.get('sophia_ref')?.value ??
      store.get('affiliate_ref')?.value ??
      store.get('ref')?.value ??
      '';
    return sanitizePartnerRef(raw);
  } catch {
    return null;
  }
}

interface TierInvoiceSummary {
  readonly code: 'BASIC' | 'PREMIUM' | 'ENTERPRISE' | 'MASTER';
  readonly labelVi: string;
  readonly labelEn: string;
}

function resolveRequestedTier(rawTier: string): TierInvoiceSummary {
  const upper = rawTier.toUpperCase();
  if (upper === 'BASIC' || upper === 'STARTER') {
    return {
      code: 'BASIC',
      labelVi: `Starter — $${UNIFIED_TIERS.BASIC.yearlyPrice.toLocaleString('en-US')}/năm USD ($${UNIFIED_TIERS.BASIC.price}/tháng)`,
      labelEn: `Starter — $${UNIFIED_TIERS.BASIC.yearlyPrice.toLocaleString('en-US')}/yr USD ($${UNIFIED_TIERS.BASIC.price}/mo)`,
    };
  }
  if (upper === 'PREMIUM' || upper === 'GROWTH') {
    return {
      code: 'PREMIUM',
      labelVi: `Growth — $${UNIFIED_TIERS.PREMIUM.yearlyPrice.toLocaleString('en-US')}/năm USD ($${UNIFIED_TIERS.PREMIUM.price}/tháng)`,
      labelEn: `Growth — $${UNIFIED_TIERS.PREMIUM.yearlyPrice.toLocaleString('en-US')}/yr USD ($${UNIFIED_TIERS.PREMIUM.price}/mo)`,
    };
  }
  if (upper === 'ENTERPRISE') {
    return {
      code: 'ENTERPRISE',
      labelVi: `Premium — $${UNIFIED_TIERS.ENTERPRISE.yearlyPrice.toLocaleString('en-US')}/năm USD ($${UNIFIED_TIERS.ENTERPRISE.price}/tháng)`,
      labelEn: `Premium — $${UNIFIED_TIERS.ENTERPRISE.yearlyPrice.toLocaleString('en-US')}/yr USD ($${UNIFIED_TIERS.ENTERPRISE.price}/mo)`,
    };
  }
  return {
    code: 'MASTER',
    labelVi: `VIP MASTER — $${UNIFIED_TIERS.MASTER.price.toLocaleString('en-US')} USD Thanh Toán Một Lần (Trọn Đời)`,
    labelEn: `VIP MASTER — $${UNIFIED_TIERS.MASTER.price.toLocaleString('en-US')} USD One-Time (Lifetime)`,
  };
}

export async function generateMetadata({
  params,
}: ContactPageProps): Promise<Metadata> {
  const { locale } = await params;
  const isVi = locale !== 'en';
  const contactLocale = isVi ? 'vi' : 'en';
  const origin = getDefaultPublicOrigin();
  const canonical = `${origin}/${contactLocale}/contact`;
  const title = isVi
    ? 'Liên Hệ & Hỗ Trợ — Sophia AI Factory'
    : 'Contact & Support — Sophia AI Factory';
  const description = isVi
    ? 'Liên hệ đội ngũ hỗ trợ Sophia AI Factory qua email support@mekongmind.com hoặc Telegram @Sophia_Bbot.'
    : 'Reach the Sophia AI Factory support team via support@mekongmind.com or Telegram @Sophia_Bbot.';

  return {
    title,
    description,
    alternates: {
      canonical,
      languages: {
        vi: `${origin}/vi/contact`,
        en: `${origin}/en/contact`,
        'x-default': `${origin}/vi/contact`,
      },
    },
    openGraph: {
      title,
      description,
      url: canonical,
      type: 'website',
      locale: isVi ? 'vi_VN' : 'en_US',
      siteName: 'Sophia AI Factory',
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
    },
  };
}

function B2bInvoiceRequestPanel({
  isVi,
  requestedTier,
  partnerRef,
  orderBriefText,
  invoiceMailtoHref,
}: {
  readonly isVi: boolean;
  readonly requestedTier: { readonly labelVi: string; readonly labelEn: string };
  readonly partnerRef: string | null;
  readonly orderBriefText: string;
  readonly invoiceMailtoHref: string;
}) {
  return (
    <section
      aria-label={
        isVi
          ? 'Yêu cầu Hóa đơn Bản quyền Phần mềm B2B Pure USD'
          : 'B2B Commercial USD Software License Invoice Request'
      }
      data-testid="b2b-usd-invoice-panel"
      className="rounded-card bg-surface-container border border-primary/35 p-6 sm:p-8 space-y-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <span className="font-mono text-xs uppercase tracking-wider text-primary">
            {isVi ? 'HÓA ĐƠN XUẤT KHẨU PHẦN MỀM B2B · PURE USD' : 'B2B COMMERCIAL SOFTWARE LICENSE · PURE USD'}
          </span>
          <h2 className="font-headline text-xl sm:text-2xl font-bold text-on-surface">
            {isVi
              ? 'Yêu Cầu Hóa Đơn Bản Quyền USD & Bàn Giao Turnkey'
              : 'Request B2B USD Software License & Turnkey Invoice'}
          </h2>
        </div>
        {partnerRef ? (
          <span
            data-testid="partner-referral-badge"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-pill bg-primary/15 border border-primary/40 font-mono text-xs font-semibold text-primary"
          >
            {isVi ? `Đối tác giới thiệu: ${partnerRef}` : `Referred by Partner: ${partnerRef}`}
          </span>
        ) : null}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
        <div className="rounded-xl border border-outline-variant/30 bg-surface-container-low p-4 space-y-1.5">
          <p className="font-mono text-xs uppercase tracking-wider text-on-surface-variant">
            {isVi ? 'Gói Đang Chọn' : 'Selected License Tier'}
          </p>
          <p className="font-headline font-semibold text-on-surface tabular-nums">
            {isVi ? requestedTier.labelVi : requestedTier.labelEn}
          </p>
          <p className="text-xs text-on-surface-variant tabular-nums">
            {isVi
              ? 'Gói Năm B2B: Starter $1,990/yr · Growth $3,990/yr · Premium $7,990/yr · VIP MASTER $4,999 một lần'
              : 'Annual B2B Plans: Starter $1,990/yr · Growth $3,990/yr · Premium $7,990/yr · VIP MASTER $4,999 one-time'}
          </p>
        </div>

        <div className="rounded-xl border border-outline-variant/30 bg-surface-container-low p-4 space-y-1.5">
          <p className="font-mono text-xs uppercase tracking-wider text-on-surface-variant">
            {isVi ? 'Kênh Thanh Toán Pure USD' : 'Pure-USD Settlement Rails'}
          </p>
          <p className="text-on-surface font-medium">
            {isVi
              ? 'US ACH Bank Debit (1%) / Thẻ Doanh Nghiệp qua Payoneer B2B Billing hoặc Chuyển Khoản Quốc Tế SWIFT USD'
              : 'US ACH Bank Debit (1%) / Corporate Card via Payoneer B2B Billing Invoice or International SWIFT USD Wire'}
          </p>
          <p className="text-xs text-on-surface-variant">
            {isVi
              ? 'Kèm Hợp Đồng Bản Quyền Phần Mềm Thương Mại & Chính sách Hoàn Tiền USD 14 ngày (MASTER) / 30 ngày (Gói định kỳ).'
              : 'Includes Commercial Software License Agreement & 14-day (MASTER) / 30-day (Subscription) USD Refund Policy.'}
          </p>
        </div>
      </div>

      <div className="rounded-xl border border-outline-variant/25 bg-surface-container-low p-4">
        <p className="font-mono text-xs text-on-surface-variant mb-2">
          {isVi ? 'Bản Tóm Tắt Đơn B2B (Sao Chép Nhanh):' : 'Copyable B2B Order Brief:'}
        </p>
        <pre className="font-mono text-xs text-on-surface whitespace-pre-wrap break-words">
          {orderBriefText}
        </pre>
      </div>

      <div className="flex flex-wrap gap-3">
        <a
          data-testid="b2b-invoice-mailto"
          className="min-h-[44px] inline-flex items-center justify-center px-6 rounded-pill bg-primary hover:bg-primary-container text-on-primary text-sm font-semibold transition-colors"
          href={invoiceMailtoHref}
        >
          {isVi ? 'Gửi Yêu Cầu Hóa Đơn USD Qua Email' : 'Email Pre-Filled USD Invoice Request'}
        </a>
      </div>
    </section>
  );
}

function DirectContactChannelsSection({ isVi }: { readonly isVi: boolean }) {
  return (
    <section
      aria-label={isVi ? 'Kênh liên hệ trực tiếp' : 'Direct contact channels'}
      className="grid grid-cols-1 md:grid-cols-2 gap-6"
    >
      <div className="rounded-card bg-surface-container border border-outline-variant/30 p-6 flex flex-col justify-between gap-5">
        <div className="space-y-2">
          <span className="font-mono text-xs uppercase tracking-wider text-tertiary">
            {isVi ? 'Email hỗ trợ' : 'Email Support'}
          </span>
          <h2 className="font-headline text-xl font-bold text-on-surface">
            {isVi ? 'Gửi yêu cầu qua Email' : 'Send an Email Request'}
          </h2>
          <p className="text-sm text-on-surface-variant leading-relaxed">
            {isVi
              ? 'Dành cho hỗ trợ tài khoản, hóa đơn bản quyền phần mềm Pure USD (MoR / Payoneer / SWIFT) và hướng dẫn thiết lập BYOK.'
              : 'For account support, Pure-USD commercial software invoices (MoR / Payoneer / SWIFT), and BYOK onboarding guidance.'}
          </p>
        </div>
        <a
          className="min-h-[44px] inline-flex items-center justify-center px-5 rounded-pill bg-primary hover:bg-primary-container text-on-primary text-sm font-semibold transition-colors"
          href={`mailto:${SUPPORT_EMAIL}`}
        >
          {SUPPORT_EMAIL}
        </a>
      </div>

      <div className="rounded-card bg-surface-container border border-outline-variant/30 p-6 flex flex-col justify-between gap-5">
        <div className="space-y-2">
          <span className="font-mono text-xs uppercase tracking-wider text-primary">
            Telegram Bot
          </span>
          <h2 className="font-headline text-xl font-bold text-on-surface">
            {isVi ? 'Điều khiển qua @Sophia_Bbot' : 'Operate via @Sophia_Bbot'}
          </h2>
          <p className="text-sm text-on-surface-variant leading-relaxed">
            {isVi
              ? 'Khởi chạy chiến dịch, kiểm tra trạng thái và nhận báo cáo trực tiếp trên Telegram.'
              : 'Launch campaigns, check pipeline status, and receive results directly in Telegram.'}
          </p>
        </div>
        <a
          className="min-h-[44px] inline-flex items-center justify-center px-5 rounded-pill bg-surface-container-high hover:bg-surface-container-highest text-on-surface text-sm font-semibold transition-colors"
          href={TELEGRAM_BOT_URL}
          rel="noopener noreferrer"
          target="_blank"
        >
          @Sophia_Bbot
        </a>
      </div>
    </section>
  );
}

export default async function ContactPage({ params, searchParams }: ContactPageProps) {
  const { locale } = await params;
  const resolvedSearch = searchParams ? await searchParams : {};
  const isVi = locale !== 'en';
  const intent = sanitizePartnerRef(firstQueryValue(resolvedSearch.intent)) ?? 'turnkey-zai-key';
  const requestedTier = resolveRequestedTier(firstQueryValue(resolvedSearch.tier));
  const partnerRef =
    sanitizePartnerRef(firstQueryValue(resolvedSearch.ref)) ?? (await resolveReferralCookie());

  const invoiceSubject = encodeURIComponent(
    `[Sophia B2B USD Invoice] ${requestedTier.code}${partnerRef ? ` (Ref: ${partnerRef})` : ''}`,
  );
  const orderBriefText = [
    `Request: B2B Commercial USD Software License & Turnkey Handover`,
    `Intent: ${intent}`,
    `Selected Tier: ${requestedTier.labelEn}`,
    `Preferred USD Rail: Payoneer B2B Billing (US ACH 1% / Corporate Card) or International SWIFT USD Wire`,
    `Partner Attribution (?ref): ${partnerRef ?? 'direct'}`,
  ].join('\n');
  const invoiceMailtoHref = `mailto:${SUPPORT_EMAIL}?subject=${invoiceSubject}&body=${encodeURIComponent(orderBriefText)}`;

  return (
    <div className="min-h-screen flex flex-col bg-surface text-on-surface font-sans antialiased">
      <header className="w-full border-b border-outline-variant/20 bg-surface-container-low/80 backdrop-blur-md">
        <nav
          aria-label={isVi ? 'Điều hướng trang liên hệ' : 'Contact page navigation'}
          className="max-w-4xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4"
        >
          <Link
            className="min-h-[44px] inline-flex items-center gap-2 text-sm font-semibold text-on-surface hover:text-primary transition-colors"
            href="/"
          >
            <span aria-hidden="true">←</span>
            <span>{isVi ? 'Trang chủ Sophia AI' : 'Back to Home'}</span>
          </Link>
          <Link
            className="min-h-[44px] inline-flex items-center px-4 rounded-pill bg-surface-container hover:bg-surface-container-high text-sm font-medium text-on-surface transition-colors"
            href="/pricing"
          >
            {isVi ? 'Xem bảng giá' : 'Pricing'}
          </Link>
        </nav>
      </header>

      <main className="flex-1 w-full max-w-4xl mx-auto px-4 sm:px-6 py-12 sm:py-16 space-y-10" id="main-content">
        <div className="space-y-4">
          <span className="inline-flex items-center px-3 py-1 rounded-pill bg-surface-container-high font-mono text-xs uppercase tracking-wider text-primary">
            {isVi ? 'Hỗ trợ khách hàng & Bàn giao B2B USD' : 'Customer Support & B2B USD Licensing'}
          </span>
          <h1
            className={`font-headline text-3xl sm:text-4xl font-bold tracking-tight text-on-surface ${isVi ? 'leading-[1.4]' : 'leading-tight'}`}
          >
            {isVi ? 'Liên Hệ Sophia AI Factory' : 'Contact Sophia AI Factory'}
          </h1>
          <p className="text-base text-on-surface-variant leading-relaxed max-w-2xl">
            {isVi
              ? 'Cần hỗ trợ cài đặt khóa BYOK, vận hành chiến dịch video 4K hoặc xuất hóa đơn bản quyền phần mềm B2B Pure USD? Kết nối trực tiếp với đội ngũ hỗ trợ qua email hoặc Telegram.'
              : 'Need help with BYOK key setup, 4K product video pipelines, or Pure-USD B2B software license invoices? Reach our team directly via email or Telegram.'}
          </p>
        </div>

        <B2bInvoiceRequestPanel
          isVi={isVi}
          requestedTier={requestedTier}
          partnerRef={partnerRef}
          orderBriefText={orderBriefText}
          invoiceMailtoHref={invoiceMailtoHref}
        />

        <DirectContactChannelsSection isVi={isVi} />
      </main>
    </div>
  );
}
