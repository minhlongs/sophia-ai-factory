'use client';

import type { ReactNode } from 'react';
import { Link } from '@/navigation';
import type { M02Content, M02Locale } from './m02-contract';

interface M02GoldenMobLightProps {
  content: M02Content;
  onSwitchLocale: (next: M02Locale) => void;
  onToggleTheme: () => void;
  beforeFooterSlot?: ReactNode;
}

export function M02GoldenMobLight({
  content,
  onSwitchLocale,
  onToggleTheme,
  beforeFooterSlot,
}: M02GoldenMobLightProps) {
  const isVi = content.locale === 'vi';

  return (
    <div
      className="bg-surface text-on-surface font-body antialiased min-h-screen flex flex-col"
      data-stitch-envelope="mkt-light"
      data-stitch-variant="M02_MOB_LIGHT"
      id="top"
    >
      <header className="fixed top-0 inset-x-0 z-50 bg-surface/90 backdrop-blur-xl pt-safe shadow-[0_1px_8px_rgba(0,0,0,0.04)]">
        <div className="h-16 px-4 flex items-center justify-between gap-2">
          <Link className="min-h-[44px] inline-flex items-center gap-2" href="/">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img alt={content.logoAlt} className="w-8 h-8 rounded-full object-cover" src="/stitch/m01/logo-light.png" />
            <span className="font-headline font-bold text-sm text-on-surface">Sophia AI</span>
          </Link>
          <div className="flex items-center gap-1">
            <div aria-label={content.langAria} className="inline-flex items-center bg-surface-container rounded-pill p-0.5" role="group">
              <button aria-pressed={isVi} className={isVi ? 'min-w-[44px] min-h-[44px] rounded-pill bg-surface-container-lowest text-primary text-xs font-semibold shadow-sm' : 'min-w-[44px] min-h-[44px] rounded-pill text-on-surface-variant text-xs'} onClick={() => onSwitchLocale('vi')} type="button">VI</button>
              <button aria-pressed={!isVi} className={!isVi ? 'min-w-[44px] min-h-[44px] rounded-pill bg-surface-container-lowest text-primary text-xs font-semibold shadow-sm' : 'min-w-[44px] min-h-[44px] rounded-pill text-on-surface-variant text-xs'} onClick={() => onSwitchLocale('en')} type="button">EN</button>
            </div>
            <button aria-label={content.themeAria} className="w-11 h-11 inline-flex items-center justify-center rounded-full text-on-surface-variant" data-testid="m02-theme-toggle" onClick={onToggleTheme} type="button">
              <span className="material-symbols-outlined text-[20px]">dark_mode</span>
            </button>
            <Link aria-label={content.ctaSecondary} className="w-11 h-11 rounded-full bg-primary-container flex items-center justify-center shadow-sm" href="/login">
              <span className="material-symbols-outlined text-on-primary text-[18px]">person</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1 w-full px-4 pt-20 pb-28 space-y-10" id="main-content">
        <section className="space-y-4 pt-2">
          <span className="inline-flex items-center gap-1.5 rounded-pill bg-surface-container px-3 py-1 text-xs font-sans font-semibold text-primary">
            {content.eyebrow}
          </span>
          <h1 className={`font-headline font-bold text-3xl text-on-surface tracking-tight ${isVi ? 'leading-[1.4]' : 'leading-[1.15]'}`}>
            {content.headlineLead}
            <span className="inline-block py-0.5 bg-gradient-to-r from-primary to-secondary bg-clip-text text-transparent">
              {content.headlineAccent}
            </span>
          </h1>
          <p className="text-sm text-on-surface-variant leading-relaxed">{content.subtitle}</p>
          <div className="flex flex-col gap-3 pt-1">
            <Link className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-pill bg-primary-container text-on-primary text-sm font-semibold shadow-md" href="/signup?next=/dashboard/first-value">
              {content.ctaPrimary}
            </Link>
            <Link className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-pill bg-surface-container-lowest border border-outline-variant/40 text-primary text-sm font-semibold" href="/pricing">
              {content.ctaPricing}
            </Link>
          </div>
        </section>

        <section className="space-y-4" id="pipeline">
          <h2 className={`font-headline font-bold text-xl text-on-surface ${isVi ? 'leading-[1.35]' : ''}`}>{content.eyebrow}</h2>
          <div className="flex flex-col gap-4">
            {content.stages.map((stage) => (
              <article key={stage.step} className="bg-surface-container-lowest rounded-[28px] p-5 border border-outline-variant/30 shadow-sm space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-sans tabular-nums text-xs font-bold text-primary">{stage.step}</span>
                  <span className="font-sans tabular-nums text-xs font-semibold text-secondary">{stage.count}</span>
                </div>
                <h3 className="font-headline font-bold text-base text-on-surface">{stage.title}</h3>
                <p className="text-xs text-on-surface-variant leading-relaxed">{stage.description}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="space-y-4">
          <h2 className="font-headline font-bold text-xl text-on-surface">{content.guaranteesSubheading}</h2>
          <div className="flex flex-col gap-3">
            {content.guarantees.map((g) => (
              <div key={g.title} className="bg-surface-container-lowest rounded-2xl p-4 border border-outline-variant/30 flex items-start gap-3">
                <span className="material-symbols-outlined text-primary text-xl">{g.icon}</span>
                <div>
                  <h3 className="font-headline font-bold text-sm text-on-surface">{g.title}</h3>
                  <p className="text-xs text-on-surface-variant">{g.description}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="space-y-4" id="workflow">
          <span className="font-sans text-xs font-bold uppercase tracking-wider text-primary">{content.workflowEyebrow}</span>
          <h2 className={`font-headline font-bold text-xl text-on-surface ${isVi ? 'leading-[1.35]' : ''}`}>{content.workflowTitle}</h2>
          <div className="flex flex-col gap-4">
            {content.workflowSteps.map((ws) => (
              <div key={ws.step} className="bg-surface-container-lowest rounded-[28px] p-5 border border-outline-variant/30 shadow-sm space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-sans tabular-nums text-xs font-bold text-primary">{ws.step}</span>
                  <span className="font-mono text-[11px] text-secondary">{ws.codeHint}</span>
                </div>
                <h3 className="font-headline font-bold text-base text-on-surface">{ws.title}</h3>
                <p className="text-xs text-on-surface-variant leading-relaxed">{ws.description}</p>
              </div>
            ))}
          </div>
        </section>

        <footer className="pt-6 border-t border-outline-variant/30 grid grid-cols-2 gap-4 text-xs text-on-surface-variant">
          <div className="flex flex-col">
            <Link className="min-h-[44px] inline-flex items-center hover:text-primary" href="/">{isVi ? 'Trang chủ' : 'Home'}</Link>
            <Link className="min-h-[44px] inline-flex items-center hover:text-primary" href="/pricing">{isVi ? 'Bảng giá' : 'Pricing'}</Link>
          </div>
          <div className="flex flex-col">
            <Link className="min-h-[44px] inline-flex items-center hover:text-primary" href="/privacy">{isVi ? 'Bảo mật' : 'Privacy'}</Link>
            <Link className="min-h-[44px] inline-flex items-center hover:text-primary" href="/terms">{isVi ? 'Điều khoản' : 'Terms'}</Link>
          </div>
        </footer>
        {beforeFooterSlot}
      </main>

      <nav aria-label={content.navAria} className="fixed bottom-0 inset-x-0 z-50 pb-safe bg-surface/90 backdrop-blur-xl shadow-[0_-2px_12px_rgba(30,27,75,0.06)]" data-testid="m02-mob-bottom-nav">
        <div className="flex justify-around items-center h-16 px-2">
          <a className="flex flex-col items-center justify-center min-w-[56px] min-h-[48px] text-primary" href="#top">
            <span className="material-symbols-outlined text-[20px]">auto_awesome</span>
            <span className="font-sans text-[11px] font-semibold">{isVi ? 'Tính năng' : 'Features'}</span>
          </a>
          <a className="flex flex-col items-center justify-center min-w-[56px] min-h-[48px] text-on-surface-variant" href="#pipeline">
            <span className="material-symbols-outlined text-[20px]">schema</span>
            <span className="font-sans text-[11px]">{isVi ? '5 Chặng' : '5 Stages'}</span>
          </a>
          <a className="flex flex-col items-center justify-center min-w-[56px] min-h-[48px] text-on-surface-variant" href="#workflow">
            <span className="material-symbols-outlined text-[20px]">account_tree</span>
            <span className="font-sans text-[11px]">{isVi ? 'Quy trình' : 'Workflow'}</span>
          </a>
          <Link className="flex flex-col items-center justify-center min-w-[56px] min-h-[48px] text-on-surface-variant" href="/pricing">
            <span className="material-symbols-outlined text-[20px]">payments</span>
            <span className="font-sans text-[11px]">{isVi ? 'Bảng giá' : 'Pricing'}</span>
          </Link>
        </div>
      </nav>
    </div>
  );
}
