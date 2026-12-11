'use client';

import type { ReactNode } from 'react';
import { Link } from '@/navigation';
import type { M02Content, M02Locale } from './m02-contract';

interface M02GoldenViewProps {
  content: M02Content;
  onSwitchLocale: (next: M02Locale) => void;
  onToggleTheme: () => void;
  beforeFooterSlot?: ReactNode;
}

function M02DeskDarkHeader({
  content,
  isVi,
  onSwitchLocale,
  onToggleTheme,
}: {
  content: M02Content;
  isVi: boolean;
  onSwitchLocale: (next: M02Locale) => void;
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
          <Link aria-current="page" className="min-h-[44px] inline-flex items-center px-4 rounded-pill text-sm font-semibold bg-surface-container-high text-on-surface" href="/features">{isVi ? 'Tính năng' : 'Features'}</Link>
          <a className="min-h-[44px] inline-flex items-center px-4 rounded-pill text-sm font-medium text-on-surface-variant hover:text-on-surface" href="#workflow">{isVi ? 'Quy trình' : 'Workflow'}</a>
          <Link className="min-h-[44px] inline-flex items-center px-4 rounded-pill text-sm font-medium text-on-surface-variant hover:text-on-surface" href="/solutions">{isVi ? 'Giải pháp' : 'Solutions'}</Link>
          <Link className="min-h-[44px] inline-flex items-center px-4 rounded-pill text-sm font-medium text-on-surface-variant hover:text-on-surface" href="/pricing">{isVi ? 'Bảng giá' : 'Pricing'}</Link>
        </nav>
        <div className="flex items-center gap-2 shrink-0">
          <div aria-label={content.langAria} className="inline-flex items-center p-0.5 rounded-pill bg-surface-container" role="group">
            <button aria-pressed={isVi} className={isVi ? 'min-w-[44px] min-h-[44px] rounded-pill bg-surface-container-high text-on-surface text-xs font-semibold' : 'min-w-[44px] min-h-[44px] rounded-pill text-on-surface-variant text-xs font-medium'} onClick={() => onSwitchLocale('vi')} type="button">VI</button>
            <button aria-pressed={!isVi} className={!isVi ? 'min-w-[44px] min-h-[44px] rounded-pill bg-surface-container-high text-on-surface text-xs font-semibold' : 'min-w-[44px] min-h-[44px] rounded-pill text-on-surface-variant text-xs font-medium'} onClick={() => onSwitchLocale('en')} type="button">EN</button>
          </div>
          <button aria-label={content.themeAria} className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-full bg-surface-container text-on-surface-variant hover:text-on-surface" data-testid="m02-theme-toggle" onClick={onToggleTheme} type="button">
            <span className="material-symbols-outlined text-[20px]">light_mode</span>
          </button>
          <Link className="min-h-[44px] inline-flex items-center px-5 rounded-pill bg-primary hover:bg-primary-container text-on-primary text-sm font-semibold" href="/login">
            {content.ctaSecondary}
          </Link>
        </div>
      </div>
    </header>
  );
}

export function M02GoldenDeskDark({
  content,
  onSwitchLocale,
  onToggleTheme,
  beforeFooterSlot,
}: M02GoldenViewProps) {
  const isVi = content.locale === 'vi';

  return (
    <div
      className="bg-surface text-on-surface font-body antialiased min-h-screen flex flex-col"
      data-stitch-envelope="mkt-dark"
      data-stitch-variant="M02_DESK_DARK"
    >
      <M02DeskDarkHeader
        content={content}
        isVi={isVi}
        onSwitchLocale={onSwitchLocale}
        onToggleTheme={onToggleTheme}
      />

      <main className="flex-1 w-full pt-20 relative overflow-hidden" id="main-content">
        <div className="pointer-events-none absolute top-12 left-1/4 w-96 h-96 bg-primary/15 rounded-full blur-3xl" />
        <div className="pointer-events-none absolute top-40 right-1/4 w-80 h-80 bg-tertiary/10 rounded-full blur-3xl" />

        {/* Centered Full-Bleed Hero */}
        <section className="max-w-7xl mx-auto px-6 lg:px-12 pt-16 pb-16 text-center relative z-10">
          <span className="inline-flex items-center gap-2 rounded-full bg-surface-container-high px-4 py-1.5 text-xs font-sans font-semibold tracking-wider text-tertiary mb-6">
            <span className="material-symbols-outlined text-base">auto_awesome</span>
            {content.eyebrow}
          </span>
          <h1 className={`font-headline font-bold text-4xl lg:text-6xl tracking-tight text-on-surface max-w-4xl mx-auto ${isVi ? 'leading-[1.4]' : 'leading-[1.15]'}`}>
            {content.headlineLead}
            <span className="inline-block py-0.5 bg-gradient-to-r from-primary via-indigo-300 to-tertiary bg-clip-text text-transparent">
              {content.headlineAccent}
            </span>
          </h1>
          <p className="mt-5 text-base sm:text-lg text-on-surface-variant max-w-2xl mx-auto leading-relaxed">{content.subtitle}</p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
            <Link className="min-h-[48px] inline-flex items-center gap-2 px-8 rounded-pill bg-primary hover:bg-primary-container text-on-primary text-sm font-semibold shadow-lg" href="/signup?next=/dashboard/first-value">
              <span>{content.ctaPrimary}</span>
              <span className="material-symbols-outlined text-[18px]">arrow_forward</span>
            </Link>
            <a className="min-h-[48px] inline-flex items-center gap-2 px-8 rounded-pill bg-surface-container-high hover:bg-surface-container text-on-surface text-sm font-semibold" href="#workflow">
              <span className="material-symbols-outlined text-tertiary text-[18px]">account_tree</span>
              <span>{content.workflowEyebrow}</span>
            </a>
          </div>

          {/* 4-Node Architecture Topology */}
          <div className="mt-14 bg-surface-container rounded-card p-6 lg:p-8 shadow-2xl text-left">
            <p className="font-sans text-xs font-semibold uppercase tracking-wider text-on-surface-variant mb-4">{content.nodesHeading}</p>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              {content.nodes.map((node) => (
                <div key={node.id} className="bg-surface-container-high rounded-2xl p-5 flex flex-col gap-2">
                  <div className="flex items-center justify-between">
                    <span className="font-sans text-xs font-semibold text-tertiary">{node.badge}</span>
                    <span className="material-symbols-outlined text-primary text-xl">{node.icon}</span>
                  </div>
                  <h2 className="font-headline font-bold text-base text-on-surface">{node.title}</h2>
                  <p className="text-xs text-on-surface-variant leading-relaxed">{node.summary}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Full-Width 5-Stage / 39-Engine Pipeline */}
        <section className="max-w-7xl mx-auto px-6 lg:px-12 py-16 space-y-8" id="pipeline">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <h2 className={`font-headline font-bold text-3xl text-on-surface ${isVi ? 'leading-[1.35]' : ''}`}>{content.eyebrow}</h2>
            <span className="font-sans tabular-nums text-sm text-on-surface-variant">{content.guaranteesSubheading}</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {content.stages.map((stage) => (
              <article key={stage.step} className="bg-surface-container rounded-card p-6 flex flex-col justify-between gap-4 shadow-lg">
                <div className="flex items-center justify-between">
                  <div className="w-12 h-12 rounded-2xl bg-primary-container text-on-primary flex items-center justify-center">
                    <span className="material-symbols-outlined text-2xl">{stage.icon}</span>
                  </div>
                  <span className="font-sans tabular-nums text-xs font-semibold px-3 py-1 rounded-pill bg-surface-container-high text-tertiary">
                    {stage.count}
                  </span>
                </div>
                <div>
                  <h3 className={`font-headline font-bold text-lg text-on-surface ${isVi ? 'leading-[1.35]' : ''}`}>
                    {stage.step}. {stage.title}
                  </h3>
                  <p className="text-sm text-on-surface-variant mt-2 leading-relaxed">{stage.description}</p>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* 2-Column Operational Modalities */}
        <section className="max-w-7xl mx-auto px-6 lg:px-12 py-16 space-y-8">
          <h2 className={`font-headline font-bold text-3xl text-on-surface ${isVi ? 'leading-[1.35]' : ''}`}>{content.tracksHeading}</h2>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {content.tracks.map((track, idx) => (
              <div key={track.id} className="bg-surface-container-high rounded-card p-8 space-y-4 shadow-xl">
                <div className="flex items-center justify-between">
                  <span className={`font-sans text-xs font-semibold px-3 py-1 rounded-pill ${idx === 0 ? 'bg-primary/20 text-indigo-300' : 'bg-tertiary/20 text-amber-300'}`}>{track.code}</span>
                  <span className="font-mono text-xs text-on-surface-variant">{track.format}</span>
                </div>
                <h3 className="font-headline font-bold text-2xl text-on-surface">{track.title}</h3>
                <p className="text-sm text-on-surface-variant leading-relaxed">{track.description}</p>
                <ul className="space-y-2 pt-2">
                  {track.bullets.map((b) => (
                    <li key={b} className="flex items-center gap-2 text-sm text-on-surface-variant">
                      <span className="material-symbols-outlined text-primary text-base">task_alt</span>
                      <span>{b}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>

        {/* 3 Ownership Guarantees Strip */}
        <section className="max-w-7xl mx-auto px-6 lg:px-12 py-12">
          <div className="bg-surface-container rounded-card p-8 grid grid-cols-1 md:grid-cols-3 gap-6">
            {content.guarantees.map((g) => (
              <div key={g.title} className="flex items-start gap-4">
                <div className="w-11 h-11 rounded-xl bg-primary-container text-on-primary flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-xl">{g.icon}</span>
                </div>
                <div>
                  <h3 className="font-headline font-bold text-base text-on-surface">{g.title}</h3>
                  <p className="text-xs text-on-surface-variant mt-1">{g.description}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* M05 Integrated #workflow 2x2 Bento */}
        <section className="max-w-7xl mx-auto px-6 lg:px-12 py-16 space-y-8" id="workflow">
          <div className="max-w-3xl space-y-2">
            <span className="font-sans text-xs font-bold uppercase tracking-wider text-tertiary">{content.workflowEyebrow}</span>
            <h2 className={`font-headline font-bold text-3xl text-on-surface ${isVi ? 'leading-[1.35]' : ''}`}>{content.workflowTitle}</h2>
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {content.workflowSteps.map((ws) => (
              <div key={ws.step} className="bg-surface-container-high rounded-card p-7 flex flex-col justify-between gap-4 shadow-lg">
                <div className="flex items-center justify-between">
                  <span className="font-sans tabular-nums text-xs font-bold px-3 py-1 rounded-pill bg-surface-container text-tertiary">{ws.step}</span>
                  <span className="material-symbols-outlined text-primary text-2xl">{ws.icon}</span>
                </div>
                <div>
                  <h3 className="font-headline font-bold text-xl text-on-surface">{ws.title}</h3>
                  <p className="text-sm text-on-surface-variant mt-2 leading-relaxed">{ws.description}</p>
                </div>
                <div className="rounded-xl bg-surface-container px-4 py-2.5 font-mono text-xs text-primary">
                  {ws.codeHint}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Bottom Conversion CTA */}
        <section className="max-w-7xl mx-auto px-6 lg:px-12 pb-20">
          <div className="rounded-card bg-gradient-to-br from-surface-container-high via-surface-container to-surface-container-low p-10 text-center space-y-6 shadow-2xl">
            <h2 className={`font-headline font-bold text-3xl text-on-surface ${isVi ? 'leading-[1.35]' : ''}`}>{content.guaranteesSubheading}</h2>
            <div className="flex flex-wrap items-center justify-center gap-4">
              <Link className="min-h-[48px] inline-flex items-center gap-2 px-8 rounded-pill bg-primary hover:bg-primary-container text-on-primary text-sm font-semibold" href="/signup?next=/dashboard/first-value">
                {content.ctaPrimary}
              </Link>
              <Link className="min-h-[48px] inline-flex items-center gap-2 px-8 rounded-pill bg-surface-container-high text-on-surface text-sm font-semibold" href="/pricing">
                {content.ctaPricing}
              </Link>
            </div>
          </div>
        </section>

        {beforeFooterSlot}
      </main>

      <footer className="w-full bg-surface-container-low py-12 text-on-surface-variant text-xs">
        <div className="max-w-7xl mx-auto px-6 lg:px-12 flex flex-col sm:flex-row items-center justify-between gap-4">
          <span>© 2026 Sophia AI Factory.</span>
          <div className="flex items-center gap-4">
            <Link className="min-h-[44px] inline-flex items-center hover:text-on-surface" href="/guide">{isVi ? 'Hướng dẫn' : 'Guide'}</Link>
            <Link className="min-h-[44px] inline-flex items-center hover:text-on-surface" href="/privacy">{isVi ? 'Bảo mật' : 'Privacy'}</Link>
            <Link className="min-h-[44px] inline-flex items-center hover:text-on-surface" href="/terms">{isVi ? 'Điều khoản' : 'Terms'}</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
