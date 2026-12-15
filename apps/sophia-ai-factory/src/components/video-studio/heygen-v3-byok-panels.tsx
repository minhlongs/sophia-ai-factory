'use client';

/**
 * Status, preview, and error panels for HeyGen v3 BYOK Quick Video Studio.
 *
 * @module components/video-studio/heygen-v3-byok-panels
 */

import Link from 'next/link';
import {
  buildVideoStreamUrl,
  type StudioCopy,
  type StudioLocale,
  type StudioPhase,
} from './heygen-v3-byok-helpers';

interface StudioStatusPanelsProps {
  phase: StudioPhase;
  locale: StudioLocale;
  copy: StudioCopy;
  heygenJobId: string | null;
  renderStatus: string | null;
  videoId: string | null;
  errorMessage: string | null;
  needsByokSetup: boolean;
  onReset: () => void;
}

export function HeygenStudioStatusPanels({
  phase,
  locale,
  copy,
  heygenJobId,
  renderStatus,
  videoId,
  errorMessage,
  needsByokSetup,
  onReset,
}: StudioStatusPanelsProps) {
  const setupHref = `/${locale}/setup-wizard`;

  if (phase === 'rendering' && heygenJobId) {
    return (
      <section
        aria-live="polite"
        className="rounded-2xl border border-indigo-500/30 bg-indigo-500/10 p-5 space-y-2"
      >
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-on-surface">{copy.renderingTitle}</h2>
          <span className="inline-flex items-center rounded-full bg-indigo-500/20 px-3 py-1 text-xs font-mono uppercase tracking-wide text-indigo-300 tabular-nums">
            {renderStatus ?? 'processing'}
          </span>
        </div>
        <p className="text-sm text-outline">{copy.renderingDesc}</p>
        <p className="text-xs font-mono text-outline/80 tabular-nums">
          {copy.jobIdLabel}: {heygenJobId}
        </p>
      </section>
    );
  }

  if (phase === 'completed' && videoId) {
    const streamUrl = buildVideoStreamUrl(videoId);
    return (
      <section
        aria-live="polite"
        className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-5 space-y-4"
      >
        <div>
          <h2 className="text-base font-semibold text-on-surface">{copy.successTitle}</h2>
          <p className="text-sm text-outline mt-1">{copy.successDesc}</p>
        </div>

        <video
          controls
          src={streamUrl}
          className="w-full max-h-[420px] rounded-xl bg-black border border-border dark:border-white/10"
        />

        <div className="flex flex-wrap items-center gap-3">
          <a
            href={streamUrl}
            download={`sophia-video-${videoId}.mp4`}
            className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[#4338CA] dark:bg-[#6366F1] px-5 py-2.5 text-sm font-semibold text-white hover:opacity-95 transition-opacity"
          >
            {copy.downloadMp4}
          </a>
          <button
            type="button"
            onClick={onReset}
            className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-border dark:border-white/15 bg-transparent px-4 py-2.5 text-sm font-medium text-on-surface hover:bg-white/5 transition-colors"
          >
            {copy.createAnother}
          </button>
        </div>
      </section>
    );
  }

  if (phase === 'error' && errorMessage) {
    return (
      <div
        role="alert"
        className="rounded-2xl border border-red-500/40 bg-red-500/10 p-4 space-y-3 text-sm text-red-700 dark:text-red-200"
      >
        <p className="font-medium">
          {copy.errorPrefix} {errorMessage}
        </p>
        {needsByokSetup && (
          <Link
            href={setupHref}
            className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-red-500/40 bg-red-500/15 px-4 py-2 text-sm font-semibold text-red-800 dark:text-red-100 hover:bg-red-500/25 transition-colors"
          >
            {copy.setupWizardCta}
          </Link>
        )}
      </div>
    );
  }

  return null;
}
