'use client';

import type { ReactNode } from 'react';
import { Link } from '@/navigation';
import type { M04Content, M04Locale } from './m04-contract';

interface M04GoldenDeskLightProps {
  content: M04Content;
  onSwitchLocale: (next: M04Locale) => void;
  onToggleTheme: () => void;
  directorySlot: ReactNode;
}

export function M04GoldenDeskLight({
  content,
  onSwitchLocale,
  onToggleTheme,
  directorySlot,
}: M04GoldenDeskLightProps) {
  const isVi = content.locale === 'vi';

  return (
    <div
      className="bg-surface text-on-surface font-body antialiased min-h-screen flex flex-col"
      data-stitch-envelope="mkt-light"
      data-stitch-variant="M04_DESK_LIGHT"
    >
      <header className="fixed top-0 inset-x-0 z-50 bg-surface/90 backdrop-blur-xl shadow-[0_1px_8px_rgba(0,0,0,0.06)]">
        <div className="h-20 max-w-[1440px] mx-auto px-margin flex items-center justify-between gap-6">
          <Link className="min-h-[44px] inline-flex items-center gap-3 shrink-0" href="/">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img alt={content.logoAlt} className="h-8 w-8 rounded-full object-cover" src="/stitch/m01/logo-light.png" />
            <span className="font-headline font-bold text-lg tracking-tight text-on-surface">Sophia AI Factory</span>
          </Link>
          <nav aria-label={content.navAria} className="hidden lg:flex items-center gap-1 bg-surface-container-low p-1 rounded-pill border border-outline-variant/30">
            <Link className="min-h-[44px] inline-flex items-center px-4 rounded-pill text-sm font-medium text-on-surface-variant hover:text-on-surface" href="/">{isVi ? 'Trang chủ' : 'Home'}</Link>
            <Link className="min-h-[44px] inline-flex items-center px-4 rounded-pill text-sm font-medium text-on-surface-variant hover:text-on-surface" href="/features">{isVi ? 'Tính năng' : 'Features'}</Link>
            <Link aria-current="page" className="min-h-[44px] inline-flex items-center px-4 rounded-pill text-sm font-semibold bg-surface-container-lowest text-on-surface shadow-sm" href="/solutions">{isVi ? 'Giải pháp' : 'Solutions'}</Link>
            <Link className="min-h-[44px] inline-flex items-center px-4 rounded-pill text-sm font-medium text-on-surface-variant hover:text-on-surface" href="/ai-video">{isVi ? 'Video AI' : 'AI Video'}</Link>
            <Link className="min-h-[44px] inline-flex items-center px-4 rounded-pill text-sm font-medium text-on-surface-variant hover:text-on-surface" href="/pricing">{isVi ? 'Bảng giá' : 'Pricing'}</Link>
          </nav>
          <div className="flex items-center gap-2 shrink-0">
            <div aria-label={content.langAria} className="inline-flex items-center p-0.5 rounded-pill bg-surface-container-low border border-outline-variant/30" role="group">
              <button aria-pressed={isVi} className={isVi ? 'min-w-[44px] min-h-[44px] rounded-pill bg-surface-container-lowest text-on-surface text-xs font-semibold shadow-sm' : 'min-w-[44px] min-h-[44px] rounded-pill text-on-surface-variant text-xs font-medium'} onClick={() => onSwitchLocale('vi')} type="button">VI</button>
              <button aria-pressed={!isVi} className={!isVi ? 'min-w-[44px] min-h-[44px] rounded-pill bg-surface-container-lowest text-on-surface text-xs font-semibold shadow-sm' : 'min-w-[44px] min-h-[44px] rounded-pill text-on-surface-variant text-xs font-medium'} onClick={() => onSwitchLocale('en')} type="button">EN</button>
            </div>
            <button aria-label={content.themeAria} className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-full bg-surface-container-low text-on-surface-variant hover:text-on-surface border border-outline-variant/30" data-testid="m04-theme-toggle" onClick={onToggleTheme} type="button">
              <span className="material-symbols-outlined text-[20px]">dark_mode</span>
            </button>
            <Link className="min-h-[44px] inline-flex items-center px-5 rounded-pill bg-primary hover:bg-primary-container text-on-primary text-sm font-semibold shadow-sm" href="/login">
              {content.ctaLogin}
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1 w-full pt-20">
        {/* Hero */}
        <section className="max-w-[1440px] mx-auto px-margin pt-16 pb-14 text-center">
          <span className="inline-flex items-center gap-2 rounded-full bg-surface-container-low border border-outline-variant/40 px-4 py-1.5 text-xs font-sans tabular-nums font-semibold tracking-wider text-primary mb-6">
            <span className="material-symbols-outlined text-base">verified</span>
            {content.eyebrow}
          </span>
          <h1 className={`font-headline font-bold text-4xl lg:text-6xl tracking-tight text-on-surface max-w-4xl mx-auto ${isVi ? 'leading-[1.32]' : 'leading-[1.14]'}`}>
            {content.headlineLead}
            <span className="text-primary">{content.headlineAccent}</span>
          </h1>
          <p className="mt-5 text-base sm:text-lg text-on-surface-variant max-w-2xl mx-auto leading-relaxed">
            {content.subtitle}
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
            <Link className="min-h-[48px] inline-flex items-center gap-2 px-8 rounded-pill bg-primary text-on-primary text-sm font-semibold shadow-md" href="/checkout?plan=starter&promo=SOLO100">
              <span>{content.ctaPromo}</span>
              <span className="material-symbols-outlined text-[18px]">arrow_forward</span>
            </Link>
            <a className="min-h-[48px] inline-flex items-center gap-2 px-8 rounded-pill bg-surface-container-lowest border border-outline-variant/50 text-on-surface text-sm font-semibold shadow-sm" href="#directory">
              <span className="material-symbols-outlined text-primary text-[18px]">grid_view</span>
              <span>{content.ctaExploreDirectory}</span>
            </a>
          </div>
        </section>

        {/* Active Production Engines */}
        <section className="max-w-[1440px] mx-auto px-margin py-12">
          <div className="max-w-2xl mb-8">
            <h2 className="font-headline font-bold text-2xl lg:text-3xl text-on-surface">{content.activeTracksHeading}</h2>
            <p className="mt-2 text-sm text-on-surface-variant">{content.activeTracksSubheading}</p>
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {content.activeTracks.map((track) => (
              <article key={track.id} className="bg-surface-container-lowest rounded-card p-8 border border-outline-variant/40 shadow-sm flex flex-col justify-between gap-6">
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-3">
                    <span className="inline-flex items-center gap-2 font-sans tabular-nums text-xs font-bold text-primary bg-primary/10 px-3 py-1 rounded-pill">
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
                <div className="pt-5 border-t border-outline-variant/30 flex items-center justify-between gap-4">
                  <div>
                    <p className="font-sans text-xs text-on-surface-variant">{track.metricLabel}</p>
                    <p className="font-sans tabular-nums text-base font-bold text-on-surface">{track.metricValue}</p>
                  </div>
                  <Link className="min-h-[44px] inline-flex items-center gap-2 px-5 rounded-pill bg-surface-container-low hover:bg-primary hover:text-on-primary text-on-surface text-sm font-semibold transition-colors" href={track.ctaHref}>
                    <span>{track.ctaLabel}</span>
                    <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
                  </Link>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* 3-Pillar BYOK Delivery Strip */}
        <section className="max-w-[1440px] mx-auto px-margin py-12">
          <h2 className="font-headline font-bold text-2xl lg:text-3xl text-on-surface mb-8">{content.pillarsHeading}</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {content.pillars.map((pillar) => (
              <div key={pillar.title} className="bg-surface-container-lowest rounded-card p-6 border border-outline-variant/35 shadow-sm space-y-3">
                <span className="material-symbols-outlined text-primary text-2xl">{pillar.icon}</span>
                <h3 className="font-headline font-bold text-lg text-on-surface">{pillar.title}</h3>
                <p className="text-sm text-on-surface-variant leading-relaxed">{pillar.description}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Frozen Tracks */}
        <section className="max-w-[1440px] mx-auto px-margin py-12" id="governance">
          <div className="max-w-2xl mb-8">
            <h2 className="font-headline font-bold text-2xl lg:text-3xl text-on-surface">{content.frozenHeading}</h2>
            <p className="mt-2 text-sm text-on-surface-variant">{content.frozenSubheading}</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {content.frozenTracks.map((track) => (
              <article key={track.code} className="bg-surface-container-low rounded-card p-6 border border-outline-variant/35 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-sans tabular-nums text-xs font-bold text-on-surface-variant">{track.code}</span>
                  <span className="inline-flex items-center gap-1 font-sans text-xs font-semibold text-on-surface-variant bg-surface-container-lowest px-3 py-1 rounded-pill border border-outline-variant/30">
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

        {/* Industry Directory Slot */}
        <section className="w-full py-12" id="directory">
          <div className="max-w-[1440px] mx-auto px-margin text-center mb-4">
            <span className="inline-flex items-center gap-2 rounded-pill bg-surface-container-low border border-outline-variant/40 px-4 py-1.5 text-xs font-sans tabular-nums font-semibold text-primary mb-4">
              {content.directoryEyebrow}
            </span>
            <h2 className="font-headline font-bold text-2xl lg:text-4xl text-on-surface">{content.directoryHeading}</h2>
            <p className="mt-3 text-sm sm:text-base text-on-surface-variant max-w-2xl mx-auto">{content.directorySubheading}</p>
          </div>
          <div className="max-w-[1440px] mx-auto px-margin">{directorySlot}</div>
        </section>

        {/* Final CTA */}
        <section className="max-w-[1440px] mx-auto px-margin pb-16">
          <div className="rounded-card bg-primary text-on-primary p-10 lg:p-14 text-center space-y-5 shadow-lg">
            <h2 className="font-headline font-bold text-2xl lg:text-4xl">{content.finalCtaHeading}</h2>
            <p className="text-sm sm:text-base opacity-90 max-w-2xl mx-auto">{content.finalCtaSubheading}</p>
            <div className="pt-2 flex flex-wrap items-center justify-center gap-4">
              <Link className="min-h-[48px] inline-flex items-center gap-2 px-8 rounded-pill bg-surface-container-lowest text-on-surface text-sm font-semibold shadow-sm" href="/checkout?plan=starter&promo=SOLO100">
                <span>{content.ctaPromo}</span>
                <span className="material-symbols-outlined text-[18px]">arrow_forward</span>
              </Link>
              <Link className="min-h-[48px] inline-flex items-center gap-2 px-8 rounded-pill bg-on-primary/15 text-on-primary text-sm font-semibold" href="/pricing">
                {content.ctaPricing}
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="w-full bg-surface-container-low py-12 border-t border-outline-variant/30">
        <div className="max-w-[1440px] mx-auto px-margin flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img alt={content.logoAlt} className="h-7 w-7 rounded-full object-cover" src="/stitch/m01/logo-light.png" />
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
