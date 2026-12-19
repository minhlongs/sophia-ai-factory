'use client';

import { useState, type ReactNode } from 'react';
import { Link } from '@/navigation';
import type { M01Content, M01Locale } from './m01-contract';

interface M01GoldenDeskDarkProps {
  content: M01Content;
  onSwitchLocale: (next: M01Locale) => void;
  onToggleTheme: () => void;
  beforeFooterSlot?: ReactNode;
}

const NODE_ACCENT: Record<string, string> = {
  tertiary: 'text-tertiary',
  primary: 'text-primary',
  indigo: 'text-indigo-400',
  amber: 'text-amber-400',
  purple: 'text-purple-400',
};

function DeskDarkHeader({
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
    <header className="fixed top-0 w-full z-50 bg-surface/80 backdrop-blur-xl shadow-[0_1px_8px_rgba(0,0,0,0.4)]">
      <div className="h-20 max-w-7xl mx-auto px-6 lg:px-12 flex items-center justify-between gap-6">
        <Link className="flex items-center gap-4 shrink-0" href="/">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img alt="Sophia AI Factory Logo" className="h-8 w-auto object-contain" src="/stitch/m01/logo-dark.png" />
          <span className="font-headline font-bold text-lg tracking-tight text-on-surface">Sophia AI Factory</span>
          <span className="font-mono text-xs px-2.5 py-1 rounded-pill bg-surface-container-high text-tertiary tracking-wider font-medium hidden sm:inline-block">
            {isVi ? 'BYOK Tự chủ' : 'Governed BYOK'}
          </span>
        </Link>

        <nav aria-label="Primary" className="hidden lg:flex items-center gap-1 bg-surface-container/60 p-1.5 rounded-pill">
          {content.navLinksDark.map((item) => (
            <a key={item.id} className="min-h-[44px] inline-flex items-center px-4 py-2 rounded-pill text-sm font-medium text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high transition-all" href={item.href}>
              {item.label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-4 shrink-0">
          <div className="flex items-center bg-surface-container p-1 rounded-pill text-xs font-mono font-medium">
            <button aria-pressed={isVi} className={isVi ? 'min-w-[44px] min-h-[44px] px-2.5 rounded-pill bg-surface-container-high text-on-surface' : 'min-w-[44px] min-h-[44px] px-2.5 rounded-pill text-on-surface-variant hover:text-on-surface transition-colors'} onClick={() => onSwitchLocale('vi')} type="button">VI</button>
            <span className="text-on-surface-variant/40">|</span>
            <button aria-pressed={!isVi} className={!isVi ? 'min-w-[44px] min-h-[44px] px-2.5 rounded-pill bg-surface-container-high text-on-surface' : 'min-w-[44px] min-h-[44px] px-2.5 rounded-pill text-on-surface-variant hover:text-on-surface transition-colors'} onClick={() => onSwitchLocale('en')} type="button">EN</button>
          </div>
          <button aria-label={isVi ? 'Đổi giao diện Sáng/Tối' : 'Toggle theme'} className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-full bg-surface-container text-on-surface-variant hover:text-on-surface" data-testid="m01-theme-toggle" onClick={onToggleTheme} type="button">
            <span className="material-symbols-outlined text-[20px]">light_mode</span>
          </button>
          <Link className="inline-flex items-center justify-center min-h-[44px] px-6 rounded-pill bg-primary hover:bg-primary-container text-on-primary font-medium text-sm transition-all shadow-sm" href={content.studioLoginHref}>
            {content.ctaSecondary}
          </Link>
          <Link aria-label={content.ctaSecondary} className="w-11 h-11 rounded-full bg-primary flex items-center justify-center" href={content.studioLoginHref}>
            <span className="material-symbols-outlined text-on-primary text-[18px]">person</span>
          </Link>
        </div>
      </div>
    </header>
  );
}

function DeskDarkPipelineAndTracks({ content, isVi }: { content: M01Content; isVi: boolean }) {
  return (
    <>
      {/* SECTION 2: 3-STAGE ARCHITECTURE (SPLIT HEADER) */}
      <section className="w-full max-w-7xl mx-auto px-6 lg:px-12 py-20" id="pipeline">
        <div className="flex flex-col md:flex-row md:items-end justify-between mb-12">
          <div>
            <span className="font-mono text-xs uppercase tracking-wider text-primary">{isVi ? 'Đặc tả hệ thống' : 'System Specification'}</span>
            <h2 className="font-headline font-bold text-3xl sm:text-4xl text-on-surface tracking-tight mt-2">
              {isVi ? 'Kiến trúc Sản xuất 3 Giai đoạn Bền vững' : '3-Stage Resilient Production Architecture'}
            </h2>
          </div>
          <p className="text-sm font-mono text-on-surface-variant mt-4 md:mt-0 max-w-md">{content.heroDescription}</p>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {content.stages.map((stage, idx) => (
            <div key={stage.stageLabel} className="bg-surface-container rounded-card p-8 flex flex-col justify-between shadow-lg">
              <div>
                <div className="flex items-center justify-between mb-6">
                  <span className={`font-mono text-sm px-3 py-1 rounded-full font-semibold ${idx === 0 ? 'bg-primary/20 text-primary' : idx === 1 ? 'bg-emerald-500/20 text-emerald-400' : 'bg-tertiary/20 text-tertiary'}`}>{stage.stageLabel}</span>
                  <span className="material-symbols-outlined text-on-surface-variant">{stage.icon}</span>
                </div>
                <h3 className="font-headline font-semibold text-xl text-on-surface mb-2">{stage.title}</h3>
                <p className="text-xs font-mono text-tertiary mb-4">{stage.subtitle}</p>
                <p className="text-sm text-on-surface-variant leading-relaxed mb-6">{stage.description}</p>
              </div>
              <div className="pt-6 flex flex-wrap gap-2">
                {stage.chips.map((chip, cIdx) => (
                  <span key={chip} className={`font-mono text-xs px-2.5 py-1 rounded-full bg-surface-container-low ${cIdx === 3 ? (idx === 0 ? 'text-tertiary' : idx === 1 ? 'text-emerald-400' : 'text-indigo-400') : 'text-on-surface'}`}>
                    {chip}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* SECTION 3: OPERATIONAL TRACKS (3-KPI + H-44 IMAGES) */}
      <section className="w-full max-w-7xl mx-auto px-6 lg:px-12 py-20" id="tracks">
        <div className="mb-12">
          <span className="font-mono text-xs uppercase tracking-wider text-tertiary">{isVi ? 'Triển khai vận hành' : 'Operational Deployment'}</span>
          <h2 className="font-headline font-bold text-3xl sm:text-4xl text-on-surface tracking-tight mt-2">
            {isVi ? 'Hai Luồng Sản xuất Hiệu suất Cao' : 'Dual Production Tracks Built for High Output'}
          </h2>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {content.tracks.map((track, idx) => (
            <div key={track.code} className="bg-surface-container-high rounded-card p-8 lg:p-10 flex flex-col justify-between relative overflow-hidden shadow-xl">
              <div>
                <div className="flex items-center justify-between mb-4">
                  <span className={`font-mono text-xs font-semibold px-3 py-1 rounded-full ${idx === 0 ? 'bg-primary/20 text-indigo-300' : 'bg-tertiary/20 text-amber-300'}`}>{track.code}</span>
                  <span className="font-mono text-xs text-emerald-400">{track.statusLabel}</span>
                </div>
                <h3 className="font-headline font-bold text-2xl text-on-surface mb-2">{track.title}</h3>
                <p className="text-xs font-mono text-on-surface-variant mb-6">{track.subtitle}</p>
                <div className="grid grid-cols-3 gap-3 p-4 rounded-xl bg-surface-container mb-6">
                  {track.kpis.map((kpi, kIdx) => (
                    <div key={kpi.label}>
                      <div className={`font-mono text-xl font-bold ${kIdx === 1 ? (idx === 0 ? 'text-emerald-400' : 'text-primary') : kIdx === 2 ? 'text-tertiary' : 'text-on-surface'}`}>{kpi.value}</div>
                      <div className="text-[11px] text-on-surface-variant">{kpi.label}</div>
                    </div>
                  ))}
                </div>
                <div className="space-y-3 mb-8">
                  {track.checklist.map((item) => (
                    <div key={item} className="flex items-center gap-3 text-sm text-on-surface-variant">
                      <span className={`material-symbols-outlined text-base ${idx === 0 ? 'text-primary' : 'text-tertiary'}`}>task_alt</span>
                      <span>{item}</span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="w-full h-44 rounded-xl overflow-hidden relative shadow-md">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img alt={track.title} className="w-full h-full object-cover" src={track.previewImage} />
                <div className="absolute inset-0 bg-gradient-to-t from-surface-container-high via-surface-container-high/40 to-transparent" />
                <div className="absolute bottom-3 left-4 right-4 flex items-center justify-between font-mono text-[11px] text-on-surface">
                  <span>{track.previewCaptionLeft}</span>
                  <span className={idx === 0 ? 'text-emerald-400' : 'text-tertiary'}>{track.previewCaptionRight}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}

function DeskDarkFooter({ content, isVi }: { content: M01Content; isVi: boolean }) {
  const t = (vi: string, en: string) => (isVi ? vi : en);
  return (
    <footer className="w-full bg-surface-container-low py-16 mt-20">
      <div className="max-w-7xl mx-auto px-6 lg:px-12">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-12 mb-16">
          <div>
            <h3 className="text-xs font-mono uppercase tracking-wider text-tertiary mb-4">{t('Sản phẩm', 'Product')}</h3>
            <ul className="space-y-1 text-sm text-on-surface-variant">
              <li><Link className="min-h-[44px] inline-flex items-center hover:text-on-surface" href="/features">{t('Tính năng', 'Features')}</Link></li>
              <li><Link className="min-h-[44px] inline-flex items-center hover:text-on-surface" href="/solutions">{t('Giải pháp', 'Solutions')}</Link></li>
              <li><Link className="min-h-[44px] inline-flex items-center hover:text-on-surface" href="/pricing">{t('Bảng giá', 'Pricing')}</Link></li>
            </ul>
          </div>
          <div>
            <h3 className="text-xs font-mono uppercase tracking-wider text-tertiary mb-4">{t('Kiến trúc', 'Architecture')}</h3>
            <ul className="space-y-1 text-sm text-on-surface-variant">
              <li><a className="min-h-[44px] inline-flex items-center hover:text-on-surface" href="#pipeline">{t('Quy trình 3 giai đoạn', '3-Stage Pipeline')}</a></li>
              <li><a className="min-h-[44px] inline-flex items-center hover:text-on-surface" href="#tracks">{t('Luồng Track A+ & D-Async', 'Track A+ & D-Async')}</a></li>
              <li><Link className="min-h-[44px] inline-flex items-center hover:text-on-surface" href="/benchmarks">{t('Chỉ số hiệu năng', 'Benchmarks')}</Link></li>
            </ul>
          </div>
          <div>
            <h3 className="text-xs font-mono uppercase tracking-wider text-tertiary mb-4">{t('Bảo mật & Quản trị', 'Security & Governance')}</h3>
            <ul className="space-y-1 text-sm text-on-surface-variant">
              <li><a className="min-h-[44px] inline-flex items-center hover:text-on-surface" href="#security">{t('Kho khóa BYOK AES-256-GCM', 'AES-256-GCM BYOK Vault')}</a></li>
              <li><a className="min-h-[44px] inline-flex items-center hover:text-on-surface" href="#security">{t('Cơ chế dừng Fail-Closed', 'Fail-Closed Quiescence')}</a></li>
              <li><a className="min-h-[44px] inline-flex items-center hover:text-on-surface" href={content.githubDemoUrl} rel="noopener noreferrer" target="_blank">{t('Demo bảo mật (GitHub)', 'Security Demo (GitHub)')}</a></li>
            </ul>
          </div>
          <div>
            <h3 className="text-xs font-mono uppercase tracking-wider text-tertiary mb-4">{t('Pháp lý & Tài nguyên', 'Legal & Resources')}</h3>
            <ul className="space-y-1 text-sm text-on-surface-variant mb-4">
              <li><Link className="min-h-[44px] inline-flex items-center hover:text-on-surface" href="/guide">{t('Hướng dẫn', 'Guide')}</Link></li>
              <li><Link className="min-h-[44px] inline-flex items-center hover:text-on-surface" href="/privacy">{t('Chính sách bảo mật', 'Privacy Policy')}</Link></li>
              <li><Link className="min-h-[44px] inline-flex items-center hover:text-on-surface" href="/terms">{t('Điều khoản sử dụng', 'Terms of Service')}</Link></li>
            </ul>
            <div className="p-3 rounded-card bg-surface-container text-xs text-on-surface-variant font-mono">
              <p className="mb-1 text-on-surface">{t('Thông báo vận hành:', 'Bilingual Operations Notice:')}</p>
              <p className="text-[11px] leading-relaxed">{t('Hệ thống vận hành BYOK song ngữ Việt - Anh.', 'Bilingual Vietnamese & English BYOK operations.')}</p>
            </div>
          </div>
        </div>
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-8 text-xs text-on-surface-variant font-mono">
          <div className="flex items-center gap-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img alt="Sophia AI Factory Logo" className="h-5 w-auto object-contain opacity-80" src="/stitch/m01/logo-dark.png" />
            <span>© 2026 Sophia AI Factory.</span>
          </div>
          <span>{t('Vận hành tại Việt Nam & Toàn cầu', 'Vietnam & Global Operations')}</span>
        </div>
      </div>
    </footer>
  );
}

export function M01GoldenDeskDark({
  content,
  onSwitchLocale,
  onToggleTheme,
  beforeFooterSlot,
}: M01GoldenDeskDarkProps) {
  const isVi = content.locale === 'vi';
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  return (
    <div
      className="bg-surface font-body text-on-surface antialiased min-h-screen flex flex-col"
      data-stitch-envelope="mkt-dark"
      data-stitch-variant="M01_DESK_DARK"
    >
      <DeskDarkHeader
        content={content}
        isVi={isVi}
        onSwitchLocale={onSwitchLocale}
        onToggleTheme={onToggleTheme}
      />

      <main className="w-full pt-20 bg-surface flex-1" id="main-content">
        <div className="flex flex-col w-full">
          <div className="relative w-full max-w-7xl mx-auto px-6 lg:px-12 pointer-events-none">
            <div className="absolute -top-12 left-1/4 w-96 h-96 bg-primary/10 rounded-full blur-3xl" />
            <div className="absolute top-24 right-1/4 w-80 h-80 bg-tertiary/10 rounded-full blur-3xl" />
          </div>

          {/* SECTION 1: HERO + 5-CARD TOPOLOGY */}
          <section className="relative w-full max-w-7xl mx-auto px-6 lg:px-12 pt-8 pb-20" id="architecture">
            <div className="flex flex-col items-center text-center max-w-4xl mx-auto">
              <div className="inline-flex items-center gap-2.5 px-4 py-1.5 rounded-full bg-surface-container-high/80 shadow-md backdrop-blur-md mb-8">
                <span className="inline-block w-2 h-2 rounded-full bg-emerald-500 animate-pulse shadow-sm shadow-emerald-500/50" />
                <span className="font-mono text-xs font-semibold text-emerald-400 tracking-wider uppercase">{isVi ? 'BYOK TỰ CHỦ' : 'GOVERNED BYOK'}</span>
                <span className="text-on-surface-variant/40 text-xs">·</span>
                <span className="font-mono text-xs font-medium text-tertiary tracking-wider uppercase">{isVi ? '0% PHÍ TRUNG GIAN' : 'ZERO VENDOR MARKUP'}</span>
              </div>

              <h1 className={`font-headline font-bold text-4xl sm:text-5xl lg:text-6xl tracking-tight text-on-surface ${isVi ? 'leading-[1.4]' : 'leading-[1.12]'} mb-6`}>
                {isVi ? 'Nhà máy Video AI BYOK — ' : content.heroTitleLead}
                <span className="bg-gradient-to-r from-primary via-indigo-400 to-tertiary bg-clip-text text-transparent">
                  {isVi ? '0% Phí Trung Gian' : content.heroTitleGradient}
                </span>
              </h1>

              <p className="font-body text-base sm:text-lg text-on-surface-variant max-w-3xl leading-relaxed mb-4">
                {content.heroSubtitle} {content.heroDescription}
              </p>

              <div className="flex flex-wrap items-center justify-center gap-4 mt-4 mb-6">
                <a className="inline-flex items-center justify-center gap-2 min-h-[48px] px-8 rounded-full bg-primary hover:bg-primary-container text-on-primary font-medium text-sm transition-all shadow-lg hover:shadow-primary/25" href={content.githubDemoUrl} rel="noopener noreferrer" target="_blank">
                  <span className="material-symbols-outlined text-[18px]">terminal</span>
                  <span>{content.ctaPrimary}</span>
                  <span className="material-symbols-outlined text-[18px]">open_in_new</span>
                </a>
                <Link className="inline-flex items-center justify-center gap-2 min-h-[48px] px-8 rounded-full bg-surface-container-high/90 hover:bg-surface-container text-on-surface font-medium text-sm transition-all shadow-md backdrop-blur-sm" href={content.studioLoginHref}>
                  <span className="material-symbols-outlined text-primary text-[18px]">key</span>
                  <span>{content.ctaSecondary}</span>
                </Link>
              </div>
            </div>

            <div className="mt-14 w-full bg-surface-container rounded-card p-6 sm:p-8 shadow-2xl relative overflow-hidden" data-testid="m01-desk-dark-topology">
              <div className="grid grid-cols-1 md:grid-cols-5 gap-4 relative">
                {content.deskDarkNodes.map((node) => (
                  <div key={node.title} className="bg-surface-container-high p-5 rounded-card flex flex-col justify-between" data-testid="m01-topology-card">
                    <div>
                      <div className="flex items-center justify-between mb-3">
                        <span className={`material-symbols-outlined text-2xl ${NODE_ACCENT[node.accent] ?? 'text-primary'}`}>{node.icon}</span>
                        <span className="font-mono text-[10px] text-on-surface-variant uppercase bg-surface px-2 py-0.5 rounded-full">{node.badge}</span>
                      </div>
                      <h2 className="font-headline font-semibold text-sm text-on-surface mb-1">{node.title}</h2>
                      <p className="text-xs text-on-surface-variant leading-relaxed">{node.subtitle}</p>
                    </div>
                    <div className={`mt-4 pt-3 font-mono text-[11px] flex items-center justify-between ${NODE_ACCENT[node.accent] ?? 'text-primary'}`}>
                      <span>{node.footer}</span>
                      {node.footerIcon ? <span className="material-symbols-outlined text-[16px]">{node.footerIcon}</span> : null}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>

          <DeskDarkPipelineAndTracks content={content} isVi={isVi} />

          {/* SECTION 4: TRUST & SECURITY */}
          <section className="w-full max-w-7xl mx-auto px-6 lg:px-12 py-20" id="security">
            <div className="flex flex-col items-center text-center max-w-3xl mx-auto mb-16">
              <span className="font-mono text-xs uppercase tracking-wider text-emerald-400">{isVi ? 'Khung bảo mật Zero Trust' : 'Zero Trust Framework'}</span>
              <h2 className="font-headline font-bold text-3xl sm:text-4xl text-on-surface tracking-tight mt-2">
                {isVi ? 'Lá chắn Mật mã Cấp Doanh nghiệp' : 'Enterprise Grade Cryptographic Safeguards'}
              </h2>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              {content.securityCards.map((card, idx) => (
                <div key={card.title} className="bg-surface-container rounded-card p-6 flex flex-col justify-between shadow-lg">
                  <div>
                    <div className={`w-12 h-12 rounded-2xl bg-surface-container-high flex items-center justify-center mb-6 ${idx === 1 ? 'text-tertiary' : idx === 2 ? 'text-emerald-400' : 'text-primary'}`}>
                      <span className="material-symbols-outlined text-2xl">{card.icon}</span>
                    </div>
                    <h3 className="font-headline font-semibold text-base text-on-surface mb-2">{card.title}</h3>
                    <p className="text-xs text-on-surface-variant leading-relaxed">{card.description}</p>
                  </div>
                  <div className="pt-6 font-mono text-[11px] text-emerald-400 flex items-center gap-2">
                    <span className="material-symbols-outlined text-sm">{card.footerIcon}</span>
                    <span>{card.footer}</span>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* SECTION 5: PILOT NOTICE */}
          {content.pilotEnabled && (
          <section className="w-full max-w-7xl mx-auto px-6 lg:px-12 py-16" id="pilot">
            <div className="bg-surface-container-high rounded-card p-8 sm:p-12 shadow-2xl relative overflow-hidden">
              <h3 className="font-headline font-bold text-2xl sm:text-3xl text-on-surface tracking-tight mb-4">
                {isVi ? 'Thanh toán API Trực tiếp — 0% Phí Trung Gian' : 'Direct API Billing — Zero Reseller Margin'}
              </h3>
              <p className="text-sm sm:text-base text-on-surface-variant leading-relaxed mb-6">{content.pilotScope}</p>
              <div className="p-4 rounded-2xl bg-surface-container text-xs font-mono text-on-surface-variant mb-8 leading-relaxed">
                {content.pilotRefund}
              </div>
              <div className="flex flex-wrap items-center gap-4">
                <Link className="inline-flex items-center justify-center gap-2 min-h-[44px] px-8 rounded-full bg-primary hover:bg-primary-container text-on-primary font-medium text-sm transition-all shadow-md" href={content.studioLoginHref}>
                  <span>{content.ctaSecondary}</span>
                  <span className="material-symbols-outlined text-[18px]">arrow_forward</span>
                </Link>
              </div>
            </div>
          </section>
          )}

          {/* SECTION 6: INTERACTIVE FAQ */}
          <section className="w-full max-w-4xl mx-auto px-6 lg:px-12 py-20" id="faq">
            <div className="text-center mb-12">
              <span className="font-mono text-xs uppercase tracking-wider text-primary">FAQ</span>
              <h2 className="font-headline font-bold text-3xl text-on-surface tracking-tight mt-2">
                {isVi ? 'Câu hỏi Thường gặp' : 'Frequently Asked Questions'}
              </h2>
            </div>
            <div className="space-y-4">
              {content.faqs.map((faq, idx) => {
                const isOpen = openFaq === idx;
                return (
                  <div key={faq.question} className="bg-surface-container rounded-2xl p-6 transition-all hover:bg-surface-container-high">
                    <button aria-expanded={isOpen} className="w-full min-h-[44px] text-left flex items-center justify-between gap-4" onClick={() => setOpenFaq(isOpen ? null : idx)} type="button">
                      <div>
                        <h3 className="font-headline font-semibold text-base text-on-surface">{faq.question}</h3>
                      </div>
                      <span className={`material-symbols-outlined text-on-surface-variant transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`}>expand_more</span>
                    </button>
                    {isOpen ? <div className="mt-4 pt-4 text-sm text-on-surface-variant leading-relaxed">{faq.answer}</div> : null}
                  </div>
                );
              })}
            </div>
          </section>

          {/* SECTION 7: FINAL CTA BANNER */}
          <section className="w-full max-w-7xl mx-auto px-6 lg:px-12 pt-12 pb-24">
            <div className="bg-gradient-to-br from-surface-container-high via-surface-container to-surface-container-low rounded-card p-10 sm:p-16 text-center relative overflow-hidden shadow-2xl">
              <div className="relative z-10 max-w-3xl mx-auto">
                <h2 className={`font-headline font-bold text-3xl sm:text-4xl lg:text-5xl text-on-surface tracking-tight ${isVi ? 'leading-[1.4]' : ''} mb-4`}>
                  {isVi ? 'Sẵn sàng làm chủ hạ tầng video AI?' : 'Ready to take control of your AI video infrastructure?'}
                </h2>
                <p className="font-body text-base text-on-surface-variant mb-8">{content.heroSubtitle}</p>
                <div className="flex flex-wrap items-center justify-center gap-4">
                  <a className="inline-flex items-center justify-center gap-2 min-h-[48px] px-8 rounded-full bg-primary hover:bg-primary-container text-on-primary font-medium text-sm transition-all shadow-lg" href={content.githubDemoUrl} rel="noopener noreferrer" target="_blank">
                    <span>{content.ctaPrimary}</span>
                  </a>
                  <Link className="inline-flex items-center justify-center gap-2 min-h-[48px] px-8 rounded-full bg-surface-container-high/90 hover:bg-surface-container text-on-surface font-medium text-sm transition-all shadow-md" href={content.studioLoginHref}>
                    <span>{content.ctaSecondary}</span>
                  </Link>
                </div>
              </div>
            </div>
          </section>

          {beforeFooterSlot}
        </div>
      </main>

      <DeskDarkFooter content={content} isVi={isVi} />
    </div>
  );
}
