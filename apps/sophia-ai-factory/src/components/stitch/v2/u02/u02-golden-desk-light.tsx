'use client';

import { Link } from '@/navigation';
import type { U02GoldenViewProps } from './u02-contract';

interface U02DeskLightHeaderProps {
  content: U02GoldenViewProps['content'];
  isVi: boolean;
  onSwitchLocale: U02GoldenViewProps['onSwitchLocale'];
  onToggleTheme: U02GoldenViewProps['onToggleTheme'];
}

function U02DeskLightHeader({
  content,
  isVi,
  onSwitchLocale,
  onToggleTheme,
}: U02DeskLightHeaderProps) {
  return (
    <header className="fixed top-0 w-full z-50 bg-surface/80 backdrop-blur-xl shadow-[0_1px_8px_rgba(0,0,0,0.04)]">
      <div className="h-16 max-w-7xl mx-auto px-6 flex items-center justify-between gap-4">
        <div className="flex items-center gap-6">
          <Link className="flex items-center gap-2.5 shrink-0" href="/">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              alt="Sophia AI Factory Logo"
              className="h-8 w-auto object-contain"
              src="/stitch/m01/logo-light.png"
            />
            <span className="font-headline text-lg font-bold text-primary tracking-tight">
              {content.brandTitle}
            </span>
          </Link>
          <nav aria-label="Primary" className="hidden md:flex items-center gap-2">
            {content.navLinks.map((item) => (
              <Link
                key={item.id}
                className="text-sm text-on-surface-variant hover:text-on-surface transition-colors px-3 py-1.5 rounded-lg"
                href={item.href}
              >
                {item.label}
              </Link>
            ))}
          </nav>
        </div>

        <div className="flex items-center gap-3">
          <div
            aria-label="Language Selector"
            className="flex items-center bg-surface-container-high rounded-full p-1 font-mono text-xs"
          >
            <button
              aria-pressed={!isVi}
              className={
                !isVi
                  ? 'min-h-[44px] min-w-[44px] px-3 inline-flex items-center justify-center rounded-full bg-primary text-on-primary transition-colors'
                  : 'min-h-[44px] min-w-[44px] px-3 inline-flex items-center justify-center rounded-full text-on-surface-variant hover:text-on-surface transition-colors'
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
                  ? 'min-h-[44px] min-w-[44px] px-3 inline-flex items-center justify-center rounded-full bg-primary text-on-primary transition-colors'
                  : 'min-h-[44px] min-w-[44px] px-3 inline-flex items-center justify-center rounded-full text-on-surface-variant hover:text-on-surface transition-colors'
              }
              onClick={() => onSwitchLocale('vi')}
              type="button"
            >
              VI
            </button>
          </div>

          <button
            aria-label={content.toggleThemeLabel}
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-full bg-surface-container-high text-on-surface-variant hover:text-on-surface transition-colors"
            data-testid="u02-theme-toggle"
            onClick={onToggleTheme}
            type="button"
          >
            <span className="material-symbols-outlined text-[18px]">dark_mode</span>
          </button>

          <Link
            className="bg-primary text-on-primary px-5 py-2 rounded-full font-mono text-xs font-medium hover:opacity-95 transition-all"
            href="/login"
          >
            {content.signInLabel}
          </Link>
        </div>
      </div>
    </header>
  );
}

export function U02GoldenDeskLight({
  content,
  onSwitchLocale,
  onToggleTheme,
  formSlot,
}: U02GoldenViewProps) {
  const isVi = content.locale === 'vi';

  return (
    <div
      className="bg-surface font-body text-on-surface antialiased min-h-screen flex flex-col selection:bg-primary/20 selection:text-on-surface"
      data-stitch-envelope="mkt-light"
      data-stitch-variant="U02_DESK_LIGHT"
    >
      <U02DeskLightHeader
        content={content}
        isVi={isVi}
        onSwitchLocale={onSwitchLocale}
        onToggleTheme={onToggleTheme}
      />

      <main
        className="w-full pt-16 bg-surface flex-1 flex flex-col"
        data-testid="reset-password-page"
      >
        <div className="max-w-7xl mx-auto w-full px-6 py-10 flex-1 flex flex-col">
          <div className="flex items-center gap-2 mb-6">
            <span className="font-mono text-xs text-primary tracking-wider uppercase font-semibold">
              {content.overline}
            </span>
            <span className="text-outline-variant">/</span>
            <span className="font-mono text-xs text-on-surface-variant">{content.title}</span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            <div className="lg:col-span-5 flex flex-col gap-6">
              <div>
                <h1 className="font-headline text-4xl font-semibold text-on-surface tracking-tight mb-3">
                  {content.title}
                </h1>
                <p className="text-base text-on-surface-variant leading-relaxed">
                  {content.subtitle}
                </p>
              </div>

              <div className="bg-surface-container-lowest p-6 rounded-2xl shadow-sm border border-outline-variant/30 flex flex-col gap-5">
                {content.highlights.map((item) => (
                  <div key={item.id} className="flex items-start gap-4">
                    <div
                      className={
                        item.tone === 'primary'
                          ? 'w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center text-primary shrink-0'
                          : 'w-10 h-10 rounded-full bg-secondary/15 flex items-center justify-center text-secondary shrink-0'
                      }
                    >
                      <span className="material-symbols-outlined text-[20px]">{item.icon}</span>
                    </div>
                    <div>
                      <h2 className="font-headline text-base font-semibold text-on-surface">{item.title}</h2>
                      <p className="text-xs text-on-surface-variant mt-0.5 leading-relaxed">
                        {item.description}
                      </p>
                    </div>
                  </div>
                ))}
              </div>

              <div className="bg-surface-container-low p-5 rounded-2xl flex items-start gap-3">
                <span className="material-symbols-outlined text-secondary text-[20px] shrink-0 mt-0.5">
                  info
                </span>
                <p className="text-xs text-on-surface-variant leading-relaxed">
                  <span className="font-semibold text-on-surface mr-1">
                    {content.guidanceTipLabel}
                  </span>
                  {content.guidanceTipBody}
                </p>
              </div>
            </div>

            <div className="lg:col-span-7 bg-surface-container-lowest p-8 sm:p-10 rounded-3xl shadow-xl border border-outline-variant/25 flex flex-col gap-6">
              <div className="flex items-center justify-between border-b border-outline-variant/20 pb-4">
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
                    <span className="material-symbols-outlined text-[22px]">lock_reset</span>
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-on-surface">{content.title}</p>
                    <p className="font-mono text-[11px] text-on-surface-variant">
                      {content.protocolBadge}
                    </p>
                  </div>
                </div>
                <Link
                  className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                  href="/login"
                >
                  <span className="material-symbols-outlined text-[16px]">arrow_back</span>
                  <span>{content.backToSignInLabel}</span>
                </Link>
              </div>

              {formSlot}

              <div className="flex items-center justify-between pt-4 border-t border-outline-variant/20 text-xs text-on-surface-variant">
                <span>{content.supportCardTitle}</span>
                <Link className="font-mono font-medium text-primary hover:underline" href="/guide">
                  {content.contactSecOpsLabel}
                </Link>
              </div>
            </div>
          </div>

          <div className="mt-10 pt-6 border-t border-outline-variant/20 flex flex-col md:flex-row items-center justify-between gap-4 text-xs text-on-surface-variant">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-primary text-[18px]">security</span>
              <span>{content.enclaveLabel}</span>
            </div>
            <span className="font-mono">{content.tlsLabel}</span>
          </div>
        </div>
      </main>

      <footer className="w-full bg-surface-container-low py-8 mt-auto">
        <div className="max-w-7xl mx-auto px-6 flex flex-col md:flex-row items-center justify-between gap-4 text-on-surface-variant text-xs">
          <span>{content.footerCopyright}</span>
          <div className="flex gap-6">
            <Link className="hover:text-on-surface transition-colors" href="/privacy">
              {content.privacyLabel}
            </Link>
            <Link className="hover:text-on-surface transition-colors" href="/terms">
              {content.termsLabel}
            </Link>
            <Link className="hover:text-on-surface transition-colors" href="/guide">
              {content.supportLabel}
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
