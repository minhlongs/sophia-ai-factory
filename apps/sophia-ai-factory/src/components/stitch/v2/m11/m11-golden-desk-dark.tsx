'use client';

import Link from 'next/link';
import type { M11Content, M11GoldenViewProps, M11Locale } from './m11-contract';

interface M11DeskDarkHeaderProps {
  content: M11Content;
  isVi: boolean;
  onSwitchLocale: (next: M11Locale) => void;
  onToggleTheme: () => void;
}

function M11DeskDarkHeader({
  content,
  isVi,
  onSwitchLocale,
  onToggleTheme,
}: M11DeskDarkHeaderProps) {
  return (
    <header className="fixed top-0 w-full z-50 bg-surface/85 backdrop-blur-xl shadow-[0_1px_8px_rgba(0,0,0,0.35)]">
      <div className="h-20 max-w-7xl mx-auto px-6 lg:px-12 flex items-center justify-between gap-6">
        <Link className="flex items-center gap-3 shrink-0" href={`/${content.locale}`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            alt="Sophia AI Factory Logo"
            className="h-8 w-auto object-contain"
            src="/stitch/m01/logo-dark.png"
          />
          <div className="flex flex-col">
            <span className="font-sans font-bold text-sm tracking-tight text-on-surface uppercase">
              {content.brandTitle}
            </span>
            <span className="font-mono text-[10px] text-tertiary tracking-wider uppercase leading-none">
              {content.brandSubtitle}
            </span>
          </div>
        </Link>

        <nav
          aria-label="Primary"
          className="hidden lg:flex items-center gap-1 bg-surface-container-low/70 p-1.5 rounded-pill"
        >
          {content.navLinks.map((item) => (
            <Link
              key={item.id}
              aria-current={item.active ? 'page' : undefined}
              className={
                item.active
                  ? 'min-h-[44px] inline-flex items-center px-4 py-2 rounded-pill text-sm font-semibold text-on-surface bg-surface-container-high transition-all'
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
            className="inline-flex items-center bg-surface-container-low p-1 rounded-pill text-xs font-mono font-medium"
            role="group"
          >
            <button
              aria-pressed={isVi}
              className={
                isVi
                  ? 'min-w-[44px] min-h-[44px] px-2.5 rounded-pill bg-surface-container-high text-on-surface'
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
                  ? 'min-w-[44px] min-h-[44px] px-2.5 rounded-pill bg-surface-container-high text-on-surface'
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
            className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-pill bg-surface-container-low text-on-surface-variant hover:text-on-surface transition-colors"
            data-testid="m11-theme-toggle"
            onClick={onToggleTheme}
            type="button"
          >
            <span className="material-symbols-outlined text-[20px]">light_mode</span>
          </button>

          <Link
            className="hidden sm:inline-flex items-center justify-center min-h-[44px] px-5 text-sm font-medium rounded-pill text-on-surface hover:bg-surface-container transition-colors"
            href={content.signInHref}
          >
            {content.signInLabel}
          </Link>

          <Link
            className="inline-flex items-center justify-center min-h-[44px] px-6 text-sm font-semibold rounded-pill bg-primary text-on-primary hover:opacity-90 transition-all shadow-[0_1px_12px_rgba(99,102,241,0.3)]"
            href={content.primaryCtaHref}
          >
            {content.primaryCtaLabel}
          </Link>
        </div>
      </div>
    </header>
  );
}

function M11DeskDarkFooter({ content }: { content: M11Content }) {
  return (
    <footer className="w-full bg-surface-container-low pt-14 pb-10">
      <div className="max-w-7xl mx-auto px-6 lg:px-12">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10 pb-12">
          <div className="lg:col-span-2 space-y-4">
            <div className="flex items-center gap-3">
              <span className="text-xl font-sans font-bold tracking-tight text-on-surface">
                {content.brandTitle}
              </span>
              <span className="px-2 py-0.5 rounded-pill bg-surface-container-high text-[10px] font-mono tracking-wider text-tertiary uppercase">
                {content.brandSubtitle}
              </span>
            </div>
            <p className="text-sm text-on-surface-variant max-w-sm leading-relaxed">
              {content.footerTagline}
            </p>
            <div className="flex items-center gap-2 pt-1">
              <span className="h-2 w-2 rounded-full bg-primary" />
              <span className="font-mono text-xs text-on-surface-variant">
                {content.footerStatus}
              </span>
            </div>
          </div>

          {content.footerColumns.map((col) => (
            <div key={col.title} className="space-y-3">
              <h3 className="text-xs font-mono uppercase tracking-wider text-on-surface font-semibold">
                {col.title}
              </h3>
              <ul className="space-y-2.5 text-sm">
                {col.links.map((item) => (
                  <li key={item.href + item.label} className="leading-none">
                    <Link
                      className="text-on-surface-variant hover:text-on-surface transition-colors"
                      href={item.href}
                    >
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="pt-6 border-t border-outline/30 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-on-surface-variant">
          <div className="flex flex-wrap items-center gap-6">
            {content.footerLegalLinks.map((item) => (
              <Link
                key={item.href + item.label}
                className="hover:text-on-surface transition-colors"
                href={item.href}
              >
                {item.label}
              </Link>
            ))}
          </div>
          <div className="font-mono text-[11px]">{content.footerCopyright}</div>
        </div>
      </div>
    </footer>
  );
}

export function M11GoldenDeskDark({
  content,
  openFaq,
  onToggleFaq,
  onSwitchLocale,
  onToggleTheme,
  dataRoomSlot,
}: M11GoldenViewProps) {
  const isVi = content.locale === 'vi';

  return (
    <div
      className="bg-surface font-sans text-on-surface antialiased min-h-screen flex flex-col selection:bg-primary/30 selection:text-on-surface"
      data-stitch-envelope="mkt-dark"
      data-stitch-variant="M11_DESK_DARK"
    >
      <M11DeskDarkHeader
        content={content}
        isVi={isVi}
        onSwitchLocale={onSwitchLocale}
        onToggleTheme={onToggleTheme}
      />

      <main className="w-full pt-20 bg-surface flex-1">
        <section className="relative max-w-7xl mx-auto px-6 lg:px-12 pt-14 pb-16 lg:pt-20 lg:pb-20">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-pill bg-surface-container-high text-tertiary font-mono text-xs tracking-wider uppercase">
            <span className="material-symbols-outlined text-[16px]">lock</span>
            <span>{content.heroEyebrow}</span>
          </div>
          <h1 className={`mt-6 text-4xl sm:text-5xl lg:text-6xl font-sans font-bold tracking-tight text-on-surface max-w-4xl ${isVi ? 'leading-[1.32]' : 'leading-[1.15]'}`}>
            {content.heroTitle}
          </h1>
          <p className="mt-6 text-lg text-on-surface-variant leading-relaxed max-w-3xl">
            {content.heroSubtitle}
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-4">
            <a
              className="inline-flex items-center justify-center min-h-[44px] px-8 rounded-pill bg-primary text-on-primary font-semibold text-sm hover:opacity-90 transition-all shadow-lg shadow-primary/20 gap-2"
              href={content.heroPrimaryHref}
            >
              <span>{content.heroPrimaryCta}</span>
              <span className="material-symbols-outlined text-[18px]">arrow_downward</span>
            </a>
            <a
              className="inline-flex items-center justify-center min-h-[44px] px-7 rounded-pill bg-surface-container-high text-on-surface font-medium text-sm hover:bg-surface-container transition-colors"
              href={content.heroSecondaryHref}
            >
              {content.heroSecondaryCta}
            </a>
          </div>
        </section>

        <section
          className="max-w-7xl mx-auto px-6 lg:px-12 py-12"
          id="investor-data-room"
        >
          <div className="mb-8">
            <span className="font-mono text-xs uppercase tracking-wider text-tertiary">
              {content.dataRoomEyebrow}
            </span>
            <h2 className="mt-2 text-3xl font-sans font-bold tracking-tight text-on-surface">
              {content.dataRoomTitle}
            </h2>
            <p className="mt-2 text-sm text-on-surface-variant max-w-2xl">
              {content.dataRoomSubtitle}
            </p>
          </div>
          <div className="rounded-[28px] bg-surface-container-low p-4 sm:p-6 shadow-sm">
            {dataRoomSlot}
          </div>
        </section>

        <section className="max-w-7xl mx-auto px-6 lg:px-12 py-16" id="doctrine">
          <span className="font-mono text-xs uppercase tracking-wider text-tertiary">
            {content.pillarsEyebrow}
          </span>
          <h2 className="mt-2 text-3xl sm:text-4xl font-sans font-bold tracking-tight text-on-surface">
            {content.pillarsTitle}
          </h2>
          <p className="mt-3 text-base text-on-surface-variant max-w-2xl">
            {content.pillarsSubtitle}
          </p>
          <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-6">
            {content.pillars.map((pillar) => (
              <article
                key={pillar.id}
                className="rounded-[28px] bg-surface-container-low p-7 flex flex-col gap-4"
              >
                <div className="flex items-center justify-between">
                  <div className="w-12 h-12 rounded-2xl bg-primary-container/60 text-on-primary-container flex items-center justify-center">
                    <span className="material-symbols-outlined text-[24px]">{pillar.icon}</span>
                  </div>
                  <span className="font-mono text-[11px] uppercase tracking-wider px-3 py-1 rounded-pill bg-surface-container-high text-on-surface-variant">
                    {pillar.badge}
                  </span>
                </div>
                <h3 className="text-xl font-sans font-bold text-on-surface leading-snug">
                  {pillar.title}
                </h3>
                <p className="text-sm text-on-surface-variant leading-relaxed">
                  {pillar.description}
                </p>
              </article>
            ))}
          </div>
        </section>

        <section className="max-w-5xl mx-auto px-6 lg:px-12 py-16" id="investor-faq">
          <span className="font-mono text-xs uppercase tracking-wider text-tertiary">
            {content.faqEyebrow}
          </span>
          <h2 className="mt-2 text-3xl sm:text-4xl font-sans font-bold text-on-surface">
            {content.faqTitle}
          </h2>
          <div className="mt-8 space-y-3">
            {content.faqs.map((faq, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div
                  key={faq.id}
                  className="rounded-[28px] bg-surface-container-low overflow-hidden transition-all"
                >
                  <button
                    aria-expanded={isOpen}
                    className="w-full min-h-[56px] px-6 py-4 flex items-center justify-between gap-4 text-left font-sans font-semibold text-base text-on-surface hover:bg-surface-container transition-colors"
                    onClick={() => onToggleFaq(idx)}
                    type="button"
                  >
                    <span>{faq.question}</span>
                    <span className="material-symbols-outlined text-[20px] text-on-surface-variant shrink-0">
                      {isOpen ? 'expand_less' : 'expand_more'}
                    </span>
                  </button>
                  {isOpen ? (
                    <div className="px-6 pb-5 text-sm text-on-surface-variant leading-relaxed">
                      {faq.answer}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        </section>

        <section className="max-w-7xl mx-auto px-6 lg:px-12 py-16" id="investor-contact">
          <div className="rounded-[28px] bg-surface-container p-8 lg:p-12 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-8">
            <div className="max-w-2xl">
              <span className="font-mono text-xs uppercase tracking-wider text-tertiary">
                {content.contactEyebrow}
              </span>
              <h2 className="mt-2 text-3xl font-sans font-bold tracking-tight text-on-surface">
                {content.contactTitle}
              </h2>
              <p className="mt-3 text-base text-on-surface-variant leading-relaxed">
                {content.contactSubtitle}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <Link
                className="inline-flex items-center justify-center min-h-[44px] px-7 rounded-pill bg-primary text-on-primary font-semibold text-sm hover:opacity-90 transition-all"
                href={content.contactPrimaryHref}
              >
                {content.contactPrimaryCta}
              </Link>
              <Link
                className="inline-flex items-center justify-center min-h-[44px] px-7 rounded-pill bg-surface-container-high text-on-surface font-medium text-sm hover:bg-surface-container-low transition-colors"
                href={content.contactSecondaryHref}
              >
                {content.contactSecondaryCta}
              </Link>
            </div>
          </div>
        </section>
      </main>

      <M11DeskDarkFooter content={content} />
    </div>
  );
}
