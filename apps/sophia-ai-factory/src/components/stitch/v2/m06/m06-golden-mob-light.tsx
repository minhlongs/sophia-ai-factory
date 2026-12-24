'use client';

import { Link } from '@/navigation';
import { StatusBadge } from '@/app/[locale]/benchmarks/components/status-badge';
import { ProviderComparisonTable } from '@/app/[locale]/benchmarks/components/provider-comparison-table';
import { ArchitectureNotes } from '@/app/[locale]/benchmarks/components/architecture-notes';
import type { M06Content, M06GoldenViewProps, M06Locale } from './m06-contract';

function M06MobLightHeader({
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
    <header className="fixed top-0 inset-x-0 z-50 pt-safe bg-surface/85 backdrop-blur-xl shadow-[0_1px_8px_rgba(30,27,75,0.06)]">
      <div className="h-16 px-4 flex items-center justify-between gap-2">
        <Link className="min-h-[44px] inline-flex items-center gap-2.5 min-w-0" href="/">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            alt="Sophia AI Factory Logo"
            className="w-8 h-8 rounded-full object-cover shrink-0"
            src="/stitch/m01/logo-light.png"
          />
          <div className="flex flex-col min-w-0">
            <span className="font-sans font-bold text-sm tracking-tight text-on-surface leading-tight truncate">
              Sophia AI
            </span>
            <span className="font-mono text-[10px] uppercase tracking-wider text-on-surface-variant truncate">
              {isVi ? 'Hiệu suất' : 'Benchmarks'}
            </span>
          </div>
        </Link>

        <div className="flex items-center gap-1.5 shrink-0">
          <div
            aria-label="Language Selector"
            className="bg-surface-container rounded-full flex items-center p-0.5"
            role="group"
          >
            <button
              aria-pressed={isVi}
              className={
                isVi
                  ? 'min-w-[44px] min-h-[44px] rounded-full font-sans text-[11px] font-semibold bg-surface-container-lowest text-primary shadow-sm'
                  : 'min-w-[44px] min-h-[44px] rounded-full font-sans text-[11px] font-semibold text-on-surface-variant'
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
                  ? 'min-w-[44px] min-h-[44px] rounded-full font-sans text-[11px] font-semibold bg-surface-container-lowest text-primary shadow-sm'
                  : 'min-w-[44px] min-h-[44px] rounded-full font-sans text-[11px] font-semibold text-on-surface-variant'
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
            <span className="material-symbols-outlined text-[20px]">dark_mode</span>
          </button>
          <Link
            aria-label={content.ctaSecondary}
            className="w-11 h-11 rounded-full bg-primary flex items-center justify-center shadow-sm shrink-0"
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

function M06MobLightBottomNav({ isVi }: { isVi: boolean }) {
  return (
    <nav
      aria-label="Mobile Bottom Navigation"
      className="fixed bottom-0 inset-x-0 z-50 pb-safe bg-surface/90 backdrop-blur-xl shadow-[0_-1px_12px_rgba(30,27,75,0.08)]"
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

export function M06GoldenMobLight({
  content,
  benchmarks,
  providers,
  onSwitchLocale,
  onToggleTheme,
}: M06GoldenViewProps) {
  const isVi = content.locale === 'vi';

  return (
    <div
      className="bg-surface text-on-surface font-sans antialiased min-h-screen flex flex-col selection:bg-primary-container selection:text-on-primary"
      data-stitch-envelope="mkt-light"
      data-stitch-variant="M06_MOB_LIGHT"
    >
      <M06MobLightHeader
        content={content}
        isVi={isVi}
        onSwitchLocale={onSwitchLocale}
        onToggleTheme={onToggleTheme}
      />

      <main className="flex-1 w-full bg-surface pt-16 pb-28 px-4 flex flex-col">
        <div className="flex flex-col w-full pb-8 gap-8 pt-4">
          {/* 1. HERO */}
          <section className="flex flex-col gap-4">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-surface-container text-primary font-sans tabular-nums text-xs font-semibold w-max">
              <span className="w-2 h-2 rounded-full bg-primary animate-pulse" />
              <span>{content.eyebrowPrimary}</span>
            </div>

            <h1
              className={`font-sans text-3xl font-bold text-on-surface tracking-tight ${
                isVi ? 'leading-[1.32]' : 'leading-tight'
              }`}
            >
              {content.heroTitleLead}
              <span className="text-primary-container">{content.heroTitleAccent}</span>
            </h1>

            <p className="font-sans text-sm text-on-surface-variant leading-relaxed">
              {content.heroSubtitle}
            </p>

            <div className="flex flex-col gap-2.5 pt-1">
              <a
                className="min-h-[48px] w-full px-6 rounded-full bg-primary-container text-on-primary flex items-center justify-center gap-2 font-sans text-sm font-semibold shadow-md"
                href={content.githubDemoUrl}
                rel="noopener noreferrer"
                target="_blank"
              >
                <span>{content.ctaPrimary}</span>
                <span className="material-symbols-outlined text-[18px]">north_east</span>
              </a>
              <a
                className="min-h-[48px] w-full px-6 rounded-full bg-surface-container text-primary flex items-center justify-center gap-2 font-sans text-sm font-semibold"
                href="#endpoints"
              >
                <span className="material-symbols-outlined text-[18px]">terminal</span>
                <span>{content.endpointsHeading}</span>
              </a>
            </div>
          </section>

          {/* 2. 6 BENCHMARK CARDS */}
          <section className="flex flex-col gap-3.5" id="metrics">
            <div className="flex flex-col gap-1">
              <span className="font-sans tabular-nums text-[11px] uppercase tracking-widest text-primary font-semibold">
                {content.metricsEyebrow}
              </span>
              <h2 className="font-sans text-xl font-bold text-on-surface">
                {content.metricsHeading}
              </h2>
            </div>

            <div className="flex flex-col gap-3">
              {benchmarks.map((item) => (
                <div
                  key={item.metric}
                  className="flex flex-col p-4 rounded-3xl bg-surface-container-lowest shadow-sm gap-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-sans tabular-nums text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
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
            className="rounded-3xl bg-surface-container-lowest text-on-surface border border-outline-variant/30 p-5 shadow-sm"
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
              <span className="font-sans tabular-nums text-[11px] uppercase tracking-widest text-primary font-semibold">
                {content.endpointsEyebrow}
              </span>
              <h2 className="font-sans text-xl font-bold text-on-surface">
                {content.endpointsHeading}
              </h2>
            </div>
            {content.endpoints.map((ep) => (
              <a
                key={ep.path}
                className="flex flex-col p-4 rounded-3xl bg-surface-container-lowest shadow-sm gap-2"
                href={ep.href}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-semibold text-primary">
                    {ep.method} {ep.path}
                  </span>
                  <span className="material-symbols-outlined text-[16px] text-primary">
                    north_east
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

          {/* 6. AUDIT CTA */}
          <section className="rounded-3xl bg-surface-container p-6 flex flex-col gap-4">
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
                className="min-h-[48px] w-full px-5 rounded-full bg-primary-container hover:bg-primary text-on-primary font-sans text-sm font-semibold flex items-center justify-center gap-2 shadow-sm transition-all"
                href={content.githubDemoUrl}
                rel="noopener noreferrer"
                target="_blank"
              >
                <span>{content.auditCtaPrimary}</span>
                <span className="material-symbols-outlined text-[18px]">open_in_new</span>
              </a>
              <Link
                className="min-h-[48px] w-full px-5 rounded-full bg-surface-container-lowest text-primary hover:bg-surface-container-low font-sans text-sm font-semibold flex items-center justify-center gap-2 shadow-sm transition-all"
                href="/guide"
              >
                <span>{content.auditCtaSecondary}</span>
              </Link>
            </div>
          </section>

          <footer className="flex flex-col px-4 py-6 space-y-4 bg-surface-container-low text-on-surface-variant text-xs rounded-3xl">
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
            <div className="pt-3 border-t border-outline-variant/40 font-sans text-[10px]">
              © 2026 Sophia AI Factory.
            </div>
          </footer>
        </div>
      </main>

      <M06MobLightBottomNav isVi={isVi} />
    </div>
  );
}
