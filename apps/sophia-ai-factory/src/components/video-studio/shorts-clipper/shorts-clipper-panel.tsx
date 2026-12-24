/**
 * Tab 3 Workspace Panel: 9:16 Shorts Clipper & 3-in-1 Multi-Hook Matrix.
 * Consolidates Long-to-Short 9:16 Auto-Clipping and Xia-3 Multi-Hook Batch Planning
 * directly inside `/[locale]/video-studio` without cluttering the sidebar.
 *
 * @module components/video-studio/shorts-clipper/shorts-clipper-panel
 */

'use client';

import React from 'react';
import { AiProducerSuiteCard } from '@/components/video-studio/ai-producer-suite';
import { SHORTS_CLIPPER_COPY } from './shorts-clipper-copy';
import { ShortsClipperCard } from './shorts-clipper-card';
import { MultiHookMatrixCard } from './multi-hook-matrix-card';

export interface ShortsClipperAndMatrixPanelProps {
  locale: 'vi' | 'en';
}

export function ShortsClipperAndMatrixPanel({
  locale,
}: ShortsClipperAndMatrixPanelProps) {
  const copy = SHORTS_CLIPPER_COPY[locale];

  return (
    <div
      data-testid="shorts-clipper-matrix-panel"
      data-locale={locale}
      className="mx-auto max-w-7xl px-4 sm:px-6 pb-10 space-y-6"
    >
      <header className="space-y-1.5">
        <p className="font-mono text-xs font-semibold uppercase tracking-wider text-primary">
          {copy.headerEyebrow}
        </p>
        <h1 className="text-2xl font-bold tracking-tight text-foreground leading-snug">
          {copy.headerTitle}
        </h1>
        <p className="max-w-3xl text-sm text-muted-foreground leading-relaxed">
          {copy.headerSubtitle}
        </p>
      </header>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2 items-start">
        <ShortsClipperCard locale={locale} />
        <MultiHookMatrixCard locale={locale} />
      </div>

      <AiProducerSuiteCard locale={locale} />
    </div>
  );
}
