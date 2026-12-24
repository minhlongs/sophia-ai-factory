'use client';

import { useState } from 'react';
import { CalendarClock } from 'lucide-react';
import { Link } from '@/navigation';
import type { U23FilterCategory, U23MobileJobCard } from './u23-contract';
import type { U23GoldenVariantProps } from './u23-golden-desk-dark';

const MOBILE_LIGHT_ICON_TONE: Record<U23MobileJobCard['category'], string> = {
  queued: 'bg-tertiary-container text-on-tertiary-container',
  'in-progress': 'bg-secondary-container text-on-secondary-container',
  failed: 'bg-error-container text-on-error-container',
  published: 'bg-surface-container-high text-on-surface',
};

const MOBILE_LIGHT_BADGE_TONE: Record<U23MobileJobCard['category'], string> = {
  queued: 'bg-surface-container text-on-surface-variant',
  'in-progress': 'bg-primary-container text-on-primary-container',
  failed: 'bg-error-container text-on-error-container',
  published: 'bg-secondary-container text-on-secondary-container',
};

function U23MobLightHeader({ content }: { content: U23GoldenVariantProps['content'] }) {
  return (
    <header className="fixed top-0 inset-x-0 z-50 bg-surface/80 backdrop-blur-xl border-b border-outline-variant/15">
      <div className="h-16 px-6 flex items-center justify-between">
        <Link href="/dashboard" className="flex items-center gap-2">
          <div className="w-9 h-9 rounded-xl bg-primary flex items-center justify-center">
            <span className="material-symbols-outlined text-on-primary text-[20px]" aria-hidden="true">
              smart_toy
            </span>
          </div>
          <span className="text-lg font-medium text-on-surface">{content.brandName}</span>
        </Link>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-surface-container-high font-mono text-xs text-on-surface-variant tabular-nums">
            <span className="material-symbols-outlined text-[14px] text-primary" aria-hidden="true">
              bolt
            </span>
            <span>{content.totalCount}</span>
          </div>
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

export function U23GoldenMobLight({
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
      className={embeddedInShell ? 'bg-surface font-sans flex flex-col text-on-surface antialiased w-full' : 'bg-surface font-sans flex flex-col min-h-screen text-on-surface antialiased w-full'}
      data-stitch-variant="U23_MOB_LIGHT"
    >
      {/* Fixed 64px Mobile Light Header (USER_U23_MOB_LIGHT.html) */}
      {!embeddedInShell && <U23MobLightHeader content={content} />}

      <BodyTag
        className={
          embeddedInShell
            ? 'flex flex-col relative w-full bg-surface flex-grow'
            : 'flex flex-col relative w-full px-4 pt-20 pb-28 bg-surface flex-grow'
        }
      >
        <div className="mx-auto flex w-full max-w-xl flex-col gap-5">
        {/* Mobile Light Header */}
        <header className="flex items-start justify-between gap-3">
          <div className="flex flex-col gap-0.5 min-w-0">
            <h1 className="font-headline text-xl font-bold tracking-tight text-on-surface">
              {content.title}
            </h1>
            <p className="text-xs text-on-surface-variant">
              {content.channelCapacityLabel} · {content.syncedTimeLabel}
            </p>
          </div>
          <Link
            href="/dashboard/publish/schedule"
            className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl bg-surface-container-high px-3.5 py-2 text-xs font-medium text-on-surface hover:bg-surface-container-highest transition-colors"
          >
            <CalendarClock className="h-4 w-4 text-primary" aria-hidden="true" />
            <span>{content.scheduleLinkLabel}</span>
          </Link>
        </header>

        {/* Filter Chips */}
        <div
          role="tablist"
          aria-label={content.mobileSummaryTitle}
          className="flex items-center gap-2 overflow-x-auto pb-1"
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
                className={`min-h-[44px] shrink-0 rounded-full px-3.5 py-2 text-xs font-medium whitespace-nowrap transition-colors tabular-nums ${
                  selected
                    ? 'bg-primary text-on-primary shadow-sm'
                    : 'bg-surface-container text-on-surface-variant hover:text-on-surface'
                }`}
              >
                {chip.label} ({chip.count})
              </button>
            );
          })}
        </div>

        {/* Elevated Light Job Summary Cards */}
        <section aria-label={content.mobileSummaryTitle} className="flex flex-col gap-3">
          {filteredJobs.length === 0 ? (
            <div className="rounded-xl border border-outline-variant/20 bg-surface-container-lowest p-4 text-center text-xs text-on-surface-variant shadow-sm">
              {content.mobileEmptyMessage}
            </div>
          ) : (
            filteredJobs.map((job) => (
              <article
                key={job.id}
                className="flex flex-col gap-3 rounded-xl border border-outline-variant/15 bg-surface-container-lowest p-4 shadow-sm"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${MOBILE_LIGHT_ICON_TONE[job.category]}`}
                    >
                      <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                        {job.channelIcon}
                      </span>
                    </div>
                    <div className="min-w-0">
                      <span className="block text-[11px] font-medium text-on-surface-variant">
                        {job.channelLabel}
                      </span>
                      <h2 className="truncate font-headline text-sm font-semibold text-on-surface">
                        {job.title}
                      </h2>
                    </div>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-medium ${MOBILE_LIGHT_BADGE_TONE[job.category]}`}
                  >
                    {job.statusLabel}
                  </span>
                </div>

                {job.errorMessage && (
                  <p
                    role="alert"
                    className="rounded-xl bg-error-container/40 px-3 py-2 text-xs text-error"
                  >
                    {job.errorMessage}
                  </p>
                )}

                <div className="flex items-center justify-between border-t border-surface-container pt-2.5 text-xs text-on-surface-variant">
                  <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
                    <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                      schedule
                    </span>
                    {job.timeLabel}
                  </span>
                  <span className="truncate font-mono text-[11px]">{job.target}</span>
                </div>
              </article>
            ))
          )}
        </section>

        {/* Full Interactive Queue Controls Slot */}
        <section
          id="live-publish-queue"
          className="overflow-hidden rounded-2xl border border-outline-variant/20 bg-surface-container-lowest p-3 shadow-sm"
        >
          <h2 className="mb-3 px-1 font-headline text-sm font-semibold text-on-surface">
            {content.queueSectionTitle}
          </h2>
          {queueSlot}
        </section>
        </div>
      </BodyTag>

      {/* Fixed 80px Bottom Tab Bar (USER_U23_MOB_LIGHT.html — 6 items) */}
      {!embeddedInShell && (
        <nav
          aria-label="Mobile workspace navigation"
          className="fixed bottom-0 inset-x-0 z-50 bg-surface/90 backdrop-blur-xl border-t border-outline-variant/15 pb-safe"
        >
          <div className="flex justify-around items-center h-20 px-4">
            {content.mobLightNav.map((item) => (
              <Link
                key={item.id}
                href={item.href}
                aria-current={item.active ? 'page' : undefined}
                className={
                  item.active
                    ? 'flex flex-col items-center justify-center gap-1 w-14 h-14 rounded-xl bg-primary-container text-on-primary-container font-medium transition-all'
                    : 'flex flex-col items-center justify-center gap-1 w-14 h-14 rounded-xl text-on-surface-variant hover:text-on-surface transition-all'
                }
              >
                <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                  {item.icon}
                </span>
                <span className="font-mono text-[11px] truncate max-w-[54px]">{item.label}</span>
              </Link>
            ))}
          </div>
        </nav>
      )}
    </div>
  );
}
