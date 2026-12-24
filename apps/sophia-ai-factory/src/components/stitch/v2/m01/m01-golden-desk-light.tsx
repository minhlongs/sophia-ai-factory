'use client';

import type { ReactNode } from 'react';
import { Link } from '@/navigation';
import type { M01Content, M01Locale } from './m01-contract';

interface M01GoldenViewProps {
  content: M01Content;
  onSwitchLocale: (next: M01Locale) => void;
  onToggleTheme: () => void;
  beforeFooterSlot?: ReactNode;
}

const ACCENT_TEXT: Record<string, string> = {
  primary: 'text-primary',
  secondary: 'text-secondary',
  tertiary: 'text-tertiary',
};

function DeskLightHeader({
  content,
  isVi,
  onSwitchLocale,
  onToggleTheme,
}: {
  content: M01Content;
  isVi: boolean;
  onSwitchLocale: (next: M01Locale) => void;
  onToggleTheme: () => void;
}) {
  return (
    <header className="fixed top-0 left-0 w-full z-50 bg-surface/90 backdrop-blur-xl shadow-[0_1px_8px_rgba(0,0,0,0.04)]">
      <div className="h-20 max-w-[1440px] mx-auto px-margin flex items-center justify-between gap-gutter">
        <Link className="flex items-center gap-space-sm shrink-0" href="/">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img alt="Sophia AI Factory Logo" className="w-8 h-8 rounded-full object-cover" src="/stitch/m01/logo-light.png" />
          <div className="flex items-center gap-space-xs">
            <span className="font-headline-sm text-headline-sm font-bold tracking-tight text-on-surface uppercase">
              {content.brandTitle}
            </span>
            <span className="px-space-xs py-0.5 rounded-full bg-surface-container text-on-surface-variant font-label-sm text-label-sm uppercase tracking-wider ml-space-xs">
              {content.brandVersion}
            </span>
          </div>
        </Link>

        <nav aria-label="Primary" className="hidden xl:flex items-center gap-space-xs px-space-xs py-1 rounded-full bg-surface-container-low">
          {content.navLinksLight.map((item) => (
            <a
              key={item.id}
              aria-current={item.active ? 'page' : undefined}
              className={
                item.active
                  ? 'min-h-[44px] inline-flex items-center px-space-md rounded-full transition-colors bg-primary-container text-on-primary font-semibold'
                  : 'min-h-[44px] inline-flex items-center px-space-md rounded-full text-on-surface-variant hover:text-on-surface hover:bg-surface-container transition-colors'
              }
              href={item.href}
            >
              {item.label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-space-md shrink-0">
          <div aria-label="Language Selector" className="inline-flex items-center p-1 rounded-full bg-surface-container-low" role="group">
            <button
              aria-pressed={isVi}
              className={isVi ? 'min-w-[44px] min-h-[44px] px-space-sm rounded-full bg-surface-container-lowest font-label-sm text-label-sm font-semibold text-primary shadow-sm' : 'min-w-[44px] min-h-[44px] px-space-sm rounded-full font-label-sm text-label-sm text-on-surface-variant hover:text-on-surface transition-all'}
              onClick={() => onSwitchLocale('vi')}
              type="button"
            >
              VI
            </button>
            <span className="text-outline-variant font-label-sm text-label-sm">|</span>
            <button
              aria-pressed={!isVi}
              className={!isVi ? 'min-w-[44px] min-h-[44px] px-space-sm rounded-full bg-surface-container-lowest font-label-sm text-label-sm font-semibold text-primary shadow-sm' : 'min-w-[44px] min-h-[44px] px-space-sm rounded-full font-label-sm text-label-sm text-on-surface-variant hover:text-on-surface transition-all'}
              onClick={() => onSwitchLocale('en')}
              type="button"
            >
              EN
            </button>
          </div>
          <button
            aria-label={isVi ? 'Đổi giao diện Sáng/Tối' : 'Toggle theme'}
            className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-full text-on-surface-variant hover:bg-surface-container transition-all"
            data-testid="m01-theme-toggle"
            onClick={onToggleTheme}
            type="button"
          >
            <span className="material-symbols-outlined text-[20px]">dark_mode</span>
          </button>
          <Link className="hidden sm:inline-flex min-h-[44px] items-center px-space-lg rounded-full text-primary hover:bg-surface-container transition-all font-body-md text-body-md font-medium" href="/guide">
            {isVi ? 'Tài liệu' : 'Documentation'}
          </Link>
          <Link className="inline-flex min-h-[44px] items-center px-space-lg rounded-full bg-primary-container text-on-primary hover:bg-primary transition-all font-body-md text-body-md font-semibold shadow-sm" href={content.studioLoginHref}>
            {content.ctaSecondary}
          </Link>
        </div>
      </div>
    </header>
  );
}

function DeskLightPipelineAndTracks({ content, isVi }: { content: M01Content; isVi: boolean }) {
  return (
    <>
      {/* SECTION 2: 3-STAGE ARCHITECTURE (CENTERED) */}
      <section className="w-full py-16" id="pipeline">
        <div className="max-w-4xl mx-auto text-center mb-12">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-surface-container font-label-sm text-label-sm text-primary uppercase font-mono tracking-wider mb-3">
            {isVi ? 'Cấu trúc hệ thống · 3 Giai đoạn' : 'Architecture Flow · 3-Stage Pipeline'}
          </div>
          <h2 className="font-headline-lg text-headline-lg font-bold text-on-surface">
            {isVi ? 'Quy trình Điều phối 3 Giai đoạn Tự chủ' : 'Governed 3-Stage Orchestration Pipeline'}
          </h2>
          <p className="font-headline-sm text-headline-sm text-on-surface-variant mt-2 font-normal">
            {isVi ? 'Khởi tạo khóa BYOK, điều phối đa nhà cung cấp và kiểm soát dừng khẩn cấp.' : 'Self-custodied BYOK setup, multi-provider orchestration, and fail-closed governance.'}
          </p>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 max-w-6xl mx-auto">
          {content.stages.map((stage, idx) => (
            <div key={stage.stageLabel} className="bg-surface-container-lowest rounded-[28px] p-7 shadow-sm border border-outline-variant/30 flex flex-col justify-between hover:shadow-md transition-all">
              <div>
                <div className="flex items-center justify-between mb-4">
                  <span className={`font-label-sm text-label-sm px-3 py-1 rounded-full bg-surface-container font-mono font-semibold ${idx === 0 ? 'text-primary' : idx === 1 ? 'text-secondary' : 'text-tertiary'}`}>{stage.stageLabel}</span>
                  <span className={`font-label-sm text-label-sm px-2.5 py-0.5 rounded-full font-mono ${idx === 0 ? 'bg-primary-container text-on-primary' : idx === 1 ? 'bg-secondary text-on-secondary' : 'bg-tertiary text-on-tertiary'}`}>{stage.badge}</span>
                </div>
                <h3 className="font-headline-md text-headline-md font-bold text-on-surface">{stage.title}</h3>
                <p className="font-body-sm text-body-sm text-secondary font-medium mt-1">{stage.subtitle}</p>
                <p className="font-body-md text-body-md text-on-surface-variant mt-4">{stage.description}</p>
              </div>
              <div className="mt-6 p-4 rounded-2xl bg-surface-container-low font-mono text-xs flex flex-col gap-2">
                <div className="flex items-center justify-between text-outline">
                  <span>{stage.snippetHeader}</span>
                  <span className="text-emerald-700 flex items-center gap-0.5">
                    <span className="material-symbols-outlined text-xs">verified</span> {stage.snippetStatus}
                  </span>
                </div>
                {idx === 1 ? (
                  <div className="grid grid-cols-4 gap-1.5 text-center text-[10px] py-1">
                    {['Prompt', 'Audio', 'Sync', 'R2'].map((step) => (
                      <div key={step} className="bg-primary text-on-primary py-1 rounded">{step}</div>
                    ))}
                  </div>
                ) : (
                  <div className="bg-surface-container-lowest p-2 rounded-lg text-on-surface truncate">{stage.snippetBody}</div>
                )}
                <div className="flex items-center justify-between text-[11px] text-on-surface-variant pt-1 border-t border-surface-container">
                  <span>{stage.snippetFooterLabel}</span>
                  <span className="text-primary font-semibold">{stage.snippetFooterValue}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* SECTION 3: OPERATIONAL TRACKS */}
      <section className="w-full py-16" id="tracks">
        <div className="max-w-4xl mx-auto text-center mb-12">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-surface-container font-label-sm text-label-sm text-secondary uppercase font-mono tracking-wider mb-3">
            {isVi ? 'Kênh vận hành chuyên biệt' : 'Production Pipelines'}
          </div>
          <h2 className="font-headline-lg text-headline-lg font-bold text-on-surface">
            {isVi ? 'Hai Chế độ Sản xuất Chuyên sâu' : 'Two Dedicated Production Modalities'}
          </h2>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 max-w-6xl mx-auto">
          {content.tracks.map((track, idx) => (
            <div key={track.code} className="bg-surface-container-lowest rounded-[28px] p-8 shadow-sm border border-outline-variant/30 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-4">
                  <span className={`px-3.5 py-1 rounded-full font-mono font-semibold text-xs tracking-wider ${idx === 0 ? 'bg-primary-container text-on-primary' : 'bg-tertiary text-on-tertiary'}`}>{track.badge}</span>
                  <span className="font-label-sm text-label-sm text-outline font-mono">{track.code}</span>
                </div>
                <h3 className="font-headline-md text-headline-md font-bold text-on-surface">{track.title}</h3>
                <p className="font-body-md text-body-md text-secondary font-medium mt-1">{track.subtitle}</p>
                <p className="font-body-md text-body-md text-on-surface-variant mt-4">{track.description}</p>
                <div className="mt-6 flex flex-wrap gap-2">
                  {track.chips.map((chip) => (
                    <span key={chip} className="px-3 py-1 rounded-full bg-surface-container font-label-sm text-label-sm text-on-surface-variant font-mono">{chip}</span>
                  ))}
                </div>
              </div>
              <div className="mt-8 pt-6 border-t border-surface-container flex items-center justify-between">
                <span className="font-label-sm text-label-sm text-on-surface-variant font-mono">{track.footerLeft}</span>
                <span className={`font-label-sm text-label-sm font-mono font-semibold ${idx === 0 ? 'text-primary' : 'text-tertiary'}`}>{track.footerRight}</span>
              </div>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}

function DeskLightSecurityAndPilot({ content, isVi }: { content: M01Content; isVi: boolean }) {
  return (
    <>
      {/* SECTION 4: TRUST & SECURITY */}
      <section className="w-full py-16" id="security">
        <div className="max-w-4xl mx-auto text-center mb-12">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-surface-container font-label-sm text-label-sm text-primary uppercase font-mono tracking-wider mb-3">
            {isVi ? 'Bảo mật Zero Trust' : 'Zero Trust Engineering'}
          </div>
          <h2 className="font-headline-lg text-headline-lg font-bold text-on-surface">
            {isVi ? 'Quản trị Mật mã & Cô lập Tenant' : 'Enterprise Trust & Cryptographic Governance'}
          </h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 max-w-6xl mx-auto">
          {content.securityCards.map((card, idx) => {
            const tone = idx === 1 ? 'text-secondary' : idx === 2 ? 'text-tertiary' : 'text-primary';
            return (
              <div key={card.title} className="bg-surface-container-lowest p-6 rounded-[28px] shadow-sm border border-outline-variant/30 flex flex-col justify-between">
                <div className={`w-12 h-12 rounded-2xl bg-surface-container flex items-center justify-center mb-5 ${tone}`}>
                  <span className="material-symbols-outlined text-2xl">{card.icon}</span>
                </div>
                <div>
                  <h4 className="font-headline-sm text-headline-sm font-bold text-on-surface">{card.title}</h4>
                  <p className="font-body-sm text-body-sm text-on-surface-variant mt-2">{card.description}</p>
                </div>
                <div className={`mt-6 pt-4 border-t border-surface-container font-mono text-[11px] ${tone}`}>{card.footer}</div>
              </div>
            );
          })}
        </div>
      </section>

      {/* SECTION 5: PILOT NOTICE */}
      {content.pilotEnabled && (
      <section className="w-full py-12" id="pilot">
        <div className="max-w-5xl mx-auto bg-gradient-to-br from-tertiary-fixed/30 via-surface-container-lowest to-surface-container-low rounded-[28px] p-8 lg:p-12 border border-tertiary-fixed-dim/50 shadow-md">
          <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-8">
            <div className="flex-1">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-tertiary-fixed text-on-tertiary-fixed font-mono font-semibold text-xs uppercase mb-3">
                <span className="material-symbols-outlined text-sm">verified_user</span>
                {isVi ? 'Chương trình Pilot có hướng dẫn' : 'Controlled Executive Access'}
              </div>
              <h3 className="font-headline-lg text-headline-lg font-bold text-on-surface">
                {isVi ? 'Quyền Thử nghiệm Guided Pilot' : 'Limited Guided Pilot Access'}
              </h3>
              <p className="font-body-md text-body-md text-on-surface-variant mt-4 leading-relaxed">
                {content.pilotScope} {content.pilotRefund}
              </p>
              <div className="flex flex-wrap gap-4 mt-6">
                {[isVi ? 'Thanh toán trực tiếp' : 'Direct Provider Billing', isVi ? 'Hướng dẫn triển khai' : 'Guided Onboarding', isVi ? 'Kiểm chứng bảo mật' : 'Security Verification'].map((item) => (
                  <div key={item} className="flex items-center gap-2 font-mono text-xs text-on-surface">
                    <span className="material-symbols-outlined text-sm text-emerald-700">check_circle</span>
                    {item}
                  </div>
                ))}
              </div>
            </div>
            <div className="flex flex-col gap-3 w-full sm:w-auto shrink-0">
              <Link className="px-8 py-3.5 rounded-full bg-primary-container text-on-primary hover:bg-primary transition-all font-body-md text-body-md font-semibold text-center shadow-md" href={content.studioLoginHref}>
                {content.ctaSecondary}
              </Link>
              <a className="px-8 py-3.5 rounded-full bg-surface-container-lowest text-on-surface hover:bg-surface-container transition-all font-body-md text-body-md font-medium text-center border border-outline-variant/40" href={content.githubDemoUrl} rel="noopener noreferrer" target="_blank">
                {content.ctaPrimary}
              </a>
            </div>
          </div>
        </div>
      </section>
      )}
    </>
  );
}

function DeskLightPreFooterAndFooter({ content, isVi }: { content: M01Content; isVi: boolean }) {
  return (
    <>
      {/* SECTION 8: EXTENDED PRE-FOOTER */}
      <section className="w-full pt-12 pb-6 border-t border-surface-container mt-10">
        <div className="max-w-6xl mx-auto grid grid-cols-1 md:grid-cols-4 gap-8">
          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-primary-container flex items-center justify-center text-on-primary text-xs font-bold">S</span>
              <span className="font-headline-sm text-headline-sm font-bold text-on-surface tracking-tight uppercase">Sophia AI Factory</span>
            </div>
            <p className="font-body-sm text-body-sm text-on-surface-variant leading-relaxed">{content.heroDescription}</p>
          </div>
          <div className="flex flex-col gap-1">
            <span className="font-label-sm text-label-sm font-semibold uppercase text-on-surface tracking-wider font-mono">{isVi ? 'Sản phẩm' : 'Product'}</span>
            <Link className="min-h-[44px] inline-flex items-center font-body-sm text-body-sm text-on-surface-variant hover:text-primary" href="/features">{isVi ? 'Tính năng' : 'Features'}</Link>
            <Link className="min-h-[44px] inline-flex items-center font-body-sm text-body-sm text-on-surface-variant hover:text-primary" href="/solutions">{isVi ? 'Giải pháp' : 'Solutions'}</Link>
            <Link className="min-h-[44px] inline-flex items-center font-body-sm text-body-sm text-on-surface-variant hover:text-primary" href="/pricing">{isVi ? 'Bảng giá' : 'Pricing'}</Link>
          </div>
          <div className="flex flex-col gap-1">
            <span className="font-label-sm text-label-sm font-semibold uppercase text-on-surface tracking-wider font-mono">{isVi ? 'Bảo mật' : 'Security'}</span>
            <a className="min-h-[44px] inline-flex items-center font-body-sm text-body-sm text-on-surface-variant hover:text-primary" href="#security">{isVi ? 'Kho khóa BYOK AES-256-GCM' : 'AES-256-GCM BYOK Vault'}</a>
            <a className="min-h-[44px] inline-flex items-center font-body-sm text-body-sm text-on-surface-variant hover:text-primary" href="#security">{isVi ? 'Cơ chế dừng Fail-Closed' : 'Fail-Closed Quiescence'}</a>
            <a className="min-h-[44px] inline-flex items-center font-body-sm text-body-sm text-on-surface-variant hover:text-primary" href={content.githubDemoUrl} rel="noopener noreferrer" target="_blank">{isVi ? 'Demo bảo mật (GitHub)' : 'Security Demo (GitHub)'}</a>
          </div>
          <div className="flex flex-col gap-1">
            <span className="font-label-sm text-label-sm font-semibold uppercase text-on-surface tracking-wider font-mono">{isVi ? 'Pháp lý' : 'Legal'}</span>
            <Link className="min-h-[44px] inline-flex items-center font-body-sm text-body-sm text-on-surface-variant hover:text-primary" href="/guide">{isVi ? 'Hướng dẫn' : 'Guide'}</Link>
            <Link className="min-h-[44px] inline-flex items-center font-body-sm text-body-sm text-on-surface-variant hover:text-primary" href="/privacy">{isVi ? 'Chính sách bảo mật' : 'Privacy Policy'}</Link>
            <Link className="min-h-[44px] inline-flex items-center font-body-sm text-body-sm text-on-surface-variant hover:text-primary" href="/terms">{isVi ? 'Điều khoản sử dụng' : 'Terms of Service'}</Link>
          </div>
        </div>
      </section>
    </>
  );
}

export function M01GoldenDeskLight({
  content,
  onSwitchLocale,
  onToggleTheme,
  beforeFooterSlot,
}: M01GoldenViewProps) {
  const isVi = content.locale === 'vi';

  return (
    <div
      className="bg-surface text-on-surface font-body-md text-body-md min-h-screen flex flex-col antialiased selection:bg-surface-container-high selection:text-primary"
      data-stitch-envelope="mkt-light"
      data-stitch-variant="M01_DESK_LIGHT"
    >
      <DeskLightHeader
        content={content}
        isVi={isVi}
        onSwitchLocale={onSwitchLocale}
        onToggleTheme={onToggleTheme}
      />

      <main className="w-full pt-20 flex-1 max-w-[1440px] mx-auto px-margin" id="main-content">
        <div className="flex flex-col w-full text-on-surface">
          {/* SECTION 1: HERO + 4-CARD TOPOLOGY */}
          <section className="w-full pt-10 pb-20 relative overflow-hidden" id="architecture">
            <div className="absolute top-12 left-1/2 -translate-x-1/2 w-[980px] h-[480px] bg-gradient-to-tr from-primary-container/10 via-secondary-container/15 to-tertiary-fixed/30 rounded-full blur-3xl -z-10 pointer-events-none" />
            <div className="flex flex-col items-center text-center max-w-4xl mx-auto px-4">
              <div className="inline-flex items-center gap-space-xs p-1 rounded-full bg-surface-container-high/60 backdrop-blur-md border border-outline-variant/30 mb-6 shadow-sm">
                <span className="px-space-md py-1 rounded-full bg-primary-container text-on-primary font-label-sm text-label-sm tracking-wider uppercase flex items-center gap-1.5 font-semibold">
                  <span className="w-1.5 h-1.5 rounded-full bg-surface-container-lowest animate-pulse" />
                  {content.heroEyebrowPrimary}
                </span>
                <span className="px-space-md py-1 rounded-full bg-tertiary-fixed text-on-tertiary-fixed font-label-sm text-label-sm font-semibold tracking-wider uppercase">
                  {content.heroEyebrowSecondary}
                </span>
              </div>

              <h1 className={`font-display-lg text-display-lg font-bold text-on-surface tracking-tight ${isVi ? 'leading-[1.4]' : 'leading-tight'} max-w-4xl text-balance`}>
                {isVi ? 'Nhà máy Video AI BYOK — ' : content.heroTitleLead}
                <span className="bg-gradient-to-r from-primary to-secondary bg-clip-text text-transparent">
                  {isVi ? '0% Phí Trung Gian' : content.heroTitleGradient}
                </span>
              </h1>

              <p className="font-headline-sm text-headline-sm text-secondary font-medium mt-4 tracking-normal text-balance">
                {content.heroSubtitle}
              </p>

              <p className="font-body-lg text-body-lg text-on-surface-variant max-w-2xl mt-4 text-balance">
                {content.heroDescription}
              </p>

              <div className="flex flex-wrap items-center justify-center gap-space-md mt-8">
                <a className="inline-flex items-center gap-2 px-8 py-3.5 rounded-full bg-primary-container text-on-primary hover:bg-primary transition-all font-body-md text-body-md font-semibold shadow-md hover:shadow-lg" href={content.githubDemoUrl} rel="noopener noreferrer" target="_blank">
                  <span className="material-symbols-outlined text-lg">terminal</span>
                  <span>{content.ctaPrimary}</span>
                </a>
                <Link className="inline-flex items-center gap-2 px-8 py-3.5 rounded-full bg-surface-container-lowest text-primary hover:bg-surface-container transition-all font-body-md text-body-md font-semibold shadow-sm border border-outline-variant/40" href={content.studioLoginHref}>
                  <span className="material-symbols-outlined text-lg">login</span>
                  <span>{content.ctaSecondary}</span>
                </Link>
              </div>
            </div>

            <div className="max-w-5xl mx-auto mt-14 bg-surface-container-lowest rounded-[28px] p-6 lg:p-8 shadow-xl border border-primary/10 relative" data-testid="m01-desk-light-topology">
              <div className="flex flex-wrap items-center justify-between pb-6 border-b border-surface-container gap-4">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                  <span className="font-label-md text-label-md font-semibold uppercase tracking-wide text-on-surface">
                    {isVi ? 'Cấu trúc Nút Sophia' : 'Sophia Node Topology'}
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-surface-container font-label-sm text-label-sm text-on-surface-variant">
                    {isVi ? 'Kiến trúc BYOK' : 'Governed BYOK'}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="px-3 py-1 rounded-full bg-surface-container-low font-label-sm text-label-sm text-on-surface font-mono flex items-center gap-1.5">
                    <span className="material-symbols-outlined text-sm text-primary">shield</span>
                    BYOK VAULT: ISOLATED
                  </div>
                  <div className="px-3 py-1 rounded-full bg-surface-container-low font-label-sm text-label-sm text-on-surface font-mono flex items-center gap-1.5">
                    <span className="material-symbols-outlined text-sm text-secondary">alt_route</span>
                    RUNTIME: INNGEST + CF WORKERS
                  </div>
                  <div className="px-3 py-1 rounded-full bg-surface-container-low font-label-sm text-label-sm text-on-surface font-mono flex items-center gap-1.5">
                    <span className="material-symbols-outlined text-sm text-tertiary">key</span>
                    KEY VAULT: AES-256-GCM
                  </div>
                </div>
              </div>

              <div className="py-8 grid grid-cols-1 md:grid-cols-4 gap-4 items-center relative">
                {content.deskLightNodes.map((node) => (
                  <div key={node.badge} className="bg-surface-container-low p-5 rounded-2xl flex flex-col gap-2 relative group hover:bg-surface-container transition-all" data-testid="m01-topology-card">
                    <div className="flex items-center justify-between">
                      <span className={`font-label-sm text-label-sm uppercase font-mono font-semibold ${ACCENT_TEXT[node.accent] ?? 'text-primary'}`}>
                        {node.badge}
                      </span>
                      <span className={`material-symbols-outlined text-base ${ACCENT_TEXT[node.accent] ?? 'text-primary'}`}>
                        {node.icon}
                      </span>
                    </div>
                    <div className="font-headline-sm text-headline-sm text-on-surface font-semibold mt-1">{node.title}</div>
                    <div className="font-label-sm text-label-sm text-on-surface-variant font-mono">{node.subtitle}</div>
                    <div className="mt-2 text-xs py-1 px-2 rounded-lg bg-surface-container-lowest font-mono text-outline">{node.footer}</div>
                  </div>
                ))}
              </div>

              <div className="mt-2 pt-4 border-t border-surface-container flex flex-wrap items-center justify-between gap-4">
                <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-tertiary-fixed/40 text-on-tertiary-fixed font-mono text-xs">
                  <span className="material-symbols-outlined text-sm text-tertiary">receipt_long</span>
                  <span>{isVi ? 'Chi phí gốc:' : 'Provider Cost:'} <strong>{isVi ? 'Thanh toán trực tiếp' : 'Direct Upstream Billing'}</strong></span>
                  <span className="text-tertiary">·</span>
                  <span>{isVi ? 'Phí nền tảng:' : 'Platform Markup:'} <strong className="text-emerald-700">$0.00 (0.00%)</strong></span>
                </div>
                <div className="font-label-sm text-label-sm text-on-surface-variant flex items-center gap-1">
                  <span className="material-symbols-outlined text-sm text-primary">lock_clock</span>
                  {isVi ? 'Bảo mật truyền tải:' : 'Transport Security:'} <span className="font-mono text-on-surface font-semibold">TLS 1.3 / AES-256-GCM</span>
                </div>
              </div>
            </div>
          </section>

          <DeskLightPipelineAndTracks content={content} isVi={isVi} />
          <DeskLightSecurityAndPilot content={content} isVi={isVi} />

          {/* SECTION 6: FAQ */}
          <section className="w-full py-16" id="faq">
            <div className="max-w-4xl mx-auto text-center mb-12">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-surface-container font-label-sm text-label-sm text-primary uppercase font-mono tracking-wider mb-3">
                {isVi ? 'Câu hỏi thường gặp' : 'Knowledge Base · FAQ'}
              </div>
              <h2 className="font-headline-lg text-headline-lg font-bold text-on-surface">
                {isVi ? 'Giải đáp Kỹ thuật & Vận hành Song ngữ' : 'Bilingual Technical & Operational FAQ'}
              </h2>
            </div>
            <div className="max-w-4xl mx-auto flex flex-col gap-4">
              {content.faqs.map((faq) => (
                <details key={faq.question} className="group bg-surface-container-lowest rounded-2xl border border-outline-variant/30 p-5 open:shadow-sm transition-all">
                  <summary className="min-h-[44px] flex items-center justify-between cursor-pointer list-none font-headline-sm text-headline-sm font-semibold text-on-surface">
                    <span>{faq.question}</span>
                    <span className="material-symbols-outlined text-outline group-open:rotate-180 transition-transform">expand_more</span>
                  </summary>
                  <div className="mt-4 pt-4 border-t border-surface-container text-on-surface-variant font-body-md text-body-md leading-relaxed">
                    {faq.answer}
                  </div>
                </details>
              ))}
            </div>
          </section>

          {/* SECTION 7: FINAL CTA */}
          <section className="w-full py-16">
            <div className="max-w-5xl mx-auto rounded-[28px] bg-gradient-to-r from-primary-container via-inverse-surface to-on-background text-on-primary p-10 lg:p-14 relative overflow-hidden shadow-2xl">
              <div className="absolute -top-24 -right-24 w-96 h-96 bg-secondary-container/20 rounded-full blur-3xl pointer-events-none" />
              <div className="absolute -bottom-24 -left-24 w-96 h-96 bg-tertiary-container/30 rounded-full blur-3xl pointer-events-none" />
              <div className="relative z-10 flex flex-col items-center text-center max-w-3xl mx-auto">
                <h2 className={`font-display-lg text-headline-lg sm:text-display-lg font-bold text-on-primary tracking-tight ${isVi ? 'leading-[1.4]' : ''}`}>
                  {isVi ? 'Sẵn sàng vận hành nhà máy video AI tự chủ?' : 'Ready to build governed, zero-markup AI video pipelines?'}
                </h2>
                <p className="font-body-md text-body-md text-inverse-on-surface/80 mt-4 max-w-xl">
                  {content.heroDescription}
                </p>
                <div className="flex flex-wrap items-center justify-center gap-4 mt-8">
                  <a className="px-8 py-3.5 rounded-full bg-tertiary-fixed text-on-tertiary-fixed hover:bg-tertiary-fixed-dim transition-all font-body-md text-body-md font-semibold shadow-lg flex items-center gap-2" href={content.githubDemoUrl} rel="noopener noreferrer" target="_blank">
                    <span className="material-symbols-outlined text-lg">code</span>
                    <span>{content.ctaPrimary}</span>
                  </a>
                  <Link className="px-8 py-3.5 rounded-full bg-surface-container-lowest text-primary hover:bg-surface-container transition-all font-body-md text-body-md font-semibold shadow-md flex items-center gap-2" href={content.studioLoginHref}>
                    <span className="material-symbols-outlined text-lg">bolt</span>
                    <span>{content.ctaSecondary}</span>
                  </Link>
                </div>
              </div>
            </div>
          </section>

          <DeskLightPreFooterAndFooter content={content} isVi={isVi} />
          {beforeFooterSlot}
        </div>
      </main>

      <footer className="w-full bg-surface-container-low text-on-surface-variant py-space-xl mt-space-xl">
        <div className="max-w-[1440px] mx-auto px-margin flex flex-col gap-space-xl">
          <div className="w-full flex flex-col md:flex-row items-center justify-between pt-space-lg gap-space-md bg-surface-container-lowest px-space-lg py-space-md rounded-2xl">
            <div className="flex items-center gap-space-xs">
              <span className="w-2 h-2 rounded-full bg-secondary-container animate-pulse" />
              <span className="font-label-sm text-label-sm text-on-surface uppercase tracking-wide">
                {isVi ? '0% Phí Trung Gian · Tự chủ Khóa API BYOK · Mã hóa AES-256-GCM' : '100% Zero Vendor Markup · Bring Your Own Keys · AES-256-GCM Encrypted'}
              </span>
            </div>
            <p className="font-label-sm text-label-sm text-on-surface-variant">© 2026 Sophia AI Factory.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
