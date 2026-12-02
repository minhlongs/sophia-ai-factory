'use client';

import { Link } from '@/navigation';
import {
  formatA01DateValue,
  type A01Content,
  type A01RecentSignup,
  type A01Telemetry,
} from './a01-contract';

export function A01SignupsList({
  content,
  recentSignups,
  signupsLoadFailed,
  compact = false,
}: {
  content: A01Content;
  recentSignups: readonly A01RecentSignup[];
  signupsLoadFailed: boolean;
  compact?: boolean;
}) {
  if (signupsLoadFailed) {
    return (
      <div
        role="alert"
        className="rounded-xl border border-error/35 bg-error-container text-on-error-container p-3"
      >
        <p className="font-headline text-xs font-semibold text-on-error-container">
          {content.signupsErrorTitle}
        </p>
        <p className="mt-1 font-body text-xs text-on-error-container">
          {content.signupsErrorDesc}
        </p>
      </div>
    );
  }

  if (recentSignups.length === 0) {
    return (
      <div className="rounded-xl border border-outline-variant/20 bg-surface-container-low p-3.5 text-center">
        <p className="font-headline text-xs font-semibold text-on-surface">
          {content.signupsEmptyTitle}
        </p>
        <p className="mt-1 font-body text-xs text-on-surface-variant">
          {content.signupsEmptyDesc}
        </p>
      </div>
    );
  }

  const visibleSignups = compact ? recentSignups.slice(0, 4) : recentSignups;

  return (
    <ul className="divide-y divide-outline-variant/15">
      {visibleSignups.map((signup) => (
        <li key={signup.userId} className="flex items-center justify-between gap-2 py-2 first:pt-0 last:pb-0">
          <div className="min-w-0">
            <p className="truncate font-body text-xs font-medium text-on-surface">
              {signup.displayLabel}
            </p>
            <p className="font-body text-[11px] text-on-surface-variant tabular-nums">
              {formatA01DateValue(signup.createdAtRaw, content.locale)}
            </p>
          </div>
          <span className="shrink-0 rounded-full border border-outline-variant/25 bg-surface-container-low px-2 py-0.5 font-mono text-[10px] font-medium text-on-surface-variant">
            {signup.tier}
          </span>
        </li>
      ))}
    </ul>
  );
}

export function resolveA01HealthQuiescence(content: A01Content, telemetry: A01Telemetry) {
  if (!telemetry.quiescenceKnown) {
    return {
      badge: content.quiescenceUnknownBadge,
      desc: content.quiescenceUnknownDesc,
      isError: true,
    };
  }
  if (telemetry.quiescenceActive) {
    return {
      badge: content.quiescenceActiveBadge,
      desc: content.quiescenceActiveDesc,
      isError: true,
    };
  }
  return {
    badge: content.quiescenceOpenBadge,
    desc: content.quiescenceOpenDesc,
    isError: false,
  };
}

export function A01HealthSignupsBand({
  content,
  telemetry,
  recentSignups,
  signupsLoadFailed,
  cardClassName = 'rounded-2xl bg-surface-container p-6 border border-outline-variant/20',
}: {
  content: A01Content;
  telemetry: A01Telemetry;
  recentSignups: readonly A01RecentSignup[];
  signupsLoadFailed: boolean;
  cardClassName?: string;
}) {
  const qMeta = resolveA01HealthQuiescence(content, telemetry);

  return (
    <section
      aria-label={content.overviewSectionTitle}
      className="grid grid-cols-1 md:grid-cols-3 gap-6"
    >
      {/* Card 1: D1 Connectivity & Build SHA */}
      <div
        role={telemetry.dataLoadFailed ? 'alert' : undefined}
        className={`${cardClassName} flex flex-col justify-between gap-4 ${
          telemetry.dataLoadFailed ? 'border-error/40' : ''
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-headline text-sm font-semibold text-on-surface">
            {content.d1Heading}
          </h3>
          <span
            className={`shrink-0 rounded-full px-2.5 py-0.5 font-mono text-[11px] font-semibold ${
              telemetry.dataLoadFailed
                ? 'bg-error-container text-on-error-container'
                : 'bg-primary-container text-on-primary-container'
            }`}
          >
            {telemetry.dataLoadFailed ? content.d1FailedBadge : content.d1ConnectedBadge}
          </span>
        </div>
        <p className="font-body text-xs leading-relaxed text-on-surface-variant">
          {telemetry.dataLoadFailed ? content.d1FailedDesc : content.d1ConnectedDesc}
        </p>
        <div className="flex items-center justify-between border-t border-outline-variant/15 pt-3 font-mono text-[11px] text-on-surface-variant">
          <span>{content.deployShaLabel}</span>
          <span className="font-semibold text-on-surface">
            {telemetry.deploySha ?? content.deployShaUnavailable}
          </span>
        </div>
      </div>

      {/* Card 2: Publishing Quiescence & Monitoring */}
      <div
        role={!telemetry.quiescenceKnown ? 'alert' : undefined}
        className={`${cardClassName} flex flex-col justify-between gap-4 ${
          qMeta.isError ? 'border-error/40' : ''
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-headline text-sm font-semibold text-on-surface">
            {content.metricQuiescenceLabel}
          </h3>
          <span
            className={`shrink-0 rounded-full px-2.5 py-0.5 font-mono text-[11px] font-semibold ${
              qMeta.isError
                ? 'bg-error-container text-on-error-container'
                : 'bg-primary-container text-on-primary-container'
            }`}
          >
            {qMeta.badge}
          </span>
        </div>
        <p className="font-body text-xs leading-relaxed text-on-surface-variant">
          {qMeta.desc}
        </p>
        <Link
          href="/dashboard/admin/monitoring"
          className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-outline-variant/25 bg-surface-container-high px-4 font-headline text-xs font-semibold text-on-surface hover:bg-surface-bright transition-colors"
        >
          {content.quiescenceBannerActionLabel}
        </Link>
      </div>

      {/* Card 3: Recent User Signups */}
      <div className={`${cardClassName} flex flex-col justify-between gap-4`}>
        <div>
          <h3 className="font-headline text-sm font-semibold text-on-surface">
            {content.signupsHeading}
          </h3>
          <p className="mt-0.5 font-body text-xs text-on-surface-variant">
            {content.signupsSubtitle}
          </p>
        </div>
        <A01SignupsList
          content={content}
          recentSignups={recentSignups}
          signupsLoadFailed={signupsLoadFailed}
          compact
        />
      </div>
    </section>
  );
}
