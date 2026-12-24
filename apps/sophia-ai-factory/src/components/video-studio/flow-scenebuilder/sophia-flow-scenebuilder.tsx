'use client';

/**
 * Sophia Flow SceneBuilder — Main 12-Column Responsive NLE Workspace.
 *
 * @module components/video-studio/flow-scenebuilder/sophia-flow-scenebuilder
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Clapperboard, Cpu } from 'lucide-react';
import { SceneBuilderArchetypeStrip } from './scenebuilder-archetype-strip';
import type { CapturedScreenMediaPayload } from './scenebuilder-capture-hook';
import { applyConversionArchetypeToProject } from './scenebuilder-conversion-presets';
import { SCENEBUILDER_COPY } from './scenebuilder-copy';
import { SceneBuilderIngredientsDrawer } from './scenebuilder-ingredients-drawer';
import { SceneBuilderPreviewPlayer } from './scenebuilder-preview-player';
import { SceneBuilderProDraftBar } from './scenebuilder-pro-draft-bar';
import {
  createStarterAffiliateFlowProject,
  rebuildProjectCaptions,
} from './scenebuilder-starter-project';
import { SceneBuilderTimelineTracks } from './scenebuilder-timeline-tracks';
import type {
  DemoPlaybackRateOption,
  FlowConversionArchetypeId,
  KolDemoLayoutPreference,
  SceneBuilderBeat,
  SceneBuilderLocale,
  SceneBuilderProject,
} from './scenebuilder-types';

export interface SophiaFlowSceneBuilderProps {
  readonly locale?: SceneBuilderLocale;
  readonly initialProject?: SceneBuilderProject;
  readonly projectSyncNonce?: number;
  readonly isActive?: boolean;
}

function revokeUrlSafe(url: string | null): void {
  if (url && typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
    URL.revokeObjectURL(url);
  }
}

export function SophiaFlowSceneBuilder({
  locale = 'vi',
  initialProject,
  projectSyncNonce,
  isActive = true,
}: SophiaFlowSceneBuilderProps) {
  const copy = SCENEBUILDER_COPY[locale];
  const [project, setProject] = useState<SceneBuilderProject>(
    () => initialProject ?? createStarterAffiliateFlowProject(locale),
  );
  const [currentMs, setCurrentMs] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const lastFrameTimeRef = useRef<number | null>(null);
  const objectUrlRef = useRef<string | null>(null);
  const lastSyncedKeyRef = useRef<string | null>(
    initialProject ? `${initialProject.id}:${projectSyncNonce ?? 0}` : null,
  );

  useEffect(() => () => revokeUrlSafe(objectUrlRef.current), []);

  useEffect(() => {
    if (!isActive) {
      setIsPlaying(false);
    }
  }, [isActive]);

  useEffect(() => {
    if (!initialProject) return;
    const nextKey = `${initialProject.id}:${projectSyncNonce ?? 0}`;
    if (lastSyncedKeyRef.current === nextKey) return;
    lastSyncedKeyRef.current = nextKey;
    if (objectUrlRef.current !== initialProject.ingredients.screenVideoUrl) {
      revokeUrlSafe(objectUrlRef.current);
      objectUrlRef.current = null;
    }
    setProject(initialProject);
    setCurrentMs(0);
    setIsPlaying(false);
  }, [initialProject, projectSyncNonce]);

  useEffect(() => {
    if (!isPlaying) {
      lastFrameTimeRef.current = null;
      return;
    }
    let rafId = 0;
    const step = (now: number) => {
      const prev = lastFrameTimeRef.current ?? now;
      const delta = Math.max(0, Math.min(100, now - prev));
      lastFrameTimeRef.current = now;
      setCurrentMs((ms) => (ms + delta >= project.durationMs ? 0 : ms + delta));
      rafId = requestAnimationFrame(step);
    };
    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, project.durationMs]);

  const handleLayoutChange = useCallback((mode: KolDemoLayoutPreference) => {
    setProject((prev) => ({ ...prev, kolLayoutPreference: mode }));
  }, []);

  const handleSelectArchetype = useCallback(
    (archetypeId: FlowConversionArchetypeId) => {
      setIsPlaying(false);
      setCurrentMs(0);
      setProject((prev) => applyConversionArchetypeToProject(prev, archetypeId, locale));
    },
    [locale],
  );

  const handleSelectPlaybackRate = useCallback((rate: DemoPlaybackRateOption) => {
    setProject((prev) => ({ ...prev, demoPlaybackRate: rate }));
  }, []);

  const handleScreenMediaCaptured = useCallback((payload: CapturedScreenMediaPayload) => {
    if (objectUrlRef.current !== payload.objectUrl) revokeUrlSafe(objectUrlRef.current);
    objectUrlRef.current = payload.objectUrl || null;
    setProject((prev) => ({
      ...prev,
      ingredients: {
        ...prev.ingredients,
        screenSourceKind: payload.sourceKind,
        screenVideoUrl: payload.objectUrl || null,
        screenFileName: payload.fileName,
      },
      focalClicks:
        payload.capturedClicks && payload.capturedClicks.length > 0
          ? payload.capturedClicks
          : prev.focalClicks,
    }));
  }, []);

  const handleClearScreenMedia = useCallback(() => {
    revokeUrlSafe(objectUrlRef.current);
    objectUrlRef.current = null;
    setProject((prev) => ({
      ...prev,
      ingredients: {
        ...prev.ingredients,
        screenSourceKind: 'guided_saas_canvas',
        screenVideoUrl: null,
        screenFileName: null,
      },
    }));
  }, []);

  const handleUpdateTopHookBadge = useCallback((value: string) => {
    setProject((prev) => ({ ...prev, topHookBadge: value }));
  }, []);

  const handleUpdateCouponCode = useCallback((value: string) => {
    setProject((prev) => ({ ...prev, couponCode: value }));
  }, []);

  const handleUpdateBeat = useCallback(
    (beatId: string, patch: Partial<Pick<SceneBuilderBeat, 'stepTitle' | 'scriptLine'>>) => {
      setProject((prev) => {
        const nextBeats = prev.beats.map((b) => (b.id === beatId ? { ...b, ...patch } : b));
        return {
          ...prev,
          beats: nextBeats,
          captions: patch.scriptLine !== undefined ? rebuildProjectCaptions(nextBeats) : prev.captions,
        };
      });
    },
    [],
  );

  return (
    <div className="mx-auto w-full max-w-[1440px] space-y-5 px-4 py-5 sm:px-6">
      <header className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card px-5 py-4 shadow-sm">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Clapperboard className="h-5 w-5 text-primary" aria-hidden="true" />
            <h1 className="text-lg font-bold leading-relaxed text-foreground">
              {copy.studioTitle}
            </h1>
          </div>
          <p className="text-xs leading-relaxed text-muted-foreground">{copy.studioSubtitle}</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <SceneBuilderProDraftBar project={project} locale={locale} />
          <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-3 py-1.5 font-mono text-xs font-semibold tabular-nums text-foreground">
            <Cpu className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            {copy.zeroCogsBadge}
          </span>
        </div>
      </header>

      <SceneBuilderArchetypeStrip
        project={project}
        locale={locale}
        copy={copy}
        onSelectArchetype={handleSelectArchetype}
        onSelectPlaybackRate={handleSelectPlaybackRate}
      />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <SceneBuilderIngredientsDrawer
            project={project}
            copy={copy}
            onLayoutChange={handleLayoutChange}
            onScreenMediaCaptured={handleScreenMediaCaptured}
            onClearScreenMedia={handleClearScreenMedia}
          />
        </div>
        <div className="lg:col-span-4">
          <SceneBuilderPreviewPlayer
            project={project}
            copy={copy}
            currentMs={currentMs}
            isPlaying={isPlaying}
            onTogglePlay={() => setIsPlaying((prev) => !prev)}
            onRestart={() => {
              setIsPlaying(false);
              setCurrentMs(0);
            }}
          />
        </div>
        <div className="lg:col-span-4">
          <SceneBuilderTimelineTracks
            project={project}
            copy={copy}
            currentMs={currentMs}
            onSeekMs={(nextMs) => {
              setIsPlaying(false);
              setCurrentMs(nextMs);
            }}
            onUpdateTopHookBadge={handleUpdateTopHookBadge}
            onUpdateCouponCode={handleUpdateCouponCode}
            onUpdateBeat={handleUpdateBeat}
          />
        </div>
      </div>
    </div>
  );
}
