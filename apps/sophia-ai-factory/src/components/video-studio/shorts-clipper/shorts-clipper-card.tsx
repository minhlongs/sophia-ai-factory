/**
 * Left/Top Card: 16:9 -> 9:16 Viral Shorts Auto-Clipper (1-Key FAL_KEY).
 * Implements 4-state async CTA feedback (Idle >= 44px, Loading, Success, inline role="alert" Error)
 * and live job/clip inspection via GET /api/repurpose/jobs.
 *
 * @module components/video-studio/shorts-clipper/shorts-clipper-card
 */

'use client';

import React, { useCallback, useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, Film, Loader2, RefreshCw, Scissors } from 'lucide-react';
import {
  approveClipsAction,
  createRepurposeAction,
} from '@/app/actions/repurpose-action';
import {
  OpusClipAnythingBar,
  OpusViralityScoreCard,
} from '@/components/video-studio/opus-smooth-inspector';
import type { RepurposeClip, RepurposeJob } from '@/seed/db/repositories/repurpose-jobs-repo';
import { evaluateOpusConversionScore99 } from '@/tree/video/opus-smoothness';
import { SHORTS_CLIPPER_COPY, type ShortsClipperCopy } from './shorts-clipper-copy';

type AsyncStatus = 'idle' | 'loading' | 'success' | 'error';

export interface ShortsClipperCardProps {
  locale: 'vi' | 'en';
}

function formatMsRange(startMs: number, endMs: number): string {
  const fmt = (ms: number) => {
    const totalSec = Math.max(0, Math.floor(ms / 1000));
    const m = Math.floor(totalSec / 60);
    const s = totalSec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };
  return `${fmt(startMs)}–${fmt(endMs)}`;
}

async function safeParseJson<T>(res: Response): Promise<T | null> {
  try {
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

interface ClipperJobsInspectorProps {
  copy: ShortsClipperCopy['clipper'];
  jobs: RepurposeJob[];
  jobsError: string;
  selectedJobId: string | null;
  clips: RepurposeClip[];
  approveStatus: AsyncStatus;
  approvingClipId: string | null;
  approveMessage: string;
  onInspectJob: (jobId: string) => void;
  onApproveClip: (clipId: string) => void;
}

function ClipperJobsInspector({
  copy,
  jobs,
  jobsError,
  selectedJobId,
  clips,
  approveStatus,
  approvingClipId,
  approveMessage,
  onInspectJob,
  onApproveClip,
}: ClipperJobsInspectorProps) {
  return (
    <div className="space-y-3 border-t border-border pt-4">
      <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
        {copy.jobsHeading}
      </h3>

      {jobsError && (
        <div
          role="alert"
          className="rounded-xl border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive"
        >
          {jobsError}
        </div>
      )}

      {jobs.length === 0 ? (
        <p className="text-xs text-muted-foreground leading-relaxed">{copy.noJobs}</p>
      ) : (
        <ul className="space-y-2">
          {jobs.slice(0, 5).map((job) => (
            <li
              key={job.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-muted/30 px-3 py-2.5"
            >
              <div className="min-w-0 space-y-0.5">
                <p className="truncate font-mono text-xs font-semibold text-foreground">
                  {job.id}
                </p>
                <p className="truncate text-xs text-muted-foreground">
                  {job.status} · <span className="tabular-nums">{job.total_clips}</span> clips
                </p>
              </div>
              <button
                type="button"
                onClick={() => onInspectJob(job.id)}
                className="inline-flex min-h-[44px] items-center rounded-xl border border-border bg-card px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-muted"
              >
                {copy.inspectClips}
              </button>
            </li>
          ))}
        </ul>
      )}

      {selectedJobId && (
        <div className="space-y-2.5 rounded-xl border border-border bg-muted/20 p-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-foreground">{copy.clipsHeading}</span>
            <span className="font-mono text-[11px] text-muted-foreground">{selectedJobId}</span>
          </div>

          {clips.length === 0 ? (
            <p className="text-xs text-muted-foreground">{copy.noClipsYet}</p>
          ) : (
            <ul className="space-y-2">
              {clips.map((clip) => {
                const durationSec = Math.max(
                  1,
                  Math.round((clip.end_ms - clip.start_ms) / 1000),
                );
                return (
                  <li
                    key={clip.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-card p-3"
                  >
                    <div className="min-w-0 space-y-1">
                      <p className="text-xs font-semibold text-foreground leading-relaxed">
                        {clip.title || `Clip #${clip.clip_index + 1}`}
                      </p>
                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                        <span className="font-mono">
                          {formatMsRange(clip.start_ms, clip.end_ms)}
                        </span>
                        <span className="tabular-nums">{durationSec}s</span>
                        {clip.score !== null && (
                          <span className="tabular-nums font-medium text-foreground">
                            {copy.scoreLabel}: {clip.score}
                          </span>
                        )}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={approvingClipId !== null}
                      onClick={() => onApproveClip(clip.id)}
                      className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
                    >
                      {approvingClipId === clip.id ? copy.approveLoading : copy.approveIdle}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}

          {approveStatus === 'success' && approveMessage && (
            <p role="status" className="text-xs font-medium text-primary">
              {approveMessage}
            </p>
          )}
          {approveStatus === 'error' && approveMessage && (
            <p role="alert" className="text-xs font-medium text-destructive">
              {approveMessage}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

interface ClipperSubmitFormProps {
  copy: ShortsClipperCopy['clipper'];
  sourceInput: string;
  transcriptText: string;
  submitStatus: AsyncStatus;
  submitMessage: string;
  jobsLoading: boolean;
  onSourceChange: (value: string) => void;
  onTranscriptChange: (value: string) => void;
  onSubmit: (e: React.FormEvent) => void;
  onRefreshJobs: () => void;
}

function ClipperSubmitForm({
  copy,
  sourceInput,
  transcriptText,
  submitStatus,
  submitMessage,
  jobsLoading,
  onSourceChange,
  onTranscriptChange,
  onSubmit,
  onRefreshJobs,
}: ClipperSubmitFormProps) {
  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="space-y-1.5">
        <label
          htmlFor="shorts-clipper-source"
          className="block text-xs font-semibold text-foreground leading-relaxed"
        >
          {copy.sourceLabel}
        </label>
        <input
          id="shorts-clipper-source"
          type="text"
          value={sourceInput}
          onChange={(e) => onSourceChange(e.target.value)}
          placeholder={copy.sourcePlaceholder}
          className="min-h-[44px] w-full rounded-xl border border-border bg-background px-3.5 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
        />
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor="shorts-clipper-transcript"
          className="block text-xs font-semibold text-foreground leading-relaxed"
        >
          {copy.transcriptLabel}
        </label>
        <textarea
          id="shorts-clipper-transcript"
          rows={3}
          value={transcriptText}
          onChange={(e) => onTranscriptChange(e.target.value)}
          placeholder={copy.transcriptPlaceholder}
          className="w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground leading-relaxed focus:outline-none focus:ring-2 focus:ring-primary"
        />
        <p className="text-xs text-muted-foreground leading-relaxed">{copy.transcriptHint}</p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={submitStatus === 'loading'}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 disabled:opacity-60"
        >
          {submitStatus === 'loading' ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <Film className="h-4 w-4" aria-hidden="true" />
          )}
          {submitStatus === 'loading' ? copy.submitLoading : copy.submitIdle}
        </button>

        <button
          type="button"
          onClick={onRefreshJobs}
          disabled={jobsLoading}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-border bg-secondary/50 px-3.5 py-2 text-xs font-semibold text-foreground transition-colors hover:bg-muted disabled:opacity-60"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${jobsLoading ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          {jobsLoading ? copy.loadingJobs : copy.refreshJobs}
        </button>
      </div>

      {submitStatus === 'success' && submitMessage && (
        <div
          role="status"
          className="flex items-start gap-2 rounded-xl border border-primary/30 bg-primary/10 px-3.5 py-2.5 text-xs font-medium text-foreground leading-relaxed"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
          <span>{submitMessage}</span>
        </div>
      )}

      {submitStatus === 'error' && submitMessage && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-destructive/40 bg-destructive/10 px-3.5 py-2.5 text-xs font-medium text-destructive leading-relaxed"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{submitMessage}</span>
        </div>
      )}
    </form>
  );
}

function computeClipperOpusScore(
  transcriptText: string,
  clips: readonly RepurposeClip[],
  clipPrompt: string,
  locale: 'vi' | 'en',
) {
  const sampleTranscript =
    transcriptText.trim() || clips.map((c) => c.title || '').filter(Boolean).join('. ');
  if (!sampleTranscript) return null;
  const firstSentence = sampleTranscript.split(/(?<=[.!?])\s+/)[0] || sampleTranscript;
  const topClip = clips[0];
  const durationSec = topClip
    ? Math.max(10, Math.round((topClip.end_ms - topClip.start_ms) / 1000))
    : 30;
  return evaluateOpusConversionScore99({
    hookText: firstSentence,
    fullTranscript: sampleTranscript,
    durationSec,
    clipPrompt: clipPrompt.trim() || undefined,
    locale,
  });
}

export function ShortsClipperCard({ locale }: ShortsClipperCardProps) {
  const copy = SHORTS_CLIPPER_COPY[locale].clipper;

  const [sourceInput, setSourceInput] = useState('');
  const [transcriptText, setTranscriptText] = useState('');
  const [clipPrompt, setClipPrompt] = useState('');
  const [deadAirTrimEnabled, setDeadAirTrimEnabled] = useState(true);
  const [submitStatus, setSubmitStatus] = useState<AsyncStatus>('idle');
  const [submitMessage, setSubmitMessage] = useState('');

  const [jobs, setJobs] = useState<RepurposeJob[]>([]);
  const [jobsLoading, setJobsLoading] = useState(false);
  const [jobsError, setJobsError] = useState('');

  const [selectedJobId, setSelectedJobId] = useState<string | null>(null);
  const [clips, setClips] = useState<RepurposeClip[]>([]);
  const [approveStatus, setApproveStatus] = useState<AsyncStatus>('idle');
  const [approvingClipId, setApprovingClipId] = useState<string | null>(null);
  const [approveMessage, setApproveMessage] = useState('');

  const fetchJobs = useCallback(async () => {
    setJobsLoading(true);
    setJobsError('');
    try {
      const res = await fetch('/api/repurpose/jobs');
      const data = await safeParseJson<{ jobs?: RepurposeJob[]; error?: string }>(res);
      if (!res.ok) {
        setJobsError(data?.error ?? `HTTP ${res.status}`);
        return;
      }
      setJobs(data?.jobs ?? []);
    } catch (err) {
      setJobsError(err instanceof Error ? err.message : 'Failed to load jobs');
    } finally {
      setJobsLoading(false);
    }
  }, []);

  const inspectJobClips = useCallback(async (jobId: string) => {
    setSelectedJobId(jobId);
    setClips([]);
    setJobsLoading(true);
    setJobsError('');
    setApproveStatus('idle');
    setApprovingClipId(null);
    setApproveMessage('');
    try {
      const res = await fetch(`/api/repurpose/jobs?jobId=${encodeURIComponent(jobId)}`);
      const data = await safeParseJson<{
        job?: RepurposeJob;
        clips?: RepurposeClip[];
        error?: string;
      }>(res);
      if (!res.ok) {
        setJobsError(data?.error ?? `HTTP ${res.status}`);
        setClips([]);
        return;
      }
      setClips(data?.clips ?? []);
    } catch (err) {
      setJobsError(err instanceof Error ? err.message : 'Failed to load clips');
    } finally {
      setJobsLoading(false);
    }
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = sourceInput.trim();
    if (!trimmed) {
      setSubmitStatus('error');
      setSubmitMessage(copy.sourceRequiredError);
      return;
    }

    setSubmitStatus('loading');
    setSubmitMessage('');

    try {
      const trimmedPrompt = clipPrompt.trim();
      const result = await createRepurposeAction({
        sourceVideoId: trimmed,
        transcriptText: transcriptText.trim() || undefined,
        ...(trimmedPrompt ? { clipPrompt: trimmedPrompt } : {}),
        ...(deadAirTrimEnabled === false ? { stripDeadAir: false } : {}),
      });

      if (!result.success) {
        setSubmitStatus('error');
        setSubmitMessage(result.error);
        return;
      }

      setSubmitStatus('success');
      setSubmitMessage(copy.submitSuccess(result.data.jobId));
      setSelectedJobId(result.data.jobId);
      setClips([]);
      setApproveStatus('idle');
      setApprovingClipId(null);
      setApproveMessage('');
      await fetchJobs();
    } catch (err) {
      setSubmitStatus('error');
      setSubmitMessage(err instanceof Error ? err.message : 'Request failed');
    }
  };

  const handleApproveClip = async (clipId: string) => {
    if (!selectedJobId) return;
    setApproveStatus('loading');
    setApprovingClipId(clipId);
    setApproveMessage('');
    try {
      const result = await approveClipsAction(selectedJobId, [clipId]);
      if (!result.success) {
        setApproveStatus('error');
        setApproveMessage(result.error);
        return;
      }
      setApproveStatus('success');
      setApproveMessage(copy.approveSuccess(result.data.approved));
    } catch (err) {
      setApproveStatus('error');
      setApproveMessage(err instanceof Error ? err.message : 'Approval failed');
    } finally {
      setApprovingClipId(null);
    }
  };

  const opusScoreResult = useMemo(
    () => computeClipperOpusScore(transcriptText, clips, clipPrompt, locale),
    [transcriptText, clips, clipPrompt, locale],
  );

  return (
    <section
      aria-label={copy.title}
      className="rounded-2xl border border-border bg-card p-5 shadow-sm space-y-5"
    >
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
            <Scissors className="h-3.5 w-3.5" aria-hidden="true" />
            {copy.badge}
          </span>
          <span className="inline-flex items-center rounded-full border border-border bg-muted/60 px-2.5 py-1 font-mono text-[11px] font-medium text-muted-foreground">
            {copy.layoutBadge}
          </span>
        </div>
        <h2 className="text-lg font-bold tracking-tight text-foreground leading-snug">
          {copy.title}
        </h2>
        <p className="text-sm text-muted-foreground leading-relaxed">{copy.subtitle}</p>
      </div>

      <OpusClipAnythingBar
        locale={locale}
        value={clipPrompt}
        onChange={setClipPrompt}
        deadAirTrimEnabled={deadAirTrimEnabled}
        onToggleDeadAirTrim={setDeadAirTrimEnabled}
      />

      <ClipperSubmitForm
        copy={copy}
        sourceInput={sourceInput}
        transcriptText={transcriptText}
        submitStatus={submitStatus}
        submitMessage={submitMessage}
        jobsLoading={jobsLoading}
        onSourceChange={setSourceInput}
        onTranscriptChange={setTranscriptText}
        onSubmit={(e) => void handleSubmit(e)}
        onRefreshJobs={() => void fetchJobs()}
      />

      {opusScoreResult && (
        <OpusViralityScoreCard result={opusScoreResult} locale={locale} />
      )}

      <ClipperJobsInspector
        copy={copy}
        jobs={jobs}
        jobsError={jobsError}
        selectedJobId={selectedJobId}
        clips={clips}
        approveStatus={approveStatus}
        approvingClipId={approvingClipId}
        approveMessage={approveMessage}
        onInspectJob={(id) => void inspectJobClips(id)}
        onApproveClip={(id) => void handleApproveClip(id)}
      />
    </section>
  );
}
