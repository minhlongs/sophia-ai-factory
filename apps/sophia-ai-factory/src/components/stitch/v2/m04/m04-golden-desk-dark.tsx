'use client';

import type { ReactNode } from 'react';
import { Link } from '@/navigation';
import type { M04Content, M04Locale } from './m04-contract';

interface M04GoldenDeskProps {
  content: M04Content;
  onSwitchLocale: (next: M04Locale) => void;
  onToggleTheme: () => void;
  directorySlot: ReactNode;
}

function M04DeskDarkHeader({
  content,
  isVi,
  onSwitchLocale,
  onToggleTheme,
}: {
  content: M04Content;
  isVi: boolean;
  onSwitchLocale: (next: M04Locale) => void;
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
          <Link className="min-h-[44px] inline-flex items-center px-4 rounded-pill text-sm font-medium text-on-surface-variant hover:text-on-surface" href="/">{isVi ? 'Trang chủ' : 'Home'}</Link>
          <Link className="min-h-[44px] inline-flex items-center px-4 rounded-pill text-sm font-medium text-on-surface-variant hover:text-on-surface" href="/features">{isVi ? 'Tính năng' : 'Features'}</Link>
          <Link aria-current="page" className="min-h-[44px] inline-flex items-center px-4 rounded-pill text-sm font-semibold bg-surface-container-high text-on-surface" href="/solutions">{isVi ? 'Giải pháp' : 'Solutions'}</Link>
          <Link className="min-h-[44px] inline-flex items-center px-4 rounded-pill text-sm font-medium text-on-surface-variant hover:text-on-surface" href="/ai-video">{isVi ? 'Video AI' : 'AI Video'}</Link>
          <Link className="min-h-[44px] inline-flex items-center px-4 rounded-pill text-sm font-medium text-on-surface-variant hover:text-on-surface" href="/pricing">{isVi ? 'Bảng giá' : 'Pricing'}</Link>
        </nav>
        <div className="flex items-center gap-2 shrink-0">
          <div aria-label={content.langAria} className="inline-flex items-center p-0.5 rounded-pill bg-surface-container" role="group">
            <button aria-pressed={isVi} className={isVi ? 'min-w-[44px] min-h-[44px] rounded-pill bg-surface-container-high text-on-surface text-xs font-semibold' : 'min-w-[44px] min-h-[44px] rounded-pill text-on-surface-variant text-xs font-medium'} onClick={() => onSwitchLocale('vi')} type="button">VI</button>
            <button aria-pressed={!isVi} className={!isVi ? 'min-w-[44px] min-h-[44px] rounded-pill bg-surface-container-high text-on-surface text-xs font-semibold' : 'min-w-[44px] min-h-[44px] rounded-pill text-on-surface-variant text-xs font-medium'} onClick={() => onSwitchLocale('en')} type="button">EN</button>
          </div>
          <button aria-label={content.themeAria} className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-full bg-surface-container text-on-surface-variant hover:text-on-surface" data-testid="m04-theme-toggle" onClick={onToggleTheme} type="button">
            <span className="material-symbols-outlined text-[20px]">light_mode</span>
          </button>
          <Link className="min-h-[44px] inline-flex items-center px-5 rounded-pill bg-primary hover:bg-primary-container text-on-primary text-sm font-semibold" href="/login">
            {content.ctaLogin}
          </Link>
        </div>
      </div>
    </header>
  );
}

export function M04GoldenDeskDark({
  content,
  onSwitchLocale,
  onToggleTheme,
  directorySlot,
}: M04GoldenDeskProps) {
  const isVi = content.locale === 'vi';

  return (
    <div
      className="bg-surface text-on-surface font-body antialiased min-h-screen flex flex-col"
      data-stitch-envelope="mkt-dark"
      data-stitch-variant="M04_DESK_DARK"
    >
      <M04DeskDarkHeader
        content={content}
        isVi={isVi}
        onSwitchLocale={onSwitchLocale}
        onToggleTheme={onToggleTheme}
      />

      <main className="flex-1 w-full pt-20 relative overflow-hidden">
        <div className="pointer-events-none absolute top-16 left-1/4 w-96 h-96 bg-primary/15 rounded-full blur-3xl" />
        <div className="pointer-events-none absolute top-44 right-1/4 w-80 h-80 bg-tertiary/10 rounded-full blur-3xl" />

        {/* Hero */}
        <section className="max-w-7xl mx-auto px-6 lg:px-12 pt-16 pb-16 text-center relative z-10">
          <span className="inline-flex items-center gap-2 rounded-full bg-surface-container-high px-4 py-1.5 text-xs font-sans tabular-nums font-semibold tracking-wider text-tertiary mb-6">
            <span className="material-symbols-outlined text-base">verified</span>
            {content.eyebrow}
          </span>
          <h1 className={`font-headline font-bold text-4xl lg:text-6xl tracking-tight text-on-surface max-w-4xl mx-auto ${isVi ? 'leading-[1.32]' : 'leading-[1.14]'}`}>
            {content.headlineLead}
            <span className="inline-block py-0.5 bg-gradient-to-r from-primary via-indigo-300 to-tertiary bg-clip-text text-transparent">
              {content.headlineAccent}
            </span>
          </h1>
          <p className="mt-5 text-base sm:text-lg text-on-surface-variant max-w-2xl mx-auto leading-relaxed">
            {content.subtitle}
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
            <Link className="min-h-[48px] inline-flex items-center gap-2 px-8 rounded-pill bg-primary hover:bg-primary-container text-on-primary text-sm font-semibold shadow-lg" href="/checkout?plan=starter&promo=SOLO100">
              <span>{content.ctaPromo}</span>
              <span className="material-symbols-outlined text-[18px]">arrow_forward</span>
            </Link>
            <a className="min-h-[48px] inline-flex items-center gap-2 px-8 rounded-pill bg-surface-container-high hover:bg-surface-container text-on-surface text-sm font-semibold" href="#directory">
              <span className="material-symbols-outlined text-tertiary text-[18px]">grid_view</span>
              <span>{content.ctaExploreDirectory}</span>
            </a>
          </div>
        </section>

        {/* Active Production Tracks */}
        <section className="w-full py-16 bg-surface-container/50">
          <div className="max-w-7xl mx-auto px-6 lg:px-12">
            <div className="max-w-2xl mb-10">
              <h2 className="font-headline font-bold text-2xl lg:text-3xl text-on-surface">{content.activeTracksHeading}</h2>
              <p className="mt-2 text-sm text-on-surface-variant leading-relaxed">{content.activeTracksSubheading}</p>
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {content.activeTracks.map((track) => (
                <article key={track.id} className="bg-surface-container rounded-card p-8 flex flex-col justify-between gap-6 border border-outline-variant/20">
                  <div className="space-y-4">
                    <div className="flex items-center justify-between gap-3">
                      <span className="inline-flex items-center gap-2 font-sans tabular-nums text-xs font-bold text-primary bg-primary/15 px-3 py-1 rounded-pill">
                        <span className="material-symbols-outlined text-base">{track.icon}</span>
                        {track.code}
                      </span>
                      <span className="font-sans tabular-nums text-xs font-semibold text-tertiary">{track.status}</span>
                    </div>
                    <h3 className="font-headline font-bold text-xl lg:text-2xl text-on-surface">{track.title}</h3>
                    <p className="text-sm text-on-surface-variant leading-relaxed">{track.subtitle}</p>
                    <ul className="space-y-2.5 pt-2">
                      {track.bullets.map((bullet) => (
                        <li key={bullet} className="flex items-start gap-2.5 text-sm text-on-surface-variant">
                          <span className="material-symbols-outlined text-primary text-[18px] mt-0.5 shrink-0">check_circle</span>
                          <span>{bullet}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div className="pt-5 border-t border-outline-variant/20 flex items-center justify-between gap-4">
                    <div>
                      <p className="font-sans text-xs text-on-surface-variant">{track.metricLabel}</p>
                      <p className="font-sans tabular-nums text-base font-bold text-on-surface">{track.metricValue}</p>
                    </div>
                    <Link className="min-h-[44px] inline-flex items-center gap-2 px-5 rounded-pill bg-surface-container-high hover:bg-primary hover:text-on-primary text-on-surface text-sm font-semibold transition-colors" href={track.ctaHref}>
                      <span>{track.ctaLabel}</span>
                      <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Frozen Tracks */}
        <section className="max-w-7xl mx-auto px-6 lg:px-12 py-16">
          <div className="max-w-2xl mb-8">
            <h2 className="font-headline font-bold text-2xl lg:text-3xl text-on-surface">{content.frozenHeading}</h2>
            <p className="mt-2 text-sm text-on-surface-variant leading-relaxed">{content.frozenSubheading}</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {content.frozenTracks.map((track) => (
              <article key={track.code} className="bg-surface-container-low rounded-card p-6 border border-outline-variant/20 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-sans tabular-nums text-xs font-bold text-on-surface-variant">{track.code}</span>
                  <span className="inline-flex items-center gap-1 font-sans text-xs font-semibold text-on-surface-variant bg-surface-container-high px-3 py-1 rounded-pill">
                    <span className="material-symbols-outlined text-sm">{track.icon}</span>
                    {track.status}
                  </span>
                </div>
                <h3 className="font-headline font-bold text-lg text-on-surface">{track.title}</h3>
                <p className="text-sm text-on-surface-variant leading-relaxed">{track.reason}</p>
              </article>
            ))}
          </div>
        </section>

        {/* Comparison Matrix */}
        <section className="w-full py-16 bg-surface-container/40">
          <div className="max-w-7xl mx-auto px-6 lg:px-12">
            <h2 className="font-headline font-bold text-2xl lg:text-3xl text-on-surface mb-8">{content.comparisonHeading}</h2>
            <div className="overflow-x-auto rounded-card bg-surface-container border border-outline-variant/20">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-outline-variant/20 text-xs font-sans uppercase tracking-wider text-on-surface-variant">
                    <th className="py-4 px-6">{isVi ? 'Tiêu chí' : 'Criterion'}</th>
                    <th className="py-4 px-6">{content.comparisonColTraditional}</th>
                    <th className="py-4 px-6 text-primary">{content.comparisonColSophia}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant/15 text-sm">
                  {content.comparisonRows.map((row) => (
                    <tr key={row.criterion}>
                      <td className="py-4 px-6 font-semibold text-on-surface">{row.criterion}</td>
                      <td className="py-4 px-6 text-on-surface-variant">{row.traditional}</td>
                      <td className="py-4 px-6 font-medium text-on-surface">{row.sophia}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* Industry Directory Slot */}
        <section className="w-full py-16" id="directory">
          <div className="max-w-7xl mx-auto px-6 lg:px-12 text-center mb-4">
            <span className="inline-flex items-center gap-2 rounded-pill bg-surface-container-high px-4 py-1.5 text-xs font-sans tabular-nums font-semibold text-tertiary mb-4">
              {content.directoryEyebrow}
            </span>
            <h2 className="font-headline font-bold text-2xl lg:text-4xl text-on-surface">{content.directoryHeading}</h2>
            <p className="mt-3 text-sm sm:text-base text-on-surface-variant max-w-2xl mx-auto">{content.directorySubheading}</p>
          </div>
          <div className="max-w-7xl mx-auto px-6 lg:px-12">{directorySlot}</div>
        </section>

        {/* Final CTA */}
        <section className="max-w-7xl mx-auto px-6 lg:px-12 pb-16">
          <div className="rounded-card bg-surface-container-high p-10 lg:p-14 text-center space-y-5">
            <h2 className="font-headline font-bold text-2xl lg:text-4xl text-on-surface">{content.finalCtaHeading}</h2>
            <p className="text-sm sm:text-base text-on-surface-variant max-w-2xl mx-auto">{content.finalCtaSubheading}</p>
            <div className="pt-2 flex flex-wrap items-center justify-center gap-4">
              <Link className="min-h-[48px] inline-flex items-center gap-2 px-8 rounded-pill bg-primary hover:bg-primary-container text-on-primary text-sm font-semibold shadow-lg" href="/checkout?plan=starter&promo=SOLO100">
                <span>{content.ctaPromo}</span>
                <span className="material-symbols-outlined text-[18px]">arrow_forward</span>
              </Link>
              <Link className="min-h-[48px] inline-flex items-center gap-2 px-8 rounded-pill bg-surface-container text-on-surface text-sm font-semibold" href="/pricing">
                {content.ctaPricing}
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="w-full bg-surface-container py-12 border-t border-outline-variant/15">
        <div className="max-w-7xl mx-auto px-6 lg:px-12 flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img alt={content.logoAlt} className="h-7 w-7 rounded-full object-cover" src="/stitch/m01/logo-dark.png" />
            <span className="text-sm text-on-surface-variant">{content.footerTagline}</span>
          </div>
          <div className="flex flex-wrap items-center gap-6 text-sm text-on-surface-variant">
            <Link className="min-h-[44px] inline-flex items-center hover:text-on-surface" href="/features">{isVi ? 'Tính năng' : 'Features'}</Link>
            <Link className="min-h-[44px] inline-flex items-center hover:text-on-surface" href="/ai-video">{isVi ? 'Video AI' : 'AI Video'}</Link>
            <Link className="min-h-[44px] inline-flex items-center hover:text-on-surface" href="/pricing">{isVi ? 'Bảng giá' : 'Pricing'}</Link>
            <Link className="min-h-[44px] inline-flex items-center hover:text-on-surface" href="/login">{content.ctaLogin}</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
