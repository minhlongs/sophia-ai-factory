'use client';

/**
 * HeyGen v3 BYOK Quick Video Studio — primary Video Studio experience for all authenticated tiers.
 *
 * Wired directly to live-verified endpoints:
 * - GET  /api/heygen/avatars
 * - POST /api/missions/auto-video (with x-csrf-token header)
 * - GET  /api/heygen/status/{heygenJobId} (5s polling with cleanup)
 * - GET  /api/videos/{videoId}/url (HTML5 <video> preview + MP4 download)
 *
 * @module components/video-studio/heygen-v3-byok-studio
 */

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import {
  getStudioCopy,
  resolveSubmissionOutcome,
  submitAutoVideoMission,
  type StudioLocale,
  type StudioPhase,
  type VideoPlatform,
} from './heygen-v3-byok-helpers';
import { useHeygenAvatars, useHeygenStatusPolling } from './heygen-v3-byok-hooks';
import { HeygenStudioFormFields } from './heygen-v3-byok-form-fields';
import { HeygenStudioStatusPanels } from './heygen-v3-byok-panels';
import { WorkspaceVideoHistoryPanel } from '@/components/video/workspace-video-history-panel';

export interface HeygenV3ByokStudioProps {
  locale: StudioLocale;
  userTier?: string;
}

export function HeygenV3ByokStudio({ locale, userTier }: HeygenV3ByokStudioProps) {
  const copy = getStudioCopy(locale);
  const { avatars, loading: loadingAvatars, unavailable: avatarsUnavailable } = useHeygenAvatars();

  const [topic, setTopic] = useState('');
  const [niche, setNiche] = useState('');
  const [platform, setPlatform] = useState<VideoPlatform>('youtube_shorts');
  const [language, setLanguage] = useState<StudioLocale>(locale);
  const [avatarId, setAvatarId] = useState('');

  const [phase, setPhase] = useState<StudioPhase>('idle');
  const [videoId, setVideoId] = useState<string | null>(null);
  const [heygenJobId, setHeygenJobId] = useState<string | null>(null);
  const [renderStatus, setRenderStatus] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [needsByokSetup, setNeedsByokSetup] = useState(false);

  useHeygenStatusPolling({
    phase,
    heygenJobId,
    fallbackError: copy.errorRenderFailed,
    onStatusUpdate: setRenderStatus,
    onCompleted: () => setPhase('completed'),
    onFailed: (msg) => {
      setErrorMessage(msg);
      setNeedsByokSetup(false);
      setPhase('error');
    },
  });

  const isBusy = phase === 'submitting' || phase === 'rendering';

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!topic.trim()) {
      setErrorMessage(copy.errorEmptyTopic);
      setNeedsByokSetup(false);
      setPhase('error');
      return;
    }

    setErrorMessage(null);
    setNeedsByokSetup(false);
    setPhase('submitting');

    try {
      const result = await submitAutoVideoMission({ topic, niche, platform, language, avatarId });
      const outcome = resolveSubmissionOutcome(result, copy);
      setVideoId(outcome.videoId);
      setHeygenJobId(outcome.heygenJobId);
      setRenderStatus(outcome.phase === 'rendering' ? 'processing' : null);
      setErrorMessage(outcome.errorMessage);
      setNeedsByokSetup(outcome.needsByok);
      setPhase(outcome.phase);
    } catch {
      setErrorMessage(copy.errorGeneric);
      setNeedsByokSetup(false);
      setPhase('error');
    }
  };

  const handleReset = () => {
    setPhase('idle');
    setVideoId(null);
    setHeygenJobId(null);
    setRenderStatus(null);
    setErrorMessage(null);
    setNeedsByokSetup(false);
  };

  const ctaLabel =
    phase === 'submitting'
      ? copy.submitSubmitting
      : phase === 'rendering'
        ? copy.submitRendering
        : copy.submitIdle;

  return (
    <div className="min-h-screen bg-background text-foreground px-4 py-6 md:px-8 md:py-10">
      <div className="mx-auto max-w-3xl space-y-6">
        <header className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
          <div className="space-y-1.5">
            <span className="inline-flex items-center rounded-full bg-indigo-500/15 px-3 py-1 text-xs font-medium text-indigo-700 dark:text-indigo-300">
              {copy.badge}
            </span>
            <h1 className="text-2xl font-semibold tracking-tight leading-snug">{copy.title}</h1>
            <p className="text-sm text-muted-foreground leading-relaxed">
              {copy.subtitle}
            </p>
          </div>
          {userTier && (
            <span className="inline-flex shrink-0 items-center rounded-full border border-border bg-card px-3 py-1 text-xs font-mono uppercase tracking-wider text-muted-foreground">
              {userTier}
            </span>
          )}
        </header>

        {!loadingAvatars && avatarsUnavailable && (
          <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-sm text-amber-900 dark:text-amber-200">{copy.noAvatarsHint}</p>
            <Link
              href={`/${locale}/setup-wizard`}
              className="inline-flex shrink-0 min-h-[44px] items-center justify-center rounded-xl border border-amber-500/40 px-4 py-2 text-sm font-semibold text-amber-900 dark:text-amber-100 hover:bg-amber-500/20 transition-colors"
            >
              {copy.setupWizardCta}
            </Link>
          </div>
        )}

        <form
          onSubmit={handleSubmit}
          className="rounded-2xl border border-border bg-card p-5 md:p-6 space-y-5 shadow-sm"
        >
          <HeygenStudioFormFields
            copy={copy}
            topic={topic}
            niche={niche}
            platform={platform}
            language={language}
            avatarId={avatarId}
            avatars={avatars}
            loadingAvatars={loadingAvatars}
            isBusy={isBusy}
            onTopicChange={setTopic}
            onNicheChange={setNiche}
            onPlatformChange={setPlatform}
            onLanguageChange={setLanguage}
            onAvatarChange={setAvatarId}
          />

          <button
            type="submit"
            disabled={isBusy}
            className="w-full min-h-[44px] rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground hover:opacity-95 disabled:opacity-60 transition-opacity"
          >
            {ctaLabel}
          </button>
        </form>

        <HeygenStudioStatusPanels
          phase={phase}
          locale={locale}
          copy={copy}
          heygenJobId={heygenJobId}
          renderStatus={renderStatus}
          videoId={videoId}
          errorMessage={errorMessage}
          needsByokSetup={needsByokSetup}
          onReset={handleReset}
        />

        <WorkspaceVideoHistoryPanel
          locale={locale === 'vi' ? 'vi' : 'en'}
          refreshKey={phase === 'completed' ? (videoId ?? 'completed') : 'initial'}
        />
      </div>
    </div>
  );
}
