'use client';

import { useState, type ReactNode } from 'react';
import { Link } from '@/navigation';
import type { M02Content, M02Locale } from './m02-contract';

interface M02GoldenDeskLightProps {
  content: M02Content;
  onSwitchLocale: (next: M02Locale) => void;
  onToggleTheme: () => void;
  beforeFooterSlot?: ReactNode;
}

function M02DeskLightHeader({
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
    <header className="fixed top-0 inset-x-0 z-50 bg-surface/90 backdrop-blur-xl shadow-[0_1px_8px_rgba(0,0,0,0.04)]">
      <div className="h-20 max-w-[1440px] mx-auto px-margin flex items-center justify-between gap-gutter">
        <Link className="min-h-[44px] inline-flex items-center gap-3 shrink-0" href="/">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img alt={content.logoAlt} className="w-8 h-8 rounded-full object-cover" src="/stitch/m01/logo-light.png" />
          <span className="font-headline font-bold text-lg tracking-tight text-on-surface uppercase">Sophia AI Factory</span>
        </Link>
        <nav aria-label={content.navAria} className="hidden xl:flex items-center gap-1 p-1 rounded-pill bg-surface-container-low">
          <Link className="min-h-[44px] inline-flex items-center px-4 rounded-pill text-sm text-on-surface-variant hover:text-on-surface" href="/">{isVi ? 'Trang chủ' : 'Home'}</Link>
          <Link aria-current="page" className="min-h-[44px] inline-flex items-center px-4 rounded-pill text-sm font-semibold bg-primary-container text-on-primary" href="/features">{isVi ? 'Tính năng' : 'Features'}</Link>
          <a className="min-h-[44px] inline-flex items-center px-4 rounded-pill text-sm text-on-surface-variant hover:text-on-surface" href="#workflow">{isVi ? 'Quy trình' : 'Workflow'}</a>
          <Link className="min-h-[44px] inline-flex items-center px-4 rounded-pill text-sm text-on-surface-variant hover:text-on-surface" href="/solutions">{isVi ? 'Giải pháp' : 'Solutions'}</Link>
          <Link className="min-h-[44px] inline-flex items-center px-4 rounded-pill text-sm text-on-surface-variant hover:text-on-surface" href="/pricing">{isVi ? 'Bảng giá' : 'Pricing'}</Link>
        </nav>
        <div className="flex items-center gap-3 shrink-0">
          <div aria-label={content.langAria} className="inline-flex items-center p-1 rounded-pill bg-surface-container-low" role="group">
            <button aria-pressed={isVi} className={isVi ? 'min-w-[44px] min-h-[44px] rounded-pill bg-surface-container-lowest text-primary text-xs font-semibold shadow-sm' : 'min-w-[44px] min-h-[44px] rounded-pill text-on-surface-variant text-xs font-medium'} onClick={() => onSwitchLocale('vi')} type="button">VI</button>
            <button aria-pressed={!isVi} className={!isVi ? 'min-w-[44px] min-h-[44px] rounded-pill bg-surface-container-lowest text-primary text-xs font-semibold shadow-sm' : 'min-w-[44px] min-h-[44px] rounded-pill text-on-surface-variant text-xs font-medium'} onClick={() => onSwitchLocale('en')} type="button">EN</button>
          </div>
          <button aria-label={content.themeAria} className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-full text-on-surface-variant hover:bg-surface-container" data-testid="m02-theme-toggle" onClick={onToggleTheme} type="button">
            <span className="material-symbols-outlined text-[20px]">dark_mode</span>
          </button>
          <Link className="min-h-[44px] inline-flex items-center px-6 rounded-pill bg-primary-container text-on-primary hover:bg-primary text-sm font-semibold shadow-sm" href="/login">
            {content.ctaSecondary}
          </Link>
        </div>
      </div>
    </header>
  );
}

export function M02GoldenDeskLight({
  content,
  onSwitchLocale,
  onToggleTheme,
  beforeFooterSlot,
}: M02GoldenDeskLightProps) {
  const isVi = content.locale === 'vi';
  const [selectedNode, setSelectedNode] = useState(0);
  const [activeTrack, setActiveTrack] = useState<'A' | 'D'>('A');
  const currentNode = content.nodes[selectedNode] ?? content.nodes[0];
  const currentTrack = content.tracks.find((t) => t.id === activeTrack) ?? content.tracks[0];

  return (
    <div
      className="bg-surface text-on-surface font-body antialiased min-h-screen flex flex-col"
      data-stitch-envelope="mkt-light"
      data-stitch-variant="M02_DESK_LIGHT"
    >
      <M02DeskLightHeader
        content={content}
        isVi={isVi}
        onSwitchLocale={onSwitchLocale}
        onToggleTheme={onToggleTheme}
      />

      <main className="flex-1 w-full max-w-[1440px] mx-auto px-margin pt-28 pb-20 space-y-16" id="main-content">
        {/* Centered Editorial Hero */}
        <section className="max-w-4xl mx-auto text-center space-y-5">
          <span className="inline-flex items-center gap-2 px-4 py-1.5 rounded-pill bg-surface-container text-primary font-sans text-xs font-semibold tracking-wider">
            <span className="material-symbols-outlined text-base">auto_awesome</span>
            {content.eyebrow}
          </span>
          <h1 className={`font-headline font-bold text-4xl lg:text-5xl tracking-tight text-on-surface ${isVi ? 'leading-[1.4]' : 'leading-[1.15]'}`}>
            {content.headlineLead}
            <span className="inline-block py-0.5 bg-gradient-to-r from-primary to-secondary bg-clip-text text-transparent">
              {content.headlineAccent}
            </span>
          </h1>
          <p className="text-base sm:text-lg text-on-surface-variant max-w-2xl mx-auto">{content.subtitle}</p>
        </section>

        {/* Interactive 4-Node Topology Switcher + Inspection Drawer */}
        <section className="max-w-6xl mx-auto bg-surface-container-lowest rounded-[28px] p-8 shadow-lg border border-outline-variant/30 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            {content.nodes.map((node, idx) => (
              <button
                key={node.id}
                aria-pressed={selectedNode === idx}
                className={`min-h-[44px] text-left p-5 rounded-2xl border transition-all ${selectedNode === idx ? 'bg-surface-container border-primary shadow-sm' : 'bg-surface-container-low border-transparent hover:bg-surface-container'}`}
                onClick={() => setSelectedNode(idx)}
                type="button"
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="font-sans text-xs font-semibold text-primary">{node.badge}</span>
                  <span className="material-symbols-outlined text-primary text-lg">{node.icon}</span>
                </div>
                <div className="font-headline font-bold text-base text-on-surface">{node.title}</div>
                <div className="text-xs text-on-surface-variant mt-1">{node.summary}</div>
              </button>
            ))}
          </div>
          {currentNode ? (
            <div className="rounded-2xl bg-surface-container-low p-5 border border-outline-variant/20 flex items-center justify-between gap-4">
              <div>
                <div className="font-headline font-bold text-sm text-on-surface">{currentNode.title}</div>
                <p className="text-sm text-on-surface-variant mt-1">{currentNode.detail}</p>
              </div>
              <span className="material-symbols-outlined text-primary text-2xl shrink-0">{currentNode.icon}</span>
            </div>
          ) : null}
        </section>

        {/* 5-Stage / 39-Engine White Cards */}
        <section className="max-w-6xl mx-auto space-y-8" id="pipeline">
          <div className="text-center max-w-3xl mx-auto">
            <h2 className={`font-headline font-bold text-3xl text-on-surface ${isVi ? 'leading-[1.35]' : ''}`}>{content.eyebrow}</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {content.stages.map((stage) => (
              <article key={stage.step} className="bg-surface-container-lowest rounded-[28px] p-6 border border-outline-variant/30 shadow-sm flex flex-col justify-between gap-4">
                <div className="flex items-center justify-between">
                  <div className="w-12 h-12 rounded-2xl bg-primary-container text-on-primary flex items-center justify-center">
                    <span className="material-symbols-outlined text-2xl">{stage.icon}</span>
                  </div>
                  <span className="font-sans tabular-nums text-xs font-semibold px-3 py-1 rounded-pill bg-surface-container text-primary">{stage.count}</span>
                </div>
                <div>
                  <h3 className={`font-headline font-bold text-lg text-on-surface ${isVi ? 'leading-[1.35]' : ''}`}>{stage.step}. {stage.title}</h3>
                  <p className="text-sm text-on-surface-variant mt-2">{stage.description}</p>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* Interactive Segmented Modality Tab Switcher */}
        <section className="max-w-5xl mx-auto bg-surface-container-lowest rounded-[28px] p-8 border border-outline-variant/30 shadow-sm space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h2 className={`font-headline font-bold text-2xl text-on-surface ${isVi ? 'leading-[1.35]' : ''}`}>{content.tracksHeading}</h2>
            <div className="inline-flex p-1 rounded-pill bg-surface-container-low" role="tablist">
              {content.tracks.map((t) => (
                <button
                  key={t.id}
                  aria-selected={activeTrack === t.id}
                  className={activeTrack === t.id ? 'min-h-[44px] px-5 rounded-pill bg-primary-container text-on-primary text-sm font-semibold' : 'min-h-[44px] px-5 rounded-pill text-on-surface-variant text-sm font-medium'}
                  onClick={() => setActiveTrack(t.id)}
                  role="tab"
                  type="button"
                >
                  {t.code}
                </button>
              ))}
            </div>
          </div>
          {currentTrack ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
              <div className="space-y-2">
                <span className="font-mono text-xs text-primary">{currentTrack.format}</span>
                <h3 className="font-headline font-bold text-xl text-on-surface">{currentTrack.title}</h3>
                <p className="text-sm text-on-surface-variant">{currentTrack.description}</p>
              </div>
              <ul className="space-y-2">
                {currentTrack.bullets.map((b) => (
                  <li key={b} className="flex items-center gap-2 text-sm text-on-surface">
                    <span className="material-symbols-outlined text-primary text-base">check_circle</span>
                    <span>{b}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </section>

        {/* M05 Integrated #workflow 4-Step Showcase */}
        <section className="max-w-6xl mx-auto space-y-8" id="workflow">
          <div className="text-center max-w-3xl mx-auto space-y-2">
            <span className="font-sans text-xs font-bold uppercase tracking-wider text-primary">{content.workflowEyebrow}</span>
            <h2 className={`font-headline font-bold text-3xl text-on-surface ${isVi ? 'leading-[1.35]' : ''}`}>{content.workflowTitle}</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {content.workflowSteps.map((ws) => (
              <div key={ws.step} className="bg-surface-container-lowest rounded-[28px] p-6 border border-outline-variant/30 shadow-sm flex flex-col justify-between gap-4">
                <div className="flex items-center justify-between">
                  <span className="font-sans tabular-nums text-xs font-bold text-primary">{ws.step}</span>
                  <span className="material-symbols-outlined text-primary text-2xl">{ws.icon}</span>
                </div>
                <div>
                  <h3 className="font-headline font-bold text-base text-on-surface">{ws.title}</h3>
                  <p className="text-xs text-on-surface-variant mt-2 leading-relaxed">{ws.description}</p>
                </div>
                <div className="rounded-xl bg-surface-container-low px-3 py-2 font-mono text-xs text-primary">{ws.codeHint}</div>
              </div>
            ))}
          </div>
        </section>

        {/* Ownership Guarantees + Gradient CTA Banner */}
        <section className="max-w-5xl mx-auto rounded-[28px] bg-gradient-to-r from-primary via-on-secondary-container to-inverse-surface text-on-primary p-10 space-y-6 shadow-xl">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {content.guarantees.map((g) => (
              <div key={g.title} className="rounded-2xl bg-surface-container-lowest/10 p-4">
                <div className="font-headline font-bold text-sm">{g.title}</div>
                <div className="text-xs text-on-primary/80 mt-1">{g.description}</div>
              </div>
            ))}
          </div>
          <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
            <Link className="min-h-[48px] inline-flex items-center gap-2 px-8 rounded-pill bg-tertiary-fixed text-on-tertiary-fixed font-semibold text-sm shadow-md" href="/signup?next=/dashboard/first-value">
              {content.ctaPrimary}
            </Link>
            <Link className="min-h-[48px] inline-flex items-center gap-2 px-8 rounded-pill bg-surface-container-lowest text-primary font-semibold text-sm shadow-md" href="/pricing">
              {content.ctaPricing}
            </Link>
          </div>
        </section>

        {beforeFooterSlot}
      </main>

      <footer className="w-full bg-surface-container-low py-10 text-on-surface-variant text-xs">
        <div className="max-w-[1440px] mx-auto px-margin flex flex-col sm:flex-row items-center justify-between gap-4">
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
