'use client';

import { Link } from '@/navigation';
import { StatusBadge } from '@/app/[locale]/benchmarks/components/status-badge';
import { ProviderComparisonTable } from '@/app/[locale]/benchmarks/components/provider-comparison-table';
import { ArchitectureNotes } from '@/app/[locale]/benchmarks/components/architecture-notes';
import type { M06Content, M06GoldenViewProps, M06Locale } from './m06-contract';

function M06DeskLightHeader({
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
    <header className="fixed top-0 left-0 right-0 z-50 bg-surface/90 backdrop-blur-xl shadow-[0_1px_8px_rgba(30,27,75,0.06)]">
      <div className="h-20 max-w-[1440px] mx-auto px-margin flex items-center justify-between gap-6">
        <Link className="min-h-[44px] inline-flex items-center gap-3 shrink-0" href="/">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            alt="Sophia AI Factory Logo"
            className="w-8 h-8 rounded-full object-cover"
            src="/stitch/m01/logo-light.png"
          />
          <div className="flex flex-col">
            <span className="font-sans font-bold text-sm leading-none tracking-tight text-on-surface uppercase">
              {content.brandTitle}
            </span>
            <span className="font-mono text-[10px] uppercase tracking-widest text-on-surface-variant">
              {content.brandSubtitle}
            </span>
          </div>
        </Link>

        <nav
          aria-label="Primary"
          className="hidden lg:flex items-center gap-1 bg-surface-container-low p-1 rounded-full"
        >
          {content.navLinks.map((item) => (
            <Link
              key={item.id}
              aria-current={item.active ? 'page' : undefined}
              className={
                item.active
                  ? 'min-h-[44px] inline-flex items-center px-4 rounded-full bg-surface-container-high text-primary font-semibold text-sm transition-colors'
                  : 'min-h-[44px] inline-flex items-center px-4 rounded-full text-sm text-on-surface-variant hover:text-on-surface hover:bg-surface-container transition-colors'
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
            className="inline-flex items-center bg-surface-container rounded-full p-1"
            role="group"
          >
            <button
              aria-pressed={isVi}
              className={
                isVi
                  ? 'min-w-[44px] min-h-[44px] px-2.5 rounded-full font-sans text-xs font-semibold bg-surface-container-lowest text-primary shadow-sm'
                  : 'min-w-[44px] min-h-[44px] px-2.5 rounded-full font-sans text-xs font-semibold text-on-surface-variant hover:text-on-surface transition-colors'
              }
              onClick={() => onSwitchLocale('vi')}
              type="button"
            >
              VI
            </button>
            <span className="text-outline-variant text-xs">|</span>
            <button
              aria-pressed={!isVi}
              className={
                !isVi
                  ? 'min-w-[44px] min-h-[44px] px-2.5 rounded-full font-sans text-xs font-semibold bg-surface-container-lowest text-primary shadow-sm'
                  : 'min-w-[44px] min-h-[44px] px-2.5 rounded-full font-sans text-xs font-semibold text-on-surface-variant hover:text-on-surface transition-colors'
              }
              onClick={() => onSwitchLocale('en')}
              type="button"
            >
              EN
            </button>
          </div>
          <button
            aria-label={isVi ? 'Đổi giao diện Sáng/Tối' : 'Toggle theme'}
            className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-full text-on-surface-variant hover:bg-surface-container transition-colors"
            data-testid="m06-theme-toggle"
            onClick={onToggleTheme}
            type="button"
          >
            <span className="material-symbols-outlined text-[20px]">dark_mode</span>
          </button>
          <Link
            className="hidden sm:inline-flex items-center justify-center min-h-[44px] px-5 rounded-full bg-primary-container hover:bg-primary text-on-primary text-sm font-semibold transition-all shadow-sm"
            href={content.studioLoginHref}
          >
            <span>{content.ctaSecondary}</span>
          </Link>
        </div>
      </div>
    </header>
  );
}

function M06DeskLightAuditCta({ content }: { content: M06Content }) {
  return (
    <section className="rounded-[28px] bg-surface-container p-8 lg:p-12 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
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
          className="inline-flex items-center gap-2 min-h-[48px] px-6 rounded-full bg-primary-container hover:bg-primary text-on-primary font-sans text-sm font-semibold transition-all shadow-sm"
          href={content.githubDemoUrl}
          rel="noopener noreferrer"
          target="_blank"
        >
          <span>{content.auditCtaPrimary}</span>
          <span className="material-symbols-outlined text-[18px]">open_in_new</span>
        </a>
        <Link
          className="inline-flex items-center gap-2 min-h-[48px] px-6 rounded-full bg-surface-container-lowest text-primary hover:bg-surface-container-low font-sans text-sm font-semibold transition-all shadow-sm"
          href="/guide"
        >
          <span>{content.auditCtaSecondary}</span>
        </Link>
      </div>
    </section>
  );
}

export function M06GoldenDeskLight({
  content,
  benchmarks,
  providers,
  onSwitchLocale,
  onToggleTheme,
}: M06GoldenViewProps) {
  const isVi = content.locale === 'vi';

  return (
    <div
      className="bg-surface text-on-surface font-sans min-h-screen flex flex-col antialiased selection:bg-surface-container-high selection:text-primary"
      data-stitch-envelope="mkt-light"
      data-stitch-variant="M06_DESK_LIGHT"
    >
      <M06DeskLightHeader
        content={content}
        isVi={isVi}
        onSwitchLocale={onSwitchLocale}
        onToggleTheme={onToggleTheme}
      />

      <main className="w-full pt-20 bg-surface flex-1">
        <div className="max-w-[1440px] mx-auto px-margin w-full flex flex-col gap-12 pb-16">
          {/* SECTION 1: HERO */}
          <section className="flex flex-col items-start pt-10">
            <div className="inline-flex items-center gap-2 bg-emerald-50 text-emerald-800 px-3.5 py-1.5 rounded-full font-sans tabular-nums text-xs font-semibold tracking-wide shadow-sm">
              <span className="inline-block w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span>
                {content.eyebrowPrimary} · {content.eyebrowSecondary}
              </span>
            </div>

            <h1
              className={`mt-5 font-sans text-4xl md:text-5xl lg:text-6xl text-on-surface tracking-tight font-extrabold max-w-5xl ${
                isVi ? 'leading-[1.32]' : 'leading-tight'
              }`}
            >
              {content.heroTitleLead}
              <span className="text-primary-container">{content.heroTitleAccent}</span>
            </h1>

            <p className="mt-4 font-sans text-base lg:text-lg text-on-surface-variant max-w-3xl leading-relaxed">
              {content.heroSubtitle}
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-4">
              <a
                className="inline-flex items-center gap-2 bg-primary-container hover:bg-primary text-on-primary font-sans text-sm font-semibold min-h-[48px] px-6 py-3 rounded-full shadow-md transition-all"
                href={content.githubDemoUrl}
                rel="noopener noreferrer"
                target="_blank"
              >
                <span className="material-symbols-outlined text-[18px]">code</span>
                <span>{content.ctaPrimary}</span>
                <span className="material-symbols-outlined text-[18px]">open_in_new</span>
              </a>
              <a
                className="inline-flex items-center gap-2 bg-surface-container hover:bg-surface-container-high text-on-surface font-sans text-sm font-semibold min-h-[48px] px-6 py-3 rounded-full transition-all"
                href="#endpoints"
              >
                <span className="material-symbols-outlined text-primary text-[18px]">
                  terminal
                </span>
                <span>{content.endpointsHeading}</span>
              </a>
            </div>
          </section>

          {/* SECTION 2: 6 CORE PLATFORM BENCHMARKS */}
          <section className="flex flex-col gap-5" id="metrics">
            <div className="flex flex-col gap-1">
              <span className="font-sans tabular-nums text-xs uppercase tracking-wider text-primary font-bold">
                {content.metricsEyebrow}
              </span>
              <h2 className="font-sans text-2xl lg:text-3xl font-bold text-on-surface">
                {content.metricsHeading}
              </h2>
              <p className="font-sans text-sm text-on-surface-variant max-w-2xl">
                {content.metricsSubheading}
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {benchmarks.map((item) => (
                <div
                  key={item.metric}
                  className="bg-surface-container-lowest rounded-[28px] p-6 shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between gap-4"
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

          {/* SECTION 3: MULTI-PROVIDER COMPARISON */}
          <section
            className="bg-surface-container-lowest text-on-surface border border-outline-variant/30 rounded-[28px] p-8 lg:p-10 shadow-sm"
            id="providers"
          >
            <div className="mb-4">
              <span className="font-sans tabular-nums text-xs uppercase tracking-wider text-primary font-semibold">
                {content.providersEyebrow}
              </span>
            </div>
            <ProviderComparisonTable providers={providers} isVi={isVi} />
          </section>

          {/* SECTION 4: ARCHITECTURE NOTES & PUBLIC ENDPOINTS */}
          <section className="flex flex-col gap-8" id="architecture">
            <ArchitectureNotes isVi={isVi} />

            <div className="flex flex-col gap-5" id="endpoints">
              <div className="space-y-1">
                <span className="font-sans tabular-nums text-xs uppercase tracking-wider text-primary font-bold">
                  {content.endpointsEyebrow}
                </span>
                <h2 className="font-sans font-bold text-xl text-on-surface">
                  {content.endpointsHeading}
                </h2>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {content.endpoints.map((ep) => (
                  <a
                    key={ep.path}
                    className="bg-surface-container-lowest border border-outline-variant/30 rounded-[28px] p-5 shadow-sm hover:shadow-md transition-shadow flex flex-col gap-2"
                    href={ep.href}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-semibold text-primary bg-surface-container px-2.5 py-1 rounded-full">
                        {ep.method} {ep.path}
                      </span>
                      <span className="material-symbols-outlined text-[16px] text-primary">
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
          <M06DeskLightAuditCta content={content} />
        </div>
      </main>

      <footer className="w-full bg-surface-container-low py-10">
        <div className="max-w-[1440px] mx-auto px-margin flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-on-surface-variant">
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
