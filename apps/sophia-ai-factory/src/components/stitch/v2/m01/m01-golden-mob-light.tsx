'use client';

import type { ReactNode } from 'react';
import { Link } from '@/navigation';
import type { M01Content, M01Locale } from './m01-contract';

interface M01GoldenMobProps {
  content: M01Content;
  onSwitchLocale: (next: M01Locale) => void;
  onToggleTheme: () => void;
  beforeFooterSlot?: ReactNode;
}

function MobLightHeader({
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
    <header className="fixed top-0 inset-x-0 z-50 bg-surface/80 backdrop-blur-xl pt-safe shadow-[0_1px_8px_rgba(0,0,0,0.04)]">
      <div className="h-16 px-gutter-mobile flex items-center justify-between gap-space-xs">
        <Link className="flex items-center gap-space-sm" href="/">
          <div className="w-9 h-9 rounded-xl bg-primary-container flex items-center justify-center text-on-primary shadow-sm">
            <span className="material-symbols-outlined text-[20px]">hub</span>
          </div>
          <div className="flex flex-col">
            <span className="font-headline-sm text-headline-sm tracking-tight text-on-surface leading-tight">Sophia AI</span>
            <span className="font-label-sm text-label-sm text-tertiary uppercase tracking-wider">{isVi ? 'Xưởng AI' : 'Factory Studio'}</span>
          </div>
        </Link>
        <div className="flex items-center gap-space-xs">
          <div className="bg-surface-container rounded-full flex items-center p-0.5">
            <button aria-pressed={isVi} className={isVi ? 'min-w-[44px] min-h-[44px] rounded-full font-label-sm text-label-sm font-semibold bg-surface-container-lowest text-primary shadow-sm' : 'min-w-[44px] min-h-[44px] rounded-full font-label-sm text-label-sm font-semibold text-on-surface-variant'} onClick={() => onSwitchLocale('vi')} type="button">VI</button>
            <button aria-pressed={!isVi} className={!isVi ? 'min-w-[44px] min-h-[44px] rounded-full font-label-sm text-label-sm font-semibold bg-surface-container-lowest text-primary shadow-sm' : 'min-w-[44px] min-h-[44px] rounded-full font-label-sm text-label-sm font-semibold text-on-surface-variant'} onClick={() => onSwitchLocale('en')} type="button">EN</button>
          </div>
          <button aria-label={isVi ? 'Đổi giao diện Sáng/Tối' : 'Toggle theme'} className="w-11 h-11 flex items-center justify-center rounded-full text-on-surface-variant hover:text-on-surface" data-testid="m01-theme-toggle" onClick={onToggleTheme} type="button">
            <span className="material-symbols-outlined text-[22px]">dark_mode</span>
          </button>
          <Link aria-label={content.ctaSecondary} className="w-11 h-11 rounded-full bg-primary flex items-center justify-center shadow-sm ml-0.5" href={content.studioLoginHref}>
            <span className="material-symbols-outlined text-on-primary text-[18px]">person</span>
          </Link>
        </div>
      </div>
    </header>
  );
}

function MobLightFaqAndFooter({ content, isVi }: { content: M01Content; isVi: boolean }) {
  return (
    <section className="flex flex-col gap-space-xl" id="faq">
      <div className="flex flex-col gap-space-md">
        <div className="flex flex-col gap-1">
          <span className="font-label-sm text-label-sm text-primary uppercase tracking-wider">{isVi ? 'Hỗ trợ & Hỏi đáp' : 'Support & FAQ'}</span>
          <h2 className="font-headline-md text-headline-md text-on-surface font-semibold">
            {isVi ? 'Câu hỏi Thường gặp' : 'Frequently Asked Questions'}
          </h2>
        </div>
        <div className="flex flex-col gap-space-sm">
          {content.faqs.slice(0, 2).map((faq) => (
            <div key={faq.question} className="bg-surface-container-lowest p-space-md rounded-[20px] border border-primary/5 flex flex-col gap-2">
              <span className="font-label-lg text-label-lg text-on-surface font-semibold">
                {faq.question}
              </span>
              <p className="font-body-sm text-body-sm text-on-surface-variant">{faq.answer}</p>
            </div>
          ))}
        </div>
      </div>
      <div className="bg-primary text-on-primary rounded-[28px] p-space-lg flex flex-col items-center text-center gap-space-md shadow-lg">
        <h3 className="font-headline-md text-headline-md font-bold">
          {isVi ? 'Sẵn sàng vận hành Nhà máy AI của bạn?' : 'Ready to launch your AI Factory?'}
        </h3>
        <Link className="w-full h-12 bg-on-primary text-primary rounded-full font-label-lg flex items-center justify-center gap-2 shadow-md" href={content.studioLoginHref}>
          {content.ctaSecondary}
        </Link>
      </div>
      <footer className="pt-space-lg border-t border-primary/10 grid grid-cols-2 gap-space-lg">
        <div className="flex flex-col gap-2">
          <span className="font-headline-sm text-headline-sm text-on-surface">Sophia AI</span>
          <p className="font-body-sm text-body-sm text-on-surface-variant">© 2026 Sophia AI Factory.</p>
        </div>
        <div className="flex flex-col gap-1">
          <Link className="min-h-[44px] inline-flex items-center font-body-sm text-body-sm text-on-surface-variant hover:text-primary" href="/features">{isVi ? 'Tính năng' : 'Features'}</Link>
          <Link className="min-h-[44px] inline-flex items-center font-body-sm text-body-sm text-on-surface-variant hover:text-primary" href="/privacy">{isVi ? 'Bảo mật' : 'Privacy'}</Link>
          <Link className="min-h-[44px] inline-flex items-center font-body-sm text-body-sm text-on-surface-variant hover:text-primary" href="/terms">{isVi ? 'Điều khoản' : 'Terms'}</Link>
        </div>
      </footer>
    </section>
  );
}

function MobLightBottomNav({ content, isVi }: { content: M01Content; isVi: boolean }) {
  return (
    <nav aria-label="Mobile Bottom Navigation" className="fixed bottom-0 inset-x-0 z-50 pb-safe bg-surface/85 backdrop-blur-xl shadow-[0_-2px_12px_rgba(30,27,75,0.06)]" data-testid="m01-mob-bottom-nav">
      <div className="flex justify-around items-center h-16 px-space-xs">
        <a className="flex flex-col items-center justify-center min-w-[56px] min-h-[44px] py-1 text-primary font-semibold" href="#architecture">
          <span className="material-symbols-outlined text-[22px]">space_dashboard</span>
          <span className="font-label-sm text-label-sm mt-0.5">{isVi ? 'Tổng quan' : 'Cockpit'}</span>
        </a>
        <a className="flex flex-col items-center justify-center min-w-[56px] min-h-[44px] py-1 text-on-surface-variant" href="#pipeline">
          <span className="material-symbols-outlined text-[22px]">schema</span>
          <span className="font-label-sm text-label-sm mt-0.5">{isVi ? 'Quy trình' : 'Pipelines'}</span>
        </a>
        <a className="flex flex-col items-center justify-center min-w-[56px] min-h-[44px] py-1 text-on-surface-variant" href="#security">
          <span className="material-symbols-outlined text-[22px]">verified_user</span>
          <span className="font-label-sm text-label-sm mt-0.5">{isVi ? 'Quản trị' : 'Governance'}</span>
        </a>
        <Link className="flex flex-col items-center justify-center min-w-[56px] min-h-[44px] py-1 text-on-surface-variant" href={content.studioLoginHref}>
          <span className="material-symbols-outlined text-[22px]">settings</span>
          <span className="font-label-sm text-label-sm mt-0.5">Studio</span>
        </Link>
      </div>
    </nav>
  );
}

export function M01GoldenMobLight({
  content,
  onSwitchLocale,
  onToggleTheme,
  beforeFooterSlot,
}: M01GoldenMobProps) {
  const isVi = content.locale === 'vi';

  return (
    <div
      className="bg-surface text-on-surface font-body-md text-body-md antialiased min-h-screen flex flex-col selection:bg-primary-container selection:text-on-primary"
      data-stitch-envelope="mkt-light"
      data-stitch-variant="M01_MOB_LIGHT"
    >
      <MobLightHeader
        content={content}
        isVi={isVi}
        onSwitchLocale={onSwitchLocale}
        onToggleTheme={onToggleTheme}
      />

      <main className="flex-1 flex flex-col relative w-full pt-16 pb-28 px-gutter-mobile bg-surface" id="main-content">
        <div className="flex flex-col w-full pb-12 gap-space-xl">
          <section className="flex flex-col gap-space-lg pt-space-md" id="architecture">
            <div className="inline-flex items-center gap-2 px-3 py-1 bg-surface-container rounded-full w-max shadow-sm border border-primary/5">
              <span className="w-2 h-2 rounded-full bg-primary animate-pulse" />
              <span className="font-label-sm text-label-sm text-primary uppercase tracking-wider">{isVi ? 'Kiến trúc 0% Phí Trung Gian' : 'Zero Vendor Markup Architecture'}</span>
            </div>
            <div className="flex flex-col gap-space-sm">
              <h1 className={`font-headline-lg-mobile text-headline-lg-mobile text-on-surface tracking-tight font-bold ${isVi ? 'leading-[1.4]' : ''}`}>
                {isVi ? 'Nhà máy Video AI BYOK Tự chủ' : 'Governed BYOK AI Video Factory'}
              </h1>
              <p className="font-body-md text-body-md text-on-surface-variant leading-relaxed">
                {content.heroSubtitle}
              </p>
            </div>

            <div className="bg-surface-container-low rounded-[28px] p-space-md flex items-center justify-between shadow-sm border border-primary/5">
              <div className="flex items-center gap-space-sm">
                <div className="w-10 h-10 rounded-2xl bg-primary-container flex items-center justify-center text-on-primary">
                  <span className="material-symbols-outlined text-[20px]">hub</span>
                </div>
                <div className="flex flex-col">
                  <span className="font-label-sm text-label-sm text-on-surface font-semibold">Inngest + Cloudflare R2</span>
                  <span className="font-body-sm text-body-sm text-on-surface-variant">{isVi ? 'BYOK Trực tiếp · AES-256-GCM' : 'Direct BYOK · AES-256-GCM'}</span>
                </div>
              </div>
              <span className="px-2.5 py-1 bg-surface text-primary font-label-sm rounded-full shadow-sm">{isVi ? 'Sẵn sàng' : 'Ready'}</span>
            </div>

            <div className="flex flex-col gap-space-sm">
              <a className="w-full h-12 bg-primary text-on-primary rounded-full font-label-lg flex items-center justify-center gap-2 shadow-md" href={content.githubDemoUrl} rel="noopener noreferrer" target="_blank">
                <span className="material-symbols-outlined text-[20px]">code</span>
                {content.ctaPrimary}
              </a>
              <Link className="w-full h-12 bg-transparent border-2 border-primary text-primary rounded-full font-label-lg flex items-center justify-center gap-2" href={content.studioLoginHref}>
                <span className="material-symbols-outlined text-[20px]">login</span>
                {content.ctaSecondary}
              </Link>
            </div>
          </section>

          <section className="flex flex-col gap-space-lg" id="pipeline">
            <div className="flex flex-col gap-1">
              <span className="font-label-sm text-label-sm text-primary uppercase tracking-wider">{isVi ? 'Kiến trúc Quy trình' : 'Architecture Pipeline'}</span>
              <h2 className="font-headline-md text-headline-md text-on-surface font-semibold">
                {isVi ? 'Quy trình 3 Giai đoạn Khép kín' : '3-Stage Orchestration Pipeline'}
              </h2>
            </div>
            <div className="flex flex-col gap-space-md">
              {content.stages.map((stage, idx) => (
                <div key={stage.stageLabel} className="bg-surface-container-lowest rounded-[28px] p-space-lg shadow-sm border border-primary/10 flex flex-col gap-space-md">
                  <div className="flex items-center justify-between">
                    <span className={`w-8 h-8 rounded-full flex items-center justify-center font-label-md ${idx === 1 ? 'bg-tertiary text-on-tertiary' : 'bg-primary-container text-on-primary'}`}>0{idx + 1}</span>
                    <span className={`font-label-sm text-label-sm px-2.5 py-1 rounded-full ${idx === 1 ? 'text-tertiary bg-tertiary-fixed/30' : 'text-primary bg-surface-container'}`}>{stage.badge}</span>
                  </div>
                  <h3 className="font-headline-sm text-headline-sm text-on-surface font-semibold">{stage.title}</h3>
                  <p className="font-body-md text-body-md text-on-surface-variant">{stage.description}</p>
                </div>
              ))}
            </div>
          </section>

          <section className="flex flex-col gap-space-lg" id="tracks">
            <h2 className="font-headline-md text-headline-md text-on-surface font-semibold">
              {isVi ? 'Luồng Vận hành Chuyên biệt' : 'Execution Tracks'}
            </h2>
            <div className="flex flex-col gap-space-md">
              {content.tracks.map((track, idx) => (
                <div key={track.code} className="bg-surface-container-lowest rounded-[28px] p-space-lg shadow-sm border border-primary/10 flex flex-col gap-space-md">
                  <div className="flex items-center justify-between">
                    <span className="font-headline-sm text-headline-sm text-on-surface font-semibold">{track.code}</span>
                    <span className={`px-2.5 py-1 font-label-sm rounded-full ${idx === 0 ? 'bg-surface-container text-primary' : 'bg-tertiary-fixed/35 text-tertiary'}`}>{track.statusLabel}</span>
                  </div>
                  <p className="font-body-md text-body-md text-on-surface-variant">{track.description}</p>
                </div>
              ))}
            </div>
          </section>

          <section className="flex flex-col gap-space-lg" id="security">
            <h2 className="font-headline-md text-headline-md text-on-surface font-semibold">
              {isVi ? 'Bảo mật & Kiểm soát Tuyệt đối' : 'Enterprise Security'}
            </h2>
            <div className="grid grid-cols-2 gap-space-sm">
              {content.securityCards.map((card) => (
                <div key={card.title} className="bg-surface-container-lowest p-space-md rounded-[24px] border border-primary/10 flex flex-col gap-2">
                  <span className="material-symbols-outlined text-primary text-[24px]">{card.icon}</span>
                  <span className="font-headline-sm text-headline-sm text-on-surface">{card.title}</span>
                  <span className="font-body-sm text-body-sm text-on-surface-variant">{card.description}</span>
                </div>
              ))}
            </div>
          </section>

          {content.pilotEnabled && (
          <section className="bg-surface-container-low rounded-[28px] p-space-lg border border-primary/10 flex flex-col gap-space-md" id="pilot">
            <h3 className="font-headline-sm text-headline-sm text-on-surface font-semibold">
              {isVi ? 'Chương trình Pilot Thử nghiệm' : 'Pilot Program Availability'}
            </h3>
            <p className="font-body-md text-body-md text-on-surface-variant leading-relaxed">
              {content.pilotScope} {content.pilotRefund}
            </p>
          </section>
          )}

          <MobLightFaqAndFooter content={content} isVi={isVi} />
          {beforeFooterSlot}
        </div>
      </main>

      <MobLightBottomNav content={content} isVi={isVi} />
    </div>
  );
}
