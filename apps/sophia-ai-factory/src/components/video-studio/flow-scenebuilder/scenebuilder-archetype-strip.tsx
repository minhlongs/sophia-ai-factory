'use client';

/**
 * Sophia Flow SceneBuilder — Global Conversion Archetype Preset Strip & Demo Speed Switcher.
 *
 * DS-MKT-01 semantic tokens only (zero hardcoded hex), `Google Sans Flex` UI copy with
 * Vietnamese `leading-relaxed` (`>= 1.38`), `JetBrains Mono` strictly for technical ratios/speeds,
 * and `min-h-[44px]` accessible interactive targets.
 *
 * @module components/video-studio/flow-scenebuilder/scenebuilder-archetype-strip
 */

import React from 'react';
import { Gauge, Sparkles } from 'lucide-react';
import { FLOW_CONVERSION_ARCHETYPE_PRESETS } from './scenebuilder-conversion-presets';
import type { SceneBuilderCopy } from './scenebuilder-copy';
import {
  DEMO_PLAYBACK_RATE_OPTIONS,
  type DemoPlaybackRateOption,
  type FlowConversionArchetypeId,
  type SceneBuilderLocale,
  type SceneBuilderProject,
} from './scenebuilder-types';

export interface SceneBuilderArchetypeStripProps {
  readonly project: SceneBuilderProject;
  readonly locale: SceneBuilderLocale;
  readonly copy: SceneBuilderCopy;
  readonly onSelectArchetype: (archetypeId: FlowConversionArchetypeId) => void;
  readonly onSelectPlaybackRate: (rate: DemoPlaybackRateOption) => void;
}

function formatPlaybackRate(rate: number): string {
  return Number.isInteger(rate) ? `${rate.toFixed(1)}x` : `${rate}x`;
}

export function SceneBuilderArchetypeStrip({
  project,
  locale,
  copy,
  onSelectArchetype,
  onSelectPlaybackRate,
}: SceneBuilderArchetypeStripProps) {
  return (
    <section
      aria-label={copy.archetypeHeading}
      className="space-y-3 rounded-2xl border border-border bg-card p-4 shadow-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-primary" aria-hidden="true" />
            <h2 className="text-sm font-semibold leading-relaxed text-foreground">
              {copy.archetypeHeading}
            </h2>
          </div>
          <p className="text-xs leading-relaxed text-muted-foreground">{copy.archetypeSubtitle}</p>
        </div>

        <div
          role="group"
          aria-label={copy.demoSpeedLabel}
          className="flex flex-wrap items-center gap-1.5"
        >
          <span className="inline-flex items-center gap-1 text-xs font-semibold leading-relaxed text-muted-foreground">
            <Gauge className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            {copy.demoSpeedLabel}
          </span>
          {DEMO_PLAYBACK_RATE_OPTIONS.map((rate) => {
            const isSelected = Math.abs(project.demoPlaybackRate - rate) < 0.01;
            return (
              <button
                key={rate}
                type="button"
                aria-pressed={isSelected}
                onClick={() => onSelectPlaybackRate(rate)}
                className={`min-h-[44px] rounded-xl border px-3 py-1.5 font-mono text-xs font-semibold tabular-nums transition-colors ${
                  isSelected
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'border-border bg-background text-foreground hover:bg-muted/50'
                }`}
              >
                {formatPlaybackRate(rate)}
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
        {FLOW_CONVERSION_ARCHETYPE_PRESETS.map((preset) => {
          const isSelected = project.archetypeId === preset.id;
          const layoutBadge =
            preset.kolLayoutPreference === 'split_bottom_40'
              ? copy.layoutBadgeSplit
              : copy.layoutBadgePip;
          return (
            <button
              key={preset.id}
              type="button"
              aria-pressed={isSelected}
              onClick={() => onSelectArchetype(preset.id)}
              className={`flex min-h-[44px] flex-col justify-between gap-2 rounded-xl border p-3 text-left transition-colors ${
                isSelected
                  ? 'border-primary bg-primary/10 text-foreground'
                  : 'border-border bg-background text-foreground hover:bg-muted/50'
              }`}
            >
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-1.5">
                  <span className="text-xs font-semibold leading-relaxed text-foreground">
                    {preset.name[locale]}
                  </span>
                </div>
                <p className="text-[11px] leading-relaxed text-muted-foreground">
                  {preset.summary[locale]}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px] font-semibold tabular-nums">
                <span className="rounded-md border border-border bg-card px-1.5 py-0.5 text-foreground">
                  {layoutBadge}
                </span>
                <span className="rounded-md border border-border bg-card px-1.5 py-0.5 text-primary">
                  {formatPlaybackRate(preset.demoPlaybackRate)}
                </span>
                <span className="rounded-md border border-border bg-card px-1.5 py-0.5 text-muted-foreground">
                  {(preset.durationMs / 1000).toFixed(1)}s
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
