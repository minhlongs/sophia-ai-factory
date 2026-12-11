'use client';

import { Link } from '@/navigation';
import type { U02GoldenViewProps } from './u02-contract';

interface U02DeskDarkHeaderProps {
  content: U02GoldenViewProps['content'];
  isVi: boolean;
  onSwitchLocale: U02GoldenViewProps['onSwitchLocale'];
  onToggleTheme: U02GoldenViewProps['onToggleTheme'];
}

function U02DeskDarkHeader({
  content,
  isVi,
  onSwitchLocale,
  onToggleTheme,
}: U02DeskDarkHeaderProps) {
  return (
    <header className="fixed top-0 left-0 right-0 z-50 bg-surface-container-lowest/80 backdrop-blur-xl shadow-[0_1px_8px_rgba(0,0,0,0.35)]">
      <div className="h-16 max-w-7xl mx-auto px-6 lg:px-12 flex items-center justify-between gap-4">
        <div className="flex items-center gap-6">
          <Link className="flex items-center gap-2.5 shrink-0" href="/">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              alt="Sophia AI Factory Logo"
              className="h-8 w-auto object-contain"
              src="/stitch/m01/logo-dark.png"
            />
            <span className="font-headline text-lg text-on-surface font-semibold tracking-tight">
              {content.brandTitle}
            </span>
          </Link>
          <div className="hidden xl:flex items-center gap-2 px-3 py-1 rounded-full bg-surface-container-low">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-secondary opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-secondary" />
            </span>
            <span className="font-mono text-[11px] text-on-surface-variant">
              {content.statusLabel}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <nav
            aria-label="Primary"
            className="hidden md:flex items-center gap-1 p-1 rounded-full bg-surface-container-low"
          >
            {content.navLinks.map((item) => (
              <Link
                key={item.id}
                className="px-4 py-1.5 rounded-full text-xs text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high transition-colors"
                href={item.href}
              >
                {item.label}
              </Link>
            ))}
          </nav>

          <div
            aria-label="Language Selector"
            className="flex items-center gap-1 bg-surface-container-low p-1 rounded-full"
          >
            <button
              aria-pressed={!isVi}
              className={
                !isVi
                  ? 'min-h-[44px] min-w-[44px] px-3 inline-flex items-center justify-center rounded-full font-mono text-[11px] bg-surface-container-high text-on-surface font-medium transition-colors'
                  : 'min-h-[44px] min-w-[44px] px-3 inline-flex items-center justify-center rounded-full font-mono text-[11px] text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high transition-colors'
              }
              onClick={() => onSwitchLocale('en')}
              type="button"
            >
              EN
            </button>
            <button
              aria-pressed={isVi}
              className={
                isVi
                  ? 'min-h-[44px] min-w-[44px] px-3 inline-flex items-center justify-center rounded-full font-mono text-[11px] bg-surface-container-high text-on-surface font-medium transition-colors'
                  : 'min-h-[44px] min-w-[44px] px-3 inline-flex items-center justify-center rounded-full font-mono text-[11px] text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high transition-colors'
              }
              onClick={() => onSwitchLocale('vi')}
              type="button"
            >
              VI
            </button>
          </div>

          <button
            aria-label={content.toggleThemeLabel}
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-full bg-surface-container-low text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high transition-colors"
            data-testid="u02-theme-toggle"
            onClick={onToggleTheme}
            type="button"
          >
            <span className="material-symbols-outlined text-[18px]">light_mode</span>
          </button>

          <Link
            className="hidden sm:inline-flex items-center px-4 py-2 rounded-full text-xs font-medium text-on-surface hover:bg-surface-container-high transition-colors"
            href="/login"
          >
            {content.signInLabel}
          </Link>
        </div>
      </div>
    </header>
  );
}

export function U02GoldenDeskDark({
  content,
  onSwitchLocale,
  onToggleTheme,
  formSlot,
}: U02GoldenViewProps) {
  const isVi = content.locale === 'vi';

  return (
    <div
      className="bg-surface font-body text-on-surface antialiased min-h-screen flex flex-col relative overflow-x-hidden selection:bg-primary/30 selection:text-on-surface"
      data-stitch-envelope="mkt-dark"
      data-stitch-variant="U02_DESK_DARK"
    >
      <div className="pointer-events-none fixed inset-0 z-0 bg-[radial-gradient(circle_at_50%_0%,rgba(192,193,255,0.08),transparent_60%)]" />

      <U02DeskDarkHeader
        content={content}
        isVi={isVi}
        onSwitchLocale={onSwitchLocale}
        onToggleTheme={onToggleTheme}
      />

      <main
        className="w-full pt-20 flex-1 relative z-10 flex flex-col"
        data-testid="reset-password-page"
      >
        <div className="pointer-events-none absolute inset-x-0 -top-24 h-96 overflow-hidden flex justify-center -z-10">
          <div className="w-[620px] h-[340px] bg-primary/10 rounded-full blur-[100px] -translate-x-32 opacity-70" />
          <div className="w-[480px] h-[300px] bg-secondary/10 rounded-full blur-[90px] translate-x-36 opacity-60" />
        </div>

        <section className="w-full max-w-7xl mx-auto px-6 lg:px-12 py-8 lg:py-12 flex flex-col items-center">
          <div className="w-full max-w-[620px] flex items-center justify-between gap-3 mb-4">
            <Link
              className="inline-flex items-center gap-1.5 text-on-surface-variant hover:text-primary transition-colors group"
              href="/login"
            >
              <span className="material-symbols-outlined text-[18px] transition-transform group-hover:-translate-x-1">
                arrow_back
              </span>
              <span className="text-sm font-medium">{content.backToSignInLabel}</span>
            </Link>

            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-surface-container-high/60 backdrop-blur-md">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-secondary opacity-80" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-secondary" />
              </span>
              <span className="font-mono text-[11px] text-secondary tracking-wider font-semibold">
                {content.protocolBadge}
              </span>
            </div>
          </div>

          <div className="w-full max-w-[620px] bg-surface-container-lowest rounded-3xl p-6 sm:p-10 shadow-2xl relative overflow-hidden border border-outline-variant/20">
            <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-primary/40 to-transparent" />

            <div className="flex flex-col gap-1.5 mb-6 text-left">
              <div className="flex items-center gap-1.5">
                <span className="material-symbols-outlined text-primary text-[20px]">
                  lock_reset
                </span>
                <span className="font-mono text-[11px] uppercase tracking-widest text-on-surface-variant">
                  {content.overline}
                </span>
              </div>
              <h1 className="font-headline text-3xl font-semibold text-on-surface tracking-tight mt-1">
                {content.title}
              </h1>
              <p className="text-sm text-on-surface-variant leading-relaxed">
                {content.subtitle}
              </p>
            </div>

            <div className="rounded-2xl bg-surface-container-low/70 p-5 sm:p-6 border border-outline-variant/20">
              {formSlot}
            </div>

            <div className="mt-6 pt-5 border-t border-outline-variant/20 flex flex-col gap-3">
              <div className="flex items-start gap-3 p-4 rounded-2xl bg-surface-container-high/40">
                <span className="material-symbols-outlined text-secondary text-[20px] shrink-0 mt-0.5">
                  info
                </span>
                <p className="text-xs text-on-surface-variant leading-relaxed">
                  <span className="font-semibold text-secondary mr-1">
                    {content.guidanceTipLabel}
                  </span>
                  {content.guidanceTipBody}
                </p>
              </div>

              <div className="flex items-center justify-between px-1 text-on-surface-variant font-mono text-[11px]">
                <div className="flex items-center gap-2">
                  <span className="inline-flex rounded-full h-2 w-2 bg-secondary" />
                  <span>
                    {content.securityDeskLabel}{' '}
                    <strong className="text-on-surface font-normal">
                      {content.securityDeskStatus}
                    </strong>
                  </span>
                </div>
                <Link
                  className="text-primary hover:underline flex items-center gap-0.5"
                  href="/guide"
                >
                  <span>{content.contactSecOpsLabel}</span>
                  <span className="material-symbols-outlined text-[14px]">north_east</span>
                </Link>
              </div>
            </div>
          </div>

          <div className="w-full max-w-[620px] mt-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-on-surface-variant font-mono text-[11px] px-2">
            <span>{content.enclaveLabel}</span>
            <span className="text-primary">{content.tlsLabel}</span>
          </div>
        </section>
      </main>

      <footer className="w-full bg-surface-container-lowest/90 mt-auto relative z-10 border-t border-outline-variant/15">
        <div className="max-w-7xl mx-auto px-6 lg:px-12 py-6 flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="font-mono text-[11px] text-on-surface-variant">
            {content.footerCopyright}
          </div>
          <div className="flex items-center gap-6">
            <Link
              className="text-xs text-on-surface-variant hover:text-on-surface transition-colors"
              href="/privacy"
            >
              {content.privacyLabel}
            </Link>
            <Link
              className="text-xs text-on-surface-variant hover:text-on-surface transition-colors"
              href="/terms"
            >
              {content.termsLabel}
            </Link>
            <Link
              className="text-xs text-on-surface-variant hover:text-on-surface transition-colors"
              href="/guide"
            >
              {content.supportLabel}
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
