'use client';

import { Link } from '@/navigation';
import type { M12Content, M12GoldenViewProps, M12Locale } from './m12-contract';

interface M12DeskLightHeaderProps {
  content: M12Content;
  isVi: boolean;
  onSwitchLocale: (next: M12Locale) => void;
  onToggleTheme: () => void;
}

function M12DeskLightHeader({
  content,
  isVi,
  onSwitchLocale,
  onToggleTheme,
}: M12DeskLightHeaderProps) {
  return (
    <header className="fixed top-0 w-full z-50 bg-surface/85 backdrop-blur-xl shadow-[0_1px_8px_rgba(15,23,42,0.08)]">
      <div className="h-20 max-w-7xl mx-auto px-6 lg:px-12 flex items-center justify-between gap-6">
        <Link className="flex items-center gap-3 shrink-0" href="/">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            alt="Sophia AI Factory Logo"
            className="h-8 w-auto object-contain"
            src="/stitch/m01/logo-light.png"
          />
          <div className="flex flex-col">
            <span className="font-sans font-bold text-sm tracking-tight text-on-surface uppercase">
              {content.brandTitle}
            </span>
            <span className="font-mono text-[10px] text-on-surface-variant tracking-wider uppercase leading-none">
              {content.brandSubtitle}
            </span>
          </div>
        </Link>

        <nav
          aria-label="Primary"
          className="hidden lg:flex items-center gap-1 bg-surface-container/70 p-1.5 rounded-pill"
        >
          {content.navLinks.map((item) => (
            <Link
              key={item.id}
              aria-current={item.active ? 'page' : undefined}
              className={
                item.active
                  ? 'min-h-[44px] inline-flex items-center px-4 py-2 rounded-pill text-sm font-semibold text-on-surface bg-surface-container-high transition-all'
                  : 'min-h-[44px] inline-flex items-center px-4 py-2 rounded-pill text-sm font-medium text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high transition-all'
              }
              href={item.href}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          <div
            aria-label="Language Selector"
            className="inline-flex items-center bg-surface-container-low p-1 rounded-pill text-xs font-mono font-medium border border-outline-variant/25"
            role="group"
          >
            <button
              aria-pressed={isVi}
              className={
                isVi
                  ? 'min-w-[44px] min-h-[44px] px-2.5 rounded-pill bg-surface-container-high text-on-surface font-semibold'
                  : 'min-w-[44px] min-h-[44px] px-2.5 rounded-pill text-on-surface-variant hover:text-on-surface transition-colors'
              }
              onClick={() => onSwitchLocale('vi')}
              type="button"
            >
              VI
            </button>
            <span className="text-on-surface-variant/40">|</span>
            <button
              aria-pressed={!isVi}
              className={
                !isVi
                  ? 'min-w-[44px] min-h-[44px] px-2.5 rounded-pill bg-surface-container-high text-on-surface font-semibold'
                  : 'min-w-[44px] min-h-[44px] px-2.5 rounded-pill text-on-surface-variant hover:text-on-surface transition-colors'
              }
              onClick={() => onSwitchLocale('en')}
              type="button"
            >
              EN
            </button>
          </div>
          <button
            aria-label={isVi ? 'Đổi giao diện Sáng/Tối' : 'Toggle theme'}
            className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-full bg-surface-container text-on-surface-variant hover:text-on-surface transition-colors"
            data-testid="m12-theme-toggle"
            onClick={onToggleTheme}
            type="button"
          >
            <span className="material-symbols-outlined text-[20px]">dark_mode</span>
          </button>
          <Link
            className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-pill bg-primary text-on-primary text-sm font-semibold hover:bg-primary/90 transition-all"
            href="/login"
          >
            <span>{content.loginLabel}</span>
          </Link>
        </div>
      </div>
    </header>
  );
}

export function M12GoldenDeskLight({
  content,
  onSwitchLocale,
  onToggleTheme,
}: M12GoldenViewProps) {
  const isVi = content.locale === 'vi';

  return (
    <div
      className="bg-surface font-sans text-on-surface antialiased min-h-screen flex flex-col selection:bg-primary/20 selection:text-on-surface"
      data-stitch-envelope="mkt-light"
      data-stitch-variant="M12_DESK_LIGHT"
    >
      <M12DeskLightHeader
        content={content}
        isVi={isVi}
        onSwitchLocale={onSwitchLocale}
        onToggleTheme={onToggleTheme}
      />

      <main className="flex-1 pt-28 pb-20">
        <div className="max-w-7xl mx-auto px-6 lg:px-12 space-y-12">
          <section className="rounded-[28px] bg-surface-container-lowest border border-outline-variant/25 p-8 lg:p-12 shadow-sm space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="font-mono text-xs uppercase tracking-wider text-primary">
                {content.heroEyebrow}
              </p>
              <span className="inline-flex items-center gap-1.5 rounded-pill bg-surface-container px-3.5 py-1.5 font-mono text-xs text-tertiary">
                <span className="material-symbols-outlined text-[16px]">verified_user</span>
                {content.versionBadge}
              </span>
            </div>
            <h1
              className={`font-sans font-bold text-3xl lg:text-4xl tracking-tight text-on-surface ${
                isVi ? 'leading-[1.32]' : 'leading-tight'
              }`}
            >
              {content.heroTitle}
            </h1>
            <p className="text-base text-on-surface-variant leading-relaxed max-w-3xl">
              {content.heroSubtitle}
            </p>
          </section>

          <section aria-labelledby="m12-light-commitments-heading" className="space-y-5">
            <h2
              id="m12-light-commitments-heading"
              className="font-sans font-bold text-xl text-on-surface"
            >
              {content.commitmentsHeading}
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {content.commitments.map((card) => (
                <div
                  key={card.id}
                  className="rounded-[24px] bg-surface-container-lowest p-6 border border-outline-variant/25 shadow-sm space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="w-10 h-10 rounded-2xl bg-primary/10 text-primary inline-flex items-center justify-center">
                      <span className="material-symbols-outlined text-[20px]">{card.icon}</span>
                    </span>
                    <span className="font-mono text-[11px] uppercase tracking-wider px-2.5 py-1 rounded-pill bg-surface-container text-on-surface-variant">
                      {card.badge}
                    </span>
                  </div>
                  <h3 className="font-sans font-semibold text-base text-on-surface">
                    {card.title}
                  </h3>
                  <p className="text-sm text-on-surface-variant leading-relaxed">{card.summary}</p>
                </div>
              ))}
            </div>
          </section>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <aside className="lg:col-span-4 lg:sticky lg:top-28 rounded-[24px] bg-surface-container-lowest border border-outline-variant/25 p-6 shadow-sm space-y-4">
              <p className="font-mono text-xs uppercase tracking-wider text-on-surface-variant">
                {content.tocHeading}
              </p>
              <nav aria-label={content.tocHeading} className="space-y-1.5">
                {content.clauses.map((clause) => (
                  <a
                    key={clause.id}
                    className="min-h-[44px] flex items-center gap-3 px-3.5 py-2 rounded-2xl text-sm text-on-surface-variant hover:text-on-surface hover:bg-surface-container transition-colors"
                    href={`#${clause.id}`}
                  >
                    <span className="font-mono text-xs text-primary shrink-0">
                      {clause.sectionCode}
                    </span>
                    <span className="truncate">{clause.title}</span>
                  </a>
                ))}
              </nav>
            </aside>

            <article className="lg:col-span-8 space-y-6">
              <h2 className="font-sans font-bold text-2xl text-on-surface">
                {content.masterTermsHeading}
              </h2>
              {content.clauses.map((clause) => (
                <section
                  key={clause.id}
                  id={clause.id}
                  aria-labelledby={`${clause.id}-heading`}
                  className="scroll-mt-28 rounded-[24px] bg-surface-container-lowest border border-outline-variant/25 p-6 lg:p-8 shadow-sm space-y-4"
                >
                  <h3
                    id={`${clause.id}-heading`}
                    className="font-sans font-semibold text-xl text-on-surface"
                  >
                    {clause.title}
                  </h3>
                  {clause.paragraphs?.map((paragraph, idx) => (
                    <p
                      key={idx}
                      className="text-sm text-on-surface-variant leading-relaxed"
                    >
                      {paragraph}
                    </p>
                  ))}
                  {clause.bullets && (
                    <ul className="list-disc pl-6 space-y-2.5 text-sm text-on-surface-variant leading-relaxed">
                      {clause.bullets.map((bullet, idx) => (
                        <li key={idx}>{bullet}</li>
                      ))}
                    </ul>
                  )}
                </section>
              ))}

              <section className="rounded-[24px] bg-surface-container-low border border-primary/25 p-6 lg:p-8 space-y-4">
                <h2 className="font-sans font-bold text-lg text-on-surface">
                  {content.governanceCtaTitle}
                </h2>
                <p className="text-sm text-on-surface-variant leading-relaxed">
                  {content.governanceCtaBody}
                </p>
                <div className="flex flex-wrap items-center gap-3">
                  <Link
                    className="min-h-[44px] inline-flex items-center px-5 py-2.5 rounded-pill bg-primary text-on-primary text-sm font-semibold hover:bg-primary/90 transition-colors"
                    href="/privacy"
                  >
                    {content.privacyLinkLabel}
                  </Link>
                  <Link
                    className="min-h-[44px] inline-flex items-center px-5 py-2.5 rounded-pill bg-surface-container text-on-surface text-sm font-medium hover:bg-surface-container-high transition-colors"
                    href="/pricing"
                  >
                    {content.pricingLinkLabel}
                  </Link>
                </div>
              </section>
            </article>
          </div>
        </div>
      </main>

      <footer className="border-t border-outline-variant/25 py-8">
        <div className="max-w-7xl mx-auto px-6 lg:px-12 flex flex-wrap items-center justify-between gap-4 text-xs text-on-surface-variant">
          <span className="font-mono">© 2026 Sophia AI Factory · MekongMind</span>
          <div className="flex items-center gap-6">
            <Link className="min-h-[44px] inline-flex items-center hover:text-on-surface" href="/privacy">
              {isVi ? 'Chính sách bảo mật' : 'Privacy Policy'}
            </Link>
            <Link className="min-h-[44px] inline-flex items-center hover:text-on-surface" href="/terms">
              {isVi ? 'Điều khoản sử dụng' : 'Terms of Service'}
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
