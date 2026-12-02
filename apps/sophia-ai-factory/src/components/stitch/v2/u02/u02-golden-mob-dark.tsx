'use client';

import { Link } from '@/navigation';
import type { U02GoldenViewProps } from './u02-contract';

export function U02GoldenMobDark({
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
      className="bg-surface font-body text-on-surface antialiased flex flex-col min-h-screen"
      data-stitch-envelope="mkt-dark"
      data-stitch-variant="U02_MOB_DARK"
    >
      <header className="w-full flex items-center justify-between px-5 py-4 bg-surface">
        <Link className="flex items-center gap-2" href="/">
          <span className="font-headline text-base font-bold tracking-tight text-primary">Sophia AI</span>
          <span className="font-mono text-[11px] px-2 py-0.5 rounded-full bg-surface-container-high text-on-surface-variant">
            {content.brandBadge}
          </span>
        </Link>

        <div className="flex items-center gap-2">
          <button
            aria-label={content.toggleThemeLabel}
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-full bg-surface-container-high/70 text-on-surface-variant hover:text-on-surface transition-colors"
            data-testid="u02-theme-toggle"
            onClick={onToggleTheme}
            type="button"
          >
            <span className="material-symbols-outlined text-[18px]">light_mode</span>
          </button>

          <div
            aria-label="Language Selector"
            className="flex items-center gap-1 bg-surface-container-high/60 rounded-full p-1 border border-outline-variant/20"
          >
            <button
              aria-pressed={!isVi}
              className={
                !isVi
                  ? 'min-h-[44px] min-w-[44px] px-3 inline-flex items-center justify-center rounded-full font-mono text-[11px] font-medium bg-primary text-on-primary transition-all'
                  : 'min-h-[44px] min-w-[44px] px-3 inline-flex items-center justify-center rounded-full font-mono text-[11px] font-medium text-on-surface-variant hover:text-on-surface transition-all'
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
                  ? 'min-h-[44px] min-w-[44px] px-3 inline-flex items-center justify-center rounded-full font-mono text-[11px] font-medium bg-primary text-on-primary transition-all'
                  : 'min-h-[44px] min-w-[44px] px-3 inline-flex items-center justify-center rounded-full font-mono text-[11px] font-medium text-on-surface-variant hover:text-on-surface transition-all'
              }
              onClick={() => onSwitchLocale('vi')}
              type="button"
            >
              VI
            </button>
          </div>
        </div>
      </header>

      <main
        className="flex flex-col relative w-full flex-1 px-5 pb-8 pt-2 bg-surface"
        data-testid="reset-password-page"
      >
        <div className="flex items-center justify-between mb-6 px-1" data-testid="u02-mobile-stepper">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-primary text-on-primary flex items-center justify-center font-mono text-xs font-bold shadow-lg shadow-primary/20">
              {stepMeta.code}
            </div>
            <div className="flex flex-col">
              <span className="font-mono text-[11px] text-primary uppercase tracking-wider">
                {stepMeta.badge}
              </span>
              <span className="text-sm font-medium text-on-surface">{stepMeta.title}</span>
            </div>
          </div>
          <div className="flex items-center gap-1" role="list" aria-label={stepMeta.badge}>
            {[1, 2, 3].map((stepNumber) => (
              <div
                key={stepNumber}
                role="listitem"
                aria-current={stepNumber === stepMeta.index ? 'step' : undefined}
                className={
                  stepNumber === stepMeta.index
                    ? 'w-8 h-1 rounded-full bg-primary transition-all'
                    : stepNumber < stepMeta.index
                      ? 'w-3 h-1 rounded-full bg-primary/70 transition-all'
                      : 'w-3 h-1 rounded-full bg-surface-container-highest transition-all'
                }
              />
            ))}
          </div>
        </div>

        <div className="bg-surface-container-low rounded-[28px] p-6 mb-6 relative overflow-hidden border border-outline-variant/20">
          <div className="absolute -top-24 -right-24 w-48 h-48 bg-primary/10 rounded-full blur-3xl pointer-events-none" />

          <div className="flex items-center gap-3 mb-4">
            <div className="w-12 h-12 rounded-2xl bg-surface-container-high flex items-center justify-center text-primary shrink-0">
              <span className="material-symbols-outlined text-2xl">lock_reset</span>
            </div>
            <div>
              <h1 className="font-headline text-lg font-semibold text-on-surface tracking-tight">
                {content.title}
              </h1>
              <p className="text-xs text-on-surface-variant">{content.overline}</p>
            </div>
          </div>

          <p className="text-sm text-on-surface-variant mb-5 leading-relaxed">
            {content.subtitle}
          </p>

          <div className="mb-5">{formSlot}</div>

          <div className="p-3.5 rounded-xl bg-surface-container-high flex items-start gap-3">
            <span className="material-symbols-outlined text-secondary text-lg mt-0.5 shrink-0">
              verified_user
            </span>
            <div className="flex flex-col">
              <span className="font-mono text-[11px] text-on-surface font-medium">
                {content.trustNoticeTitle}
              </span>
              <p className="text-xs text-on-surface-variant mt-0.5 leading-relaxed">
                {content.trustNoticeBody}
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-center gap-2 text-xs text-on-surface-variant mt-auto py-2">
          <span>{content.rememberedKeyLabel}</span>
          <Link
            className="text-primary font-medium hover:underline inline-flex items-center gap-1"
            href="/login"
          >
            <span>{content.signInLabel}</span>
            <span className="material-symbols-outlined text-sm">login</span>
          </Link>
        </div>
      </main>
    </div>
  );
}
