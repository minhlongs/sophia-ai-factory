'use client';

/**
 * Sophia Flow SceneBuilder — 4-Track Timeline Strip & Inline Beat Inspector.
 *
 * @module components/video-studio/flow-scenebuilder/scenebuilder-timeline-tracks
 */

import React from 'react';
import { Layers, Sparkles, Tag, Volume2 } from 'lucide-react';
import { resolveActiveBeat } from './scenebuilder-canvas-math';
import type { SceneBuilderCopy } from './scenebuilder-copy';
import type { SceneBuilderBeat, SceneBuilderProject } from './scenebuilder-types';

export interface SceneBuilderTimelineTracksProps {
  readonly project: SceneBuilderProject;
  readonly copy: SceneBuilderCopy;
  readonly currentMs: number;
  readonly onSeekMs: (nextMs: number) => void;
  readonly onUpdateTopHookBadge: (value: string) => void;
  readonly onUpdateCouponCode: (value: string) => void;
  readonly onUpdateBeat: (
    beatId: string,
    patch: Partial<Pick<SceneBuilderBeat, 'stepTitle' | 'scriptLine'>>,
  ) => void;
}

const INPUT_CLASS =
  'min-h-[44px] w-full rounded-xl border border-border bg-card px-3 py-2 text-xs leading-relaxed text-foreground focus:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-ring';

export function SceneBuilderTimelineTracks({
  project,
  copy,
  currentMs,
  onSeekMs,
  onUpdateTopHookBadge,
  onUpdateCouponCode,
  onUpdateBeat,
}: SceneBuilderTimelineTracksProps) {
  const activeBeat = resolveActiveBeat(project, currentMs);
  const totalBeats = Math.max(1, project.beats.length);

  return (
    <section
      aria-label={copy.timelineHeading}
      className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-4 shadow-sm"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold leading-relaxed text-foreground">
          {copy.timelineHeading}
        </h2>
        <span className="font-mono text-xs tabular-nums text-muted-foreground">
          {copy.beatDurationPrefix} {activeBeat.index}/{totalBeats}
        </span>
      </div>

      {/* Scrubbable 0..21.5s Playhead */}
      <div className="space-y-1.5">
        <input
          type="range"
          min={0}
          max={project.durationMs}
          step={100}
          value={Math.round(currentMs)}
          aria-label={copy.scrubberAriaLabel}
          onChange={(e) => onSeekMs(Number(e.target.value))}
          className="h-11 w-full cursor-pointer accent-primary"
        />
        <div className="flex justify-between font-mono text-[11px] tabular-nums text-muted-foreground">
          <span>0.0s</span>
          <span>6.2s</span>
          <span>15.5s</span>
          <span>{(project.durationMs / 1000).toFixed(1)}s</span>
        </div>
      </div>

      {/* 4-Track Visual Strip */}
      <div className="space-y-2 rounded-xl border border-border bg-background/60 p-3">
        <div className="grid grid-cols-5 gap-1.5">
          {project.beats.map((beat) => {
            const isSelected = beat.id === activeBeat.id;
            return (
              <button
                key={beat.id}
                type="button"
                aria-pressed={isSelected}
                onClick={() => onSeekMs(beat.startMs)}
                className={`flex min-h-[44px] flex-col items-start justify-center rounded-lg border px-2 py-1 text-left transition-colors ${
                  isSelected
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'border-border bg-card text-foreground hover:bg-muted/50'
                }`}
              >
                <span className="font-mono text-[10px] font-semibold tabular-nums">
                  B{beat.index}
                </span>
                <span className="w-full truncate text-[11px] font-medium leading-tight">
                  {beat.stepTitle}
                </span>
              </button>
            );
          })}
        </div>

        <div className="space-y-1.5 pt-1 text-xs">
          <div className="flex items-center justify-between rounded-lg border border-border bg-card px-2.5 py-1.5">
            <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
              <Layers className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              {copy.trackV1}
            </span>
            <span className="font-mono text-[11px] text-muted-foreground">
              {copy.capturedClicksBadge(project.focalClicks.length)}
            </span>
          </div>
          <div className="flex items-center justify-between rounded-lg border border-border bg-card px-2.5 py-1.5">
            <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
              <Sparkles className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              {copy.trackV2}
            </span>
            <span className="font-mono text-[11px] text-muted-foreground">
              {project.kolLayoutPreference === 'split_bottom_40' ? copy.layoutSplit : copy.layoutPip}
            </span>
          </div>
          <div className="flex items-center justify-between rounded-lg border border-border bg-card px-2.5 py-1.5">
            <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
              <Tag className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              {copy.trackV3}
            </span>
            <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
              {copy.wordCountLabel(project.captions.length)}
            </span>
          </div>
          <div className="flex items-center justify-between rounded-lg border border-border bg-card px-2.5 py-1.5">
            <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
              <Volume2 className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              {copy.trackAudio}
            </span>
            <span className="font-mono text-[11px] text-muted-foreground">AAC-LC 48kHz</span>
          </div>
        </div>
      </div>

      {/* Inline Overlay & Active Beat Editor */}
      <div className="space-y-3 rounded-xl border border-border bg-background/60 p-3.5">
        <h3 className="text-xs font-semibold leading-relaxed text-muted-foreground">
          {copy.inspectorHeading}
        </h3>

        <div className="space-y-1">
          <label htmlFor="scenebuilder-top-hook" className="block text-xs font-medium leading-relaxed text-foreground">
            {copy.topHookLabel}
          </label>
          <input
            id="scenebuilder-top-hook"
            type="text"
            maxLength={60}
            value={project.topHookBadge}
            onChange={(e) => onUpdateTopHookBadge(e.target.value)}
            className={INPUT_CLASS}
          />
        </div>

        <div className="space-y-1">
          <label htmlFor="scenebuilder-coupon-code" className="block text-xs font-medium leading-relaxed text-foreground">
            {copy.couponCodeLabel}
          </label>
          <input
            id="scenebuilder-coupon-code"
            type="text"
            maxLength={24}
            value={project.couponCode}
            onChange={(e) => onUpdateCouponCode(e.target.value)}
            className={`${INPUT_CLASS} font-mono uppercase`}
          />
        </div>

        <div className="space-y-1">
          <label htmlFor="scenebuilder-beat-title" className="block text-xs font-medium leading-relaxed text-foreground">
            {copy.activeBeatTitleLabel}
          </label>
          <input
            id="scenebuilder-beat-title"
            type="text"
            maxLength={80}
            value={activeBeat.stepTitle}
            onChange={(e) => onUpdateBeat(activeBeat.id, { stepTitle: e.target.value })}
            className={INPUT_CLASS}
          />
        </div>

        <div className="space-y-1">
          <label htmlFor="scenebuilder-beat-script" className="block text-xs font-medium leading-relaxed text-foreground">
            {copy.activeBeatScriptLabel}
          </label>
          <textarea
            id="scenebuilder-beat-script"
            rows={2}
            maxLength={220}
            value={activeBeat.scriptLine}
            onChange={(e) => onUpdateBeat(activeBeat.id, { scriptLine: e.target.value })}
            className={`${INPUT_CLASS} min-h-[68px]`}
          />
        </div>
      </div>
    </section>
  );
}
