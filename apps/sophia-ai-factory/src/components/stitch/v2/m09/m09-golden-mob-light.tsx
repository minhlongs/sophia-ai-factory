'use client';

import { Link } from '@/navigation';
import type { M09Content, M09GoldenViewProps, M09Locale } from './m09-contract';

interface M09MobLightHeaderProps {
  content: M09Content;
  isVi: boolean;
  onSwitchLocale: (next: M09Locale) => void;
  onToggleTheme: () => void;
}

function M09MobLightHeader({
  content,
  isVi,
  onSwitchLocale,
  onToggleTheme,
}: M09MobLightHeaderProps) {
  return (
    <header className="fixed top-0 inset-x-0 z-50 bg-surface/90 backdrop-blur-xl shadow-[0_1px_8px_rgba(15,23,42,0.08)] pt-safe">
      <div className="h-16 px-4 flex items-center justify-between gap-2">
        <Link className="flex items-center gap-2.5 min-w-0" href="/">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            alt="Sophia AI Factory Logo"
            className="h-7 w-auto object-contain shrink-0"
            src="/stitch/m01/logo-light.png"
          />
          <div className="flex flex-col min-w-0">
            <span className="font-sans font-bold text-sm tracking-tight text-on-surface truncate">
              Sophia
            </span>
            <span className="text-[10px] font-mono text-tertiary uppercase tracking-wider truncate">
              {content.brandSubtitle}
            </span>
          </div>
        </Link>

        <div className="flex items-center gap-1.5 shrink-0">
          <div
            aria-label="Language Selector"
            className="flex items-center bg-surface-container rounded-full p-0.5"
            role="group"
          >
            <button
              aria-pressed={isVi}
              className={
                isVi
                  ? 'min-w-[44px] min-h-[44px] rounded-full text-[11px] font-mono font-semibold bg-primary text-on-primary'
                  : 'min-w-[44px] min-h-[44px] rounded-full text-[11px] font-mono font-medium text-on-surface-variant'
              }
              onClick={() => onSwitchLocale('vi')}
              type="button"
            >
              VI
            </button>
            <button
              aria-pressed={!isVi}
              className={
                !isVi
                  ? 'min-w-[44px] min-h-[44px] rounded-full text-[11px] font-mono font-semibold bg-primary text-on-primary'
                  : 'min-w-[44px] min-h-[44px] rounded-full text-[11px] font-mono font-medium text-on-surface-variant'
              }
              onClick={() => onSwitchLocale('en')}
              type="button"
            >
              EN
            </button>
          </div>
          <button
            aria-label={isVi ? 'Đổi giao diện Sáng/Tối' : 'Toggle theme'}
            className="w-11 h-11 flex items-center justify-center rounded-full text-on-surface-variant hover:text-on-surface transition-colors"
            data-testid="m09-theme-toggle"
            onClick={onToggleTheme}
            type="button"
          >
            <span className="material-symbols-outlined text-[20px]">dark_mode</span>
          </button>
          <Link
            aria-label={content.ctaSecondary}
            className="w-11 h-11 flex items-center justify-center rounded-full bg-primary text-on-primary"
            href={content.studioLoginHref}
          >
            <span className="material-symbols-outlined text-[20px]">login</span>
          </Link>
        </div>
      </div>
    </header>
  );
}

function M09MobLightSteps({ content }: { content: M09Content }) {
  return (
    <>
      <section id="byok-keys" className="scroll-mt-20 space-y-4">
        <div className="space-y-1.5">
          <p className="font-mono text-[11px] uppercase tracking-widest text-primary">
            {content.step1Eyebrow}
          </p>
          <h2 className="font-sans font-bold text-xl text-on-surface">
            {content.step1Heading}
          </h2>
          <p className="text-sm text-on-surface-variant">{content.step1Body}</p>
        </div>
        <div className="space-y-3">
          {content.providerKeys.map((item) => (
            <div
              key={item.provider}
              className="rounded-2xl bg-surface-container-lowest p-4 border border-outline-variant/40 shadow-sm space-y-2"
            >
              <div className="flex items-center justify-between">
                <span className="font-sans font-semibold text-sm text-on-surface">
                  {item.provider}
                </span>
                <span className="px-2 py-0.5 rounded-pill bg-primary/10 text-primary font-mono text-[10px] font-semibold">
                  BYOK
                </span>
              </div>
              <p className="text-xs text-on-surface-variant">{item.role}</p>
              <code className="block rounded-lg bg-surface-container px-3 py-1.5 font-mono text-xs text-tertiary">
                {item.envHint}
              </code>
            </div>
          ))}
        </div>
      </section>

      <section id="telegram" className="scroll-mt-20 space-y-4">
        <div className="space-y-1.5">
          <p className="font-mono text-[11px] uppercase tracking-widest text-primary">
            {content.step2Eyebrow}
          </p>
          <h2 className="font-sans font-bold text-xl text-on-surface">
            {content.step2Heading}
          </h2>
          <p className="text-sm text-on-surface-variant">{content.step2Body}</p>
        </div>
        <div className="space-y-3">
          {content.telegramCommands.map((cmd) => (
            <div
              key={cmd.command}
              className="rounded-2xl bg-surface-container-lowest p-4 border border-outline-variant/40 shadow-sm space-y-1.5"
            >
              <code className="font-mono text-sm font-semibold text-primary">
                {cmd.command}
              </code>
              <p className="text-xs text-on-surface-variant">{cmd.description}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="edge-health" className="scroll-mt-20 space-y-4">
        <div className="space-y-1.5">
          <p className="font-mono text-[11px] uppercase tracking-widest text-primary">
            {content.step3Eyebrow}
          </p>
          <h2 className="font-sans font-bold text-xl text-on-surface">
            {content.step3Heading}
          </h2>
          <p className="text-sm text-on-surface-variant">{content.step3Body}</p>
        </div>
        <div className="space-y-3">
          {content.verificationRoutes.map((route) => (
            <a
              key={route.path}
              className="block rounded-2xl bg-surface-container-lowest p-4 border border-outline-variant/40 shadow-sm space-y-1.5"
              href={route.path}
            >
              <div className="flex items-center gap-2 font-mono text-xs">
                <span className="px-2 py-0.5 rounded bg-primary/10 text-primary font-semibold">
                  {route.method}
                </span>
                <span className="text-on-surface">{route.path}</span>
              </div>
              <p className="text-xs text-on-surface-variant">{route.description}</p>
            </a>
          ))}
        </div>
      </section>

      <section id="launch-checklist" className="scroll-mt-20 space-y-4">
        <div className="space-y-1.5">
          <p className="font-mono text-[11px] uppercase tracking-widest text-primary">
            {content.step4Eyebrow}
          </p>
          <h2 className="font-sans font-bold text-xl text-on-surface">
            {content.step4Heading}
          </h2>
          <p className="text-sm text-on-surface-variant">{content.step4Body}</p>
        </div>
        <div className="space-y-3">
          {content.checklistItems.map((item) => (
            <div
              key={item.id}
              className="rounded-2xl bg-surface-container-lowest p-4 border border-outline-variant/40 shadow-sm space-y-1.5"
            >
              <div className="flex items-center gap-2 text-primary">
                <span className="material-symbols-outlined text-[18px]">check_circle</span>
                <h3 className="font-sans font-semibold text-sm text-on-surface">
                  {item.title}
                </h3>
              </div>
              <p className="text-xs text-on-surface-variant">{item.detail}</p>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}

export function M09GoldenMobLight({
  content,
  interactiveGuideSlot,
  aeoSlot,
  onSwitchLocale,
  onToggleTheme,
}: M09GoldenViewProps) {
  const isVi = content.locale === 'vi';

  return (
    <div
      className="bg-surface font-sans flex flex-col min-h-screen text-on-surface antialiased"
      data-stitch-envelope="mkt-light"
      data-stitch-variant="M09_MOB_LIGHT"
    >
      <M09MobLightHeader
        content={content}
        isVi={isVi}
        onSwitchLocale={onSwitchLocale}
        onToggleTheme={onToggleTheme}
      />

      <main className="flex-1 pt-20 pb-28 px-4">
        <div className="max-w-xl mx-auto space-y-10">
          <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
            {content.tocItems.map((item) => (
              <a
                key={item.id}
                className="shrink-0 min-h-[44px] inline-flex items-center gap-1.5 px-3.5 rounded-pill bg-surface-container-lowest border border-outline-variant/40 text-xs font-sans font-medium text-on-surface-variant hover:text-on-surface"
                href={item.href}
              >
                <span className="font-mono text-[11px] text-primary font-semibold">{item.step}</span>
                <span>{item.label}</span>
              </a>
            ))}
          </div>

          <section className="rounded-[24px] bg-surface-container-lowest p-5 border border-outline-variant/40 shadow-sm space-y-4">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-pill bg-primary/10 text-primary font-mono text-[11px] uppercase tracking-wider">
              <span className="w-1.5 h-1.5 rounded-full bg-primary" />
              {content.eyebrowPrimary}
            </span>
            <h1
              className={`font-sans font-bold text-2xl tracking-tight text-on-surface ${
                isVi ? 'leading-[1.32]' : 'leading-[1.18]'
              }`}
            >
              {content.heroTitleLead}
              <span className="text-primary">{content.heroTitleAccent}</span>
            </h1>
            <p className="text-sm text-on-surface-variant leading-relaxed">
              {content.heroSubtitle}
            </p>
            <div className="flex flex-col gap-2.5 pt-1">
              <Link
                className="min-h-[44px] w-full inline-flex items-center justify-center gap-2 px-5 rounded-pill bg-primary text-on-primary text-sm font-semibold"
                href={content.setupWizardHref}
              >
                <span>{content.ctaPrimary}</span>
                <span className="material-symbols-outlined text-[18px]">arrow_forward</span>
              </Link>
              <Link
                className="min-h-[44px] w-full inline-flex items-center justify-center gap-2 px-5 rounded-pill bg-surface-container text-on-surface text-sm font-semibold"
                href="/dashboard"
              >
                <span className="material-symbols-outlined text-[18px]">arrow_back</span>
                <span>{content.backToDashboardLabel}</span>
              </Link>
            </div>
          </section>

          <M09MobLightSteps content={content} />

          <section id="interactive-workbench" className="scroll-mt-20 space-y-4">
            <div className="space-y-1.5">
              <p className="font-mono text-[11px] uppercase tracking-widest text-primary">
                {content.workbenchEyebrow}
              </p>
              <h2 className="font-sans font-bold text-xl text-on-surface">
                {content.workbenchHeading}
              </h2>
            </div>
            <div className="v3-core rounded-[24px] bg-surface-container-lowest p-4 border border-outline-variant/40 shadow-sm overflow-x-hidden">
              {interactiveGuideSlot}
            </div>
          </section>

          <div className="v3-core">{aeoSlot}</div>

          <footer className="pt-4 border-t border-outline-variant/30 text-xs text-on-surface-variant space-y-3">
            <div className="flex items-center gap-4">
              <Link className="min-h-[44px] flex items-center hover:text-on-surface" href="/privacy">
                {isVi ? 'Bảo mật' : 'Privacy'}
              </Link>
              <Link className="min-h-[44px] flex items-center hover:text-on-surface" href="/terms">
                {isVi ? 'Điều khoản' : 'Terms'}
              </Link>
            </div>
            <div className="font-mono text-[10px]">© 2026 Sophia AI Factory.</div>
          </footer>
        </div>
      </main>

      <nav
        aria-label="Mobile Bottom Navigation"
        className="fixed bottom-0 inset-x-0 z-50 pb-safe bg-surface/90 backdrop-blur-xl shadow-[0_-1px_12px_rgba(15,23,42,0.1)]"
        data-testid="m09-mob-bottom-nav"
      >
        <div className="flex justify-around items-center h-16 px-2">
          <a
            className="flex flex-col items-center justify-center min-w-[56px] min-h-[44px] text-primary"
            href="#byok-keys"
          >
            <span className="material-symbols-outlined text-[22px]">key</span>
            <span className="text-[10px] font-sans mt-0.5 tracking-tight">BYOK</span>
          </a>
          <a
            className="flex flex-col items-center justify-center min-w-[56px] min-h-[44px] text-on-surface-variant"
            href="#telegram"
          >
            <span className="material-symbols-outlined text-[22px]">send</span>
            <span className="text-[10px] font-sans mt-0.5 tracking-tight">Telegram</span>
          </a>
          <a
            className="flex flex-col items-center justify-center min-w-[56px] min-h-[44px] text-on-surface-variant"
            href="#interactive-workbench"
          >
            <span className="material-symbols-outlined text-[22px]">menu_book</span>
            <span className="text-[10px] font-sans mt-0.5 tracking-tight">
              {isVi ? 'Thực hành' : 'Guide'}
            </span>
          </a>
          <Link
            className="flex flex-col items-center justify-center min-w-[56px] min-h-[44px] text-on-surface-variant"
            href={content.setupWizardHref}
          >
            <span className="material-symbols-outlined text-[22px]">tune</span>
            <span className="text-[10px] font-sans mt-0.5 tracking-tight">
              {isVi ? 'Thiết lập' : 'Setup'}
            </span>
          </Link>
        </div>
      </nav>
    </div>
  );
}
