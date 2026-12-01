'use client';

import { Link } from '@/navigation';
import type { M10GoldenViewProps } from './m10-contract';

export function M10GoldenDeskLight({
  content,
  onSwitchLocale,
  onToggleTheme,
}: M10GoldenViewProps) {
  const isVi = content.locale === 'vi';

  return (
    <div
      className="bg-surface font-sans text-on-surface antialiased min-h-screen flex flex-col selection:bg-primary/20 selection:text-on-surface"
      data-stitch-envelope="mkt-light"
      data-stitch-variant="M10_DESK_LIGHT"
    >
      <header className="fixed top-0 left-0 right-0 z-50 bg-surface/85 backdrop-blur-xl shadow-[0_1px_8px_rgba(0,0,0,0.05)]">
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
            className="hidden lg:flex items-center gap-1 bg-surface-container-low p-1.5 rounded-pill"
          >
            {content.navLinks.map((item) => (
              <Link
                key={item.id}
                aria-current={item.active ? 'page' : undefined}
                className={
                  item.active
                    ? 'min-h-[44px] inline-flex items-center px-4 py-2 rounded-pill text-sm font-sans font-semibold text-on-primary bg-primary transition-all'
                    : 'min-h-[44px] inline-flex items-center px-4 py-2 rounded-pill text-sm font-sans font-medium text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high transition-all'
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
                    ? 'min-w-[44px] min-h-[44px] px-2.5 rounded-pill bg-surface-container-lowest text-primary font-semibold shadow-sm'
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
                    ? 'min-w-[44px] min-h-[44px] px-2.5 rounded-pill bg-surface-container-lowest text-primary font-semibold shadow-sm'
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
              className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-full bg-surface-container-low text-on-surface-variant hover:text-on-surface transition-colors"
              data-testid="m10-theme-toggle"
              onClick={onToggleTheme}
              type="button"
            >
              <span className="material-symbols-outlined text-[20px]">dark_mode</span>
            </button>
            <Link
              className="min-h-[44px] inline-flex items-center px-5 rounded-pill bg-primary text-on-primary text-sm font-sans font-semibold hover:brightness-110 transition-all shadow-sm"
              href={content.studioLoginHref}
            >
              {content.studioLoginLabel}
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1 w-full pt-24 pb-20">
        <section className="relative w-full pt-10 pb-14 px-6 lg:px-12 overflow-hidden">
          <div className="max-w-6xl mx-auto relative z-10 flex flex-col items-center text-center">
            <div className="inline-flex flex-wrap items-center justify-center gap-2.5 px-4 py-1.5 rounded-full bg-surface-container-high text-xs font-mono font-medium tracking-wide text-on-surface-variant mb-6 shadow-sm">
              <span className="inline-flex rounded-full h-2 w-2 bg-primary" />
              <span className="text-on-surface uppercase tracking-wider">
                {content.eyebrowPrimary}
              </span>
              <span className="text-outline-variant">•</span>
              <span className="text-primary font-semibold">{content.policyVersion}</span>
            </div>

            <h1
              className={`text-4xl sm:text-5xl lg:text-6xl font-sans font-bold tracking-tight text-on-surface max-w-4xl mb-6 ${
                isVi ? 'leading-[1.32]' : 'leading-[1.12]'
              }`}
            >
              {content.heroTitle}
            </h1>

            <p className="text-base sm:text-lg text-on-surface-variant max-w-3xl leading-relaxed font-sans mb-8">
              {content.heroSubtitle}
            </p>

            <div className="flex flex-wrap items-center justify-center gap-3 mb-10 max-w-5xl">
              {content.postureBadges.map((badge) => (
                <div
                  key={badge.id}
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-surface-container-lowest text-xs font-sans font-medium text-on-surface border border-outline-variant/30 shadow-xs"
                >
                  <span className="material-symbols-outlined text-primary text-[17px]">
                    {badge.icon}
                  </span>
                  <span>{badge.label}</span>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-center gap-4 mb-12">
              <Link
                className="inline-flex items-center justify-center min-h-[48px] px-7 text-sm font-sans font-semibold rounded-full text-on-primary bg-primary hover:brightness-110 transition-all shadow-sm"
                href={content.backToSophiaHref}
              >
                <span className="material-symbols-outlined text-[18px] mr-2">arrow_back</span>
                {content.backToSophiaLabel}
              </Link>
              <Link
                className="inline-flex items-center justify-center min-h-[48px] px-7 text-sm font-sans font-medium rounded-full text-on-surface bg-surface-container-lowest hover:bg-surface-container border border-outline-variant/40 transition-all shadow-xs"
                href={content.supportDeletionHref}
              >
                <span className="material-symbols-outlined text-[18px] mr-2 text-tertiary">
                  delete_forever
                </span>
                {content.supportDeletionLabel}
              </Link>
            </div>

            <div className="w-full max-w-5xl rounded-[28px] bg-surface-container-lowest p-5 border border-outline-variant/30 shadow-sm">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-left">
                {content.telemetryItems.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-2xl bg-surface-container-low p-4 border border-outline-variant/20"
                  >
                    <div className="text-[11px] font-mono uppercase tracking-wider text-on-surface-variant mb-1">
                      {item.label}
                    </div>
                    <div className="text-sm font-sans font-semibold text-on-surface">
                      {item.value}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        <article className="max-w-6xl mx-auto px-6 lg:px-12 space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <section className="lg:col-span-7 rounded-[28px] bg-surface-container-lowest p-8 border border-outline-variant/30 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary/10 text-primary text-xs font-mono font-semibold">
                  {content.section1Number}
                </span>
                <span className="text-xs font-mono text-on-surface-variant">
                  {content.policyVersion}
                </span>
              </div>
              <h2 className="text-2xl font-sans font-bold text-on-surface">
                {content.section1Heading}
              </h2>
              <p className="text-sm leading-relaxed text-on-surface-variant font-sans">
                {content.section1Body}
              </p>
              <div className="flex flex-wrap gap-2 pt-2">
                {content.section1Tags.map((tag) => (
                  <span
                    key={tag}
                    className="px-3 py-1 rounded-full bg-surface-container text-xs font-sans text-on-surface"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </section>

            <section className="lg:col-span-5 rounded-[28px] bg-surface-container-lowest p-8 border border-outline-variant/30 shadow-sm space-y-4">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-tertiary/10 text-tertiary text-xs font-mono font-semibold">
                {content.section3Number}
              </span>
              <h2 className="text-2xl font-sans font-bold text-on-surface">
                {content.section3Heading}
              </h2>
              <ul className="space-y-3">
                {content.safeguards.map((item) => (
                  <li
                    key={item.id}
                    className="flex items-start gap-3 rounded-2xl bg-surface-container-low p-3.5 text-sm text-on-surface-variant font-sans"
                  >
                    <span className="material-symbols-outlined text-tertiary text-[20px] shrink-0 mt-0.5">
                      {item.icon}
                    </span>
                    <span className="leading-relaxed">{item.text}</span>
                  </li>
                ))}
              </ul>
            </section>
          </div>

          <section className="rounded-[28px] bg-surface-container-lowest p-8 border border-outline-variant/30 shadow-sm space-y-6">
            <div className="flex items-center justify-between flex-wrap gap-3">
              <h2 className="text-2xl font-sans font-bold text-on-surface">
                {content.section2Heading}
              </h2>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary/10 text-primary text-xs font-mono font-semibold">
                {content.section2Number}
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {content.subProcessors.map((sp) => (
                <div
                  key={sp.id}
                  className="rounded-2xl bg-surface-container-low p-6 border border-outline-variant/25 space-y-3"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                      <span className="material-symbols-outlined text-[20px]">{sp.icon}</span>
                    </div>
                    <div>
                      <h3 className="text-base font-sans font-bold text-on-surface">{sp.name}</h3>
                      <p className="text-xs font-mono text-on-surface-variant">{sp.role}</p>
                    </div>
                  </div>
                  <p className="text-sm leading-relaxed text-on-surface-variant font-sans">
                    {sp.detail}
                  </p>
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-[28px] bg-surface-container-lowest p-8 border border-outline-variant/30 shadow-sm space-y-6">
            <div className="flex items-center justify-between flex-wrap gap-3">
              <h2 className="text-2xl font-sans font-bold text-on-surface">
                {content.section4Heading}
              </h2>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary/10 text-primary text-xs font-mono font-semibold">
                {content.section4Number}
              </span>
            </div>
            <p className="text-sm leading-relaxed text-on-surface-variant font-sans">
              {content.section4Body}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="rounded-2xl bg-surface-container-low p-4 border border-outline-variant/25">
                <div className="text-xs font-mono text-on-surface-variant uppercase">
                  {content.retentionWindowLabel}
                </div>
                <div className="text-base font-sans font-bold text-on-surface mt-1">
                  {content.retentionWindowValue}
                </div>
              </div>
              <div className="rounded-2xl bg-surface-container-low p-4 border border-outline-variant/25">
                <div className="text-xs font-mono text-on-surface-variant uppercase">
                  {content.slaLabel}
                </div>
                <div className="text-base font-sans font-bold text-primary mt-1">
                  {content.slaValue}
                </div>
              </div>
              <div className="rounded-2xl bg-surface-container-low p-4 border border-outline-variant/25">
                <div className="text-xs font-mono text-on-surface-variant uppercase">
                  {content.receiptFormatLabel}
                </div>
                <div className="text-base font-mono font-bold text-tertiary mt-1">
                  {content.receiptFormatValue}
                </div>
              </div>
            </div>
          </section>
        </article>
      </main>

      <footer className="border-t border-outline-variant/25 bg-surface-container-low py-8 px-6 lg:px-12">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-on-surface-variant font-sans">
          <span>{content.footerCopyright}</span>
          <div className="flex items-center gap-5">
            {content.footerLinks.map((link) => (
              <Link
                key={link.id}
                className="hover:text-on-surface transition-colors"
                href={link.href}
              >
                {link.label}
              </Link>
            ))}
          </div>
        </div>
      </footer>
    </div>
  );
}
