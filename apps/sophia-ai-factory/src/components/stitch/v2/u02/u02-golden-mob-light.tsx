'use client';

import { Link } from '@/navigation';
import type { U02GoldenViewProps } from './u02-contract';

export function U02GoldenMobLight({
  content,
  activeStep = 'request',
  onSwitchLocale,
  onToggleTheme,
  formSlot,
}: U02GoldenViewProps) {
  const isVi = content.locale === 'vi';
  const stepMeta = content.steps[activeStep];

  return (
    <div
      className="bg-surface text-on-surface font-body antialiased flex flex-col min-h-screen"
      data-stitch-envelope="mkt-light"
      data-stitch-variant="U02_MOB_LIGHT"
    >
      <header className="fixed top-0 inset-x-0 z-50 bg-surface/85 backdrop-blur-xl border-b border-outline-variant/20">
        <div className="h-16 px-5 flex items-center justify-between">
          <Link className="flex items-center gap-2" href="/">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              alt="Sophia AI Logo"
              className="h-7 w-auto object-contain"
              src="/stitch/m01/logo-light.png"
            />
            <span className="font-headline text-base text-on-surface font-semibold">Sophia AI</span>
          </Link>

          <div className="flex items-center gap-2">
            <button
              aria-label={content.toggleThemeLabel}
              className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-full bg-surface-container text-on-surface-variant hover:text-on-surface transition-colors"
              data-testid="u02-theme-toggle"
              onClick={onToggleTheme}
              type="button"
            >
              <span className="material-symbols-outlined text-[18px]">dark_mode</span>
            </button>

            <div
              aria-label="Language Selector"
              className="flex items-center bg-surface-container rounded-full p-0.5 border border-outline-variant/30"
            >
              <button
                aria-pressed={!isVi}
                className={
                  !isVi
                    ? 'min-h-[44px] min-w-[44px] px-3 inline-flex items-center justify-center rounded-full font-mono text-[11px] font-medium bg-primary text-on-primary'
                    : 'min-h-[44px] min-w-[44px] px-3 inline-flex items-center justify-center rounded-full font-mono text-[11px] font-medium text-on-surface-variant'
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
                    ? 'min-h-[44px] min-w-[44px] px-3 inline-flex items-center justify-center rounded-full font-mono text-[11px] font-medium bg-primary text-on-primary'
                    : 'min-h-[44px] min-w-[44px] px-3 inline-flex items-center justify-center rounded-full font-mono text-[11px] font-medium text-on-surface-variant'
                }
                onClick={() => onSwitchLocale('vi')}
                type="button"
              >
                VI
              </button>
            </div>
          </div>
        </div>
      </header>

      <main
        className="flex flex-col relative w-full px-5 pt-20 pb-10 bg-surface flex-1"
        data-testid="reset-password-page"
      >
        <div className="mb-6 flex items-center justify-between" data-testid="u02-mobile-stepper">
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-1 rounded-md bg-primary/10 text-primary font-mono text-[11px] font-semibold">
              {stepMeta.code} · {stepMeta.badge}
            </span>
            <span className="text-on-surface-variant font-mono text-xs">{stepMeta.title}</span>
          </div>
          <div className="flex items-center gap-1.5" role="list" aria-label={stepMeta.badge}>
            {[1, 2, 3].map((stepNumber) => (
              <div
                key={stepNumber}
                role="listitem"
                aria-current={stepNumber === stepMeta.index ? 'step' : undefined}
                className={
                  stepNumber === stepMeta.index
                    ? 'w-4 h-2 rounded-full bg-primary transition-all'
                    : stepNumber < stepMeta.index
                      ? 'w-2 h-2 rounded-full bg-primary/70 transition-all'
                      : 'w-2 h-2 rounded-full bg-surface-container-highest transition-all'
                }
              />
            ))}
          </div>
        </div>

        <div className="bg-surface-container-lowest rounded-3xl p-6 shadow-sm border border-outline-variant/25 mb-6">
          <div className="mb-5">
            <div className="w-12 h-12 rounded-2xl bg-primary/10 flex items-center justify-center text-primary mb-4">
              <span className="material-symbols-outlined">lock_reset</span>
            </div>
            <h1 className="font-headline text-2xl font-semibold text-on-surface mb-1.5">{content.title}</h1>
            <p className="text-sm text-on-surface-variant leading-relaxed">{content.subtitle}</p>
          </div>

          {formSlot}
        </div>

        <div className="flex items-center justify-center">
          <Link
            className="inline-flex items-center gap-1.5 text-primary font-medium text-sm hover:underline"
            href="/login"
          >
            <span className="material-symbols-outlined text-sm">arrow_back</span>
            <span>{content.backToSignInLabel}</span>
          </Link>
        </div>

        <Link
          className="mt-8 p-4 rounded-2xl bg-surface-container-low flex items-center gap-3.5 hover:bg-surface-container transition-colors"
          href="/guide"
        >
          <div className="w-10 h-10 rounded-full bg-surface-container-highest flex items-center justify-center text-on-surface-variant shrink-0">
            <span className="material-symbols-outlined">support_agent</span>
          </div>
          <div className="min-w-0">
            <p className="text-sm font-medium text-on-surface truncate">
              {content.supportCardTitle}
            </p>
            <p className="text-xs text-on-surface-variant truncate">{content.supportCardBody}</p>
          </div>
        </Link>
      </main>
    </div>
  );
}
