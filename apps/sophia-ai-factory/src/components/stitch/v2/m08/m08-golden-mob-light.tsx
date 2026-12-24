'use client';

import { Link } from '@/navigation';
import { PaidPilotBanner } from '@/components/stitch/screens/pricing/view/paid-pilot-banner';
import type { M08Content, M08GoldenViewProps, M08Locale } from './m08-contract';

interface M08MobLightHeaderProps {
  content: M08Content;
  isVi: boolean;
  onSwitchLocale: (next: M08Locale) => void;
  onToggleTheme: () => void;
}

function M08MobLightHeader({
  content,
  isVi,
  onSwitchLocale,
  onToggleTheme,
}: M08MobLightHeaderProps) {
  return (
    <header className="fixed top-0 inset-x-0 z-50 bg-surface/90 backdrop-blur-xl shadow-[0_1px_12px_rgba(15,23,42,0.08)] pt-safe">
      <div className="h-16 px-4 flex items-center justify-between gap-2">
        <Link className="flex items-center gap-2.5 min-w-0" href="/">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            alt="Sophia AI Factory Logo"
            className="h-7 w-auto object-contain shrink-0"
            src="/stitch/m01/logo-light.png"
          />
          <div className="flex flex-col min-w-0">
            <span className="font-sans font-bold text-sm tracking-tight text-on-surface truncate">
              Sophia
            </span>
            <span className="text-[10px] font-mono text-tertiary uppercase tracking-wider truncate">
              {isVi ? 'Bảng giá' : 'Pricing'}
            </span>
          </div>
        </Link>

        <div className="flex items-center gap-1.5 shrink-0">
          <div
            aria-label="Language Selector"
            className="flex items-center bg-surface-container-low rounded-full p-0.5 border border-outline-variant/30"
            role="group"
          >
            <button
              aria-pressed={isVi}
              className={
                isVi
                  ? 'min-w-[44px] min-h-[44px] rounded-full text-[11px] font-mono font-semibold bg-primary text-on-primary'
                  : 'min-w-[44px] min-h-[44px] rounded-full text-[11px] font-mono font-medium text-on-surface-variant'
              }
              onClick={() => onSwitchLocale('vi')}
              type="button"
            >
              VI
            </button>
            <button
              aria-pressed={!isVi}
              className={
                !isVi
                  ? 'min-w-[44px] min-h-[44px] rounded-full text-[11px] font-mono font-semibold bg-primary text-on-primary'
                  : 'min-w-[44px] min-h-[44px] rounded-full text-[11px] font-mono font-medium text-on-surface-variant'
              }
              onClick={() => onSwitchLocale('en')}
              type="button"
            >
              EN
            </button>
          </div>

          <button
            aria-label={isVi ? 'Đổi giao diện Sáng/Tối' : 'Toggle theme'}
            className="w-11 h-11 flex items-center justify-center rounded-full text-on-surface-variant hover:text-on-surface transition-colors"
            data-testid="m08-theme-toggle"
            onClick={onToggleTheme}
            type="button"
          >
            <span className="material-symbols-outlined text-[20px]">dark_mode</span>
          </button>

          <Link
            aria-label={content.ctaSecondary}
            className="w-11 h-11 rounded-full bg-primary flex items-center justify-center shrink-0"
            href={content.studioLoginHref}
          >
            <span className="material-symbols-outlined text-on-primary text-[18px]">
              person
            </span>
          </Link>
        </div>
      </div>
    </header>
  );
}

interface M08MobLightTiersSectionProps {
  content: M08Content;
  billing: 'monthly' | 'yearly';
  selectedTier: string;
  onSelectTier: (tier: string) => void;
}

function M08MobLightTiersSection({
  content,
  billing,
  selectedTier,
  onSelectTier,
}: M08MobLightTiersSectionProps) {
  return (
    <section className="flex flex-col gap-4" id="pricing">
      <h2 className="font-sans font-bold text-lg text-on-surface">
        {content.tiersHeading}
      </h2>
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
                ? 'rounded-[28px] bg-surface-container-high p-5 border-2 border-primary shadow-md flex flex-col gap-4'
                : 'rounded-[28px] bg-surface-container-low p-5 border border-outline-variant/30 shadow-sm flex flex-col gap-4'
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

            <div className="flex items-center justify-between gap-2">
              <h3 className="font-sans font-bold text-lg text-on-surface">
                {tier.name}
              </h3>
              {tier.recommended && (
                <span className="font-mono text-[10px] uppercase px-2.5 py-1 rounded-pill bg-primary text-on-primary">
                  {content.popularBadge}
                </span>
              )}
            </div>

            <p className="text-xs text-on-surface-variant">{tier.tagline}</p>

            <div className="flex items-baseline gap-1 font-sans lining-nums tabular-nums pb-3 border-b border-outline-variant/30">
              <span className="text-xl text-on-surface-variant">$</span>
              <span className="text-3xl font-bold text-on-surface">
                {displayPrice.toLocaleString('en-US')}
              </span>
              <span className="text-xs text-on-surface-variant font-sans ml-1">
                {suffix}
              </span>
            </div>

            <ul className="space-y-2">
              {tier.features.map((feat) => (
                <li
                  key={feat}
                  className="flex items-start gap-2 text-xs text-on-surface-variant"
                >
                  <span className="material-symbols-outlined text-primary text-[16px] shrink-0">
                    check_circle
                  </span>
                  <span>{feat}</span>
                </li>
              ))}
            </ul>

            <Link
              className={
                tier.recommended
                  ? 'min-h-[44px] w-full rounded-pill bg-primary text-on-primary font-sans text-sm font-semibold inline-flex items-center justify-center'
                  : 'min-h-[44px] w-full rounded-pill bg-surface-container-high text-on-surface font-sans text-sm font-semibold inline-flex items-center justify-center'
              }
              href={tier.ctaHref}
            >
              {tier.ctaLabel}
            </Link>
          </article>
        );
      })}
    </section>
  );
}

interface M08MobLightMatrixAndFaqProps {
  content: M08Content;
  openFaq: number | null;
  onToggleFaq: (idx: number) => void;
}

function M08MobLightMatrixAndFaq({
  content,
  openFaq,
  onToggleFaq,
}: M08MobLightMatrixAndFaqProps) {
  return (
    <>
      <section className="flex flex-col gap-3">
        <h2 className="font-sans font-bold text-lg text-on-surface">
          {content.paymentRailsHeading}
        </h2>
        {content.paymentRails.map((rail) => (
          <div
            key={rail.name}
            className="rounded-[24px] bg-surface-container-low p-4 border border-outline-variant/30 shadow-sm"
          >
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <span className="font-sans font-semibold text-sm text-on-surface">
                {rail.name}
              </span>
              <span className="font-mono text-[10px] text-tertiary font-semibold">
                {rail.badge}
              </span>
            </div>
            <p className="text-xs text-on-surface-variant leading-relaxed">
              {rail.detail}
            </p>
          </div>
        ))}
      </section>

      <section className="flex flex-col gap-3 overflow-x-hidden" id="matrix">
        <div>
          <h2 className="font-sans font-bold text-lg text-on-surface">
            {content.matrixHeading}
          </h2>
          <p className="text-xs text-on-surface-variant mt-0.5">
            {content.matrixSubheading}
          </p>
        </div>
        <div className="flex flex-col gap-3">
          {content.matrixRows.map((row) => (
            <div
              key={row.feature}
              className="rounded-[24px] bg-surface-container-low p-4 border border-outline-variant/30 shadow-sm overflow-x-hidden"
            >
              <h3 className="font-sans font-semibold text-sm text-on-surface mb-3 break-words">
                {row.feature}
              </h3>
              <dl className="grid grid-cols-2 gap-2.5 text-xs">
                <div className="min-w-0 rounded-xl bg-surface-container-high/60 p-2.5">
                  <dt className="text-[11px] text-on-surface-variant">Starter</dt>
                  <dd className="font-sans lining-nums tabular-nums text-on-surface-variant mt-0.5 break-words">
                    {row.starter}
                  </dd>
                </div>
                <div className="min-w-0 rounded-xl bg-primary/10 p-2.5">
                  <dt className="text-[11px] text-primary font-semibold">Growth</dt>
                  <dd className="font-sans lining-nums tabular-nums text-on-surface font-semibold mt-0.5 break-words">
                    {row.growth}
                  </dd>
                </div>
                <div className="min-w-0 rounded-xl bg-surface-container-high/60 p-2.5">
                  <dt className="text-[11px] text-on-surface-variant">Premium</dt>
                  <dd className="font-sans lining-nums tabular-nums text-on-surface-variant mt-0.5 break-words">
                    {row.enterprise}
                  </dd>
                </div>
                <div className="min-w-0 rounded-xl bg-surface-container-high/60 p-2.5">
                  <dt className="text-[11px] text-tertiary font-semibold">Master</dt>
                  <dd className="font-sans lining-nums tabular-nums text-tertiary font-semibold mt-0.5 break-words">
                    {row.master}
                  </dd>
                </div>
              </dl>
            </div>
          ))}
        </div>
      </section>

      <section className="flex flex-col gap-2.5" id="faq">
        <h2 className="font-sans font-bold text-lg text-on-surface">
          {content.faqHeading}
        </h2>
        {content.faqs.map((faq, idx) => {
          const isOpen = openFaq === idx;
          return (
            <div
              key={faq.question}
              className="rounded-[20px] bg-surface-container-low border border-outline-variant/30 overflow-hidden"
            >
              <button
                aria-expanded={isOpen}
                className="w-full min-h-[48px] px-4 py-3 flex items-center justify-between gap-3 text-left font-sans font-semibold text-xs text-on-surface"
                onClick={() => onToggleFaq(idx)}
                type="button"
              >
                <span>{faq.question}</span>
                <span className="material-symbols-outlined text-on-surface-variant text-[18px] shrink-0">
                  {isOpen ? 'expand_less' : 'expand_more'}
                </span>
              </button>
              {isOpen && (
                <div className="px-4 pb-4 text-xs text-on-surface-variant leading-relaxed">
                  {faq.answer}
                </div>
              )}
            </div>
          );
        })}
      </section>
    </>
  );
}

function M08MobLightBottomNav({ isVi }: { isVi: boolean }) {
  return (
    <nav
      aria-label="Mobile Navigation"
      className="fixed bottom-0 inset-x-0 z-50 pb-safe bg-surface/95 backdrop-blur-xl shadow-[0_-4px_20px_rgba(15,23,42,0.08)] border-t border-outline-variant/30"
      data-testid="m08-mob-bottom-nav"
    >
      <div className="flex justify-around items-center h-16 px-2">
        <Link
          className="flex flex-col items-center justify-center min-w-[44px] min-h-[44px] px-2 gap-0.5 text-on-surface-variant"
          href="/"
        >
          <span className="material-symbols-outlined text-[22px]">home</span>
          <span className="text-[11px] font-sans">
            {isVi ? 'Trang chủ' : 'Home'}
          </span>
        </Link>
        <Link
          className="flex flex-col items-center justify-center min-w-[44px] min-h-[44px] px-2 gap-0.5 text-on-surface-variant"
          href="/features"
        >
          <span className="material-symbols-outlined text-[22px]">smart_toy</span>
          <span className="text-[11px] font-sans">
            {isVi ? 'Tính năng' : 'Features'}
          </span>
        </Link>
        <Link
          aria-current="page"
          className="flex flex-col items-center justify-center min-w-[44px] min-h-[44px] px-2 gap-0.5 text-primary font-semibold"
          href="/pricing"
        >
          <span className="material-symbols-outlined text-[22px]">payments</span>
          <span className="text-[11px] font-sans">
            {isVi ? 'Bảng giá' : 'Pricing'}
          </span>
        </Link>
        <Link
          className="flex flex-col items-center justify-center min-w-[44px] min-h-[44px] px-2 gap-0.5 text-on-surface-variant"
          href="/benchmarks"
        >
          <span className="material-symbols-outlined text-[22px]">verified</span>
          <span className="text-[11px] font-sans">
            {isVi ? 'Hiệu suất' : 'Benchmarks'}
          </span>
        </Link>
      </div>
    </nav>
  );
}

export function M08GoldenMobLight({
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
      className="bg-surface font-sans flex flex-col min-h-screen text-on-surface antialiased selection:bg-primary/20 overflow-x-hidden"
      data-stitch-envelope="mkt-light"
      data-stitch-variant="M08_MOB_LIGHT"
    >
      <M08MobLightHeader
        content={content}
        isVi={isVi}
        onSwitchLocale={onSwitchLocale}
        onToggleTheme={onToggleTheme}
      />

      <main className="flex flex-col relative w-full pt-20 pb-28 bg-surface flex-1" id="main-content">
        <div className="flex flex-col w-full px-4 py-3 gap-6">
          {/* Hero */}
          <section className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-[10px] uppercase tracking-wider px-2.5 py-1 rounded-pill bg-primary/10 text-primary font-semibold">
                {content.eyebrowPrimary}
              </span>
              <span className="font-mono text-[10px] uppercase tracking-wider px-2.5 py-1 rounded-pill bg-tertiary/15 text-tertiary font-semibold">
                {content.eyebrowSecondary}
              </span>
            </div>

            <h1
              className={`font-sans text-2xl sm:text-3xl font-bold tracking-tight text-on-surface ${
                isVi ? 'leading-[1.32]' : 'leading-tight'
              }`}
            >
              {content.heroTitleLead}
              <span className="text-primary">{content.heroTitleAccent}</span>
            </h1>

            <p className="text-sm text-on-surface-variant leading-relaxed">
              {content.heroSubtitle}
            </p>

            <div
              aria-label={isVi ? 'Chu kỳ thanh toán' : 'Billing cycle'}
              className="grid grid-cols-2 bg-surface-container-low p-1 rounded-pill border border-outline-variant/30"
              role="group"
            >
              <button
                aria-pressed={billing === 'monthly'}
                className={
                  billing === 'monthly'
                    ? 'min-h-[44px] rounded-pill bg-primary text-on-primary text-xs font-semibold'
                    : 'min-h-[44px] rounded-pill text-on-surface-variant text-xs font-medium'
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
                    ? 'min-h-[44px] rounded-pill bg-primary text-on-primary text-xs font-semibold'
                    : 'min-h-[44px] rounded-pill text-on-surface-variant text-xs font-medium'
                }
                onClick={() => onBillingChange('yearly')}
                type="button"
              >
                {content.yearlyLabel} · {content.yearlySaveBadge}
              </button>
            </div>
          </section>

          {/* Option A Paid Pilot — hidden on dormant standby unless VN rails unlocked */}
          {vnRailsEnabled && (
            <section className="w-full" id="pilot">
              <PaidPilotBanner />
            </section>
          )}

          <M08MobLightTiersSection
            billing={billing}
            content={content}
            onSelectTier={onSelectTier}
            selectedTier={selectedTier}
          />

          {roiCalculatorSlot && <div className="w-full">{roiCalculatorSlot}</div>}

          <M08MobLightMatrixAndFaq
            content={content}
            onToggleFaq={onToggleFaq}
            openFaq={openFaq}
          />

          {beforeFooterSlot}

          <footer className="pt-2 pb-4 text-[11px] font-mono text-on-surface-variant">
            <p>{content.footerNote}</p>
          </footer>
        </div>
      </main>

      <M08MobLightBottomNav isVi={isVi} />
    </div>
  );
}
