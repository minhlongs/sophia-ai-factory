'use client';

import type { ReactNode } from 'react';
import { Link } from '@/navigation';
import type { M04Content, M04Locale } from './m04-contract';

interface M04GoldenMobDarkProps {
  content: M04Content;
  onSwitchLocale: (next: M04Locale) => void;
  onToggleTheme: () => void;
  directorySlot: ReactNode;
}

export function M04GoldenMobDark({
  content,
  onSwitchLocale,
  onToggleTheme,
  directorySlot,
}: M04GoldenMobDarkProps) {
  const isVi = content.locale === 'vi';

  return (
    <div
      className="bg-surface text-on-surface font-body antialiased min-h-screen flex flex-col"
      data-stitch-envelope="mkt-dark"
      data-stitch-variant="M04_MOB_DARK"
    >
      <header className="fixed top-0 inset-x-0 z-50 bg-surface/85 backdrop-blur-xl pt-safe shadow-[0_1px_8px_rgba(0,0,0,0.4)]">
        <div className="h-16 px-4 flex items-center justify-between gap-2">
          <Link className="min-h-[44px] inline-flex items-center gap-2" href="/">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img alt={content.logoAlt} className="w-8 h-8 rounded-full object-cover" src="/stitch/m01/logo-dark.png" />
            <span className="font-headline font-bold text-sm text-on-surface">Sophia AI</span>
          </Link>
          <div className="flex items-center gap-1">
            <div aria-label={content.langAria} className="inline-flex items-center bg-surface-container rounded-pill p-0.5" role="group">
              <button aria-pressed={isVi} className={isVi ? 'min-w-[44px] min-h-[44px] rounded-pill bg-primary text-on-primary text-xs font-semibold' : 'min-w-[44px] min-h-[44px] rounded-pill text-on-surface-variant text-xs'} onClick={() => onSwitchLocale('vi')} type="button">VI</button>
              <button aria-pressed={!isVi} className={!isVi ? 'min-w-[44px] min-h-[44px] rounded-pill bg-primary text-on-primary text-xs font-semibold' : 'min-w-[44px] min-h-[44px] rounded-pill text-on-surface-variant text-xs'} onClick={() => onSwitchLocale('en')} type="button">EN</button>
            </div>
            <button aria-label={content.themeAria} className="w-11 h-11 inline-flex items-center justify-center rounded-full text-on-surface-variant" data-testid="m04-theme-toggle" onClick={onToggleTheme} type="button">
              <span className="material-symbols-outlined text-[20px]">light_mode</span>
            </button>
            <Link aria-label={content.ctaLogin} className="w-11 h-11 rounded-full bg-primary flex items-center justify-center" href="/login">
              <span className="material-symbols-outlined text-on-primary text-[18px]">person</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1 w-full px-4 pt-20 pb-28 space-y-8" id="top">
        <section className="space-y-4 pt-2">
          <span className="inline-flex items-center gap-1.5 rounded-pill bg-surface-container-high px-3 py-1 text-xs font-sans tabular-nums font-semibold text-tertiary">
            {content.eyebrow}
          </span>
          <h1 className={`font-headline font-bold text-3xl text-on-surface tracking-tight ${isVi ? 'leading-[1.32]' : 'leading-[1.15]'}`}>
            {content.headlineLead}
            <span className="inline-block py-0.5 bg-gradient-to-r from-primary via-indigo-300 to-tertiary bg-clip-text text-transparent">
              {content.headlineAccent}
            </span>
          </h1>
          <p className="text-sm text-on-surface-variant leading-relaxed">{content.subtitle}</p>
          <div className="flex flex-col gap-3 pt-1">
            <Link className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-pill bg-primary text-on-primary text-sm font-semibold shadow-md" href="/checkout?plan=starter&promo=SOLO100">
              <span>{content.ctaPromo}</span>
              <span className="material-symbols-outlined text-[18px]">arrow_forward</span>
            </Link>
            <a className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-pill bg-surface-container-high text-on-surface text-sm font-semibold" href="#directory">
              {content.ctaExploreDirectory}
            </a>
          </div>
        </section>

        <section className="space-y-4">
          <h2 className="font-headline font-bold text-xl text-on-surface">{content.activeTracksHeading}</h2>
          <div className="flex flex-col gap-4">
            {content.activeTracks.map((track) => (
              <article key={track.id} className="bg-surface-container rounded-[28px] p-5 space-y-3 border border-outline-variant/20">
                <div className="flex items-center justify-between">
                  <span className="font-sans tabular-nums text-xs font-bold text-primary">{track.code}</span>
                  <span className="font-sans tabular-nums text-xs font-semibold text-tertiary">{track.status}</span>
                </div>
                <h3 className="font-headline font-bold text-lg text-on-surface">{track.title}</h3>
                <p className="text-xs text-on-surface-variant leading-relaxed">{track.subtitle}</p>
                <ul className="space-y-1.5 pt-1">
                  {track.bullets.map((bullet) => (
                    <li key={bullet} className="flex items-start gap-2 text-xs text-on-surface-variant">
                      <span aria-hidden="true" className="material-symbols-outlined text-primary text-[15px] mt-0.5 shrink-0">check_circle</span>
                      <span>{bullet}</span>
                    </li>
                  ))}
                </ul>
                <div className="pt-2 flex items-center justify-between border-t border-outline-variant/20">
                  <span className="font-sans tabular-nums text-xs font-semibold text-on-surface">{track.metricValue}</span>
                  <Link className="min-h-[44px] inline-flex items-center gap-1 text-xs font-semibold text-primary" href={track.ctaHref}>
                    {track.ctaLabel}
                    <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
                  </Link>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="rounded-[28px] bg-surface-container-low p-5 space-y-3 border border-outline-variant/20">
          <h2 className="font-headline font-bold text-lg text-on-surface">{content.frozenHeading}</h2>
          <div className="space-y-3">
            {content.frozenTracks.map((track) => (
              <div key={track.code} className="bg-surface-container rounded-2xl p-4 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-sans tabular-nums text-xs font-bold text-on-surface-variant">{track.code}</span>
                  <span className="font-sans text-[11px] font-semibold text-on-surface-variant">{track.status}</span>
                </div>
                <h3 className="font-headline font-bold text-sm text-on-surface">{track.title}</h3>
                <p className="text-xs text-on-surface-variant leading-relaxed">{track.reason}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-[28px] bg-surface-container-low p-5 space-y-3 border border-outline-variant/20">
          <h2 className="font-headline font-bold text-lg text-on-surface">{content.comparisonHeading}</h2>
          <div className="space-y-3">
            {content.comparisonRows.map((row) => (
              <div key={row.criterion} className="bg-surface-container rounded-2xl p-4 space-y-1.5">
                <p className="text-xs font-semibold text-on-surface">{row.criterion}</p>
                <p className="text-[11px] text-on-surface-variant">{content.comparisonColTraditional}: {row.traditional}</p>
                <p className="text-[11px] font-medium text-primary">{content.comparisonColSophia}: {row.sophia}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="space-y-3" id="directory">
          <div className="space-y-1">
            <span className="font-sans tabular-nums text-xs font-semibold text-tertiary">{content.directoryEyebrow}</span>
            <h2 className="font-headline font-bold text-xl text-on-surface">{content.directoryHeading}</h2>
            <p className="text-xs text-on-surface-variant">{content.directorySubheading}</p>
          </div>
          {directorySlot}
        </section>

        <section className="rounded-[28px] bg-surface-container-high p-6 space-y-4 text-center">
          <h2 className="font-headline font-bold text-xl text-on-surface">{content.finalCtaHeading}</h2>
          <p className="text-xs text-on-surface-variant">{content.finalCtaSubheading}</p>
          <Link className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-pill bg-primary text-on-primary text-sm font-semibold" href="/checkout?plan=starter&promo=SOLO100">
            {content.ctaPromo}
          </Link>
        </section>

        <footer className="pt-2 pb-4 text-center text-xs text-on-surface-variant space-y-2">
          <p>{content.footerTagline}</p>
        </footer>
      </main>

      <nav aria-label={content.bottomNavAria} className="fixed bottom-0 inset-x-0 z-50 pb-safe bg-surface/90 backdrop-blur-xl shadow-[0_-1px_12px_rgba(0,0,0,0.45)]" data-testid="m04-mob-bottom-nav">
        <div className="grid grid-cols-4 h-16 px-2">
          <Link className="min-h-[48px] min-w-[56px] flex flex-col items-center justify-center gap-0.5 text-on-surface-variant" href="/">
            <span className="material-symbols-outlined text-[20px]">home</span>
            <span className="text-[11px] font-medium">{isVi ? 'Trang chủ' : 'Home'}</span>
          </Link>
          <Link className="min-h-[48px] min-w-[56px] flex flex-col items-center justify-center gap-0.5 text-on-surface-variant" href="/features">
            <span className="material-symbols-outlined text-[20px]">auto_awesome</span>
            <span className="text-[11px] font-medium">{isVi ? 'Tính năng' : 'Features'}</span>
          </Link>
          <Link aria-current="page" className="min-h-[48px] min-w-[56px] flex flex-col items-center justify-center gap-0.5 text-primary font-semibold" href="/solutions">
            <span className="material-symbols-outlined text-[20px]">grid_view</span>
            <span className="text-[11px]">{isVi ? 'Giải pháp' : 'Solutions'}</span>
          </Link>
          <Link className="min-h-[48px] min-w-[56px] flex flex-col items-center justify-center gap-0.5 text-on-surface-variant" href="/pricing">
            <span className="material-symbols-outlined text-[20px]">payments</span>
            <span className="text-[11px] font-medium">{isVi ? 'Bảng giá' : 'Pricing'}</span>
          </Link>
        </div>
      </nav>
    </div>
  );
}
