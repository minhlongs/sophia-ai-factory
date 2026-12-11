'use client';

import { Link } from '@/navigation';
import type { M10Content, M10GoldenViewProps, M10Locale } from './m10-contract';

interface M10MobLightHeaderProps {
  content: M10Content;
  isVi: boolean;
  onSwitchLocale: (next: M10Locale) => void;
  onToggleTheme: () => void;
}

function M10MobLightHeader({
  content,
  isVi,
  onSwitchLocale,
  onToggleTheme,
}: M10MobLightHeaderProps) {
  return (
    <header className="fixed top-0 inset-x-0 z-50 bg-surface/90 backdrop-blur-xl shadow-[0_1px_10px_rgba(0,0,0,0.06)] pt-safe">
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
            data-testid="m10-theme-toggle"
            onClick={onToggleTheme}
            type="button"
          >
            <span className="material-symbols-outlined text-[20px]">dark_mode</span>
          </button>
          <Link
            aria-label={content.studioLoginLabel}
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

function M10MobLightPolicySections({ content }: { content: M10Content }) {
  return (
    <>
      <section className="rounded-[24px] bg-surface-container-lowest p-5 border border-outline-variant/30 shadow-sm space-y-3">
        <span className="inline-flex px-2.5 py-0.5 rounded-full bg-primary/10 text-primary text-[11px] font-mono font-semibold">
          {content.section1Number}
        </span>
        <h2 className="text-lg font-sans font-bold text-on-surface">
          {content.section1Heading}
        </h2>
        <p className="text-sm leading-relaxed text-on-surface-variant font-sans">
          {content.section1Body}
        </p>
      </section>

      <section className="rounded-[24px] bg-surface-container-lowest p-5 border border-outline-variant/30 shadow-sm space-y-4">
        <span className="inline-flex px-2.5 py-0.5 rounded-full bg-primary/10 text-primary text-[11px] font-mono font-semibold">
          {content.section2Number}
        </span>
        <h2 className="text-lg font-sans font-bold text-on-surface">
          {content.section2Heading}
        </h2>
        <div className="space-y-3">
          {content.subProcessors.map((sp) => (
            <div
              key={sp.id}
              className="rounded-2xl bg-surface-container-low p-4 border border-outline-variant/25 space-y-2"
            >
              <div className="flex items-center gap-2.5">
                <span className="material-symbols-outlined text-primary text-[18px]">
                  {sp.icon}
                </span>
                <h3 className="text-sm font-sans font-bold text-on-surface">{sp.name}</h3>
              </div>
              <p className="text-xs leading-relaxed text-on-surface-variant font-sans">
                {sp.detail}
              </p>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-[24px] bg-surface-container-lowest p-5 border border-outline-variant/30 shadow-sm space-y-3">
        <span className="inline-flex px-2.5 py-0.5 rounded-full bg-tertiary/10 text-tertiary text-[11px] font-mono font-semibold">
          {content.section3Number}
        </span>
        <h2 className="text-lg font-sans font-bold text-on-surface">
          {content.section3Heading}
        </h2>
        <ul className="space-y-2.5">
          {content.safeguards.map((item) => (
            <li
              key={item.id}
              className="flex items-start gap-2.5 rounded-xl bg-surface-container-low p-3 text-xs text-on-surface-variant font-sans"
            >
              <span className="material-symbols-outlined text-tertiary text-[18px] shrink-0">
                {item.icon}
              </span>
              <span className="leading-relaxed">{item.text}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="rounded-[24px] bg-surface-container-lowest p-5 border border-outline-variant/30 shadow-sm space-y-3">
        <span className="inline-flex px-2.5 py-0.5 rounded-full bg-primary/10 text-primary text-[11px] font-mono font-semibold">
          {content.section4Number}
        </span>
        <h2 className="text-lg font-sans font-bold text-on-surface">
          {content.section4Heading}
        </h2>
        <p className="text-sm leading-relaxed text-on-surface-variant font-sans">
          {content.section4Body}
        </p>
      </section>
    </>
  );
}

export function M10GoldenMobLight({
  content,
  onSwitchLocale,
  onToggleTheme,
}: M10GoldenViewProps) {
  const isVi = content.locale === 'vi';

  return (
    <div
      className="bg-surface font-sans flex flex-col min-h-screen text-on-surface antialiased"
      data-stitch-envelope="mkt-light"
      data-stitch-variant="M10_MOB_LIGHT"
    >
      <M10MobLightHeader
        content={content}
        isVi={isVi}
        onSwitchLocale={onSwitchLocale}
        onToggleTheme={onToggleTheme}
      />

      <main className="flex-1 pt-20 pb-28 px-4">
        <article className="max-w-xl mx-auto space-y-6">
          <section className="rounded-[24px] bg-surface-container-lowest p-5 border border-outline-variant/30 shadow-sm space-y-4">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-pill bg-primary/10 text-primary font-mono text-[11px] font-semibold">
              <span className="w-1.5 h-1.5 rounded-full bg-primary" />
              <span>{content.policyVersion}</span>
            </div>

            <h1
              className={`font-sans font-bold text-2xl sm:text-3xl tracking-tight text-on-surface ${
                isVi ? 'leading-[1.32]' : 'leading-[1.15]'
              }`}
            >
              {content.heroTitle}
            </h1>

            <p className="text-sm text-on-surface-variant leading-relaxed font-sans">
              {content.heroSubtitle}
            </p>

            <div className="flex flex-col gap-2.5 pt-1">
              <Link
                className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-pill bg-primary text-on-primary text-sm font-sans font-semibold shadow-sm"
                href={content.backToSophiaHref}
              >
                <span className="material-symbols-outlined text-[18px]">arrow_back</span>
                <span>{content.backToSophiaLabel}</span>
              </Link>
              <Link
                className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-pill bg-surface-container-low text-on-surface text-sm font-sans font-medium border border-outline-variant/35"
                href={content.supportDeletionHref}
              >
                <span className="material-symbols-outlined text-[18px] text-tertiary">
                  delete_forever
                </span>
                <span>{content.supportDeletionLabel}</span>
              </Link>
            </div>
          </section>

          <section className="grid grid-cols-2 gap-3">
            {content.telemetryItems.map((item) => (
              <div
                key={item.id}
                className="rounded-2xl bg-surface-container-lowest p-3.5 border border-outline-variant/30 shadow-xs"
              >
                <div className="text-[10px] font-mono uppercase tracking-wider text-on-surface-variant">
                  {item.label}
                </div>
                <div className="text-xs font-sans font-semibold text-on-surface mt-1">
                  {item.value}
                </div>
              </div>
            ))}
          </section>

          <M10MobLightPolicySections content={content} />
        </article>
      </main>

      <nav
        aria-label="Mobile Navigation"
        className="fixed bottom-0 inset-x-0 z-50 bg-surface/95 backdrop-blur-xl border-t border-outline-variant/30 pb-safe"
        data-testid="m10-mob-bottom-nav"
      >
        <div className="h-16 px-2 grid grid-cols-4 items-center">
          <Link
            className="flex flex-col items-center justify-center gap-0.5 text-on-surface-variant hover:text-on-surface min-h-[44px]"
            href="/"
          >
            <span className="material-symbols-outlined text-[20px]">home</span>
            <span className="text-[10px] font-sans font-medium">
              {isVi ? 'Trang chủ' : 'Home'}
            </span>
          </Link>
          <Link
            className="flex flex-col items-center justify-center gap-0.5 text-on-surface-variant hover:text-on-surface min-h-[44px]"
            href="/guide"
          >
            <span className="material-symbols-outlined text-[20px]">menu_book</span>
            <span className="text-[10px] font-sans font-medium">
              {isVi ? 'Tài liệu' : 'Docs'}
            </span>
          </Link>
          <Link
            aria-current="page"
            className="flex flex-col items-center justify-center gap-0.5 text-primary min-h-[44px]"
            href="/privacy"
          >
            <span className="material-symbols-outlined text-[20px]">verified_user</span>
            <span className="text-[10px] font-sans font-semibold">
              {isVi ? 'Bảo mật' : 'Privacy'}
            </span>
          </Link>
          <Link
            className="flex flex-col items-center justify-center gap-0.5 text-on-surface-variant hover:text-on-surface min-h-[44px]"
            href={content.backToSophiaHref}
          >
            <span className="material-symbols-outlined text-[20px]">space_dashboard</span>
            <span className="text-[10px] font-sans font-medium">Sophia</span>
          </Link>
        </div>
      </nav>
    </div>
  );
}
