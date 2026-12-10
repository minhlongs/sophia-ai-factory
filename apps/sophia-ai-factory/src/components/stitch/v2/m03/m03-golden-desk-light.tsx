'use client';

import { useState, type ReactNode } from 'react';
import { Link } from '@/navigation';
import {
  filterM03Niches,
  type M03CategoryId,
  type M03Content,
  type M03Locale,
  type M03NicheItem,
} from './m03-contract';

interface M03GoldenDeskLightProps {
  content: M03Content;
  niches: readonly M03NicheItem[];
  onSwitchLocale: (next: M03Locale) => void;
  onToggleTheme: () => void;
  beforeFooterSlot?: ReactNode;
}

function M03DeskLightHeader({
  content,
  isVi,
  onSwitchLocale,
  onToggleTheme,
}: {
  content: M03Content;
  isVi: boolean;
  onSwitchLocale: (next: M03Locale) => void;
  onToggleTheme: () => void;
}) {
  return (
    <header className="fixed top-0 inset-x-0 z-50 bg-surface/90 backdrop-blur-xl shadow-[0_1px_8px_rgba(0,0,0,0.04)]">
      <div className="h-20 max-w-[1440px] mx-auto px-margin flex items-center justify-between gap-gutter">
        <Link className="min-h-[44px] inline-flex items-center gap-3 shrink-0" href="/">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img alt={content.logoAlt} className="w-8 h-8 rounded-full object-cover" src="/stitch/m01/logo-light.png" />
          <span className="font-headline font-bold text-lg tracking-tight text-on-surface uppercase">Sophia AI Factory</span>
        </Link>
        <nav aria-label={content.navAria} className="hidden xl:flex items-center gap-1 p-1 rounded-pill bg-surface-container-low">
          <Link className="min-h-[44px] inline-flex items-center px-4 rounded-pill text-sm text-on-surface-variant hover:text-on-surface" href="/">{isVi ? 'Trang chủ' : 'Home'}</Link>
          <Link className="min-h-[44px] inline-flex items-center px-4 rounded-pill text-sm text-on-surface-variant hover:text-on-surface" href="/features">{isVi ? 'Tính năng' : 'Features'}</Link>
          <Link aria-current="page" className="min-h-[44px] inline-flex items-center px-4 rounded-pill text-sm font-semibold bg-primary-container text-on-primary" href="/ai-video">{isVi ? '51 Ngành nghề' : '51 Industries'}</Link>
          <Link className="min-h-[44px] inline-flex items-center px-4 rounded-pill text-sm text-on-surface-variant hover:text-on-surface" href="/solutions">{isVi ? 'Giải pháp' : 'Solutions'}</Link>
          <Link className="min-h-[44px] inline-flex items-center px-4 rounded-pill text-sm text-on-surface-variant hover:text-on-surface" href="/pricing">{isVi ? 'Bảng giá' : 'Pricing'}</Link>
        </nav>
        <div className="flex items-center gap-3 shrink-0">
          <div aria-label={content.langAria} className="inline-flex items-center p-1 rounded-pill bg-surface-container-low" role="group">
            <button aria-pressed={isVi} className={isVi ? 'min-w-[44px] min-h-[44px] rounded-pill bg-surface-container-lowest text-primary text-xs font-semibold shadow-sm' : 'min-w-[44px] min-h-[44px] rounded-pill text-on-surface-variant text-xs'} onClick={() => onSwitchLocale('vi')} type="button">VI</button>
            <button aria-pressed={!isVi} className={!isVi ? 'min-w-[44px] min-h-[44px] rounded-pill bg-surface-container-lowest text-primary text-xs font-semibold shadow-sm' : 'min-w-[44px] min-h-[44px] rounded-pill text-on-surface-variant text-xs'} onClick={() => onSwitchLocale('en')} type="button">EN</button>
          </div>
          <button aria-label={content.themeAria} className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-full text-on-surface-variant hover:bg-surface-container" data-testid="m03-theme-toggle" onClick={onToggleTheme} type="button">
            <span className="material-symbols-outlined text-[20px]">dark_mode</span>
          </button>
          <Link className="min-h-[44px] inline-flex items-center px-6 rounded-pill bg-primary-container text-on-primary hover:bg-primary text-sm font-semibold shadow-sm" href="/login">{content.ctaSecondary}</Link>
        </div>
      </div>
    </header>
  );
}

function M03DeskLightManifestoAndCta({ content, isVi }: { content: M03Content; isVi: boolean }) {
  return (
    <>
      {/* Section 4: #manifesto 2-Column Comparison with 0% SVG Ring */}
      <section className="bg-surface-container-low rounded-3xl p-6 lg:p-10 space-y-8" id="manifesto">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="max-w-2xl space-y-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-pill bg-surface-container-highest text-primary font-mono text-xs font-semibold">
              <span className="material-symbols-outlined text-[15px]">balance</span>
              {content.manifestoEyebrow}
            </span>
            <h2 className={`font-headline font-bold text-2xl lg:text-3xl text-on-surface ${isVi ? 'leading-[1.35]' : ''}`}>
              {content.manifestoTitle}
            </h2>
            <p className="text-sm text-on-surface-variant leading-relaxed">{content.manifestoSubtitle}</p>
          </div>

          <div className="shrink-0 flex items-center gap-4 p-4 rounded-2xl bg-surface-container-lowest shadow-sm border border-outline-variant/25">
            <svg aria-hidden="true" className="w-16 h-16 -rotate-90 text-primary" viewBox="0 0 36 36">
              <path
                className="text-surface-container-high"
                d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                fill="none"
                stroke="currentColor"
                strokeWidth="3.5"
              />
              <path
                d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                fill="none"
                stroke="currentColor"
                strokeDasharray="100, 100"
                strokeLinecap="round"
                strokeWidth="3.5"
              />
            </svg>
            <div className="flex flex-col">
              <span className="font-headline font-bold text-2xl text-on-surface tabular-nums leading-none">0%</span>
              <span className="font-mono text-[11px] text-on-surface-variant uppercase mt-1">{content.zeroMarkupLabel}</span>
              <span className="font-mono text-[11px] text-emerald-700 font-semibold">{content.zeroMarkupSub}</span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-sm">
          <div className="p-6 rounded-2xl bg-surface-container-lowest shadow-sm border border-outline-variant/25 space-y-4">
            <div className="flex items-center justify-between">
              <span className="font-headline font-semibold text-base text-on-surface">{content.legacyTitle}</span>
              <span className="material-symbols-outlined text-on-surface-variant">close</span>
            </div>
            <ul className="space-y-2.5 text-on-surface-variant">
              {content.legacyPoints.map((point) => (
                <li key={point} className="flex items-start gap-2">
                  <span className="material-symbols-outlined text-[16px] text-error mt-0.5 shrink-0">remove_circle</span>
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="p-6 rounded-2xl bg-surface-container-lowest shadow-sm border border-primary/25 space-y-4">
            <div className="flex items-center justify-between">
              <span className="font-headline font-semibold text-base text-primary">{content.byokTitle}</span>
              <span className="material-symbols-outlined text-emerald-600">check_circle</span>
            </div>
            <ul className="space-y-2.5 text-on-surface">
              {content.byokPoints.map((point) => (
                <li key={point} className="flex items-start gap-2">
                  <span className="material-symbols-outlined text-[16px] text-emerald-600 mt-0.5 shrink-0">check</span>
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Section 5: bg-surface-container-high Bottom CTA */}
      <section className="p-8 lg:p-12 rounded-3xl bg-surface-container-high text-center flex flex-col items-center gap-5 shadow-sm">
        <div className="max-w-2xl space-y-2">
          <h2 className={`font-headline font-bold text-2xl lg:text-3xl text-on-surface ${isVi ? 'leading-[1.35]' : ''}`}>
            {content.bottomTitle}
          </h2>
          <p className="text-sm text-on-surface-variant leading-relaxed">{content.bottomSubtitle}</p>
        </div>
        <div className="flex flex-col sm:flex-row items-center gap-3 w-full justify-center">
          <Link className="w-full sm:w-auto min-h-[48px] inline-flex items-center justify-center gap-2 px-8 rounded-pill bg-primary-container text-on-primary hover:bg-primary text-sm font-semibold shadow-sm" href="/signup">
            <span>{content.ctaPrimary}</span>
            <span className="material-symbols-outlined text-[18px]">bolt</span>
          </Link>
          <Link className="w-full sm:w-auto min-h-[48px] inline-flex items-center justify-center gap-2 px-7 rounded-pill bg-surface-container-lowest text-primary hover:bg-surface-container text-sm font-semibold shadow-sm" href="/pricing">
            <span>{content.bottomSecondaryCta}</span>
          </Link>
        </div>
      </section>
    </>
  );
}

export function M03GoldenDeskLight({
  content,
  niches,
  onSwitchLocale,
  onToggleTheme,
  beforeFooterSlot,
}: M03GoldenDeskLightProps) {
  const isVi = content.locale === 'vi';
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<M03CategoryId>('all');
  const filtered = filterM03Niches(niches, query, category);
  const hasFilters = query.trim().length > 0 || category !== 'all';

  const handleReset = () => {
    setQuery('');
    setCategory('all');
  };

  return (
    <div
      className="bg-surface text-on-surface font-body antialiased min-h-screen flex flex-col"
      data-stitch-envelope="mkt-light"
      data-stitch-variant="M03_DESK_LIGHT"
    >
      <M03DeskLightHeader
        content={content}
        isVi={isVi}
        onSwitchLocale={onSwitchLocale}
        onToggleTheme={onToggleTheme}
      />

      <main className="flex-1 w-full max-w-[1440px] mx-auto px-margin pt-28 pb-20 space-y-12">
        {/* Section 1: Asymmetric lg:grid-cols-12 items-end Hero */}
        <section className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="inline-flex items-center gap-2 px-4 py-1.5 rounded-pill bg-surface-container-high text-primary font-mono tabular-nums text-xs font-semibold">
              <span className="material-symbols-outlined text-base">videocam</span>
              {content.eyebrow}
            </span>
            <div className="flex flex-wrap items-center gap-2">
              {content.stats.map((stat) => (
                <span key={stat.label} className="inline-flex items-center gap-1.5 px-3 py-1 rounded-pill bg-surface-container-lowest border border-outline-variant/30 font-mono tabular-nums text-xs text-on-surface">
                  <strong className="text-primary">{stat.value}</strong>
                  <span className="text-on-surface-variant">{stat.label}</span>
                </span>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end">
            <div className="lg:col-span-8 space-y-4">
              <h1 className={`font-headline font-bold text-4xl lg:text-5xl tracking-tight text-on-surface ${isVi ? 'leading-[1.32]' : 'leading-[1.15]'}`}>
                {content.headlineLead}
                <span className="inline-block py-0.5 bg-gradient-to-r from-primary to-secondary bg-clip-text text-transparent">{content.headlineAccent}</span>
              </h1>
              <p className="text-base sm:text-lg text-on-surface-variant max-w-3xl leading-relaxed">{content.subtitle}</p>
            </div>
            <div className="lg:col-span-4 flex flex-col gap-3 items-stretch lg:items-end">
              <Link className="w-full lg:w-auto min-h-[48px] inline-flex items-center justify-center gap-2 px-7 rounded-pill bg-primary-container text-on-primary hover:bg-primary text-sm font-semibold shadow-sm" href="/signup">
                <span>{content.ctaPrimary}</span>
                <span className="material-symbols-outlined text-[18px]">arrow_forward</span>
              </Link>
              <a className="w-full lg:w-auto min-h-[48px] inline-flex items-center justify-center gap-2 px-7 rounded-pill bg-surface-container-lowest text-primary hover:bg-surface-container border border-outline-variant/30 text-sm font-semibold shadow-sm" href="#manifesto">
                <span className="material-symbols-outlined text-[18px]">verified</span>
                <span>{content.ctaManifesto}</span>
              </a>
            </div>
          </div>
        </section>

        {/* Section 2: White rounded-3xl Full-Width Filter Station */}
        <section className="bg-surface-container-lowest p-5 lg:p-6 rounded-3xl shadow-sm border border-outline-variant/25 space-y-4">
          <div className="relative w-full flex items-center">
            <span aria-hidden="true" className="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-on-surface-variant text-[20px] pointer-events-none">search</span>
            <input
              aria-label={content.searchPlaceholder}
              className="w-full flex-1 pl-11 pr-11 min-h-[48px] rounded-2xl bg-surface-container-low text-sm text-on-surface placeholder:text-on-surface-variant border border-outline-variant/30 focus:bg-surface-container-lowest focus:outline-none focus:border-primary"
              onChange={(e) => setQuery(e.target.value)}
              placeholder={content.searchPlaceholder}
              type="search"
              value={query}
            />
            {query.length > 0 && (
              <button
                aria-label={content.clearSearchAria}
                className="absolute right-2 top-1/2 -translate-y-1/2 min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-full text-on-surface-variant hover:text-on-surface"
                onClick={() => setQuery('')}
                type="button"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {content.categories.map((cat) => {
                const active = category === cat.id;
                return (
                  <button
                    key={cat.id}
                    aria-pressed={active}
                    className={
                      active
                        ? 'min-h-[44px] px-4 rounded-pill bg-primary-container text-on-primary text-xs font-semibold shadow-sm transition-colors'
                        : 'min-h-[44px] px-4 rounded-pill bg-surface-container-low text-on-surface-variant hover:text-on-surface text-xs font-medium transition-colors'
                    }
                    onClick={() => setCategory(cat.id)}
                    type="button"
                  >
                    {cat.label}
                  </button>
                );
              })}
            </div>
            <div className="flex items-center gap-3 text-xs font-mono tabular-nums text-on-surface-variant">
              <span>{content.showingLabel(filtered.length, niches.length)}</span>
              {hasFilters && (
                <button
                  className="min-h-[36px] px-3 rounded-pill text-primary hover:underline inline-flex items-center gap-1 font-semibold"
                  onClick={handleReset}
                  type="button"
                >
                  <span className="material-symbols-outlined text-[16px]">refresh</span>
                  <span>{content.resetFiltersLabel}</span>
                </button>
              )}
            </div>
          </div>
        </section>

        {/* Section 3: 51 White Niche Cards */}
        <section className="space-y-6" id="niches">
          <h2 className={`font-headline font-bold text-2xl sm:text-3xl text-on-surface ${isVi ? 'leading-[1.35]' : ''}`}>
            {content.gridHeading}
          </h2>
          {filtered.length === 0 ? (
            <div className="bg-surface-container-lowest rounded-3xl p-10 text-center border border-outline-variant/30 space-y-4">
              <p className="text-sm text-on-surface-variant">{content.emptySearchLabel}</p>
              <button
                className="min-h-[44px] px-6 rounded-pill bg-primary-container text-on-primary text-xs font-semibold inline-flex items-center gap-2"
                onClick={handleReset}
                type="button"
              >
                <span className="material-symbols-outlined text-[16px]">refresh</span>
                <span>{content.resetFiltersLabel}</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4" data-testid="m03-niche-grid">
              {filtered.map((niche) => (
                <Link
                  key={niche.slug}
                  className="min-h-[104px] bg-surface-container-lowest hover:bg-surface-container rounded-[24px] p-5 border border-outline-variant/30 flex flex-col items-center justify-center gap-2.5 text-center transition-colors shadow-sm"
                  href={`/ai-video/${niche.slug}`}
                >
                  <span aria-hidden="true" className="text-3xl" role="img">{niche.emoji}</span>
                  <span className="text-sm font-semibold text-on-surface">{niche.name}</span>
                </Link>
              ))}
            </div>
          )}
        </section>

        <M03DeskLightManifestoAndCta content={content} isVi={isVi} />

        {beforeFooterSlot}
      </main>

      <footer className="w-full bg-surface-container-low py-10 text-on-surface-variant text-xs">
        <div className="max-w-[1440px] mx-auto px-margin flex flex-col sm:flex-row items-center justify-between gap-4">
          <span>© 2026 Sophia AI Factory.</span>
          <div className="flex items-center gap-4">
            <Link className="min-h-[44px] inline-flex items-center hover:text-on-surface" href="/features">{isVi ? 'Tính năng' : 'Features'}</Link>
            <Link className="min-h-[44px] inline-flex items-center hover:text-on-surface" href="/privacy">{isVi ? 'Bảo mật' : 'Privacy'}</Link>
            <Link className="min-h-[44px] inline-flex items-center hover:text-on-surface" href="/terms">{isVi ? 'Điều khoản' : 'Terms'}</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
