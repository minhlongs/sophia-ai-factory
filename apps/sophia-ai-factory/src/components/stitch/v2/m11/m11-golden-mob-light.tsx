'use client';

import Link from 'next/link';
import type { M11Content, M11GoldenViewProps, M11Locale } from './m11-contract';

interface M11MobLightHeaderProps {
  content: M11Content;
  isVi: boolean;
  onSwitchLocale: (next: M11Locale) => void;
  onToggleTheme: () => void;
}

function M11MobLightHeader({
  content,
  isVi,
  onSwitchLocale,
  onToggleTheme,
}: M11MobLightHeaderProps) {
  return (
    <header className="fixed top-0 inset-x-0 z-50 bg-surface/90 backdrop-blur-xl shadow-[0_1px_10px_rgba(15,23,42,0.08)] pt-safe">
      <div className="h-16 px-4 flex items-center justify-between gap-2">
        <Link className="flex items-center gap-2.5 min-w-0" href={`/${content.locale}`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            alt="Sophia AI Factory Logo"
            className="h-7 w-auto object-contain shrink-0"
            src="/stitch/m01/logo-light.png"
          />
          <div className="flex flex-col min-w-0">
            <span className="font-sans font-bold text-sm tracking-tight text-on-surface truncate">
              {content.brandTitle}
            </span>
            <span className="text-[10px] font-mono text-tertiary uppercase tracking-wider truncate">
              {content.headerBadge}
            </span>
          </div>
        </Link>

        <div className="flex items-center gap-1.5 shrink-0">
          <div
            aria-label="Language Selector"
            className="flex items-center bg-surface-container-low rounded-full p-0.5"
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
            data-testid="m11-theme-toggle"
            onClick={onToggleTheme}
            type="button"
          >
            <span className="material-symbols-outlined text-[20px]">dark_mode</span>
          </button>

          <Link
            aria-label={content.signInLabel}
            className="w-11 h-11 rounded-full bg-primary flex items-center justify-center shrink-0"
            href={content.signInHref}
          >
            <span className="material-symbols-outlined text-on-primary text-[18px]">person</span>
          </Link>
        </div>
      </div>
    </header>
  );
}

function M11MobLightBottomNav({ content }: { content: M11Content }) {
  return (
    <nav
      aria-label="Mobile Navigation"
      className="fixed bottom-0 inset-x-0 z-50 pb-safe bg-surface/95 backdrop-blur-xl shadow-[0_-4px_20px_rgba(15,23,42,0.08)]"
      data-testid="m11-mob-bottom-nav"
    >
      <div className="flex justify-around items-center h-16 px-2">
        {content.mobNavItems.map((item) => {
          const isHash = item.href.startsWith('#');
          const cls = item.active
            ? 'flex flex-col items-center justify-center gap-0.5 w-16 min-h-[44px] rounded-full text-primary bg-primary/10 font-semibold transition-all'
            : 'flex flex-col items-center justify-center gap-0.5 w-16 min-h-[44px] text-on-surface-variant hover:text-on-surface transition-all';
          if (isHash) {
            return (
              <a
                key={item.id}
                aria-current={item.active ? 'page' : undefined}
                className={cls}
                href={item.href}
              >
                <span className="material-symbols-outlined text-[20px]">{item.icon}</span>
                <span className="text-[11px] font-sans font-medium tracking-tight">
                  {item.label}
                </span>
              </a>
            );
          }
          return (
            <Link
              key={item.id}
              aria-current={item.active ? 'page' : undefined}
              className={cls}
              href={item.href}
            >
              <span className="material-symbols-outlined text-[20px]">{item.icon}</span>
              <span className="text-[11px] font-sans font-medium tracking-tight">
                {item.label}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

export function M11GoldenMobLight({
  content,
  openFaq,
  onToggleFaq,
  onSwitchLocale,
  onToggleTheme,
  dataRoomSlot,
}: M11GoldenViewProps) {
  const isVi = content.locale === 'vi';

  return (
    <div
      className="bg-surface font-sans flex flex-col min-h-screen text-on-surface antialiased selection:bg-primary/20"
      data-stitch-envelope="mkt-light"
      data-stitch-variant="M11_MOB_LIGHT"
    >
      <M11MobLightHeader
        content={content}
        isVi={isVi}
        onSwitchLocale={onSwitchLocale}
        onToggleTheme={onToggleTheme}
      />

      <main className="flex flex-col relative w-full pt-20 pb-28 bg-surface flex-1">
        <div className="flex flex-col w-full px-4 py-4 gap-8">
          <section className="flex flex-col gap-4">
            <div className="inline-flex items-center gap-1.5 self-start px-3 py-1 rounded-pill bg-surface-container-high text-tertiary font-mono text-[10px] uppercase tracking-wider">
              <span className="material-symbols-outlined text-[14px]">lock</span>
              <span>{content.heroEyebrow}</span>
            </div>
            <h1 className={`text-2xl sm:text-3xl font-sans font-bold tracking-tight text-on-surface ${isVi ? 'leading-[1.32]' : 'leading-[1.15]'}`}>
              {content.heroTitle}
            </h1>
            <p className="text-sm text-on-surface-variant leading-relaxed">
              {content.heroSubtitle}
            </p>
            <div className="flex flex-col gap-2.5 pt-1">
              <a
                className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-pill bg-primary text-on-primary font-semibold text-sm shadow-sm"
                href={content.heroPrimaryHref}
              >
                <span>{content.heroPrimaryCta}</span>
                <span className="material-symbols-outlined text-[18px]">arrow_downward</span>
              </a>
              <a
                className="w-full min-h-[44px] inline-flex items-center justify-center rounded-pill bg-surface-container-high text-on-surface font-medium text-sm"
                href={content.heroSecondaryHref}
              >
                {content.heroSecondaryCta}
              </a>
            </div>
          </section>

          <section className="flex flex-col gap-4" id="investor-data-room">
            <div>
              <span className="font-mono text-[10px] uppercase tracking-wider text-tertiary">
                {content.dataRoomEyebrow}
              </span>
              <h2 className="mt-1 text-xl font-sans font-bold tracking-tight text-on-surface">
                {content.dataRoomTitle}
              </h2>
              <p className="mt-1 text-xs text-on-surface-variant">{content.dataRoomSubtitle}</p>
            </div>
            <div className="rounded-[24px] bg-surface-container-low p-3 shadow-sm overflow-x-auto">
              {dataRoomSlot}
            </div>
          </section>

          <section className="flex flex-col gap-4" id="doctrine">
            <div>
              <span className="font-mono text-[10px] uppercase tracking-wider text-tertiary">
                {content.pillarsEyebrow}
              </span>
              <h2 className="mt-1 text-xl font-sans font-bold tracking-tight text-on-surface">
                {content.pillarsTitle}
              </h2>
            </div>
            <div className="flex flex-col gap-3">
              {content.pillars.map((pillar) => (
                <article
                  key={pillar.id}
                  className="rounded-[24px] bg-surface-container-low p-5 flex flex-col gap-3 shadow-sm"
                >
                  <div className="flex items-center justify-between">
                    <div className="w-10 h-10 rounded-xl bg-primary-container text-on-primary-container flex items-center justify-center">
                      <span className="material-symbols-outlined text-[20px]">{pillar.icon}</span>
                    </div>
                    <span className="font-mono text-[10px] uppercase tracking-wider px-2.5 py-1 rounded-pill bg-surface-container-high text-on-surface-variant">
                      {pillar.badge}
                    </span>
                  </div>
                  <h3 className="text-base font-sans font-bold text-on-surface">{pillar.title}</h3>
                  <p className="text-xs text-on-surface-variant leading-relaxed">
                    {pillar.description}
                  </p>
                </article>
              ))}
            </div>
          </section>

          <section className="flex flex-col gap-3" id="investor-faq">
            <span className="font-mono text-[10px] uppercase tracking-wider text-tertiary">
              {content.faqEyebrow}
            </span>
            <h2 className="text-xl font-sans font-bold tracking-tight text-on-surface">
              {content.faqTitle}
            </h2>
            <div className="flex flex-col gap-2.5">
              {content.faqs.map((faq, idx) => {
                const isOpen = openFaq === idx;
                return (
                  <div
                    key={faq.id}
                    className="rounded-[22px] bg-surface-container-low overflow-hidden shadow-sm"
                  >
                    <button
                      aria-expanded={isOpen}
                      className="w-full min-h-[52px] px-4 py-3.5 flex items-center justify-between gap-3 text-left font-sans font-semibold text-sm text-on-surface"
                      onClick={() => onToggleFaq(idx)}
                      type="button"
                    >
                      <span>{faq.question}</span>
                      <span className="material-symbols-outlined text-[18px] text-on-surface-variant shrink-0">
                        {isOpen ? 'expand_less' : 'expand_more'}
                      </span>
                    </button>
                    {isOpen ? (
                      <div className="px-4 pb-4 text-xs text-on-surface-variant leading-relaxed">
                        {faq.answer}
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </section>

          <section
            className="rounded-[24px] bg-surface-container p-5 flex flex-col gap-3 shadow-sm"
            id="investor-contact"
          >
            <span className="font-mono text-[10px] uppercase tracking-wider text-tertiary">
              {content.contactEyebrow}
            </span>
            <h2 className="text-lg font-sans font-bold text-on-surface">{content.contactTitle}</h2>
            <p className="text-xs text-on-surface-variant leading-relaxed">
              {content.contactSubtitle}
            </p>
            <div className="flex flex-col gap-2 pt-1">
              <Link
                className="w-full min-h-[44px] inline-flex items-center justify-center rounded-pill bg-primary text-on-primary font-semibold text-sm"
                href={content.contactPrimaryHref}
              >
                {content.contactPrimaryCta}
              </Link>
              <Link
                className="w-full min-h-[44px] inline-flex items-center justify-center rounded-pill bg-surface-container-high text-on-surface font-medium text-sm"
                href={content.contactSecondaryHref}
              >
                {content.contactSecondaryCta}
              </Link>
            </div>
          </section>

          <footer className="pt-4 pb-4 flex flex-col gap-3 border-t border-outline/30 text-xs text-on-surface-variant">
            <p className="leading-relaxed">{content.footerTagline}</p>
            <div className="font-mono text-[11px]">{content.footerCopyright}</div>
          </footer>
        </div>
      </main>

      <M11MobLightBottomNav content={content} />
    </div>
  );
}
