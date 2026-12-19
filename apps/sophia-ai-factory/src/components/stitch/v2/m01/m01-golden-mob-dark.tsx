'use client';

import type { ReactNode } from 'react';
import { Link } from '@/navigation';
import type { M01Content, M01Locale } from './m01-contract';

interface M01GoldenMobDarkProps {
  content: M01Content;
  onSwitchLocale: (next: M01Locale) => void;
  onToggleTheme: () => void;
  beforeFooterSlot?: ReactNode;
}

function MobDarkHeader({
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
    <header className="fixed top-0 inset-x-0 z-50 bg-surface/80 backdrop-blur-xl pt-safe shadow-[0_1px_8px_rgba(0,0,0,0.4)]">
      <div className="h-16 px-4 flex items-center justify-between">
        <Link className="flex items-center gap-2.5" href="/">
          <div className="w-9 h-9 rounded-full bg-gradient-to-tr from-primary to-tertiary flex items-center justify-center p-0.5 shadow-md">
            <div className="w-full h-full bg-surface rounded-full flex items-center justify-center">
              <span className="material-symbols-outlined text-primary text-[20px]">auto_awesome</span>
            </div>
          </div>
          <div className="flex flex-col">
            <span className="text-sm font-bold tracking-tight font-sans leading-none text-on-surface">SOPHIA</span>
            <span className="text-[9px] font-mono text-tertiary tracking-widest uppercase leading-tight">AI FACTORY</span>
          </div>
        </Link>
        <div className="flex items-center gap-2">
          <div className="flex items-center bg-surface-container rounded-full p-0.5">
            <button aria-pressed={!isVi} className={!isVi ? 'min-w-[44px] min-h-[44px] rounded-full text-[11px] font-mono font-semibold bg-primary text-on-primary' : 'min-w-[44px] min-h-[44px] rounded-full text-[11px] font-mono font-medium text-on-surface-variant'} onClick={() => onSwitchLocale('en')} type="button">EN</button>
            <button aria-pressed={isVi} className={isVi ? 'min-w-[44px] min-h-[44px] rounded-full text-[11px] font-mono font-semibold bg-primary text-on-primary' : 'min-w-[44px] min-h-[44px] rounded-full text-[11px] font-mono font-medium text-on-surface-variant'} onClick={() => onSwitchLocale('vi')} type="button">VI</button>
          </div>
          <button aria-label={isVi ? 'Đổi giao diện Sáng/Tối' : 'Toggle theme'} className="w-11 h-11 flex items-center justify-center rounded-full text-on-surface-variant hover:text-on-surface" data-testid="m01-theme-toggle" onClick={onToggleTheme} type="button">
            <span className="material-symbols-outlined text-[20px]">light_mode</span>
          </button>
          <Link aria-label={content.ctaSecondary} className="w-11 h-11 rounded-full bg-primary flex items-center justify-center" href={content.studioLoginHref}>
            <span className="material-symbols-outlined text-on-primary text-[18px]">person</span>
          </Link>
        </div>
      </div>
    </header>
  );
}

function MobDarkFooterAndBottomNav({
  content,
  isVi,
  beforeFooterSlot,
}: {
  content: M01Content;
  isVi: boolean;
  beforeFooterSlot?: ReactNode;
}) {
  return (
    <>
      <section className="flex flex-col px-4 py-8 space-y-6">
        <div className="bg-gradient-to-br from-surface-container-high to-surface-container p-6 rounded-card text-center space-y-4 shadow-xl">
          <h2 className="text-xl font-bold font-sans tracking-tight text-on-surface">
            {isVi ? 'Sẵn sàng triển khai Nhà máy Video AI?' : 'Ready to Deploy Your Autonomous Video Factory?'}
          </h2>
          <div className="flex flex-col gap-3 pt-2">
            <Link className="flex items-center justify-center gap-2 h-12 px-6 rounded-full bg-primary text-on-primary font-sans font-semibold text-sm shadow-md" href={content.studioLoginHref}>
              <span className="material-symbols-outlined text-[18px]">bolt</span>
              {content.ctaSecondary}
            </Link>
            <Link className="flex items-center justify-center gap-2 h-12 px-6 rounded-full bg-surface text-on-surface font-sans font-semibold text-sm" href="/guide">
              <span className="material-symbols-outlined text-[18px]">menu_book</span>
              {isVi ? 'Xem Tài liệu' : 'Read Specifications'}
            </Link>
          </div>
        </div>
      </section>

      <footer className="flex flex-col px-4 py-8 space-y-6 bg-surface-container-high text-on-surface-variant text-xs rounded-t-card">
        <div className="grid grid-cols-2 gap-6">
          <div className="space-y-1">
            <Link className="min-h-[44px] flex items-center hover:text-on-surface" href="/features">{isVi ? 'Tính năng' : 'Features'}</Link>
            <Link className="min-h-[44px] flex items-center hover:text-on-surface" href="/pricing">{isVi ? 'Bảng giá' : 'Pricing'}</Link>
          </div>
          <div className="space-y-1">
            <Link className="min-h-[44px] flex items-center hover:text-on-surface" href="/privacy">{isVi ? 'Bảo mật' : 'Privacy'}</Link>
            <Link className="min-h-[44px] flex items-center hover:text-on-surface" href="/terms">{isVi ? 'Điều khoản' : 'Terms'}</Link>
          </div>
        </div>
        <div className="pt-4 border-t border-surface/40 font-mono text-[10px]">© 2026 Sophia AI Factory.</div>
      </footer>
      {beforeFooterSlot}
    </>
  );
}

function MobDarkBottomNav({ content, isVi }: { content: M01Content; isVi: boolean }) {
  return (
    <nav aria-label="Mobile Bottom Navigation" className="fixed bottom-0 inset-x-0 z-50 pb-safe bg-surface/85 backdrop-blur-xl shadow-[0_-1px_12px_rgba(0,0,0,0.5)]" data-testid="m01-mob-bottom-nav">
      <div className="flex justify-around items-center h-16 px-2">
        <a className="flex flex-col items-center justify-center min-w-[56px] min-h-[44px] text-primary" href="#architecture">
          <span className="material-symbols-outlined text-[22px]">dashboard</span>
          <span className="text-[10px] font-mono mt-0.5 tracking-tight">{isVi ? 'Tổng quan' : 'Factory'}</span>
        </a>
        <a className="flex flex-col items-center justify-center min-w-[56px] min-h-[44px] text-on-surface-variant" href="#pipeline">
          <span className="material-symbols-outlined text-[22px]">video_settings</span>
          <span className="text-[10px] font-mono mt-0.5 tracking-tight">{isVi ? 'Quy trình' : 'Pipelines'}</span>
        </a>
        <Link className="flex flex-col items-center justify-center min-w-[56px] min-h-[44px] text-on-surface-variant" href={content.studioLoginHref}>
          <span className="material-symbols-outlined text-[22px]">vpn_key</span>
          <span className="text-[10px] font-mono mt-0.5 tracking-tight">{isVi ? 'Kho BYOK' : 'BYOK Vault'}</span>
        </Link>
        <a className="flex flex-col items-center justify-center min-w-[56px] min-h-[44px] text-on-surface-variant" href="#security">
          <span className="material-symbols-outlined text-[22px]">verified_user</span>
          <span className="text-[10px] font-mono mt-0.5 tracking-tight">{isVi ? 'Quản trị' : 'Governance'}</span>
        </a>
      </div>
    </nav>
  );
}

export function M01GoldenMobDark({
  content,
  onSwitchLocale,
  onToggleTheme,
  beforeFooterSlot,
}: M01GoldenMobDarkProps) {
  const isVi = content.locale === 'vi';

  return (
    <div
      className="bg-surface text-on-surface antialiased flex flex-col min-h-screen"
      data-stitch-envelope="mkt-dark"
      data-stitch-variant="M01_MOB_DARK"
    >
      <MobDarkHeader
        content={content}
        isVi={isVi}
        onSwitchLocale={onSwitchLocale}
        onToggleTheme={onToggleTheme}
      />

      <main className="flex flex-col relative w-full px-4 pt-16 pb-24 bg-surface min-h-screen" id="main-content">
        <div className="flex flex-col w-full">
          <section className="flex flex-col px-4 pt-4 pb-8 space-y-4" id="architecture">
            <div className="inline-flex items-center gap-2 self-start px-3 py-1 rounded-full bg-surface-container-high text-tertiary text-[11px] font-mono tracking-wider uppercase">
              <span className="w-2 h-2 rounded-full bg-tertiary animate-pulse" />
              {isVi ? 'BYOK TỰ CHỦ • 0% PHÍ TRUNG GIAN' : 'GOVERNED BYOK • ZERO VENDOR MARKUP'}
            </div>
            <h1 className={`text-3xl font-bold font-sans tracking-tight text-on-surface ${isVi ? 'leading-[1.4]' : 'leading-tight'}`}>
              {isVi ? 'Nhà máy Video AI BYOK — 0% Phí Trung Gian' : 'Governed BYOK AI Video Factory — Zero Vendor Markup'}
            </h1>
            <p className="text-sm font-sans text-on-surface-variant leading-relaxed">
              {content.heroSubtitle}
            </p>
            <div className="flex items-center gap-2 bg-surface-container rounded-card p-3 font-mono text-[11px] text-on-surface-variant shadow-md">
              <span className="material-symbols-outlined text-primary text-[18px]">dns</span>
              <span className="truncate">{isVi ? 'Hạ tầng: WebCodecs + Cloudflare R2 • AES-256-GCM' : 'Runtime: WebCodecs + Cloudflare R2 • AES-256-GCM'}</span>
            </div>
            <div className="flex flex-col sm:flex-row gap-3 pt-2">
              <a className="flex items-center justify-center gap-2 h-12 px-6 rounded-full bg-primary text-on-primary font-sans font-semibold text-sm shadow-lg" href={content.githubDemoUrl} rel="noopener noreferrer" target="_blank">
                <span className="material-symbols-outlined text-[18px]">terminal</span>
                {content.ctaPrimary}
              </a>
              <Link className="flex items-center justify-center gap-2 h-12 px-6 rounded-full bg-surface-container-high text-on-surface font-sans font-semibold text-sm" href={content.studioLoginHref}>
                <span className="material-symbols-outlined text-[18px] text-tertiary">vpn_key</span>
                {content.ctaSecondary}
              </Link>
            </div>
          </section>

          <section className="flex flex-col px-4 py-8 space-y-6 bg-surface-container/30" id="pipeline">
            <div className="space-y-1">
              <span className="text-[10px] font-mono tracking-widest text-tertiary uppercase">{isVi ? 'CƠ CHẾ CỐT LÕI' : 'CORE MECHANICS'}</span>
              <h2 className="text-xl font-bold font-sans tracking-tight text-on-surface">
                {isVi ? 'Quy trình 3 Giai đoạn Tự chủ' : '3-Stage Resilient Autonomous Pipeline'}
              </h2>
            </div>
            <div className="flex flex-col space-y-4">
              {content.stages.map((stage, idx) => (
                <div key={stage.stageLabel} className="bg-surface-container p-5 rounded-card shadow-sm space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-mono font-bold text-primary">{stage.stageLabel}</span>
                    <span className={`text-[10px] font-mono px-2 py-0.5 rounded-full ${idx === 1 ? 'bg-tertiary/10 text-tertiary' : idx === 2 ? 'bg-emerald-500/10 text-emerald-400' : 'bg-primary/10 text-primary'}`}>{stage.badge}</span>
                  </div>
                  <h3 className="text-base font-bold font-sans text-on-surface">{stage.title}</h3>
                  <p className="text-xs text-on-surface-variant leading-relaxed">{stage.description}</p>
                </div>
              ))}
            </div>
          </section>

          <section className="flex flex-col px-4 py-8 space-y-6" id="tracks">
            <h2 className="text-xl font-bold font-sans tracking-tight text-on-surface">
              {isVi ? 'Hai Chế độ Sản xuất' : 'Dual Production Modalities'}
            </h2>
            <div className="grid grid-cols-1 gap-4">
              {content.tracks.map((track, idx) => (
                <div key={track.code} className="bg-surface-container-high p-6 rounded-card space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold font-mono text-on-surface">{track.code}</span>
                    <span className={`text-[10px] font-mono px-2.5 py-1 rounded-full ${idx === 0 ? 'bg-primary text-on-primary' : 'bg-tertiary text-on-tertiary'}`}>{track.statusLabel}</span>
                  </div>
                  <p className="text-xs text-on-surface-variant leading-relaxed">{track.description}</p>
                </div>
              ))}
            </div>
          </section>

          <section className="flex flex-col px-4 py-8 space-y-6 bg-surface-container/30" id="security">
            <h2 className="text-xl font-bold font-sans tracking-tight text-on-surface">
              {isVi ? 'Lá chắn Mật mã Doanh nghiệp' : 'Enterprise Cryptographic Safeguards'}
            </h2>
            <div className="grid grid-cols-2 gap-3">
              {content.securityCards.map((card, idx) => (
                <div key={card.title} className="bg-surface-container p-4 rounded-card space-y-2">
                  <span className={`material-symbols-outlined text-[22px] ${idx >= 2 ? 'text-tertiary' : 'text-primary'}`}>{card.icon}</span>
                  <h4 className="text-sm font-bold font-sans text-on-surface leading-snug">{card.title}</h4>
                  <p className="text-[11px] text-on-surface-variant leading-tight">{card.description}</p>
                </div>
              ))}
            </div>
          </section>

          {content.pilotEnabled && (
          <section className="flex flex-col px-4 py-8 space-y-6" id="pilot">
            <div className="bg-surface-container-high p-6 rounded-card space-y-4">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-surface text-tertiary text-[11px] font-mono tracking-wider uppercase">
                <span className="w-2 h-2 rounded-full bg-tertiary" />
                {isVi ? 'CHƯƠNG TRÌNH GUIDED PILOT' : 'GUIDED PILOT ACCESS'}
              </div>
              <h2 className="text-xl font-bold font-sans tracking-tight text-on-surface">
                {isVi ? 'Thử nghiệm Kỹ thuật Trực tiếp (BYOK)' : 'Direct Pilot Onboarding (BYOK)'}
              </h2>
              <p className="text-xs text-on-surface-variant leading-relaxed">
                {content.pilotScope} {content.pilotRefund}
              </p>
              <Link className="w-full h-12 rounded-full bg-primary text-on-primary font-sans font-semibold text-sm shadow-lg flex items-center justify-center gap-2" href={content.studioLoginHref}>
                <span className="material-symbols-outlined text-[18px]">engineering</span>
                {content.ctaSecondary}
              </Link>
            </div>
          </section>
          )}

          <section className="flex flex-col px-4 py-8 space-y-4" id="faq">
            <h2 className="text-xl font-bold font-sans tracking-tight text-on-surface">
              {isVi ? 'Câu hỏi Thường gặp' : 'Frequently Asked Questions'}
            </h2>
            {content.faqs.map((faq) => (
              <details key={faq.question} className="bg-surface-container rounded-card p-5 group">
                <summary className="min-h-[44px] flex justify-between items-center font-sans font-medium text-sm text-on-surface cursor-pointer list-none">
                  <span>{faq.question}</span>
                  <span className="material-symbols-outlined text-on-surface-variant group-open:rotate-180 transition-transform">expand_more</span>
                </summary>
                <p className="text-xs text-on-surface-variant mt-3 leading-relaxed">{faq.answer}</p>
              </details>
            ))}
          </section>

          <MobDarkFooterAndBottomNav
            content={content}
            isVi={isVi}
            beforeFooterSlot={beforeFooterSlot}
          />
        </div>
      </main>

      <MobDarkBottomNav content={content} isVi={isVi} />
    </div>
  );
}
