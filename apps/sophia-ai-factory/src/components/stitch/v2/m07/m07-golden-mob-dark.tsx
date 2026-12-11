'use client';

import { Link } from '@/navigation';
import { formatBlogDate, type M07Content, type M07GoldenViewProps, type M07Locale } from './m07-contract';

function M07MobDarkHeader({
  content,
  isVi,
  onSwitchLocale,
  onToggleTheme,
}: {
  content: M07Content;
  isVi: boolean;
  onSwitchLocale: (next: M07Locale) => void;
  onToggleTheme: () => void;
}) {
  return (
    <header className="fixed top-0 inset-x-0 z-50 bg-surface/85 backdrop-blur-xl shadow-[0_1px_8px_rgba(0,0,0,0.5)] pt-safe">
      <div className="h-16 px-4 flex items-center justify-between gap-2">
        <Link className="flex items-center gap-2.5 min-w-0" href="/">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            alt="Sophia AI Factory Logo"
            className="h-7 w-auto object-contain shrink-0"
            src="/stitch/m01/logo-dark.png"
          />
          <div className="flex flex-col min-w-0">
            <span className="font-sans font-bold text-sm tracking-tight text-on-surface truncate">
              Sophia
            </span>
            <span className="text-[10px] font-mono text-tertiary uppercase tracking-wider truncate">
              Blog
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
            data-testid="m07-theme-toggle"
            onClick={onToggleTheme}
            type="button"
          >
            <span className="material-symbols-outlined text-[20px]">light_mode</span>
          </button>
          <Link
            aria-label={content.studioLoginLabel}
            className="w-11 h-11 rounded-full bg-primary flex items-center justify-center shrink-0"
            href={content.studioLoginHref}
          >
            <span className="material-symbols-outlined text-on-primary text-[18px]">
              person
            </span>
          </Link>
        </div>
      </div>
    </header>
  );
}

function M07MobDarkBottomNav({ content, isVi }: { content: M07Content; isVi: boolean }) {
  return (
    <nav
      aria-label="Mobile Bottom Navigation"
      className="fixed bottom-0 inset-x-0 z-50 bg-surface-container-low/95 backdrop-blur-xl border-t border-outline-variant/20 pb-safe"
      data-testid="m07-mob-bottom-nav"
    >
      <div className="flex justify-around items-center h-16 px-2">
        <a
          className="flex flex-col items-center justify-center min-w-[56px] min-h-[44px] text-primary"
          href="#featured"
        >
          <span className="material-symbols-outlined text-[22px]">auto_awesome</span>
          <span className="text-[10px] font-sans mt-0.5 tracking-tight">
            {isVi ? 'Nổi bật' : 'Featured'}
          </span>
        </a>
        <a
          className="flex flex-col items-center justify-center min-w-[56px] min-h-[44px] text-on-surface-variant"
          href="#articles"
        >
          <span className="material-symbols-outlined text-[22px]">article</span>
          <span className="text-[10px] font-sans mt-0.5 tracking-tight">
            {isVi ? 'Bài viết' : 'Articles'}
          </span>
        </a>
        <Link
          className="flex flex-col items-center justify-center min-w-[56px] min-h-[44px] text-on-surface-variant"
          href="/guide"
        >
          <span className="material-symbols-outlined text-[22px]">menu_book</span>
          <span className="text-[10px] font-sans mt-0.5 tracking-tight">
            {isVi ? 'Tài liệu' : 'Docs'}
          </span>
        </Link>
        <Link
          className="flex flex-col items-center justify-center min-w-[56px] min-h-[44px] text-on-surface-variant"
          href={content.studioLoginHref}
        >
          <span className="material-symbols-outlined text-[22px]">login</span>
          <span className="text-[10px] font-sans mt-0.5 tracking-tight">Studio</span>
        </Link>
      </div>
    </nav>
  );
}

export function M07GoldenMobDark({
  content,
  posts,
  onSwitchLocale,
  onToggleTheme,
}: M07GoldenViewProps) {
  const isVi = content.locale === 'vi';
  const [featuredPost, ...remainingPosts] = posts;

  return (
    <div
      className="bg-surface font-sans flex flex-col min-h-screen text-on-surface antialiased"
      data-stitch-envelope="mkt-dark"
      data-stitch-variant="M07_MOB_DARK"
    >
      <M07MobDarkHeader
        content={content}
        isVi={isVi}
        onSwitchLocale={onSwitchLocale}
        onToggleTheme={onToggleTheme}
      />

      <main className="flex flex-col relative w-full pt-16 pb-28 bg-surface min-h-screen" id="main-content">
        <div className="relative w-full overflow-hidden px-4 pt-5 pb-6 space-y-7">
          <div className="pointer-events-none absolute -top-16 left-1/2 -translate-x-1/2 w-80 h-80 bg-primary/20 rounded-full blur-[100px] -z-10" />

          {/* HERO */}
          <section className="flex flex-col items-start gap-3.5">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-surface-container-high/90 text-[11px] font-sans">
              <span className="w-2 h-2 rounded-full bg-primary" />
              <span className="text-primary font-semibold tracking-wider text-[10px] uppercase">
                {content.eyebrowPrimary}
              </span>
            </div>

            <h1
              className={`font-sans font-bold text-3xl tracking-tight text-on-surface ${
                isVi ? 'leading-[1.32]' : 'leading-[1.18]'
              }`}
            >
              {content.heroTitleLead}
              <span className="bg-gradient-to-r from-primary via-indigo-300 to-tertiary bg-clip-text text-transparent">
                {content.heroTitleAccent}
              </span>
            </h1>

            <p className="text-sm font-sans text-on-surface-variant leading-relaxed">
              {content.heroSubtitle}
            </p>

            <div className="flex flex-wrap items-center gap-2.5 pt-1 w-full">
              <a
                className="flex-1 min-w-[140px] inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-pill bg-primary text-on-primary text-sm font-semibold"
                href="#articles"
              >
                <span>{content.ctaPrimary}</span>
              </a>
              <a
                className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 rounded-pill bg-surface-container-high text-on-surface text-sm font-medium border border-outline-variant/20"
                href={content.rssHref}
              >
                <span className="material-symbols-outlined text-[18px] text-tertiary">
                  rss_feed
                </span>
                <span>RSS</span>
              </a>
            </div>
          </section>

          {/* FEATURED */}
          {featuredPost && (
            <section id="featured">
              <Link
                className="block rounded-[24px] bg-surface-container border border-outline-variant/20 p-5 space-y-3"
                href={featuredPost.href}
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-pill bg-primary/15 text-primary font-sans text-[10px] font-semibold uppercase tracking-wider">
                    {content.featuredEyebrow}
                  </span>
                  <time
                    className="font-mono text-[11px] text-on-surface-variant tabular-nums"
                    dateTime={featuredPost.date}
                  >
                    {formatBlogDate(featuredPost.date, content.locale)}
                  </time>
                </div>
                <h2 className="font-sans font-bold text-xl text-on-surface leading-snug">
                  {featuredPost.title}
                </h2>
                <p className="font-sans text-sm text-on-surface-variant leading-relaxed">
                  {featuredPost.excerpt}
                </p>
                <span className="inline-flex items-center gap-1.5 font-sans text-xs font-semibold text-primary">
                  <span>{content.featuredReadCta}</span>
                  <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
                </span>
              </Link>
            </section>
          )}

          {/* TOPICS */}
          <section className="space-y-3">
            <h2 className="font-sans font-bold text-lg text-on-surface">
              {content.topicsHeading}
            </h2>
            <div className="grid grid-cols-2 gap-3">
              {content.topics.map((topic) => (
                <Link
                  key={topic.id}
                  className="rounded-2xl bg-surface-container-low border border-outline-variant/15 p-3.5 flex flex-col gap-2"
                  href={topic.href}
                >
                  <span className="w-8 h-8 rounded-lg bg-surface-container-high flex items-center justify-center text-primary">
                    <span className="material-symbols-outlined text-[18px]">{topic.icon}</span>
                  </span>
                  <span className="font-sans font-semibold text-xs text-on-surface leading-snug">
                    {topic.title}
                  </span>
                </Link>
              ))}
            </div>
          </section>

          {/* ARTICLES LIST */}
          <section className="space-y-3.5" id="articles">
            <div>
              <p className="font-sans text-[11px] font-semibold tracking-wider text-primary uppercase">
                {content.articlesEyebrow}
              </p>
              <h2 className="font-sans font-bold text-xl text-on-surface">
                {content.articlesHeading}
              </h2>
            </div>

            <div className="space-y-3">
              {remainingPosts.map((post) => (
                <Link
                  key={post.slug}
                  className="block rounded-2xl bg-surface-container border border-outline-variant/20 p-4 space-y-2"
                  href={post.href}
                >
                  <div className="flex items-center gap-2 font-mono text-[11px] text-on-surface-variant tabular-nums">
                    <time dateTime={post.date}>
                      {formatBlogDate(post.date, content.locale)}
                    </time>
                    <span aria-hidden="true">·</span>
                    <span>{post.readTime}</span>
                  </div>
                  <h3 className="font-sans font-semibold text-base text-on-surface leading-snug">
                    {post.title}
                  </h3>
                  <p className="font-sans text-xs text-on-surface-variant leading-relaxed">
                    {post.excerpt}
                  </p>
                </Link>
              ))}
            </div>
          </section>
        </div>
      </main>

      <M07MobDarkBottomNav content={content} isVi={isVi} />
    </div>
  );
}
