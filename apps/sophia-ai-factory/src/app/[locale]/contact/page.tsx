import type { Metadata } from 'next';
import { Link } from '@/navigation';
import { getDefaultPublicOrigin } from '@/seed/domain';

export const dynamic = 'force-dynamic';

const SUPPORT_EMAIL = 'support@mekongmind.com';
const TELEGRAM_BOT_URL = 'https://t.me/Sophia_Bbot';

interface ContactPageProps {
  params: Promise<{ locale: string }>;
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

export default async function ContactPage({ params }: ContactPageProps) {
  const { locale } = await params;
  const isVi = locale !== 'en';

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

      <main className="flex-1 w-full max-w-4xl mx-auto px-4 sm:px-6 py-12 sm:py-16" id="main-content">
        <div className="space-y-4 mb-10">
          <span className="inline-flex items-center px-3 py-1 rounded-pill bg-surface-container-high font-mono text-xs uppercase tracking-wider text-primary">
            {isVi ? 'Hỗ trợ khách hàng' : 'Customer Support'}
          </span>
          <h1
            className={`font-headline text-3xl sm:text-4xl font-bold tracking-tight text-on-surface ${isVi ? 'leading-[1.4]' : 'leading-tight'}`}
          >
            {isVi ? 'Liên Hệ Sophia AI Factory' : 'Contact Sophia AI Factory'}
          </h1>
          <p className="text-base text-on-surface-variant leading-relaxed max-w-2xl">
            {isVi
              ? 'Cần hỗ trợ cài đặt khóa BYOK, vận hành chiến dịch video affiliate hoặc kích hoạt gói dịch vụ? Kết nối trực tiếp với đội ngũ hỗ trợ qua email hoặc Telegram.'
              : 'Need help with BYOK key setup, affiliate video campaigns, or plan activation? Reach our support team directly via email or Telegram.'}
          </p>
        </div>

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
                  ? 'Dành cho hỗ trợ tài khoản, hóa đơn NOWPayments / PayOS và hướng dẫn thiết lập.'
                  : 'For account support, NOWPayments / PayOS billing inquiries, and onboarding guidance.'}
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
      </main>
    </div>
  );
}
