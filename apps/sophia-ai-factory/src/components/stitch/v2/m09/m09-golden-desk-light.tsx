'use client';

import { Link } from '@/navigation';
import type { M09GoldenViewProps } from './m09-contract';

export function M09GoldenDeskLight({
  content,
  interactiveGuideSlot,
  aeoSlot,
  onSwitchLocale,
  onToggleTheme,
}: M09GoldenViewProps) {
  const isVi = content.locale === 'vi';

  return (
    <div
      className="bg-surface font-sans text-on-surface antialiased min-h-screen flex flex-col selection:bg-primary/20 selection:text-on-surface"
      data-stitch-envelope="mkt-light"
      data-stitch-variant="M09_DESK_LIGHT"
    >
      <header className="fixed top-0 w-full z-50 bg-surface/85 backdrop-blur-xl shadow-[0_1px_8px_rgba(15,23,42,0.08)]">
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
            className="hidden lg:flex items-center gap-1 bg-surface-container/80 p-1.5 rounded-pill"
          >
            {content.navLinks.map((item) => (
              <Link
                key={item.id}
                aria-current={item.active ? 'page' : undefined}
                className={
                  item.active
                    ? 'min-h-[44px] inline-flex items-center px-4 py-2 rounded-pill text-sm font-semibold text-on-surface bg-surface-container-lowest shadow-sm transition-all'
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
              className="inline-flex items-center bg-surface-container p-1 rounded-pill text-xs font-mono font-medium"
              role="group"
            >
              <button
                aria-pressed={isVi}
                className={
                  isVi
                    ? 'min-w-[44px] min-h-[44px] px-2.5 rounded-pill bg-surface-container-lowest text-on-surface shadow-sm'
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
                    ? 'min-w-[44px] min-h-[44px] px-2.5 rounded-pill bg-surface-container-lowest text-on-surface shadow-sm'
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
              className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-full bg-surface-container text-on-surface-variant hover:text-on-surface transition-colors"
              data-testid="m09-theme-toggle"
              onClick={onToggleTheme}
              type="button"
            >
              <span className="material-symbols-outlined text-[20px]">dark_mode</span>
            </button>
            <Link
              className="min-h-[44px] inline-flex items-center px-5 rounded-pill bg-primary text-on-primary text-sm font-semibold hover:brightness-110 transition-all"
              href={content.studioLoginHref}
            >
              {content.ctaSecondary}
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1 pt-28 pb-20">
        <div className="max-w-7xl mx-auto px-6 lg:px-12 grid grid-cols-1 lg:grid-cols-[240px_minmax(0,1fr)] gap-10">
          <aside className="hidden lg:block">
            <div className="sticky top-28 rounded-2xl bg-surface-container-lowest p-5 border border-outline-variant/40 shadow-sm space-y-4">
              <p className="font-mono text-[11px] uppercase tracking-widest text-on-surface-variant">
                {content.tocHeading}
              </p>
              <nav aria-label="Guide Sections" className="space-y-1.5">
                {content.tocItems.map((item) => (
                  <a
                    key={item.id}
                    className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-on-surface-variant hover:text-on-surface hover:bg-surface-container transition-colors"
                    href={item.href}
                  >
                    <span className="font-mono text-xs text-primary font-semibold">{item.step}</span>
                    <span className="font-sans">{item.label}</span>
                  </a>
                ))}
              </nav>
              <div className="pt-3 border-t border-outline-variant/30">
                <Link
                  className="min-h-[44px] w-full inline-flex items-center justify-center gap-2 rounded-pill bg-surface-container px-4 text-xs font-semibold text-on-surface hover:bg-primary hover:text-on-primary transition-colors"
                  href="/dashboard"
                >
                  <span className="material-symbols-outlined text-[16px]">arrow_back</span>
                  <span>{content.backToDashboardLabel}</span>
                </Link>
              </div>
            </div>
          </aside>

          <div className="min-w-0 space-y-14">
            <section className="rounded-[28px] bg-surface-container-lowest p-8 lg:p-10 border border-outline-variant/40 shadow-sm space-y-6">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-2 px-3 py-1 rounded-pill bg-primary/10 text-primary font-mono text-xs uppercase tracking-wider">
                  <span className="w-2 h-2 rounded-full bg-primary" />
                  {content.eyebrowPrimary}
                </span>
                <span className="inline-flex items-center px-3 py-1 rounded-pill bg-surface-container text-on-surface-variant font-mono text-xs uppercase tracking-wider">
                  {content.eyebrowSecondary}
                </span>
              </div>

              <h1
                className={`font-sans font-bold text-4xl lg:text-5xl tracking-tight text-on-surface ${
                  isVi ? 'leading-[1.32]' : 'leading-[1.12]'
                }`}
              >
                {content.heroTitleLead}
                <span className="text-primary">{content.heroTitleAccent}</span>
              </h1>

              <p className="text-base lg:text-lg text-on-surface-variant max-w-3xl leading-relaxed">
                {content.heroSubtitle}
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Link
                  className="min-h-[44px] inline-flex items-center gap-2 px-6 rounded-pill bg-primary text-on-primary text-sm font-semibold hover:brightness-110 transition-all"
                  href={content.setupWizardHref}
                >
                  <span>{content.ctaPrimary}</span>
                  <span className="material-symbols-outlined text-[18px]">arrow_forward</span>
                </Link>
                <a
                  className="min-h-[44px] inline-flex items-center gap-2 px-6 rounded-pill bg-surface-container text-on-surface text-sm font-semibold hover:bg-surface-container-high transition-colors"
                  href="#interactive-workbench"
                >
                  <span>{content.workbenchHeading}</span>
                </a>
              </div>
            </section>

            <section id="byok-keys" className="scroll-mt-28 space-y-5">
              <div className="space-y-2">
                <p className="font-mono text-xs uppercase tracking-widest text-primary">
                  {content.step1Eyebrow}
                </p>
                <h2 className="font-sans font-bold text-2xl lg:text-3xl text-on-surface">
                  {content.step1Heading}
                </h2>
                <p className="text-sm lg:text-base text-on-surface-variant max-w-3xl">
                  {content.step1Body}
                </p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {content.providerKeys.map((item) => (
                  <div
                    key={item.provider}
                    className="rounded-2xl bg-surface-container-lowest p-5 border border-outline-variant/40 shadow-sm space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-sans font-semibold text-base text-on-surface">
                        {item.provider}
                      </span>
                      <span className="px-2.5 py-0.5 rounded-pill bg-primary/10 text-primary font-mono text-[11px] font-semibold">
                        BYOK
                      </span>
                    </div>
                    <p className="text-sm text-on-surface-variant">{item.role}</p>
                    <code className="block rounded-lg bg-surface-container px-3 py-2 font-mono text-xs text-tertiary">
                      {item.envHint}
                    </code>
                  </div>
                ))}
              </div>
            </section>

            <section id="telegram" className="scroll-mt-28 space-y-5">
              <div className="space-y-2">
                <p className="font-mono text-xs uppercase tracking-widest text-primary">
                  {content.step2Eyebrow}
                </p>
                <h2 className="font-sans font-bold text-2xl lg:text-3xl text-on-surface">
                  {content.step2Heading}
                </h2>
                <p className="text-sm lg:text-base text-on-surface-variant max-w-3xl">
                  {content.step2Body}
                </p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {content.telegramCommands.map((cmd) => (
                  <div
                    key={cmd.command}
                    className="rounded-2xl bg-surface-container-lowest p-5 border border-outline-variant/40 shadow-sm space-y-2"
                  >
                    <code className="inline-block font-mono text-sm font-semibold text-primary">
                      {cmd.command}
                    </code>
                    <p className="text-sm text-on-surface-variant">{cmd.description}</p>
                  </div>
                ))}
              </div>
            </section>

            <section id="edge-health" className="scroll-mt-28 space-y-5">
              <div className="space-y-2">
                <p className="font-mono text-xs uppercase tracking-widest text-primary">
                  {content.step3Eyebrow}
                </p>
                <h2 className="font-sans font-bold text-2xl lg:text-3xl text-on-surface">
                  {content.step3Heading}
                </h2>
                <p className="text-sm lg:text-base text-on-surface-variant max-w-3xl">
                  {content.step3Body}
                </p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {content.verificationRoutes.map((route) => (
                  <a
                    key={route.path}
                    className="rounded-2xl bg-surface-container-lowest p-5 border border-outline-variant/40 shadow-sm hover:border-primary/60 transition-colors space-y-2 block"
                    href={route.path}
                  >
                    <div className="flex items-center gap-2 font-mono text-xs">
                      <span className="px-2 py-0.5 rounded bg-primary/10 text-primary font-semibold">
                        {route.method}
                      </span>
                      <span className="text-on-surface">{route.path}</span>
                    </div>
                    <p className="text-sm text-on-surface-variant">{route.description}</p>
                  </a>
                ))}
              </div>
            </section>

            <section id="launch-checklist" className="scroll-mt-28 space-y-5">
              <div className="space-y-2">
                <p className="font-mono text-xs uppercase tracking-widest text-primary">
                  {content.step4Eyebrow}
                </p>
                <h2 className="font-sans font-bold text-2xl lg:text-3xl text-on-surface">
                  {content.step4Heading}
                </h2>
                <p className="text-sm lg:text-base text-on-surface-variant max-w-3xl">
                  {content.step4Body}
                </p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {content.checklistItems.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-2xl bg-surface-container-lowest p-5 border border-outline-variant/40 shadow-sm space-y-2"
                  >
                    <div className="flex items-center gap-2 text-primary">
                      <span className="material-symbols-outlined text-[20px]">check_circle</span>
                      <h3 className="font-sans font-semibold text-base text-on-surface">
                        {item.title}
                      </h3>
                    </div>
                    <p className="text-sm text-on-surface-variant">{item.detail}</p>
                  </div>
                ))}
              </div>
            </section>

            <section id="interactive-workbench" className="scroll-mt-28 space-y-6">
              <div className="space-y-2">
                <p className="font-mono text-xs uppercase tracking-widest text-primary">
                  {content.workbenchEyebrow}
                </p>
                <h2 className="font-sans font-bold text-2xl lg:text-3xl text-on-surface">
                  {content.workbenchHeading}
                </h2>
              </div>
              <div className="v3-core rounded-[28px] bg-surface-container-lowest p-6 lg:p-8 border border-outline-variant/40 shadow-sm">
                {interactiveGuideSlot}
              </div>
            </section>

            <section className="rounded-[28px] bg-surface-container p-8 border border-outline-variant/40 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
              <div className="space-y-2 max-w-2xl">
                <h2 className="font-sans font-bold text-2xl text-on-surface">
                  {content.ctaBannerHeading}
                </h2>
                <p className="text-sm lg:text-base text-on-surface-variant">
                  {content.ctaBannerBody}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <Link
                  className="min-h-[44px] inline-flex items-center px-6 rounded-pill bg-primary text-on-primary text-sm font-semibold hover:brightness-110 transition-all"
                  href={content.setupWizardHref}
                >
                  {content.ctaBannerPrimary}
                </Link>
                <Link
                  className="min-h-[44px] inline-flex items-center px-6 rounded-pill bg-surface-container-lowest text-on-surface text-sm font-semibold border border-outline-variant/40 hover:bg-surface-container-high transition-colors"
                  href="/pricing"
                >
                  {content.ctaBannerSecondary}
                </Link>
              </div>
            </section>

            <div className="v3-core">{aeoSlot}</div>
          </div>
        </div>
      </main>

      <footer className="border-t border-outline-variant/30 bg-surface-container-lowest py-10">
        <div className="max-w-7xl mx-auto px-6 lg:px-12 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-on-surface-variant">
          <span className="font-mono">© 2026 Sophia AI Factory.</span>
          <div className="flex items-center gap-6">
            <Link className="hover:text-on-surface transition-colors" href="/privacy">
              {isVi ? 'Bảo mật' : 'Privacy'}
            </Link>
            <Link className="hover:text-on-surface transition-colors" href="/terms">
              {isVi ? 'Điều khoản' : 'Terms'}
            </Link>
            <Link className="hover:text-on-surface transition-colors" href="/benchmarks">
              {isVi ? 'Hiệu suất' : 'Benchmarks'}
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
