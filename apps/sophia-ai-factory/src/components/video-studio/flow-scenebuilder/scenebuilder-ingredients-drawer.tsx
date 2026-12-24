'use client';

/**
 * Sophia Flow SceneBuilder — Google-Flow Style Ingredients Drawer.
 *
 * @module components/video-studio/flow-scenebuilder/scenebuilder-ingredients-drawer
 */

import React, { useRef } from 'react';
import {
  CheckCircle2,
  Columns2,
  Lock,
  Monitor,
  PictureInPicture2,
  RotateCcw,
  Square,
  Upload,
} from 'lucide-react';
import {
  useTabScreenCapture,
  type CapturedScreenMediaPayload,
} from './scenebuilder-capture-hook';
import type { SceneBuilderCopy } from './scenebuilder-copy';
import type { KolDemoLayoutPreference, SceneBuilderProject } from './scenebuilder-types';

export interface SceneBuilderIngredientsDrawerProps {
  readonly project: SceneBuilderProject;
  readonly copy: SceneBuilderCopy;
  readonly onLayoutChange: (mode: KolDemoLayoutPreference) => void;
  readonly onScreenMediaCaptured: (payload: CapturedScreenMediaPayload) => void;
  readonly onClearScreenMedia: () => void;
}

export function SceneBuilderIngredientsDrawer({
  project,
  copy,
  onLayoutChange,
  onScreenMediaCaptured,
  onClearScreenMedia,
}: SceneBuilderIngredientsDrawerProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const { status, errorMessage, resetStatus, toggleRecordTab, handleLocalFile } =
    useTabScreenCapture({
      durationMs: project.durationMs,
      errorFallback: copy.recordTabErrorFallback,
      onCaptured: onScreenMediaCaptured,
    });

  const sourceLabel =
    project.ingredients.screenSourceKind === 'live_tab_recording'
      ? copy.screenSourceLiveTab
      : project.ingredients.screenSourceKind === 'local_video_file'
        ? project.ingredients.screenFileName || copy.screenSourceLocalFile
        : copy.screenSourceGuided;

  return (
    <section
      aria-label={copy.ingredientsHeading}
      className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-4 shadow-sm"
    >
      <h2 className="text-sm font-semibold leading-relaxed text-foreground">
        {copy.ingredientsHeading}
      </h2>

      {/* Ingredient 1: Locked Single KOL Identity */}
      <div className="space-y-2 rounded-xl border border-border bg-background/60 p-3.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold leading-relaxed text-muted-foreground">
            {copy.ingredientKolLabel}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full border border-border bg-primary/10 px-2.5 py-0.5 text-[11px] font-semibold text-primary">
            <Lock className="h-3 w-3" aria-hidden="true" />
            {copy.ingredientKolLocked}
          </span>
        </div>
        <p className="text-sm font-semibold leading-relaxed text-foreground">
          {project.ingredients.kolName}
        </p>
        <p className="text-xs leading-relaxed text-muted-foreground">{copy.ingredientKolHint}</p>
      </div>

      {/* Ingredient 2: Live SaaS Tab Recorder & Local File Dropzone */}
      <div className="space-y-3 rounded-xl border border-border bg-background/60 p-3.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold leading-relaxed text-muted-foreground">
            {copy.ingredientScreenLabel}
          </span>
          <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
            {copy.capturedClicksBadge(project.focalClicks.length)}
          </span>
        </div>

        <p className="truncate text-xs font-medium leading-relaxed text-foreground">
          {sourceLabel}
        </p>

        <button
          type="button"
          onClick={() => void toggleRecordTab()}
          aria-pressed={status === 'recording'}
          className={`flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl px-3.5 py-2.5 text-xs font-semibold leading-relaxed transition-colors ${
            status === 'recording'
              ? 'bg-destructive text-destructive-foreground'
              : 'bg-primary text-primary-foreground hover:bg-primary/90'
          }`}
        >
          {status === 'recording' ? (
            <Square className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Monitor className="h-4 w-4" aria-hidden="true" />
          )}
          <span>{status === 'recording' ? copy.recordTabActive : copy.recordTabIdle}</span>
        </button>

        <input
          ref={fileInputRef}
          type="file"
          accept="video/mp4,video/webm"
          aria-label={copy.uploadDropzoneLabel}
          onChange={(e) => {
            handleLocalFile(e.target.files?.[0]);
            e.target.value = '';
          }}
          className="sr-only"
        />
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-card px-3.5 py-2.5 text-xs font-medium leading-relaxed text-foreground transition-colors hover:bg-muted/50"
        >
          <Upload className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
          <span>{copy.uploadDropzoneLabel}</span>
        </button>
        <p className="text-[11px] leading-relaxed text-muted-foreground">
          {copy.uploadDropzoneHint}
        </p>

        {status === 'success' ? (
          <div className="flex items-center justify-between gap-2 rounded-lg border border-border bg-card px-3 py-2 text-xs text-foreground">
            <span className="inline-flex items-center gap-1.5 leading-relaxed">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
              {copy.recordTabDone}
            </span>
            <button
              type="button"
              onClick={() => {
                onClearScreenMedia();
                resetStatus();
              }}
              className="inline-flex min-h-[44px] shrink-0 items-center gap-1 px-2 text-xs font-medium text-muted-foreground hover:text-foreground"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              {copy.clearLocalSource}
            </button>
          </div>
        ) : null}

        {status === 'error' && errorMessage ? (
          <p
            role="alert"
            className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs leading-relaxed text-destructive"
          >
            {errorMessage}
          </p>
        ) : null}
      </div>

      {/* KOL Layout Switcher */}
      <div className="space-y-2">
        <span className="text-xs font-semibold leading-relaxed text-muted-foreground">
          {copy.layoutHeading}
        </span>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            aria-pressed={project.kolLayoutPreference === 'pip_bottom_right'}
            onClick={() => onLayoutChange('pip_bottom_right')}
            className={`flex min-h-[44px] items-center justify-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold leading-relaxed transition-colors ${
              project.kolLayoutPreference === 'pip_bottom_right'
                ? 'border-primary bg-primary text-primary-foreground'
                : 'border-border bg-background text-foreground hover:bg-muted/50'
            }`}
          >
            <PictureInPicture2 className="h-4 w-4" aria-hidden="true" />
            <span>{copy.layoutPip}</span>
          </button>
          <button
            type="button"
            aria-pressed={project.kolLayoutPreference === 'split_bottom_40'}
            onClick={() => onLayoutChange('split_bottom_40')}
            className={`flex min-h-[44px] items-center justify-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold leading-relaxed transition-colors ${
              project.kolLayoutPreference === 'split_bottom_40'
                ? 'border-primary bg-primary text-primary-foreground'
                : 'border-border bg-background text-foreground hover:bg-muted/50'
            }`}
          >
            <Columns2 className="h-4 w-4" aria-hidden="true" />
            <span>{copy.layoutSplit}</span>
          </button>
        </div>
      </div>
    </section>
  );
}
