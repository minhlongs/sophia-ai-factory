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

interface M03GoldenProps {
  content: M03Content;
  niches: readonly M03NicheItem[];
  onSwitchLocale: (next: M03Locale) => void;
  onToggleTheme: () => void;
  beforeFooterSlot?: ReactNode;
}

function M03DeskDarkHeader({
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
    <header className="fixed top-0 inset-x-0 z-50 bg-surface/80 backdrop-blur-xl shadow-[0_1px_8px_rgba(0,0,0,0.4)]">
      <div className="h-20 max-w-7xl mx-auto px-6 lg:px-12 flex items-center justify-between gap-6">
        <Link className="min-h-[44px] inline-flex items-center gap-3 shrink-0" href="/">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img alt={content.logoAlt} className="h-8 w-8 rounded-full object-cover" src="/stitch/m01/logo-dark.png" />
          <span className="font-headline font-bold text-lg tracking-tight text-on-surface">Sophia AI Factory</span>
        </Link>
        <nav aria-label={content.navAria} className="hidden lg:flex items-center gap-1 bg-surface-container/60 p-1 rounded-pill">
          <Link className="min-h-[44px] inline-flex items-center px-4 rounded-pill text-sm text-on-surface-variant hover:text-on-surface" href="/">{isVi ? 'Trang chủ' : 'Home'}</Link>
          <Link className="min-h-[44px] inline-flex items-center px-4 rounded-pill text-sm text-on-surface-variant hover:text-on-surface" href="/features">{isVi ? 'Tính năng' : 'Features'}</Link>
          <Link aria-current="page" className="min-h-[44px] inline-flex items-center px-4 rounded-pill text-sm font-semibold bg-surface-container-high text-on-surface" href="/ai-video">{isVi ? '51 Ngành nghề' : '51 Industries'}</Link>
          <Link className="min-h-[44px] inline-flex items-center px-4 rounded-pill text-sm text-on-surface-variant hover:text-on-surface" href="/solutions">{isVi ? 'Giải pháp' : 'Solutions'}</Link>
          <Link className="min-h-[44px] inline-flex items-center px-4 rounded-pill text-sm text-on-surface-variant hover:text-on-surface" href="/pricing">{isVi ? 'Bảng giá' : 'Pricing'}</Link>
        </nav>
        <div className="flex items-center gap-2 shrink-0">
          <div aria-label={content.langAria} className="inline-flex items-center p-0.5 rounded-pill bg-surface-container" role="group">
            <button aria-pressed={isVi} className={isVi ? 'min-w-[44px] min-h-[44px] rounded-pill bg-surface-container-high text-on-surface text-xs font-semibold' : 'min-w-[44px] min-h-[44px] rounded-pill text-on-surface-variant text-xs'} onClick={() => onSwitchLocale('vi')} type="button">VI</button>
            <button aria-pressed={!isVi} className={!isVi ? 'min-w-[44px] min-h-[44px] rounded-pill bg-surface-container-high text-on-surface text-xs font-semibold' : 'min-w-[44px] min-h-[44px] rounded-pill text-on-surface-variant text-xs'} onClick={() => onSwitchLocale('en')} type="button">EN</button>
          </div>
          <button aria-label={content.themeAria} className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-full bg-surface-container text-on-surface-variant hover:text-on-surface" data-testid="m03-theme-toggle" onClick={onToggleTheme} type="button">
            <span className="material-symbols-outlined text-[20px]">light_mode</span>
          </button>
          <Link className="min-h-[44px] inline-flex items-center px-5 rounded-pill bg-primary hover:bg-primary-container text-on-primary text-sm font-semibold" href="/login">{content.ctaSecondary}</Link>
        </div>
      </div>
    </header>
  );
}

function M03DeskDarkManifestoAndCta({ content, isVi }: { content: M03Content; isVi: boolean }) {
  return (
    <>
      {/* Section 4: 2-Column BYOK vs Legacy SaaS Comparison Matrix */}
      <section className="max-w-7xl mx-auto px-6 lg:px-12 pb-16" id="manifesto">
        <div className="bg-surface-container rounded-[28px] p-6 md:p-10 space-y-6 shadow-md">
          <div className="space-y-2 max-w-3xl">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-pill bg-surface-container-high text-tertiary font-mono text-xs font-semibold">
              <span className="material-symbols-outlined text-[15px]">balance</span>
              {content.manifestoEyebrow}
            </span>
            <h2 className={`font-headline font-bold text-2xl lg:text-3xl text-on-surface ${isVi ? 'leading-[1.35]' : ''}`}>
              {content.manifestoTitle}
            </h2>
            <p className="text-sm text-on-surface-variant leading-relaxed">{content.manifestoSubtitle}</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
            <div className="p-6 rounded-2xl bg-surface-container-high/50 space-y-4">
              <div className="flex items-center gap-2 text-rose-400 font-mono text-xs font-bold uppercase tracking-wider">
                <span className="material-symbols-outlined text-[18px]">block</span>
                <span>{content.legacyTitle}</span>
              </div>
              <ul className="space-y-3 text-on-surface-variant">
                {content.legacyPoints.map((point) => (
                  <li key={point} className="flex items-start gap-2.5">
                    <span className="material-symbols-outlined text-rose-400/80 text-[16px] mt-0.5 shrink-0">close</span>
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="p-6 rounded-2xl bg-primary-container/40 space-y-4">
              <div className="flex items-center gap-2 text-primary font-mono text-xs font-bold uppercase tracking-wider">
                <span className="material-symbols-outlined text-[18px]">verified</span>
                <span>{content.byokTitle}</span>
              </div>
              <ul className="space-y-3 text-on-surface">
                {content.byokPoints.map((point) => (
                  <li key={point} className="flex items-start gap-2.5">
                    <span className="material-symbols-outlined text-emerald-400 text-[16px] mt-0.5 shrink-0">check_circle</span>
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* Section 5: Gradient Bottom Conversion CTA */}
      <section className="max-w-7xl mx-auto px-6 lg:px-12 pb-20">
        <div className="bg-gradient-to-tr from-primary-container via-surface-container-high to-surface-container p-8 md:p-12 rounded-[28px] shadow-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-8 relative overflow-hidden">
          <div className="pointer-events-none absolute -left-16 -top-16 w-60 h-60 bg-primary/20 blur-2xl rounded-full" />
          <div className="flex flex-col gap-3 max-w-xl relative z-10">
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-pill bg-surface-container text-xs font-mono text-tertiary w-fit">
              {content.bottomEyebrow}
            </span>
            <h2 className={`font-headline font-bold text-2xl md:text-3xl text-on-surface ${isVi ? 'leading-[1.35]' : 'leading-tight'}`}>
              {content.bottomTitle}
            </h2>
            <p className="text-sm text-on-surface-variant leading-relaxed">{content.bottomSubtitle}</p>
          </div>
          <div className="flex flex-col sm:flex-row items-center gap-3 w-full md:w-auto shrink-0 relative z-10">
            <Link className="w-full sm:w-auto min-h-[48px] px-8 rounded-pill bg-primary hover:bg-primary/90 text-on-primary text-sm font-semibold inline-flex items-center justify-center gap-2 shadow-lg" href="/signup">
              <span>{content.ctaPrimary}</span>
              <span className="material-symbols-outlined text-[18px]">arrow_forward</span>
            </Link>
            <Link className="w-full sm:w-auto min-h-[48px] px-6 rounded-pill bg-surface-container-high hover:bg-surface-container text-on-surface text-sm font-medium inline-flex items-center justify-center gap-2" href="/pricing">
              <span>{content.bottomSecondaryCta}</span>
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}

export function M03GoldenDeskDark({
  content,
  niches,
  onSwitchLocale,
  onToggleTheme,
  beforeFooterSlot,
}: M03GoldenProps) {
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
      data-stitch-envelope="mkt-dark"
      data-stitch-variant="M03_DESK_DARK"
    >
      <M03DeskDarkHeader
        content={content}
        isVi={isVi}
        onSwitchLocale={onSwitchLocale}
        onToggleTheme={onToggleTheme}
      />

      <main className="flex-1 w-full pt-20 relative">
        <div className="relative w-full overflow-hidden">
          <div className="pointer-events-none absolute -top-40 left-1/2 -translate-x-1/2 w-[850px] h-[340px] bg-gradient-to-b from-primary/20 via-primary/5 to-transparent blur-3xl rounded-full" />
          <div className="pointer-events-none absolute top-12 right-10 w-72 h-72 bg-tertiary/10 blur-[90px] rounded-full" />

          {/* Section 1: Left-aligned Hero + 4-Card Verified Stat Bar */}
          <section className="max-w-7xl mx-auto px-6 lg:px-12 pt-12 pb-10 relative z-10">
            <div className="flex flex-col items-start gap-4">
              <span className="inline-flex items-center gap-2 rounded-pill bg-surface-container-high px-4 py-1.5 font-mono tabular-nums text-xs font-semibold text-tertiary shadow-sm">
                <span className="material-symbols-outlined text-base">videocam</span>
                {content.eyebrow}
              </span>
              <h1 className={`font-headline font-bold text-4xl lg:text-6xl tracking-tight text-on-surface ${isVi ? 'leading-[1.32]' : 'leading-[1.1]'}`}>
                {content.headlineLead}
                <span className="inline-block py-0.5 bg-gradient-to-r from-primary via-indigo-300 to-tertiary bg-clip-text text-transparent">{content.headlineAccent}</span>
              </h1>
              <p className="text-base sm:text-lg text-on-surface-variant max-w-3xl leading-relaxed">{content.subtitle}</p>
              <div className="pt-2 flex flex-wrap items-center gap-3">
                <Link className="min-h-[48px] inline-flex items-center gap-2 px-8 rounded-pill bg-primary hover:bg-primary-container text-on-primary text-sm font-semibold shadow-lg" href="/signup">
                  <span>{content.ctaPrimary}</span>
                  <span className="material-symbols-outlined text-[18px]">arrow_forward</span>
                </Link>
                <a className="min-h-[48px] inline-flex items-center gap-2 px-6 rounded-pill bg-surface-container-high hover:bg-surface-container text-on-surface text-sm font-medium" href="#manifesto">
                  <span className="material-symbols-outlined text-[18px] text-tertiary">verified</span>
                  <span>{content.ctaManifesto}</span>
                </a>
              </div>

              <div className="w-full mt-4 grid grid-cols-2 lg:grid-cols-4 gap-3 bg-surface-container p-3 rounded-[28px] shadow-lg">
                {content.stats.map((stat) => (
                  <div key={stat.label} className="flex items-center gap-3.5 p-3.5 rounded-2xl bg-surface-container-high/70">
                    <div className="w-10 h-10 rounded-xl bg-primary/15 text-primary flex items-center justify-center shrink-0">
                      <span className="material-symbols-outlined text-[20px]">{stat.icon}</span>
                    </div>
                    <div className="min-w-0">
                      <div className="text-lg font-mono tabular-nums font-bold text-on-surface leading-none">{stat.value}</div>
                      <div className="text-xs text-on-surface-variant truncate mt-1">{stat.label}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>
        </div>

        {/* Section 2: Sticky top-20 Full-Width Search + Vertical Category Filter Chips + Count/Reset Bar */}
        <section className="max-w-7xl mx-auto px-6 lg:px-12 pb-6 w-full sticky top-20 z-40 bg-surface/90 backdrop-blur-xl pt-2">
          <div className="bg-surface-container p-4 rounded-[28px] shadow-md flex flex-col gap-3.5">
            <div className="relative w-full flex items-center">
              <span aria-hidden="true" className="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-on-surface-variant text-[20px] pointer-events-none">search</span>
              <input
                aria-label={content.searchPlaceholder}
                className="w-full flex-1 pl-11 pr-11 min-h-[48px] bg-surface-container-high rounded-pill text-sm text-on-surface placeholder:text-on-surface-variant/80 border border-outline-variant/25 focus:outline-none focus:border-primary"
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

            <div className="flex flex-wrap items-center gap-2">
              {content.categories.map((cat) => {
                const active = category === cat.id;
                return (
                  <button
                    key={cat.id}
                    aria-pressed={active}
                    className={
                      active
                        ? 'min-h-[44px] px-4 rounded-pill bg-primary text-on-primary text-xs font-semibold transition-colors shadow-sm'
                        : 'min-h-[44px] px-4 rounded-pill bg-surface-container-high text-on-surface-variant hover:text-on-surface text-xs font-medium transition-colors'
                    }
                    onClick={() => setCategory(cat.id)}
                    type="button"
                  >
                    {cat.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-between px-2 pt-3 text-xs font-mono tabular-nums text-on-surface-variant">
            <span>{content.showingLabel(filtered.length, niches.length)}</span>
            {hasFilters && (
              <button
                className="min-h-[36px] px-3 rounded-pill text-tertiary hover:underline inline-flex items-center gap-1"
                onClick={handleReset}
                type="button"
              >
                <span className="material-symbols-outlined text-[16px]">refresh</span>
                <span>{content.resetFiltersLabel}</span>
              </button>
            )}
          </div>
        </section>

        {/* Section 3: 51 Niche Cards */}
        <section className="max-w-7xl mx-auto px-6 lg:px-12 pb-16 space-y-6" id="niches">
          <h2 className={`font-headline font-bold text-2xl sm:text-3xl text-on-surface ${isVi ? 'leading-[1.35]' : ''}`}>
            {content.gridHeading}
          </h2>
          {filtered.length === 0 ? (
            <div className="bg-surface-container rounded-[28px] p-10 text-center space-y-4">
              <p className="text-sm text-on-surface-variant">{content.emptySearchLabel}</p>
              <button
                className="min-h-[44px] px-6 rounded-pill bg-primary text-on-primary text-xs font-semibold inline-flex items-center gap-2"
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
                  className="min-h-[104px] bg-surface-container hover:bg-surface-container-high rounded-2xl p-5 flex flex-col items-center justify-center gap-2.5 text-center transition-colors shadow-sm"
                  href={`/ai-video/${niche.slug}`}
                >
                  <span aria-hidden="true" className="text-3xl" role="img">{niche.emoji}</span>
                  <span className="text-sm font-semibold text-on-surface">{niche.name}</span>
                </Link>
              ))}
            </div>
          )}
        </section>

        <M03DeskDarkManifestoAndCta content={content} isVi={isVi} />

        {beforeFooterSlot}
      </main>

      <footer className="w-full bg-surface-container-low py-10 text-on-surface-variant text-xs">
        <div className="max-w-7xl mx-auto px-6 lg:px-12 flex flex-col sm:flex-row items-center justify-between gap-4">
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
