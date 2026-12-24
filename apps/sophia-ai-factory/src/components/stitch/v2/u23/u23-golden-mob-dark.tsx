'use client';

import { useState } from 'react';
import { CalendarClock } from 'lucide-react';
import { Link } from '@/navigation';
import type { U23FilterCategory, U23MobileJobCard } from './u23-contract';
import type { U23GoldenVariantProps } from './u23-golden-desk-dark';

const MOBILE_DARK_STRIPE: Record<U23MobileJobCard['category'], string> = {
  queued: 'bg-secondary',
  'in-progress': 'bg-tertiary',
  failed: 'bg-error',
  published: 'bg-primary',
};

const MOBILE_DARK_TEXT: Record<U23MobileJobCard['category'], string> = {
  queued: 'text-secondary',
  'in-progress': 'text-tertiary',
  failed: 'text-error',
  published: 'text-secondary',
};

function U23MobDarkHeader({ content }: { content: U23GoldenVariantProps['content'] }) {
  return (
    <header className="fixed top-0 inset-x-0 z-50 bg-surface/80 backdrop-blur-xl shadow-[0_1px_8px_rgba(0,0,0,0.04)] border-b border-outline-variant/15">
      <div className="h-16 px-6 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Link href="/dashboard" className="text-lg font-bold text-primary tracking-tight">
            {content.brandShortName}
          </Link>
          <div className="flex items-center gap-1 bg-surface-container px-2 py-1 rounded-full font-mono text-[11px] text-tertiary tabular-nums">
            <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
              bolt
            </span>
            <span>{content.totalCount}</span>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <span className="flex items-center gap-1 text-on-surface-variant bg-surface-container px-2.5 py-1 rounded-lg font-mono text-xs uppercase">
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              language
            </span>
            <span>{content.locale}</span>
          </span>
          <Link
            href="/dashboard/settings"
            aria-label={content.accountLabel}
            className="w-8 h-8 rounded-full bg-primary flex items-center justify-center"
          >
            <span className="material-symbols-outlined text-on-primary text-[18px]" aria-hidden="true">
              person
            </span>
          </Link>
        </div>
      </div>
    </header>
  );
}

function U23MobDarkBottomNav({ content }: { content: U23GoldenVariantProps['content'] }) {
  return (
    <nav
      aria-label="Mobile workspace navigation"
      className="fixed bottom-0 inset-x-0 z-50 bg-surface/90 backdrop-blur-xl shadow-[0_-1px_8px_rgba(0,0,0,0.04)] border-t border-outline-variant/15 pb-safe"
    >
      <div className="flex justify-around items-center h-20 px-4 overflow-x-auto gap-1">
        {content.mobDarkNav.map((item) => (
          <Link
            key={item.id}
            href={item.href}
            aria-current={item.active ? 'page' : undefined}
            className={
              item.active
                ? 'flex flex-col items-center justify-center gap-1 w-12 h-14 rounded-xl bg-primary-container/20 text-primary font-bold transition-all shrink-0'
                : 'flex flex-col items-center justify-center gap-1 w-12 h-14 rounded-xl text-on-surface-variant hover:text-on-surface transition-all shrink-0'
            }
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              {item.icon}
            </span>
            <span className="text-[10px] truncate max-w-[46px]">{item.label}</span>
          </Link>
        ))}
      </div>
    </nav>
  );
}

export function U23GoldenMobDark({
  content,
  queueSlot,
  embeddedInShell = false,
}: U23GoldenVariantProps) {
  const [activeFilter, setActiveFilter] = useState<U23FilterCategory>('all');
  const BodyTag = embeddedInShell ? 'div' : 'main';

  const filteredJobs =
    activeFilter === 'all'
      ? content.recentJobs
      : content.recentJobs.filter((job) => job.category === activeFilter);

  return (
    <div
      className={
        embeddedInShell
          ? 'bg-surface font-sans flex flex-col text-on-surface antialiased w-full'
          : 'bg-surface font-sans flex flex-col min-h-screen text-on-surface antialiased w-full'
      }
      data-stitch-variant="U23_MOB_DARK"
    >
      {/* Fixed 64px Mobile Dark Header (USER_U23_MOB_DARK.html) */}
      {!embeddedInShell && <U23MobDarkHeader content={content} />}

      <BodyTag
        className={
          embeddedInShell
            ? 'flex flex-col relative w-full bg-surface flex-1'
            : 'flex flex-col relative w-full px-4 pt-20 pb-28 bg-surface flex-1'
        }
      >
        <div className="mx-auto flex w-full max-w-xl flex-col gap-5">
        {/* Mobile Dark Header */}
        <header className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-3">
            <h1 className="font-headline text-xl font-semibold tracking-tight text-on-surface">
              {content.title}
            </h1>
            <Link
              href="/dashboard/publish/schedule"
              className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-full bg-surface-container-high px-3.5 py-2 text-xs font-medium text-secondary hover:bg-surface-container-highest transition-colors"
            >
              <CalendarClock className="h-4 w-4" aria-hidden="true" />
              <span>{content.scheduleLinkLabel}</span>
            </Link>
          </div>

          {/* Horizontal Telemetry Pills */}
          <div className="flex flex-wrap items-center gap-2 py-1">
            <div className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-surface-container-low px-3 py-1.5 text-xs text-on-surface-variant tabular-nums">
              <span className="h-2 w-2 rounded-full bg-tertiary" aria-hidden="true" />
              <span>
                {content.queuedCount + content.inProgressCount} {content.filterChips[1]?.label}
              </span>
            </div>
            <div className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-surface-container-low px-3 py-1.5 text-xs text-error tabular-nums">
              <span className="h-2 w-2 rounded-full bg-error" aria-hidden="true" />
              <span>
                {content.failedCount} {content.filterChips[3]?.label}
              </span>
            </div>
            <div className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-surface-container-low px-3 py-1.5 text-xs text-on-surface-variant tabular-nums">
              <span className="material-symbols-outlined text-[14px] text-secondary" aria-hidden="true">
                bolt
              </span>
              <span>{content.successRateLabel}</span>
            </div>
          </div>
        </header>

        {/* Filter Chips */}
        <div
          role="tablist"
          aria-label={content.mobileSummaryTitle}
          className="flex flex-wrap items-center gap-2 py-1"
        >
          {content.filterChips.map((chip) => {
            const selected = activeFilter === chip.id;
            return (
              <button
                key={chip.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setActiveFilter(chip.id)}
                className={`min-h-[44px] shrink-0 rounded-full px-4 py-2 text-xs font-medium transition-colors tabular-nums ${
                  selected
                    ? 'bg-primary-container text-on-primary-container shadow-sm'
                    : 'bg-surface-container text-on-surface-variant hover:text-on-surface'
                }`}
              >
                {chip.label} ({chip.count})
              </button>
            );
          })}
        </div>

        {/* Left-Stripe Accent Job Preview Cards */}
        <section aria-label={content.mobileSummaryTitle} className="flex flex-col gap-3">
          {filteredJobs.length === 0 ? (
            <div className="rounded-xl border border-outline-variant/20 bg-surface-container-low p-4 text-center text-xs text-on-surface-variant">
              {content.mobileEmptyMessage}
            </div>
          ) : (
            filteredJobs.map((job) => (
              <article
                key={job.id}
                className="relative flex flex-col gap-2 overflow-hidden rounded-xl bg-surface-container-low p-4 pl-5 shadow-sm"
              >
                <div
                  className={`absolute top-0 left-0 h-full w-1 ${MOBILE_DARK_STRIPE[job.category]}`}
                  aria-hidden="true"
                />
                <div className="flex items-start justify-between gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-surface-container text-on-surface">
                    <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                      {job.channelIcon}
                    </span>
                  </div>
                  <div className="flex min-w-0 flex-1 flex-col">
                    <div className="flex items-center justify-between gap-2">
                      <span className={`text-xs font-semibold ${MOBILE_DARK_TEXT[job.category]}`}>
                        {job.channelLabel} · {job.statusLabel}
                      </span>
                      <span className="font-mono text-[11px] text-on-surface-variant tabular-nums">
                        {job.timeLabel}
                      </span>
                    </div>
                    <h2 className="truncate font-headline text-sm font-semibold text-on-surface">
                      {job.title}
                    </h2>
                    <p className="truncate font-mono text-xs text-on-surface-variant">
                      {job.target}
                    </p>
                  </div>
                </div>
                {job.errorMessage && (
                  <p
                    role="alert"
                    className="rounded-lg bg-surface-container-lowest px-3 py-2 text-xs text-error"
                  >
                    {job.errorMessage}
                  </p>
                )}
              </article>
            ))
          )}
        </section>

        {/* Full Interactive Queue Controls Slot */}
        <section
          id="live-publish-queue"
          className="overflow-hidden rounded-2xl border border-outline-variant/20 bg-surface-container-lowest p-3"
        >
          <h2 className="mb-3 px-1 font-headline text-sm font-semibold text-on-surface">
            {content.queueSectionTitle}
          </h2>
          {queueSlot}
        </section>
        </div>
      </BodyTag>

      {/* Fixed 80px Bottom Tab Bar (USER_U23_MOB_DARK.html — 8 items) */}
      {!embeddedInShell && <U23MobDarkBottomNav content={content} />}
    </div>
  );
}
