'use client';

import { Link } from '@/navigation';
import type { M12Content, M12GoldenViewProps, M12Locale } from './m12-contract';

interface M12MobLightHeaderProps {
  content: M12Content;
  isVi: boolean;
  onSwitchLocale: (next: M12Locale) => void;
  onToggleTheme: () => void;
}

function M12MobLightHeader({
  content,
  isVi,
  onSwitchLocale,
  onToggleTheme,
}: M12MobLightHeaderProps) {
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
            className="flex items-center bg-surface-container-low border border-outline-variant/25 rounded-full p-0.5"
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
            data-testid="m12-theme-toggle"
            onClick={onToggleTheme}
            type="button"
          >
            <span className="material-symbols-outlined text-[20px]">dark_mode</span>
          </button>
          <Link
            aria-label={content.loginLabel}
            className="w-11 h-11 flex items-center justify-center rounded-full bg-primary text-on-primary"
            href="/login"
          >
            <span className="material-symbols-outlined text-[20px]">login</span>
          </Link>
        </div>
      </div>
    </header>
  );
}

export function M12GoldenMobLight({
  content,
  onSwitchLocale,
  onToggleTheme,
}: M12GoldenViewProps) {
  const isVi = content.locale === 'vi';

  return (
    <div
      className="bg-surface font-sans flex flex-col min-h-screen text-on-surface antialiased"
      data-stitch-envelope="mkt-light"
      data-stitch-variant="M12_MOB_LIGHT"
    >
      <M12MobLightHeader
        content={content}
        isVi={isVi}
        onSwitchLocale={onSwitchLocale}
        onToggleTheme={onToggleTheme}
      />

      <main className="flex-1 pt-20 pb-28">
        <div className="px-4 space-y-6">
          <section className="rounded-[24px] bg-surface-container-lowest border border-outline-variant/25 p-5 shadow-sm space-y-3">
            <p className="font-mono text-[11px] uppercase tracking-wider text-primary">
              {content.heroEyebrow}
            </p>
            <h1
              className={`font-sans font-bold text-2xl tracking-tight text-on-surface ${
                isVi ? 'leading-[1.32]' : 'leading-tight'
              }`}
            >
              {content.heroTitle}
            </h1>
            <p className="text-sm text-on-surface-variant leading-relaxed">
              {content.heroSubtitle}
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="font-sans font-bold text-lg text-on-surface">
              {content.commitmentsHeading}
            </h2>
            <div className="space-y-3">
              {content.commitments.map((card) => (
                <div
                  key={card.id}
                  className="rounded-[20px] bg-surface-container-lowest p-4 border border-outline-variant/25 shadow-sm space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="w-9 h-9 rounded-xl bg-primary/10 text-primary inline-flex items-center justify-center">
                      <span className="material-symbols-outlined text-[18px]">{card.icon}</span>
                    </span>
                    <span className="font-mono text-[10px] uppercase tracking-wider px-2.5 py-1 rounded-pill bg-surface-container text-on-surface-variant">
                      {card.badge}
                    </span>
                  </div>
                  <h3 className="font-sans font-semibold text-sm text-on-surface">{card.title}</h3>
                  <p className="text-xs text-on-surface-variant leading-relaxed">{card.summary}</p>
                </div>
              ))}
            </div>
          </section>

          <article className="space-y-4">
            <h2 className="font-sans font-bold text-lg text-on-surface">
              {content.masterTermsHeading}
            </h2>
            {content.clauses.map((clause) => (
              <section
                key={clause.id}
                id={clause.id}
                aria-labelledby={`${clause.id}-mob-light-heading`}
                className="scroll-mt-20 rounded-[20px] bg-surface-container-lowest border border-outline-variant/25 p-5 shadow-sm space-y-3"
              >
                <h3
                  id={`${clause.id}-mob-light-heading`}
                  className="font-sans font-semibold text-base text-on-surface"
                >
                  {clause.title}
                </h3>
                {clause.paragraphs?.map((paragraph, idx) => (
                  <p key={idx} className="text-sm text-on-surface-variant leading-relaxed">
                    {paragraph}
                  </p>
                ))}
                {clause.bullets && (
                  <ul className="list-disc pl-5 space-y-2 text-sm text-on-surface-variant leading-relaxed">
                    {clause.bullets.map((bullet, idx) => (
                      <li key={idx}>{bullet}</li>
                    ))}
                  </ul>
                )}
              </section>
            ))}
          </article>

          <footer className="pt-4 border-t border-outline-variant/25 text-xs text-on-surface-variant space-y-3">
            <div className="flex items-center gap-4">
              <Link className="min-h-[44px] flex items-center hover:text-on-surface" href="/privacy">
                {isVi ? 'Bảo mật' : 'Privacy'}
              </Link>
              <Link className="min-h-[44px] flex items-center hover:text-on-surface" href="/pricing">
                {isVi ? 'Bảng giá' : 'Pricing'}
              </Link>
            </div>
            <div className="font-mono text-[10px]">© 2026 Sophia AI Factory · MekongMind</div>
          </footer>
        </div>
      </main>

      <nav
        aria-label="Mobile Bottom Navigation"
        className="fixed bottom-0 inset-x-0 z-50 pb-safe bg-surface/90 backdrop-blur-xl shadow-[0_-1px_12px_rgba(15,23,42,0.08)]"
        data-testid="m12-mob-bottom-nav"
      >
        <div className="flex justify-around items-center h-16 px-2">
          <a
            className="flex flex-col items-center justify-center min-w-[56px] min-h-[44px] text-primary"
            href="#terms-pilot-scope"
          >
            <span className="material-symbols-outlined text-[22px]">gavel</span>
            <span className="text-[10px] font-sans mt-0.5 tracking-tight">
              {isVi ? 'Điều khoản' : 'Terms'}
            </span>
          </a>
          <a
            className="flex flex-col items-center justify-center min-w-[56px] min-h-[44px] text-on-surface-variant"
            href="#terms-byok"
          >
            <span className="material-symbols-outlined text-[22px]">key</span>
            <span className="text-[10px] font-sans mt-0.5 tracking-tight">BYOK</span>
          </a>
          <a
            className="flex flex-col items-center justify-center min-w-[56px] min-h-[44px] text-on-surface-variant"
            href="#terms-refund"
          >
            <span className="material-symbols-outlined text-[22px]">currency_exchange</span>
            <span className="text-[10px] font-sans mt-0.5 tracking-tight">
              {isVi ? 'Hoàn tiền' : 'Refund'}
            </span>
          </a>
          <Link
            className="flex flex-col items-center justify-center min-w-[56px] min-h-[44px] text-on-surface-variant"
            href="/privacy"
          >
            <span className="material-symbols-outlined text-[22px]">policy</span>
            <span className="text-[10px] font-sans mt-0.5 tracking-tight">
              {isVi ? 'Bảo mật' : 'Privacy'}
            </span>
          </Link>
        </div>
      </nav>
    </div>
  );
}
