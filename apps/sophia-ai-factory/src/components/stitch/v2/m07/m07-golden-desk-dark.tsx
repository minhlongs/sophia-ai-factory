'use client';

import { Link } from '@/navigation';
import { formatBlogDate, type M07Content, type M07GoldenViewProps, type M07Locale } from './m07-contract';

function M07DeskDarkHeader({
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
    <header className="fixed top-0 w-full z-50 bg-surface/80 backdrop-blur-xl shadow-[0_1px_8px_rgba(0,0,0,0.35)]">
      <div className="h-20 max-w-7xl mx-auto px-6 lg:px-12 flex items-center justify-between gap-6">
        <Link className="flex items-center gap-3 shrink-0" href="/">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            alt="Sophia AI Factory Logo"
            className="h-8 w-auto object-contain"
            src="/stitch/m01/logo-dark.png"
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
          className="hidden lg:flex items-center gap-1 bg-surface-container/60 p-1.5 rounded-pill"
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
            className="inline-flex items-center bg-surface-container-low p-1 rounded-pill text-xs font-mono font-medium"
            role="group"
          >
            <button
              aria-pressed={isVi}
              className={
                isVi
                  ? 'min-w-[44px] min-h-[44px] px-2.5 rounded-pill bg-surface-container-high text-on-surface'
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
                  ? 'min-w-[44px] min-h-[44px] px-2.5 rounded-pill bg-surface-container-high text-on-surface'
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
            data-testid="m07-theme-toggle"
            onClick={onToggleTheme}
            type="button"
          >
            <span className="material-symbols-outlined text-[20px]">light_mode</span>
          </button>
          <Link
            className="hidden sm:inline-flex items-center justify-center gap-2 min-h-[44px] px-5 rounded-pill bg-primary hover:bg-primary-container text-on-primary text-sm font-semibold transition-all shadow-sm"
            href={content.studioLoginHref}
          >
            <span>{content.studioLoginLabel}</span>
          </Link>
        </div>
      </div>
    </header>
  );
}

function M07DeskDarkTopicsSection({ content }: { content: M07Content }) {
  return (
    <section className="max-w-7xl mx-auto px-6 lg:px-12 pb-14">
      <div className="mb-6">
        <p className="font-sans text-xs font-semibold tracking-wider text-tertiary uppercase mb-1.5">
          {content.topicsEyebrow}
        </p>
        <h2 className="font-sans font-bold text-2xl text-on-surface">
          {content.topicsHeading}
        </h2>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {content.topics.map((topic) => (
          <Link
            key={topic.id}
            className="group flex flex-col justify-between rounded-2xl bg-surface-container-low hover:bg-surface-container border border-outline-variant/15 hover:border-primary/35 p-5 transition-all"
            href={topic.href}
          >
            <div>
              <div className="flex items-center justify-between mb-4">
                <span className="w-10 h-10 rounded-xl bg-surface-container-high flex items-center justify-center text-primary">
                  <span className="material-symbols-outlined text-[20px]">
                    {topic.icon}
                  </span>
                </span>
                <span className="font-mono text-[10px] font-semibold tracking-wider text-on-surface-variant uppercase">
                  {topic.tag}
                </span>
              </div>
              <h3 className="font-sans font-semibold text-base text-on-surface group-hover:text-primary transition-colors mb-2">
                {topic.title}
              </h3>
              <p className="font-sans text-sm text-on-surface-variant leading-relaxed">
                {topic.description}
              </p>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}

function M07DeskDarkRssBand({ content }: { content: M07Content }) {
  return (
    <section className="max-w-7xl mx-auto px-6 lg:px-12 pb-20">
      <div className="rounded-[28px] bg-surface-container-high border border-outline-variant/20 p-8 lg:p-10 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
        <div className="max-w-2xl">
          <p className="font-sans text-xs font-semibold tracking-wider text-tertiary uppercase mb-2">
            {content.rssBandEyebrow}
          </p>
          <h2 className="font-sans font-bold text-2xl text-on-surface mb-2">
            {content.rssBandHeading}
          </h2>
          <p className="font-sans text-sm text-on-surface-variant leading-relaxed">
            {content.rssBandBody}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <a
            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-6 rounded-pill bg-primary hover:bg-primary-container text-on-primary text-sm font-semibold transition-all"
            href={content.rssHref}
          >
            <span className="material-symbols-outlined text-[18px]">rss_feed</span>
            <span>{content.rssBandPrimary}</span>
          </a>
          <Link
            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 rounded-pill bg-surface-container hover:bg-surface-container-low text-on-surface text-sm font-medium border border-outline-variant/20 transition-colors"
            href="/guide"
          >
            <span>{content.rssBandSecondary}</span>
          </Link>
        </div>
      </div>
    </section>
  );
}

function M07DeskDarkFooter({ content, isVi }: { content: M07Content; isVi: boolean }) {
  return (
    <footer className="border-t border-outline-variant/15 bg-surface-container-low">
      <div className="max-w-7xl mx-auto px-6 lg:px-12 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-on-surface-variant">
        <span className="font-sans font-medium text-on-surface">
          Sophia AI Factory · Blog
        </span>
        <div className="flex flex-wrap items-center gap-5 font-sans">
          <Link className="hover:text-on-surface transition-colors" href="/">
            {isVi ? 'Trang chủ' : 'Home'}
          </Link>
          <Link className="hover:text-on-surface transition-colors" href="/guide">
            {isVi ? 'Tài liệu' : 'Docs'}
          </Link>
          <Link className="hover:text-on-surface transition-colors" href="/benchmarks">
            {isVi ? 'Hiệu suất' : 'Benchmarks'}
          </Link>
          <a className="hover:text-on-surface transition-colors" href={content.rssHref}>
            RSS
          </a>
        </div>
      </div>
    </footer>
  );
}

export function M07GoldenDeskDark({
  content,
  posts,
  onSwitchLocale,
  onToggleTheme,
}: M07GoldenViewProps) {
  const isVi = content.locale === 'vi';
  const [featuredPost, ...remainingPosts] = posts;

  return (
    <div
      className="bg-surface font-sans text-on-surface antialiased min-h-screen flex flex-col selection:bg-primary/30 selection:text-on-surface"
      data-stitch-envelope="mkt-dark"
      data-stitch-variant="M07_DESK_DARK"
    >
      <M07DeskDarkHeader
        content={content}
        isVi={isVi}
        onSwitchLocale={onSwitchLocale}
        onToggleTheme={onToggleTheme}
      />

      <main className="w-full pt-20 bg-surface flex-1" id="main-content">
        <div className="relative w-full overflow-hidden">
          <div className="pointer-events-none absolute -top-32 left-1/2 -translate-x-1/2 w-[900px] h-[340px] bg-gradient-to-b from-primary/15 via-primary/5 to-transparent blur-3xl -z-10" />
          <div className="pointer-events-none absolute top-24 right-12 w-80 h-80 bg-tertiary/10 rounded-full blur-[100px] -z-10" />

          {/* HERO */}
          <section className="max-w-7xl mx-auto px-6 lg:px-12 pt-14 pb-12 w-full">
            <div className="max-w-3xl">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-pill bg-surface-container-high/80 border border-outline-variant/20 mb-6">
                <span className="w-2 h-2 rounded-full bg-primary" />
                <span className="font-sans text-xs font-semibold tracking-wider text-primary uppercase">
                  {content.eyebrowPrimary}
                </span>
                <span className="text-on-surface-variant/40">·</span>
                <span className="font-mono text-[11px] text-on-surface-variant uppercase">
                  {content.eyebrowSecondary}
                </span>
              </div>

              <h1
                className={`font-sans font-bold text-4xl lg:text-5xl tracking-tight text-on-surface mb-5 ${
                  isVi ? 'leading-[1.32]' : 'leading-[1.12]'
                }`}
              >
                {content.heroTitleLead}
                <span className="bg-gradient-to-r from-primary via-indigo-300 to-tertiary bg-clip-text text-transparent">
                  {content.heroTitleAccent}
                </span>
              </h1>

              <p className="text-base lg:text-lg font-sans text-on-surface-variant leading-relaxed mb-8 max-w-2xl">
                {content.heroSubtitle}
              </p>

              <div className="flex flex-wrap items-center gap-3">
                <a
                  className="inline-flex items-center justify-center gap-2 min-h-[44px] px-6 rounded-pill bg-primary hover:bg-primary-container text-on-primary text-sm font-semibold transition-all shadow-sm"
                  href="#articles"
                >
                  <span>{content.ctaPrimary}</span>
                  <span className="material-symbols-outlined text-[18px]">arrow_downward</span>
                </a>
                <a
                  className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 rounded-pill bg-surface-container-high hover:bg-surface-container-highest text-on-surface text-sm font-medium border border-outline-variant/20 transition-colors"
                  href={content.rssHref}
                >
                  <span className="material-symbols-outlined text-[18px] text-tertiary">
                    rss_feed
                  </span>
                  <span>{content.ctaSecondary}</span>
                </a>
              </div>
            </div>
          </section>

          {/* FEATURED DISPATCH */}
          {featuredPost && (
            <section className="max-w-7xl mx-auto px-6 lg:px-12 pb-12" id="featured">
              <Link
                className="group block rounded-[28px] bg-surface-container border border-outline-variant/20 hover:border-primary/40 p-8 lg:p-10 transition-all shadow-sm"
                href={featuredPost.href}
              >
                <div className="flex flex-wrap items-center gap-3 mb-4">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-pill bg-primary/15 text-primary font-sans text-xs font-semibold uppercase tracking-wider">
                    <span className="material-symbols-outlined text-[14px]">auto_awesome</span>
                    {content.featuredEyebrow}
                  </span>
                  <time
                    className="font-mono text-xs text-on-surface-variant tabular-nums"
                    dateTime={featuredPost.date}
                  >
                    {formatBlogDate(featuredPost.date, content.locale)}
                  </time>
                  <span aria-hidden="true" className="text-on-surface-variant/40">
                    ·
                  </span>
                  <span className="font-mono text-xs text-on-surface-variant">
                    {featuredPost.readTime}
                  </span>
                </div>

                <h2 className="font-sans font-bold text-2xl lg:text-3xl text-on-surface group-hover:text-primary transition-colors mb-3 leading-snug">
                  {featuredPost.title}
                </h2>
                <p className="font-sans text-base text-on-surface-variant leading-relaxed max-w-3xl mb-6">
                  {featuredPost.excerpt}
                </p>

                <span className="inline-flex items-center gap-2 font-sans text-sm font-semibold text-primary">
                  <span>{content.featuredReadCta}</span>
                  <span className="material-symbols-outlined text-[18px] transition-transform group-hover:translate-x-1">
                    arrow_forward
                  </span>
                </span>
              </Link>
            </section>
          )}

          {/* 4 CORE KNOWLEDGE TRACKS */}
          <M07DeskDarkTopicsSection content={content} />

          {/* ALL ARTICLES GRID */}
          <section className="max-w-7xl mx-auto px-6 lg:px-12 pb-16" id="articles">
            <div className="mb-8">
              <p className="font-sans text-xs font-semibold tracking-wider text-primary uppercase mb-1.5">
                {content.articlesEyebrow}
              </p>
              <h2 className="font-sans font-bold text-2xl lg:text-3xl text-on-surface mb-2">
                {content.articlesHeading}
              </h2>
              <p className="font-sans text-sm text-on-surface-variant">
                {content.articlesSubheading}
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {remainingPosts.map((post) => (
                <Link
                  key={post.slug}
                  className="group flex flex-col justify-between rounded-2xl bg-surface-container border border-outline-variant/20 hover:border-primary/40 hover:bg-surface-container-high/70 p-6 transition-all"
                  href={post.href}
                >
                  <div>
                    <div className="flex items-center gap-2 font-mono text-xs text-on-surface-variant mb-3 tabular-nums">
                      <time dateTime={post.date}>
                        {formatBlogDate(post.date, content.locale)}
                      </time>
                      <span aria-hidden="true">·</span>
                      <span>{post.readTime}</span>
                    </div>
                    <h3 className="font-sans font-semibold text-lg text-on-surface group-hover:text-primary transition-colors mb-2.5 leading-snug">
                      {post.title}
                    </h3>
                    <p className="font-sans text-sm text-on-surface-variant leading-relaxed mb-5">
                      {post.excerpt}
                    </p>
                  </div>

                  <div className="inline-flex items-center gap-1.5 font-sans text-xs font-semibold text-primary">
                    <span>{content.readArticleLabel}</span>
                    <span className="material-symbols-outlined text-[16px] transition-transform group-hover:translate-x-1">
                      arrow_forward
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          </section>

          {/* RSS & DOCS CTA */}
          <M07DeskDarkRssBand content={content} />
        </div>
      </main>

      <M07DeskDarkFooter content={content} isVi={isVi} />
    </div>
  );
}
