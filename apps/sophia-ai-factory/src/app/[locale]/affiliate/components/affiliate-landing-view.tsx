// i18n-namespace: affiliateProgram
import type React from 'react';
import Link from 'next/link';
import { ArrowRight, Coins, Wallet, Cookie, Clapperboard } from 'lucide-react';
import { CopyReferralLink } from '@/app/components/affiliate/copy-referral-link';
import { StatCard, StepCard } from './affiliate-cards';
import {
  EARNINGS_ROWS,
  AffiliateEarningsSection,
  AffiliateFooterSections,
} from './affiliate-landing-sections';

export { EARNINGS_ROWS };

interface AffiliateViewProps {
  locale?: string;
  signupUrl: string;
  t: (key: string) => string;
  beforeFooterSlot?: React.ReactNode;
}

export function AffiliateLandingView({
  locale = 'en',
  signupUrl,
  t,
  beforeFooterSlot,
}: AffiliateViewProps) {
  const resolvedLocale = locale === 'vi' ? 'vi' : 'en';
  const isVi = resolvedLocale === 'vi';

  return (
    <main className="md3-pane-container overflow-x-clip px-4 sm:px-6 py-12 space-y-16 bg-surface text-on-surface font-sans">
      {/* Hero */}
      <section className="text-center space-y-6">
        <span className="inline-flex items-center gap-2 px-3.5 py-1 rounded-pill bg-surface-container-high border border-outline-variant/30 font-mono text-xs uppercase tracking-wider text-primary">
          {isVi ? 'PURE FIAT USD · COOKIE 90 NGÀY · DEAL #0' : 'PURE FIAT USD · 90-DAY COOKIE · DEAL #0'}
        </span>
        <h1 className="font-headline text-4xl md:text-5xl font-bold leading-tight bg-gradient-to-r from-primary via-indigo-400 to-tertiary bg-clip-text text-transparent">
          {t('hero.title')}
        </h1>
        <p className="text-lg text-on-surface-variant max-w-2xl mx-auto leading-relaxed">
          {t('hero.subtitle')}
        </p>
        <div className="flex flex-col sm:flex-row gap-3 justify-center pt-2">
          <Link
            href={signupUrl}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 bg-primary hover:bg-primary-container text-on-primary px-8 py-3 rounded-pill font-semibold shadow-sm transition-colors"
          >
            {t('hero.ctaPrimary')}
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
          <Link
            href="#how-it-works"
            className="inline-flex min-h-[44px] items-center justify-center px-8 py-3 rounded-pill font-medium border border-outline-variant/40 bg-surface-container hover:bg-surface-container-high text-on-surface transition-colors"
          >
            {t('hero.ctaSecondary')}
          </Link>
        </div>
      </section>

      {/* Stats */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard
          icon={<Coins className="w-6 h-6" aria-hidden="true" />}
          value={t('stats.commission')}
          label={t('stats.commissionLabel')}
        />
        <StatCard
          icon={<Wallet className="w-6 h-6" aria-hidden="true" />}
          value={t('stats.payout')}
          label={t('stats.payoutLabel')}
        />
        <StatCard
          icon={<Cookie className="w-6 h-6" aria-hidden="true" />}
          value={t('stats.cookie')}
          label={t('stats.cookieLabel')}
        />
      </section>

      {/* Earnings table */}
      <AffiliateEarningsSection t={t} />

      {/* 1-Click Produce 4K Pack to Promote Sophia */}
      <section className="rounded-card border border-primary/30 bg-surface-container p-6 sm:p-8 max-w-3xl mx-auto space-y-4">
        <div className="flex items-center gap-2 text-primary font-mono text-xs uppercase tracking-wider">
          <Clapperboard className="w-4 h-4" aria-hidden="true" />
          <span>
            {isVi
              ? '1-Click Dựng Bộ Video 4K Quảng Bá Sophia'
              : '1-Click Produce 4K Pack to Promote Sophia'}
          </span>
        </div>
        <h2 className="font-headline text-xl sm:text-2xl font-bold text-on-surface">
          {isVi
            ? 'Xuất trọn bộ 1 Video Dài 4K + 3 Shorts 4K cho aff.mekongmind.com (~$2.17 BYOK)'
            : 'Ship a 4K 1-Long + 3-Short Studio Pack for aff.mekongmind.com (~$2.17 BYOK)'}
        </h2>
        <div className="rounded-xl border border-outline-variant/30 bg-surface-container-low p-4 font-mono text-xs sm:text-sm text-on-surface overflow-x-auto">
          <code>/zai-atoz aff.mekongmind.com</code>
        </div>
        <div className="flex flex-wrap gap-3 pt-1">
          <Link
            href={`/${resolvedLocale}/video-studio`}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-pill bg-primary hover:bg-primary-container text-on-primary px-6 py-2.5 text-sm font-semibold transition-colors"
          >
            {isVi ? 'Mở 4-Tab Video Studio' : 'Open 4-Tab Video Studio'}
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
          <Link
            href={`/${resolvedLocale}/contact?intent=turnkey-zai-key&tier=MASTER`}
            className="inline-flex min-h-[44px] items-center justify-center rounded-pill border border-outline-variant/40 bg-surface-container-high hover:bg-surface-container-highest px-6 py-2.5 text-sm font-medium text-on-surface transition-colors"
          >
            {isVi ? 'Hóa Đơn B2B USD & Hỗ Trợ Đối Tác' : 'B2B USD License & Partner Desk'}
          </Link>
        </div>
      </section>

      {/* How it works — 3-step onboarding */}
      <section id="how-it-works" className="space-y-8">
        <h2 className="font-headline text-2xl md:text-3xl font-bold text-center text-on-surface">
          {t('onboarding.title')}
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <StepCard
            step={1}
            title={t('onboarding.step1_title')}
            description={t('onboarding.step1_desc')}
          />
          <StepCard
            step={2}
            title={t('onboarding.step2_title')}
            description={t('onboarding.step2_desc')}
          />
          <StepCard
            step={3}
            title={t('onboarding.step3_title')}
            description={t('onboarding.step3_desc')}
          />
        </div>
      </section>

      {/* Copy Referral Link — client component */}
      <section className="space-y-4 text-center">
        <h2 className="font-headline text-2xl font-bold text-on-surface">{t('copyLink.title')}</h2>
        <CopyReferralLink />
      </section>

      {beforeFooterSlot}
      <AffiliateFooterSections signupUrl={signupUrl} t={t} />
    </main>
  );
}
