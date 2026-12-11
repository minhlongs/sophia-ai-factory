'use client';

import { Link } from '@/navigation';
import { StatusBadge } from '@/app/[locale]/benchmarks/components/status-badge';
import { ProviderComparisonTable } from '@/app/[locale]/benchmarks/components/provider-comparison-table';
import { ArchitectureNotes } from '@/app/[locale]/benchmarks/components/architecture-notes';
import type { M06Content, M06GoldenViewProps, M06Locale } from './m06-contract';

function M06MobDarkHeader({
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
    <header className="fixed top-0 inset-x-0 z-50 bg-surface/85 backdrop-blur-xl shadow-[0_1px_8px_rgba(0,0,0,0.5)] pt-safe">
      <div className="h-16 px-4 flex items-center justify-between gap-2">
        <Link className="min-h-[44px] inline-flex items-center gap-2.5 min-w-0" href="/">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            alt="Sophia AI Factory Logo"
            className="h-7 w-auto object-contain shrink-0"
            src="/stitch/m01/logo-dark.png"
          />
          <div className="flex flex-col min-w-0">
            <span className="font-sans font-bold text-sm tracking-tight text-on-surface truncate">
              Sophia
            </span>
            <span className="text-[10px] font-mono text-tertiary uppercase tracking-wider truncate">
              {isVi ? 'Hiệu suất' : 'Benchmarks'}
            </span>
          </div>
        </Link>

        <div className="flex items-center gap-1.5 shrink-0">
          <div
            aria-label="Language Selector"
            className="flex items-center bg-surface-container-low rounded-full p-0.5"
            role="group"
          >
            <button
              aria-pressed={isVi}
              className={
                isVi
                  ? 'min-w-[44px] min-h-[44px] rounded-full text-[11px] font-sans font-semibold bg-primary text-on-primary'
                  : 'min-w-[44px] min-h-[44px] rounded-full text-[11px] font-sans font-medium text-on-surface-variant'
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
                  ? 'min-w-[44px] min-h-[44px] rounded-full text-[11px] font-sans font-semibold bg-primary text-on-primary'
                  : 'min-w-[44px] min-h-[44px] rounded-full text-[11px] font-sans font-medium text-on-surface-variant'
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
            data-testid="m06-theme-toggle"
            onClick={onToggleTheme}
            type="button"
          >
            <span className="material-symbols-outlined text-[20px]">light_mode</span>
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

function M06MobDarkBottomNav({ isVi }: { isVi: boolean }) {
  return (
    <nav
      aria-label="Mobile Bottom Navigation"
      className="fixed bottom-0 inset-x-0 z-50 pb-safe bg-surface/85 backdrop-blur-xl shadow-[0_-1px_12px_rgba(0,0,0,0.5)]"
      data-testid="m06-mob-bottom-nav"
    >
      <div className="flex justify-around items-center h-16 px-2">
        <Link
          className="flex flex-col items-center justify-center min-w-[56px] min-h-[44px] text-on-surface-variant"
          href="/"
        >
          <span className="material-symbols-outlined text-[22px]">home</span>
          <span className="text-[10px] font-sans mt-0.5 tracking-tight">
            {isVi ? 'Tổng quan' : 'Overview'}
          </span>
        </Link>
        <Link
          className="flex flex-col items-center justify-center min-w-[56px] min-h-[44px] text-on-surface-variant"
          href="/features"
        >
          <span className="material-symbols-outlined text-[22px]">auto_awesome</span>
          <span className="text-[10px] font-sans mt-0.5 tracking-tight">
            {isVi ? 'Tính năng' : 'Features'}
          </span>
        </Link>
        <Link
          aria-current="page"
          className="flex flex-col items-center justify-center min-w-[56px] min-h-[44px] text-primary"
          href="/benchmarks"
        >
          <span className="material-symbols-outlined text-[22px]">speed</span>
          <span className="text-[10px] font-sans mt-0.5 tracking-tight font-semibold">
            {isVi ? 'Hiệu suất' : 'Benchmarks'}
          </span>
        </Link>
        <Link
          className="flex flex-col items-center justify-center min-w-[56px] min-h-[44px] text-on-surface-variant"
          href="/pricing"
        >
          <span className="material-symbols-outlined text-[22px]">payments</span>
          <span className="text-[10px] font-sans mt-0.5 tracking-tight">
            {isVi ? 'Bảng giá' : 'Pricing'}
          </span>
        </Link>
      </div>
    </nav>
  );
}

export function M06GoldenMobDark({
  content,
  benchmarks,
  providers,
  onSwitchLocale,
  onToggleTheme,
}: M06GoldenViewProps) {
  const isVi = content.locale === 'vi';

  return (
    <div
      className="bg-surface font-sans flex flex-col min-h-screen text-on-surface antialiased"
      data-stitch-envelope="mkt-dark"
      data-stitch-variant="M06_MOB_DARK"
    >
      <M06MobDarkHeader
        content={content}
        isVi={isVi}
        onSwitchLocale={onSwitchLocale}
        onToggleTheme={onToggleTheme}
      />

      <main className="flex flex-col relative w-full pt-16 pb-28 bg-surface min-h-screen">
        <div className="relative w-full overflow-hidden px-4 pt-4 pb-8 space-y-8">
          <div className="pointer-events-none absolute -top-16 left-1/2 -translate-x-1/2 w-80 h-80 bg-primary/20 rounded-full blur-[100px] -z-10" />

          {/* 1. HERO */}
          <section className="flex flex-col items-start gap-4 pt-1">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-surface-container-high/90 text-[11px] font-sans tabular-nums">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span className="text-emerald-400 font-semibold tracking-wider text-[10px]">
                {content.eyebrowPrimary}
              </span>
            </div>

            <h1
              className={`font-sans font-bold text-3xl tracking-tight text-on-surface ${
                isVi ? 'leading-[1.32]' : 'leading-[1.18]'
              }`}
            >
              {content.heroTitleLead}
              <span className="bg-gradient-to-r from-primary via-indigo-300 to-tertiary bg-clip-text text-transparent">
                {content.heroTitleAccent}
              </span>
            </h1>

            <p className="text-sm font-sans text-on-surface-variant leading-relaxed">
              {content.heroSubtitle}
            </p>

            <div className="w-full flex flex-col gap-2.5 pt-1">
              <a
                className="min-h-[48px] w-full px-5 py-3 rounded-full bg-primary text-on-primary font-sans font-semibold text-sm flex items-center justify-center gap-2 shadow-lg"
                href={content.githubDemoUrl}
                rel="noopener noreferrer"
                target="_blank"
              >
                <span className="material-symbols-outlined text-[19px]">code</span>
                <span>{content.ctaPrimary}</span>
              </a>
              <a
                className="min-h-[48px] w-full px-5 py-3 rounded-full bg-surface-container-high text-on-surface font-sans font-medium text-sm flex items-center justify-center gap-2"
                href="#endpoints"
              >
                <span className="material-symbols-outlined text-[19px] text-tertiary">
                  terminal
                </span>
                <span>{content.endpointsHeading}</span>
              </a>
            </div>
          </section>

          {/* 2. 6 BENCHMARK CARDS */}
          <section className="flex flex-col gap-3.5" id="metrics">
            <div className="flex flex-col gap-1">
              <span className="font-sans tabular-nums text-[10px] uppercase tracking-wider text-tertiary font-semibold">
                {content.metricsEyebrow}
              </span>
              <h2 className="font-sans font-bold text-xl text-on-surface tracking-tight">
                {content.metricsHeading}
              </h2>
            </div>

            <div className="grid grid-cols-1 gap-3">
              {benchmarks.map((item) => (
                <div
                  key={item.metric}
                  className="w-full rounded-[24px] bg-surface-container-low p-4 flex flex-col gap-2.5 shadow-sm"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-sans tabular-nums text-xs font-medium text-on-surface-variant uppercase tracking-wider">
                      {item.metric}
                    </span>
                    <StatusBadge status={item.status} />
                  </div>
                  <span className="font-sans tabular-nums text-2xl font-bold text-on-surface">
                    {item.value}
                  </span>
                </div>
              ))}
            </div>
          </section>

          {/* 3. MULTI-PROVIDER COMPARISON */}
          <section
            className="rounded-[28px] bg-surface-container-low p-5 shadow-md"
            id="providers"
          >
            <ProviderComparisonTable providers={providers} isVi={isVi} />
          </section>

          {/* 4. ARCHITECTURE NOTES */}
          <section id="architecture">
            <ArchitectureNotes isVi={isVi} />
          </section>

          {/* 5. PUBLIC ENDPOINTS */}
          <section className="flex flex-col gap-3" id="endpoints">
            <div className="space-y-1">
              <span className="font-sans tabular-nums text-[10px] uppercase tracking-wider text-primary font-semibold">
                {content.endpointsEyebrow}
              </span>
              <h2 className="font-sans font-bold text-xl text-on-surface">
                {content.endpointsHeading}
              </h2>
            </div>
            {content.endpoints.map((ep) => (
              <a
                key={ep.path}
                className="w-full rounded-[24px] bg-surface-container-low p-4 flex flex-col gap-2"
                href={ep.href}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-semibold text-primary">
                    {ep.method} {ep.path}
                  </span>
                  <span className="material-symbols-outlined text-[16px] text-on-surface-variant">
                    arrow_outward
                  </span>
                </div>
                <span className="font-sans text-sm font-semibold text-on-surface">
                  {ep.title}
                </span>
                <p className="font-sans text-xs text-on-surface-variant leading-relaxed">
                  {ep.description}
                </p>
              </a>
            ))}
          </section>

          {/* 6. AUDIT CTA & FOOTER */}
          <M06MobDarkAuditAndFooter content={content} isVi={isVi} />
        </div>
      </main>

      <M06MobDarkBottomNav isVi={isVi} />
    </div>
  );
}

function M06MobDarkAuditAndFooter({
  content,
  isVi,
}: {
  content: M06Content;
  isVi: boolean;
}) {
  return (
    <>
      <section className="rounded-[28px] bg-gradient-to-br from-surface-container-low via-surface-container to-surface-container-high p-6 flex flex-col gap-4">
        <div className="space-y-1.5">
          <h2 className="font-sans font-bold text-lg text-on-surface">
            {content.auditCtaHeading}
          </h2>
          <p className="font-sans text-xs text-on-surface-variant leading-relaxed">
            {content.auditCtaBody}
          </p>
        </div>
        <div className="flex flex-col gap-2.5">
          <a
            className="min-h-[48px] w-full px-5 rounded-full bg-primary hover:bg-primary-container text-on-primary font-sans text-sm font-semibold flex items-center justify-center gap-2 transition-all"
            href={content.githubDemoUrl}
            rel="noopener noreferrer"
            target="_blank"
          >
            <span>{content.auditCtaPrimary}</span>
            <span className="material-symbols-outlined text-[18px]">open_in_new</span>
          </a>
          <Link
            className="min-h-[48px] w-full px-5 rounded-full bg-surface text-on-surface hover:bg-surface-container font-sans text-sm font-semibold flex items-center justify-center gap-2 transition-all"
            href="/guide"
          >
            <span>{content.auditCtaSecondary}</span>
          </Link>
        </div>
      </section>

      <footer className="flex flex-col px-4 py-6 space-y-4 bg-surface-container-high text-on-surface-variant text-xs rounded-card">
        <div className="grid grid-cols-2 gap-4">
          <Link className="min-h-[44px] flex items-center hover:text-on-surface" href="/features">
            {isVi ? 'Tính năng' : 'Features'}
          </Link>
          <Link className="min-h-[44px] flex items-center hover:text-on-surface" href="/pricing">
            {isVi ? 'Bảng giá' : 'Pricing'}
          </Link>
          <Link className="min-h-[44px] flex items-center hover:text-on-surface" href="/privacy">
            {isVi ? 'Bảo mật' : 'Privacy'}
          </Link>
          <Link className="min-h-[44px] flex items-center hover:text-on-surface" href="/terms">
            {isVi ? 'Điều khoản' : 'Terms'}
          </Link>
        </div>
        <div className="pt-3 border-t border-surface/40 font-sans text-[10px]">
          © 2026 Sophia AI Factory.
        </div>
      </footer>
    </>
  );
}
