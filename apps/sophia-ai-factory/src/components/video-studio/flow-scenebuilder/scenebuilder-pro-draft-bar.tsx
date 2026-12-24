'use client';

/**
 * 1-Click CapCut/JianYing (`draft_content.json`) & DaVinci/Premiere (`FCPXML 1.10`)
 * Pro Draft Export Bar for Sophia Flow SceneBuilder (`$0.00` COGS, `0 bytes` R2).
 *
 * @module components/video-studio/flow-scenebuilder/scenebuilder-pro-draft-bar
 */

import React, { useState } from 'react';
import { Check, FileCode2, FileJson } from 'lucide-react';
import {
  exportFcpxml110,
  exportJianYingDraftJson,
  type CinemaTimelineInput,
  type TimelineSubtitleCue,
  type TimelineVideoClip,
} from '@/tree/video/cn-cinema-director';
import type { SceneBuilderLocale, SceneBuilderProject } from './scenebuilder-types';

export interface SceneBuilderProDraftBarProps {
  readonly project: SceneBuilderProject;
  readonly locale: SceneBuilderLocale;
}

const FALLBACK_HTTPS_BASE = 'https://aff.mekongmind.com/media/flow-nle';

function resolveHttpsClipUri(project: SceneBuilderProject, beatId: string): string {
  const candidate = project.ingredients.screenVideoUrl?.trim();
  if (candidate && candidate.startsWith('https://')) {
    try {
      return new URL(candidate).toString();
    } catch {
      // fall through to deterministic placeholder
    }
  }
  const safeProjectId = encodeURIComponent(project.id || 'project');
  const safeBeatId = encodeURIComponent(beatId || 'beat');
  return `${FALLBACK_HTTPS_BASE}/${safeProjectId}/${safeBeatId}.mp4`;
}

/**
 * Maps a `SceneBuilderProject` into a `CinemaTimelineInput` ready for
 * `exportJianYingDraftJson` and `exportFcpxml110`.
 */
export function buildCinemaTimelineFromSceneBuilder(
  project: SceneBuilderProject,
): CinemaTimelineInput {
  const videoTracks: TimelineVideoClip[] = project.beats.map((beat, idx) => ({
    id: beat.id,
    name: `${idx + 1}. ${beat.stepTitle}`,
    sourceUri: resolveHttpsClipUri(project, beat.id),
    startMs: beat.startMs,
    durationMs: Math.max(500, beat.endMs - beat.startMs),
    lane: beat.phase === 'micro_demo' ? 1 : 0,
  }));

  const subtitleCues: TimelineSubtitleCue[] = [];
  for (let i = 0; i < project.captions.length; i += 2) {
    const first = project.captions[i];
    const second = project.captions[i + 1];
    if (!first) continue;
    const text = second ? `${first.word} ${second.word}` : first.word;
    const endMs = second ? second.endMs : first.endMs;
    subtitleCues.push({
      id: `sub_${i}`,
      text,
      startMs: first.startMs,
      durationMs: Math.max(250, endMs - first.startMs),
    });
  }

  return {
    projectId: project.id,
    title: `${project.ingredients.productName} — Sophia Flow`,
    width: project.width,
    height: project.height,
    fps: project.fps,
    videoTracks,
    audioTracks: [],
    subtitleCues,
  };
}

function triggerBrowserDownload(content: string, mimeType: string, filename: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function SceneBuilderProDraftBar({ project, locale }: SceneBuilderProDraftBarProps) {
  const isVi = locale === 'vi';
  const [lastExported, setLastExported] = useState<'capcut' | 'fcpxml' | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const safeFileSlug = (project.id || 'project').replace(/[^a-zA-Z0-9_-]/g, '_');

  const handleExportCapCut = () => {
    setErrorMsg(null);
    try {
      const timeline = buildCinemaTimelineFromSceneBuilder(project);
      const draft = exportJianYingDraftJson(timeline);
      triggerBrowserDownload(
        JSON.stringify(draft, null, 2),
        'application/json',
        `sophia-flow-${safeFileSlug}-draft_content.json`,
      );
      setLastExported('capcut');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    }
  };

  const handleExportFcpxml = () => {
    setErrorMsg(null);
    try {
      const timeline = buildCinemaTimelineFromSceneBuilder(project);
      const xml = exportFcpxml110(timeline);
      triggerBrowserDownload(
        xml,
        'application/xml',
        `sophia-flow-${safeFileSlug}-timeline.fcpxml`,
      );
      setLastExported('fcpxml');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={handleExportCapCut}
        className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-border bg-background px-3.5 py-2 text-xs font-semibold text-foreground hover:bg-muted/60 transition-colors"
      >
        {lastExported === 'capcut' ? (
          <Check className="h-4 w-4 text-primary" aria-hidden="true" />
        ) : (
          <FileJson className="h-4 w-4 text-primary" aria-hidden="true" />
        )}
        {isVi ? 'Xuất CapCut / JianYing (.json)' : 'Export CapCut / JianYing (.json)'}
      </button>

      <button
        type="button"
        onClick={handleExportFcpxml}
        className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-border bg-background px-3.5 py-2 text-xs font-semibold text-foreground hover:bg-muted/60 transition-colors"
      >
        {lastExported === 'fcpxml' ? (
          <Check className="h-4 w-4 text-primary" aria-hidden="true" />
        ) : (
          <FileCode2 className="h-4 w-4 text-primary" aria-hidden="true" />
        )}
        {isVi ? 'Xuất Premiere / DaVinci (FCPXML 1.10)' : 'Export Premiere / DaVinci (FCPXML 1.10)'}
      </button>

      {errorMsg && (
        <span role="alert" className="text-xs text-destructive">
          {errorMsg}
        </span>
      )}
    </div>
  );
}
