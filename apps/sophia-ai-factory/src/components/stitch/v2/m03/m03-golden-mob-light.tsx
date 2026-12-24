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

interface M03GoldenMobLightProps {
  content: M03Content;
  niches: readonly M03NicheItem[];
  onSwitchLocale: (next: M03Locale) => void;
  onToggleTheme: () => void;
  beforeFooterSlot?: ReactNode;
}

function M03MobLightHeader({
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
    <header className="fixed top-0 inset-x-0 z-50 bg-surface/90 backdrop-blur-xl pt-safe shadow-[0_1px_8px_rgba(0,0,0,0.04)]">
      <div className="h-16 px-4 flex items-center justify-between gap-2">
        <Link className="min-h-[44px] inline-flex items-center gap-2 shrink-0" href="/">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img alt={content.logoAlt} className="w-8 h-8 rounded-full object-cover" src="/stitch/m01/logo-light.png" />
          <span className="font-headline font-bold text-sm text-on-surface">Sophia AI</span>
        </Link>
        <div className="flex items-center gap-1 shrink-0">
          <div aria-label={content.langAria} className="inline-flex items-center bg-surface-container rounded-pill p-0.5" role="group">
            <button aria-pressed={isVi} className={isVi ? 'min-w-[44px] min-h-[44px] rounded-pill bg-surface-container-lowest text-primary text-xs font-semibold shadow-sm' : 'min-w-[44px] min-h-[44px] rounded-pill text-on-surface-variant text-xs'} onClick={() => onSwitchLocale('vi')} type="button">VI</button>
            <button aria-pressed={!isVi} className={!isVi ? 'min-w-[44px] min-h-[44px] rounded-pill bg-surface-container-lowest text-primary text-xs font-semibold shadow-sm' : 'min-w-[44px] min-h-[44px] rounded-pill text-on-surface-variant text-xs'} onClick={() => onSwitchLocale('en')} type="button">EN</button>
          </div>
          <button aria-label={content.themeAria} className="w-11 h-11 inline-flex items-center justify-center rounded-full text-on-surface-variant hover:bg-surface-container" data-testid="m03-theme-toggle" onClick={onToggleTheme} type="button">
            <span className="material-symbols-outlined text-[20px]">dark_mode</span>
          </button>
          <Link aria-label={content.ctaSecondary} className="w-11 h-11 rounded-full bg-primary-container inline-flex items-center justify-center" href="/login">
            <span className="material-symbols-outlined text-on-primary text-[18px]">person</span>
          </Link>
        </div>
      </div>
    </header>
  );
}

function M03MobLightBottomNav({ content, isVi }: { content: M03Content; isVi: boolean }) {
  return (
    <nav aria-label={content.navAria} className="fixed bottom-0 inset-x-0 z-50 pb-safe bg-surface/90 backdrop-blur-xl shadow-md" data-testid="m03-mob-bottom-nav">
      <div className="flex justify-around items-center h-16 px-2">
        <Link className="flex flex-col items-center justify-center min-w-[56px] min-h-[48px] text-on-surface-variant" href="/">
          <span className="material-symbols-outlined text-[20px]">home</span>
          <span className="font-sans text-[11px]">{isVi ? 'Trang chủ' : 'Home'}</span>
        </Link>
        <Link className="flex flex-col items-center justify-center min-w-[56px] min-h-[48px] text-on-surface-variant" href="/features">
          <span className="material-symbols-outlined text-[20px]">auto_awesome</span>
          <span className="font-sans text-[11px]">{isVi ? 'Tính năng' : 'Features'}</span>
        </Link>
        <Link aria-current="page" className="flex flex-col items-center justify-center min-w-[56px] min-h-[48px] text-primary" href="/ai-video">
          <span className="material-symbols-outlined text-[20px]">videocam</span>
          <span className="font-sans text-[11px] font-semibold">{isVi ? '51 Ngách' : '51 Niches'}</span>
        </Link>
        <Link className="flex flex-col items-center justify-center min-w-[56px] min-h-[48px] text-on-surface-variant" href="/pricing">
          <span className="material-symbols-outlined text-[20px]">payments</span>
          <span className="font-sans text-[11px]">{isVi ? 'Bảng giá' : 'Pricing'}</span>
        </Link>
      </div>
    </nav>
  );
}

export function M03GoldenMobLight({
  content,
  niches,
  onSwitchLocale,
  onToggleTheme,
  beforeFooterSlot,
}: M03GoldenMobLightProps) {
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
      data-stitch-variant="M03_MOB_LIGHT"
    >
      <M03MobLightHeader
        content={content}
        isVi={isVi}
        onSwitchLocale={onSwitchLocale}
        onToggleTheme={onToggleTheme}
      />

      <main className="flex-1 w-full px-4 pt-20 pb-24 space-y-6" id="top">
        {/* Ivory Hero Section */}
        <section className="space-y-4 pt-1">
          <span className="inline-flex items-center gap-1.5 rounded-pill bg-surface-container px-3 py-1 font-mono tabular-nums text-[11px] font-semibold text-tertiary">
            <span className="material-symbols-outlined text-[14px]">tune</span>
            {content.eyebrow}
          </span>
          <h1 className={`font-headline font-bold text-2xl sm:text-3xl text-on-surface tracking-tight ${isVi ? 'leading-[1.32]' : 'leading-snug'}`}>
            {content.headlineLead}
            <span className="inline-block py-0.5 bg-gradient-to-r from-primary to-secondary bg-clip-text text-transparent">{content.headlineAccent}</span>
          </h1>
          <p className="text-xs text-on-surface-variant leading-relaxed">{content.subtitle}</p>

          <div className="flex flex-col gap-2.5">
            <Link className="w-full min-h-[48px] rounded-pill bg-primary-container hover:bg-primary text-on-primary text-sm font-semibold inline-flex items-center justify-center gap-2 shadow-sm" href="/signup">
              <span>{content.ctaPrimary}</span>
              <span className="material-symbols-outlined text-[18px]">arrow_forward</span>
            </Link>
            <a className="w-full min-h-[44px] rounded-pill bg-surface-container text-on-surface text-xs font-semibold inline-flex items-center justify-center gap-2" href="#manifesto">
              <span className="material-symbols-outlined text-[16px] text-primary">verified</span>
              <span>{content.ctaManifesto}</span>
            </a>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            {content.stats.map((stat) => (
              <div key={stat.label} className="p-3.5 bg-surface-container-lowest rounded-2xl border border-outline-variant/25 shadow-sm space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-mono tabular-nums font-bold text-base text-on-surface">{stat.value}</span>
                  <span className="material-symbols-outlined text-primary text-[16px]">{stat.icon}</span>
                </div>
                <div className="text-[11px] text-on-surface-variant truncate">{stat.label}</div>
              </div>
            ))}
          </div>
        </section>

        {/* White Search & Filter Station */}
        <section className="bg-surface-container-lowest p-4 rounded-3xl border border-outline-variant/25 shadow-sm space-y-3">
          <div className="relative w-full flex items-center">
            <span aria-hidden="true" className="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-on-surface-variant text-[18px] pointer-events-none">search</span>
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
                className="absolute right-1.5 top-1/2 -translate-y-1/2 w-10 h-10 inline-flex items-center justify-center rounded-full text-on-surface-variant hover:text-on-surface"
                onClick={() => setQuery('')}
                type="button"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {content.categories.map((cat) => {
              const active = category === cat.id;
              return (
                <button
                  key={cat.id}
                  aria-pressed={active}
                  className={
                    active
                      ? 'shrink-0 min-h-[44px] px-4 rounded-pill bg-primary-container text-on-primary text-xs font-semibold shadow-sm'
                      : 'shrink-0 min-h-[44px] px-4 rounded-pill bg-surface-container-low text-on-surface-variant text-xs font-medium'
                  }
                  onClick={() => setCategory(cat.id)}
                  type="button"
                >
                  {cat.label}
                </button>
              );
            })}
          </div>
        </section>

        {/* 51 White Niche Cards */}
        <section className="space-y-3" id="niches">
          <div className="flex items-center justify-between gap-2">
            <h2 className={`font-headline font-bold text-xl text-on-surface ${isVi ? 'leading-[1.35]' : ''}`}>
              {content.gridHeading}
            </h2>
            {hasFilters && (
              <button
                className="min-h-[36px] px-2.5 rounded-pill text-xs font-mono text-primary font-semibold inline-flex items-center gap-1 shrink-0"
                onClick={handleReset}
                type="button"
              >
                <span className="material-symbols-outlined text-[14px]">refresh</span>
                <span>{content.resetFiltersLabel}</span>
              </button>
            )}
          </div>
          <p className="text-xs font-mono tabular-nums text-on-surface-variant">
            {content.showingLabel(filtered.length, niches.length)}
          </p>

          {filtered.length === 0 ? (
            <div className="rounded-3xl bg-surface-container-lowest border border-outline-variant/30 p-6 text-center space-y-3 shadow-sm">
              <p className="text-xs text-on-surface-variant">{content.emptySearchLabel}</p>
              <button
                className="min-h-[44px] px-5 rounded-pill bg-primary-container text-on-primary text-xs font-semibold inline-flex items-center gap-1.5"
                onClick={handleReset}
                type="button"
              >
                <span className="material-symbols-outlined text-[16px]">refresh</span>
                <span>{content.resetFiltersLabel}</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3" data-testid="m03-niche-grid">
              {filtered.map((niche) => (
                <Link
                  key={niche.slug}
                  className="min-h-[88px] rounded-2xl p-4 bg-surface-container-lowest hover:bg-surface-container border border-outline-variant/30 shadow-sm flex flex-col items-center justify-center gap-1.5 text-center transition-colors"
                  href={`/ai-video/${niche.slug}`}
                >
                  <span aria-hidden="true" className="text-2xl" role="img">{niche.emoji}</span>
                  <span className="text-xs font-semibold text-on-surface">{niche.name}</span>
                </Link>
              ))}
            </div>
          )}
        </section>

        {/* Compact BYOK Manifesto */}
        <section className="rounded-3xl bg-surface-container-lowest border border-outline-variant/25 p-5 shadow-sm space-y-4" id="manifesto">
          <h2 className={`font-headline font-bold text-lg text-on-surface ${isVi ? 'leading-[1.35]' : ''}`}>
            {content.manifestoTitle}
          </h2>
          <ul className="space-y-2.5 text-xs text-on-surface">
            {content.byokPoints.map((point) => (
              <li key={point} className="flex items-start gap-2">
                <span className="material-symbols-outlined text-emerald-600 text-[16px] mt-0.5 shrink-0">check_circle</span>
                <span>{point}</span>
              </li>
            ))}
          </ul>
        </section>

        {beforeFooterSlot}

        <footer className="rounded-2xl bg-surface-container-low p-4 text-on-surface-variant text-xs space-y-2">
          <div>© 2026 Sophia AI Factory.</div>
          <div className="flex flex-wrap items-center gap-4">
            <Link className="min-h-[44px] inline-flex items-center hover:text-on-surface" href="/features">{isVi ? 'Tính năng' : 'Features'}</Link>
            <Link className="min-h-[44px] inline-flex items-center hover:text-on-surface" href="/privacy">{isVi ? 'Bảo mật' : 'Privacy'}</Link>
            <Link className="min-h-[44px] inline-flex items-center hover:text-on-surface" href="/terms">{isVi ? 'Điều khoản' : 'Terms'}</Link>
          </div>
        </footer>
      </main>

      <M03MobLightBottomNav content={content} isVi={isVi} />
    </div>
  );
}
