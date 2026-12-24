'use client';

import { Link } from '@/navigation';
import { PaidPilotBanner } from '@/components/stitch/screens/pricing/view/paid-pilot-banner';
import type { M08BillingPeriod, M08Content, M08GoldenViewProps, M08Locale } from './m08-contract';

function M08DeskLightHeader({
  content,
  isVi,
  onSwitchLocale,
  onToggleTheme,
}: {
  content: M08Content;
  isVi: boolean;
  onSwitchLocale: (next: M08Locale) => void;
  onToggleTheme: () => void;
}) {
  return (
    <header className="fixed top-0 w-full z-50 bg-surface/90 backdrop-blur-xl shadow-[0_1px_8px_rgba(15,23,42,0.08)]">
      <div className="h-20 max-w-7xl mx-auto px-6 lg:px-12 flex items-center justify-between gap-6">
        <Link className="flex items-center gap-3 shrink-0" href="/">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            alt="Sophia AI Factory Logo"
            className="h-8 w-auto object-contain"
            src="/stitch/m01/logo-light.png"
          />
          <div className="flex flex-col">
            <span className="font-sans font-bold text-sm tracking-tight text-on-surface uppercase">
              {content.brandTitle}
            </span>
            <span className="font-mono text-[10px] text-on-surface-variant tracking-wider uppercase leading-none">
              {content.brandSubtitle}
            </span>
          </div>
        </Link>

        <nav
          aria-label="Primary"
          className="hidden lg:flex items-center gap-1 bg-surface-container-low p-1.5 rounded-pill border border-outline-variant/30"
        >
          {content.navLinks.map((item) => (
            <Link
              key={item.id}
              aria-current={item.active ? 'page' : undefined}
              className={
                item.active
                  ? 'min-h-[44px] inline-flex items-center px-4 py-2 rounded-pill text-sm font-semibold text-on-surface bg-surface-container-high shadow-sm transition-all'
                  : 'min-h-[44px] inline-flex items-center px-4 py-2 rounded-pill text-sm font-medium text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high transition-all'
              }
              href={item.href}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          <div
            aria-label="Language Selector"
            className="inline-flex items-center bg-surface-container-low p-1 rounded-pill text-xs font-mono font-medium border border-outline-variant/30"
            role="group"
          >
            <button
              aria-pressed={isVi}
              className={
                isVi
                  ? 'min-w-[44px] min-h-[44px] px-2.5 rounded-pill bg-primary text-on-primary'
                  : 'min-w-[44px] min-h-[44px] px-2.5 rounded-pill text-on-surface-variant hover:text-on-surface transition-colors'
              }
              onClick={() => onSwitchLocale('vi')}
              type="button"
            >
              VI
            </button>
            <span className="text-on-surface-variant/40">|</span>
            <button
              aria-pressed={!isVi}
              className={
                !isVi
                  ? 'min-w-[44px] min-h-[44px] px-2.5 rounded-pill bg-primary text-on-primary'
                  : 'min-w-[44px] min-h-[44px] px-2.5 rounded-pill text-on-surface-variant hover:text-on-surface transition-colors'
              }
              onClick={() => onSwitchLocale('en')}
              type="button"
            >
              EN
            </button>
          </div>

          <button
            aria-label={isVi ? 'Đổi giao diện Sáng/Tối' : 'Toggle theme'}
            className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-pill bg-surface-container-low border border-outline-variant/30 text-on-surface-variant hover:text-on-surface transition-colors"
            data-testid="m08-theme-toggle"
            onClick={onToggleTheme}
            type="button"
          >
            <span className="material-symbols-outlined text-[20px]">dark_mode</span>
          </button>

          <Link
            className="min-h-[44px] px-5 rounded-pill bg-primary hover:bg-primary/90 text-on-primary font-sans text-xs lg:text-sm font-semibold tracking-wide transition-all shadow-sm inline-flex items-center justify-center"
            href={content.studioLoginHref}
          >
            {content.ctaSecondary}
          </Link>
        </div>
      </div>
    </header>
  );
}

function M08DeskLightTiersSection({
  content,
  billing,
  selectedTier,
  onSelectTier,
}: {
  content: M08Content;
  billing: M08BillingPeriod;
  selectedTier: string;
  onSelectTier: (tierId: string) => void;
}) {
  return (
    <section className="max-w-7xl mx-auto px-6 lg:px-12 pb-20" id="pricing">
      <div className="mb-10">
        <h2 className="font-sans font-bold text-3xl sm:text-4xl text-on-surface tracking-tight mb-2">
          {content.tiersHeading}
        </h2>
        <p className="text-sm sm:text-base text-on-surface-variant">
          {content.tiersSubheading}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6 items-stretch">
        {content.tiers.map((tier) => {
          const tierValue = tier.id.toLowerCase();
          const displayPrice =
            tier.billingType === 'lifetime'
              ? tier.monthlyPrice
              : billing === 'yearly'
                ? tier.yearlyPrice
                : tier.monthlyPrice;
          const suffix =
            tier.billingType === 'lifetime'
              ? content.oneTimeSuffix
              : billing === 'yearly'
                ? content.perYearSuffix
                : content.perMonthSuffix;

          return (
            <article
              key={tier.id}
              className={
                tier.recommended
                  ? 'rounded-[28px] bg-surface-container-high p-6 flex flex-col border-2 border-primary shadow-md'
                  : 'rounded-[28px] bg-surface-container-low p-6 flex flex-col border border-outline-variant/30 shadow-sm'
              }
            >
              <label className="sr-only">
                <input
                  type="radio"
                  name="tier"
                  value={tierValue}
                  checked={selectedTier === tierValue}
                  onChange={() => onSelectTier(tierValue)}
                  aria-label={tier.name}
                  className="sr-only"
                />
                {tier.name}
              </label>

              <div className="flex items-center justify-between gap-2 mb-3">
                <h3 className="font-sans font-bold text-xl text-on-surface">
                  {tier.name}
                </h3>
                {tier.recommended && (
                  <span className="font-mono text-[10px] uppercase tracking-wider px-2.5 py-1 rounded-pill bg-primary text-on-primary">
                    {content.popularBadge}
                  </span>
                )}
              </div>

              <p className="text-xs text-on-surface-variant leading-relaxed mb-6 min-h-[40px]">
                {tier.tagline}
              </p>

              <div className="pb-5 mb-5 border-b border-outline-variant/30 flex items-baseline gap-1 font-sans lining-nums tabular-nums">
                <span className="text-2xl font-bold text-on-surface-variant">$</span>
                <span className="text-4xl font-bold text-on-surface">
                  {displayPrice.toLocaleString('en-US')}
                </span>
                <span className="text-xs text-on-surface-variant ml-1 font-sans">
                  {suffix}
                </span>
              </div>

              <ul className="space-y-3 mb-8 flex-1">
                {tier.features.map((feat) => (
                  <li
                    key={feat}
                    className="flex items-start gap-2.5 text-sm text-on-surface-variant"
                  >
                    <span className="material-symbols-outlined text-primary text-[18px] shrink-0 mt-0.5">
                      check_circle
                    </span>
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>

              <Link
                className={
                  tier.recommended
                    ? 'min-h-[44px] w-full rounded-pill bg-primary hover:bg-primary/90 text-on-primary font-sans text-sm font-semibold inline-flex items-center justify-center transition-all'
                    : 'min-h-[44px] w-full rounded-pill bg-surface-container-high hover:bg-primary/10 text-on-surface font-sans text-sm font-semibold inline-flex items-center justify-center transition-all'
                }
                href={tier.ctaHref}
              >
                {tier.ctaLabel}
              </Link>
            </article>
          );
        })}
      </div>
    </section>
  );
}

function M08DeskLightMatrixAndFaq({
  content,
  isVi,
  openFaq,
  onToggleFaq,
}: {
  content: M08Content;
  isVi: boolean;
  openFaq: number | null;
  onToggleFaq: (index: number) => void;
}) {
  return (
    <>
      <section className="max-w-7xl mx-auto px-6 lg:px-12 pb-20" id="matrix">
        <div className="mb-8">
          <h2 className="font-sans font-bold text-2xl sm:text-3xl text-on-surface mb-2">
            {content.matrixHeading}
          </h2>
          <p className="text-sm text-on-surface-variant">{content.matrixSubheading}</p>
        </div>

        <div className="rounded-[28px] bg-surface-container-low border border-outline-variant/30 overflow-x-auto shadow-sm">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-outline-variant/30 font-mono text-xs uppercase text-on-surface-variant">
                <th className="py-4 px-6">{isVi ? 'Hạng mục' : 'Capability'}</th>
                <th className="py-4 px-4">Starter</th>
                <th className="py-4 px-4 text-primary">Growth</th>
                <th className="py-4 px-4">Premium</th>
                <th className="py-4 px-4">Master</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant/20 text-sm">
              {content.matrixRows.map((row) => (
                <tr key={row.feature}>
                  <td className="py-4 px-6 font-medium text-on-surface">{row.feature}</td>
                  <td className="py-4 px-4 font-sans lining-nums tabular-nums text-on-surface-variant">
                    {row.starter}
                  </td>
                  <td className="py-4 px-4 font-sans lining-nums tabular-nums text-on-surface font-semibold">
                    {row.growth}
                  </td>
                  <td className="py-4 px-4 font-sans lining-nums tabular-nums text-on-surface-variant">
                    {row.enterprise}
                  </td>
                  <td className="py-4 px-4 font-sans lining-nums tabular-nums text-tertiary font-semibold">
                    {row.master}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="max-w-4xl mx-auto px-6 lg:px-12 pb-16" id="faq">
        <h2 className="font-sans font-bold text-2xl sm:text-3xl text-on-surface mb-6">
          {content.faqHeading}
        </h2>
        <div className="space-y-3">
          {content.faqs.map((faq, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div
                key={faq.question}
                className="rounded-[20px] bg-surface-container-low border border-outline-variant/30 overflow-hidden"
              >
                <button
                  aria-expanded={isOpen}
                  className="w-full min-h-[56px] px-6 py-4 flex items-center justify-between gap-4 text-left font-sans font-semibold text-on-surface"
                  onClick={() => onToggleFaq(idx)}
                  type="button"
                >
                  <span>{faq.question}</span>
                  <span className="material-symbols-outlined text-on-surface-variant text-[20px] shrink-0">
                    {isOpen ? 'expand_less' : 'expand_more'}
                  </span>
                </button>
                {isOpen && (
                  <div className="px-6 pb-5 text-sm text-on-surface-variant leading-relaxed">
                    {faq.answer}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </>
  );
}

export function M08GoldenDeskLight({
  content,
  billing,
  onBillingChange,
  selectedTier,
  onSelectTier,
  openFaq,
  onToggleFaq,
  onSwitchLocale,
  onToggleTheme,
  vnRailsEnabled = false,
  roiCalculatorSlot,
  beforeFooterSlot,
}: M08GoldenViewProps) {
  const isVi = content.locale === 'vi';

  return (
    <div
      className="bg-surface font-sans text-on-surface antialiased min-h-screen flex flex-col selection:bg-primary/20 selection:text-on-surface"
      data-stitch-envelope="mkt-light"
      data-stitch-variant="M08_DESK_LIGHT"
    >
      <M08DeskLightHeader
        content={content}
        isVi={isVi}
        onSwitchLocale={onSwitchLocale}
        onToggleTheme={onToggleTheme}
      />

      <main className="w-full pt-28 pb-20 flex-1 bg-surface" id="main-content">
        {/* Hero */}
        <section className="max-w-7xl mx-auto px-6 lg:px-12 pb-12">
          <div className="flex flex-wrap items-center gap-3 mb-6">
            <span className="font-mono text-xs uppercase tracking-wider px-3 py-1 rounded-pill bg-primary/10 text-primary font-semibold">
              {content.eyebrowPrimary}
            </span>
            <span className="font-mono text-xs uppercase tracking-wider px-3 py-1 rounded-pill bg-tertiary/15 text-tertiary font-semibold">
              {content.eyebrowSecondary}
            </span>
          </div>

          <h1
            className={`font-sans font-bold text-4xl sm:text-5xl lg:text-6xl text-on-surface tracking-tight mb-6 max-w-4xl ${
              isVi ? 'leading-[1.32]' : 'leading-[1.12]'
            }`}
          >
            {content.heroTitleLead}
            <span className="text-primary">{content.heroTitleAccent}</span>
          </h1>

          <p className="text-base sm:text-lg text-on-surface-variant max-w-3xl leading-relaxed mb-8">
            {content.heroSubtitle}
          </p>

          <div
            aria-label={isVi ? 'Chu kỳ thanh toán' : 'Billing cycle'}
            className="inline-flex items-center gap-1 bg-surface-container-low p-1.5 rounded-pill border border-outline-variant/30"
            role="group"
          >
            <button
              aria-pressed={billing === 'monthly'}
              className={
                billing === 'monthly'
                  ? 'min-h-[44px] px-5 rounded-pill bg-primary text-on-primary text-sm font-semibold transition-all'
                  : 'min-h-[44px] px-5 rounded-pill text-on-surface-variant hover:text-on-surface text-sm font-medium transition-all'
              }
              onClick={() => onBillingChange('monthly')}
              type="button"
            >
              {content.monthlyLabel}
            </button>
            <button
              aria-pressed={billing === 'yearly'}
              className={
                billing === 'yearly'
                  ? 'min-h-[44px] px-5 rounded-pill bg-primary text-on-primary text-sm font-semibold inline-flex items-center gap-2 transition-all'
                  : 'min-h-[44px] px-5 rounded-pill text-on-surface-variant hover:text-on-surface text-sm font-medium inline-flex items-center gap-2 transition-all'
              }
              onClick={() => onBillingChange('yearly')}
              type="button"
            >
              <span>{content.yearlyLabel}</span>
              <span className="font-mono text-[11px] px-2 py-0.5 rounded-pill bg-tertiary/15 text-tertiary">
                {content.yearlySaveBadge}
              </span>
            </button>
          </div>
        </section>

        {/* Option A 14-Day Paid Pilot — hidden on dormant standby unless VN rails unlocked */}
        {vnRailsEnabled && (
          <section className="max-w-7xl mx-auto px-6 lg:px-12 pb-16" id="pilot">
            <PaidPilotBanner />
          </section>
        )}

        {/* 4-Tier Pricing Grid */}
        <M08DeskLightTiersSection
          billing={billing}
          content={content}
          onSelectTier={onSelectTier}
          selectedTier={selectedTier}
        />

        {roiCalculatorSlot && (
          <div className="max-w-7xl mx-auto px-6 lg:px-12">
            {roiCalculatorSlot}
          </div>
        )}

        {/* Payment Rails */}
        <section className="max-w-7xl mx-auto px-6 lg:px-12 pb-20">
          <div className="mb-8">
            <h2 className="font-sans font-bold text-2xl sm:text-3xl text-on-surface mb-2">
              {content.paymentRailsHeading}
            </h2>
            <p className="text-sm text-on-surface-variant">{content.paymentRailsBody}</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {content.paymentRails.map((rail) => (
              <div
                key={rail.name}
                className="rounded-[28px] bg-surface-container-low p-6 border border-outline-variant/30 shadow-sm"
              >
                <div className="flex items-center justify-between gap-2 mb-3">
                  <h3 className="font-sans font-bold text-lg text-on-surface">
                    {rail.name}
                  </h3>
                  <span className="font-mono text-[11px] px-2.5 py-1 rounded-pill bg-surface-container-high text-tertiary font-semibold">
                    {rail.badge}
                  </span>
                </div>
                <p className="text-sm text-on-surface-variant leading-relaxed">
                  {rail.detail}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Capacity Comparison Matrix & FAQ */}
        <M08DeskLightMatrixAndFaq
          content={content}
          isVi={isVi}
          onToggleFaq={onToggleFaq}
          openFaq={openFaq}
        />

        {beforeFooterSlot}
      </main>

      <footer className="w-full bg-surface-container-low py-10 border-t border-outline-variant/30">
        <div className="max-w-7xl mx-auto px-6 lg:px-12 flex flex-col md:flex-row items-center justify-between gap-4 text-xs font-mono text-on-surface-variant">
          <p>{content.footerNote}</p>
          <div className="flex items-center gap-6">
            <Link className="hover:text-on-surface transition-colors" href="/terms">
              {isVi ? 'Điều khoản' : 'Terms'}
            </Link>
            <Link className="hover:text-on-surface transition-colors" href="/privacy">
              {isVi ? 'Bảo mật' : 'Privacy'}
            </Link>
            <Link className="hover:text-on-surface transition-colors" href="/contact">
              {isVi ? 'Liên hệ' : 'Contact'}
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
