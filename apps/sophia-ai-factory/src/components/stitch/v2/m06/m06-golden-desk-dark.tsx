'use client';

import { Link } from '@/navigation';
import { StatusBadge } from '@/app/[locale]/benchmarks/components/status-badge';
import { ProviderComparisonTable } from '@/app/[locale]/benchmarks/components/provider-comparison-table';
import { ArchitectureNotes } from '@/app/[locale]/benchmarks/components/architecture-notes';
import type { M06Content, M06GoldenViewProps, M06Locale } from './m06-contract';

function M06DeskDarkHeader({
  content,
  isVi,
  onSwitchLocale,
  onToggleTheme,
}: {
  content: M06Content;
  isVi: boolean;
  onSwitchLocale: (next: M06Locale) => void;
  onToggleTheme: () => void;
}) {
  return (
    <header className="fixed top-0 w-full z-50 bg-surface/80 backdrop-blur-xl shadow-[0_1px_8px_rgba(0,0,0,0.35)]">
      <div className="h-20 max-w-7xl mx-auto px-6 lg:px-12 flex items-center justify-between gap-6">
        <Link className="min-h-[44px] inline-flex items-center gap-3 shrink-0" href="/">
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
            <span className="font-mono text-[10px] text-on-surface-variant tracking-wider uppercase leading-none">
              {content.brandSubtitle}
            </span>
          </div>
        </Link>

        <nav
          aria-label="Primary"
          className="hidden lg:flex items-center gap-1 bg-surface-container/60 p-1.5 rounded-pill"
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
            className="inline-flex items-center bg-surface-container-low p-1 rounded-pill text-xs font-sans font-medium"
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
            className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-full bg-surface-container text-on-surface-variant hover:text-on-surface transition-colors"
            data-testid="m06-theme-toggle"
            onClick={onToggleTheme}
            type="button"
          >
            <span className="material-symbols-outlined text-[20px]">light_mode</span>
          </button>
          <Link
            className="hidden sm:inline-flex items-center justify-center gap-2 min-h-[44px] px-5 rounded-pill bg-primary hover:bg-primary-container text-on-primary text-sm font-semibold transition-all shadow-sm"
            href={content.studioLoginHref}
          >
            <span>{content.ctaSecondary}</span>
          </Link>
        </div>
      </div>
    </header>
  );
}

function M06DeskDarkAuditCta({ content }: { content: M06Content }) {
  return (
    <>
      {/* SECTION 5: AUDIT CTA */}
      <section className="max-w-7xl mx-auto px-6 lg:px-12 py-12 w-full">
        <div className="rounded-card bg-gradient-to-br from-surface-container-low via-surface-container to-surface-container-high p-8 lg:p-12 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <h2 className="font-sans font-bold text-2xl text-on-surface">
              {content.auditCtaHeading}
            </h2>
            <p className="font-sans text-sm text-on-surface-variant leading-relaxed">
              {content.auditCtaBody}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <a
              className="inline-flex items-center gap-2 min-h-[48px] px-6 rounded-pill bg-primary hover:bg-primary-container text-on-primary font-sans text-sm font-semibold transition-all"
              href={content.githubDemoUrl}
              rel="noopener noreferrer"
              target="_blank"
            >
              <span>{content.auditCtaPrimary}</span>
              <span className="material-symbols-outlined text-[18px]">open_in_new</span>
            </a>
            <Link
              className="inline-flex items-center gap-2 min-h-[48px] px-6 rounded-pill bg-surface text-on-surface hover:bg-surface-container font-sans text-sm font-semibold transition-all"
              href="/guide"
            >
              <span>{content.auditCtaSecondary}</span>
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}

export function M06GoldenDeskDark({
  content,
  benchmarks,
  providers,
  onSwitchLocale,
  onToggleTheme,
}: M06GoldenViewProps) {
  const isVi = content.locale === 'vi';

  return (
    <div
      className="bg-surface font-sans text-on-surface antialiased min-h-screen flex flex-col selection:bg-primary/30 selection:text-on-surface"
      data-stitch-envelope="mkt-dark"
      data-stitch-variant="M06_DESK_DARK"
    >
      <M06DeskDarkHeader
        content={content}
        isVi={isVi}
        onSwitchLocale={onSwitchLocale}
        onToggleTheme={onToggleTheme}
      />

      <main className="w-full pt-20 bg-surface flex-1">
        <div className="relative w-full overflow-hidden">
          <div className="pointer-events-none absolute -top-32 left-1/2 -translate-x-1/2 w-[900px] h-[340px] bg-gradient-to-b from-primary/15 via-primary/5 to-transparent blur-3xl -z-10" />
          <div className="pointer-events-none absolute top-24 right-12 w-80 h-80 bg-tertiary/10 rounded-full blur-[100px] -z-10" />

          {/* SECTION 1: HERO */}
          <section className="max-w-7xl mx-auto px-6 lg:px-12 pt-12 pb-14 w-full">
            <div className="flex flex-col items-start gap-6 max-w-4xl">
              <div className="inline-flex items-center gap-2.5 px-4 py-1.5 rounded-pill bg-surface-container-low text-xs font-sans tabular-nums text-on-surface shadow-sm">
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
                </span>
                <span className="tracking-wider uppercase font-semibold text-emerald-400">
                  {content.eyebrowPrimary}
                </span>
                <span className="text-on-surface-variant">·</span>
                <span className="text-tertiary font-medium uppercase tracking-wider">
                  {content.eyebrowSecondary}
                </span>
              </div>

              <h1
                className={`font-sans font-bold text-4xl sm:text-5xl lg:text-6xl text-on-surface tracking-tight ${
                  isVi ? 'leading-[1.32]' : 'leading-[1.12]'
                }`}
              >
                {content.heroTitleLead}
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-on-surface via-primary to-tertiary">
                  {content.heroTitleAccent}
                </span>
              </h1>

              <p className="font-sans text-base sm:text-lg text-on-surface-variant max-w-3xl leading-relaxed">
                {content.heroSubtitle}
              </p>

              <div className="flex flex-wrap items-center gap-4 pt-2">
                <a
                  className="inline-flex items-center gap-2.5 min-h-[48px] px-6 py-3 rounded-pill bg-primary hover:bg-primary-container text-on-primary font-sans text-sm font-semibold transition-all shadow-lg"
                  href={content.githubDemoUrl}
                  rel="noopener noreferrer"
                  target="_blank"
                >
                  <span className="material-symbols-outlined text-[20px]">code</span>
                  <span>{content.ctaPrimary}</span>
                </a>
                <a
                  className="inline-flex items-center gap-2 min-h-[48px] px-6 py-3 rounded-pill bg-surface-container-high hover:bg-surface-container text-on-surface font-sans text-sm font-medium transition-all"
                  href="#endpoints"
                >
                  <span className="material-symbols-outlined text-primary text-[18px]">
                    terminal
                  </span>
                  <span>{content.endpointsHeading}</span>
                </a>
              </div>
            </div>
          </section>

          {/* SECTION 2: 6 CORE PLATFORM BENCHMARKS */}
          <section className="max-w-7xl mx-auto px-6 lg:px-12 py-10 w-full" id="metrics">
            <div className="flex flex-col gap-2 mb-8">
              <span className="font-sans tabular-nums text-xs uppercase tracking-widest text-primary font-semibold">
                {content.metricsEyebrow}
              </span>
              <h2 className="font-sans font-bold text-2xl lg:text-3xl text-on-surface">
                {content.metricsHeading}
              </h2>
              <p className="font-sans text-sm text-on-surface-variant max-w-2xl">
                {content.metricsSubheading}
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {benchmarks.map((item) => (
                <div
                  key={item.metric}
                  className="rounded-card bg-surface-container-low p-6 shadow-md hover:bg-surface-container-high transition-colors flex flex-col justify-between gap-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <span className="font-sans tabular-nums text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
                      {item.metric}
                    </span>
                    <StatusBadge status={item.status} />
                  </div>
                  <div className="font-sans tabular-nums text-2xl font-bold text-on-surface">
                    {item.value}
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* SECTION 3: MULTI-PROVIDER COMPARISON TABLE */}
          <section className="max-w-7xl mx-auto px-6 lg:px-12 py-10 w-full" id="providers">
            <div className="rounded-card bg-surface-container-low p-8 lg:p-10 shadow-xl">
              <div className="mb-6">
                <span className="font-sans tabular-nums text-xs uppercase tracking-widest text-tertiary font-semibold">
                  {content.providersEyebrow}
                </span>
              </div>
              <ProviderComparisonTable providers={providers} isVi={isVi} />
            </div>
          </section>

          {/* SECTION 4: ARCHITECTURE NOTES & PUBLIC ENDPOINTS */}
          <section className="max-w-7xl mx-auto px-6 lg:px-12 py-10 w-full" id="architecture">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              <div className="lg:col-span-7">
                <ArchitectureNotes isVi={isVi} />
              </div>

              <div className="lg:col-span-5 flex flex-col gap-4" id="endpoints">
                <div className="space-y-1">
                  <span className="font-sans tabular-nums text-xs uppercase tracking-widest text-primary font-semibold">
                    {content.endpointsEyebrow}
                  </span>
                  <h2 className="font-sans font-bold text-xl text-on-surface">
                    {content.endpointsHeading}
                  </h2>
                </div>
                {content.endpoints.map((ep) => (
                  <a
                    key={ep.path}
                    className="rounded-card bg-surface-container-low hover:bg-surface-container-high p-5 transition-colors flex flex-col gap-2"
                    href={ep.href}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-semibold text-primary px-2.5 py-1 rounded-md bg-primary/10">
                        {ep.method} {ep.path}
                      </span>
                      <span className="material-symbols-outlined text-[16px] text-on-surface-variant">
                        arrow_outward
                      </span>
                    </div>
                    <h3 className="font-sans font-semibold text-sm text-on-surface">
                      {ep.title}
                    </h3>
                    <p className="font-sans text-xs text-on-surface-variant leading-relaxed">
                      {ep.description}
                    </p>
                  </a>
                ))}
              </div>
            </div>
          </section>

          {/* SECTION 5: AUDIT CTA */}
          <M06DeskDarkAuditCta content={content} />
        </div>
      </main>

      <footer className="w-full bg-surface-container-low border-t border-surface-container-high/60 py-10">
        <div className="max-w-7xl mx-auto px-6 lg:px-12 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-on-surface-variant">
          <div className="font-sans">© 2026 Sophia AI Factory.</div>
          <div className="flex flex-wrap items-center gap-6">
            <Link className="min-h-[44px] inline-flex items-center hover:text-on-surface transition-colors" href="/features">
              {isVi ? 'Tính năng' : 'Features'}
            </Link>
            <Link className="min-h-[44px] inline-flex items-center hover:text-on-surface transition-colors" href="/pricing">
              {isVi ? 'Bảng giá' : 'Pricing'}
            </Link>
            <Link className="min-h-[44px] inline-flex items-center hover:text-on-surface transition-colors" href="/privacy">
              {isVi ? 'Bảo mật' : 'Privacy'}
            </Link>
            <Link className="min-h-[44px] inline-flex items-center hover:text-on-surface transition-colors" href="/terms">
              {isVi ? 'Điều khoản' : 'Terms'}
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
