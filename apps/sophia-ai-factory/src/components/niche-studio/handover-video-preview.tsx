/**
 * Handover Video Preview & 1-Click Auto Commercial Master Finisher Wrapper.
 *
 * Mounts `<AutoCommercialFinisherCard />` automatically when a Sun Tzu render
 * produces a validated `http:` / `https:` `videoUrl`, while keeping the direct
 * Cloud MP4 download link accessible in one cohesive Zen Design OS V2 card.
 *
 * @module components/niche-studio/handover-video-preview
 */

'use client';

import React, { useMemo, useState } from 'react';
import { Download, Loader2 } from 'lucide-react';
import type { GlobalVideoLocale } from '@/seed/i18n/global-video-languages';
import type {
  HandoverWordTiming,
  ProHandoverAspectRatio,
} from '@/tree/video/pro-handover-finisher';
import {
  AutoCommercialFinisherCard,
  type AutoCommercialFinisherInput,
  type CommercialWordTiming,
} from '@/components/video-studio/auto-commercial-finisher';
import {
  AiReframeMultiAspectBar,
  OneClickPrimeTimeSchedulerCard,
  ProXmlAndSrtExportBar,
} from '@/components/video-studio/pro-handover-toolbar';
import { ViralCoverThumbnailCard } from './viral-cover-thumbnail-card';
import { PinnedCommentCopyCard } from './pinned-comment-copy-card';

export interface HandoverVideoPreviewProps {
  readonly videoUrl: string | null;
  readonly shouldPoll: boolean;
  readonly locale: 'vi' | 'en';
  readonly runId: string;
  readonly productName: string;
  readonly productDomain?: string;
  readonly vanityCoupon?: string | null;
  readonly trackedUrl?: string | null;
  readonly personaSlug?: string | null;
  readonly scriptText?: string;
  readonly wordTimings?: readonly CommercialWordTiming[];
  readonly realUiScreenshots?: readonly string[];
  readonly durationSec?: number;
  readonly videoId?: string;
  readonly channelId?: string | null;
  readonly videoLocale?: GlobalVideoLocale;
}

function toSafeHttpUrl(raw: string | null): string | null {
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? raw : null;
  } catch {
    return null;
  }
}

export function HandoverVideoPreview({
  videoUrl,
  shouldPoll,
  locale,
  runId,
  productName,
  productDomain,
  vanityCoupon,
  trackedUrl,
  personaSlug,
  scriptText,
  wordTimings,
  realUiScreenshots,
  durationSec,
  videoId,
  channelId,
  videoLocale,
}: HandoverVideoPreviewProps) {
  const isVi = locale === 'vi';
  const safeVideoUrl = toSafeHttpUrl(videoUrl);
  const [selectedAspect, setSelectedAspect] = useState<ProHandoverAspectRatio>('9:16');

  const msWordTimings = useMemo<readonly HandoverWordTiming[] | undefined>(() => {
    if (!wordTimings?.length) return undefined;
    return wordTimings.map((item) => ({
      word: item.word,
      startMs: Math.round(item.startSec * 1000),
      endMs: Math.round(item.endSec * 1000),
    }));
  }, [wordTimings]);

  const finisherInput = useMemo<AutoCommercialFinisherInput | null>(() => {
    if (!safeVideoUrl) return null;
    return {
      runId,
      cloudVideoUrl: safeVideoUrl,
      productName,
      productDomain,
      vanityCoupon,
      scriptText,
      ...(wordTimings?.length ? { wordTimings } : {}),
      ...(realUiScreenshots?.length ? { realUiScreenshots } : {}),
      durationSec,
      locale,
    };
  }, [
    runId,
    safeVideoUrl,
    productName,
    productDomain,
    vanityCoupon,
    scriptText,
    wordTimings,
    realUiScreenshots,
    durationSec,
    locale,
  ]);

  if (safeVideoUrl && finisherInput) {
    return (
      <div className="space-y-3">
        <AutoCommercialFinisherCard input={finisherInput} autoRunOnReady />
        <a
          href={safeVideoUrl}
          target="_blank"
          rel="noopener noreferrer"
          download
          className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-border bg-background px-4 py-2.5 text-xs font-bold text-foreground transition-colors hover:bg-muted"
        >
          <Download className="h-4 w-4" aria-hidden="true" />
          {isVi ? 'Tải Video MP4 (1080×1920)' : 'Download MP4 (1080×1920)'}
        </a>
        <ProXmlAndSrtExportBar
          runId={runId}
          productName={productName}
          videoUrl={safeVideoUrl}
          durationSec={durationSec}
          scriptText={scriptText}
          wordTimings={msWordTimings}
          aspectRatio={selectedAspect}
          locale={locale}
        />
        <AiReframeMultiAspectBar
          runId={runId}
          productName={productName}
          videoUrl={safeVideoUrl}
          durationSec={durationSec}
          scriptText={scriptText}
          wordTimings={msWordTimings}
          selectedAspect={selectedAspect}
          onAspectChange={setSelectedAspect}
          locale={locale}
        />
        <OneClickPrimeTimeSchedulerCard
          runId={runId}
          videoId={videoId}
          channelId={channelId}
          productName={productName}
          trackedUrl={trackedUrl}
          vanityCoupon={vanityCoupon}
          videoLocale={videoLocale}
          locale={locale}
        />
        <ViralCoverThumbnailCard
          key={`${runId}:${productName}`}
          productName={productName}
          productDomain={productDomain}
          vanityCoupon={vanityCoupon}
          locale={locale}
        />
        <PinnedCommentCopyCard
          productName={productName}
          vanityCoupon={vanityCoupon}
          trackedUrl={trackedUrl}
          personaSlug={personaSlug}
          locale={locale}
        />
      </div>
    );
  }

  const waitMessage = shouldPoll
    ? isVi
      ? 'Đang render video De-AI 30fps Sun Tzu trên 1-Key BYOK fal.ai (KOL Kling v2 / OmniHuman v2 · FAL-RTK)…'
      : 'Rendering De-AI 30fps Sun Tzu MP4 via 1-Key BYOK fal.ai (KOL Kling v2 / OmniHuman v2 · FAL-RTK)…'
    : isVi
      ? 'Nhấn "Duyệt & Render MP4 Ngay" để bắt đầu render 9:16 MP4 và nhận file tải trực tiếp tại đây.'
      : 'Click "1-Click Approve & Render MP4" to render your 9:16 MP4 and unlock direct playback & download here.';

  return (
    <div className="rounded-lg border border-border bg-background p-3">
      <div className="flex min-h-[200px] flex-col items-center justify-center gap-2 p-4 text-center">
        {shouldPoll && <Loader2 className="h-6 w-6 animate-spin text-primary" aria-hidden="true" />}
        <p className="text-xs text-muted-foreground">{waitMessage}</p>
      </div>
    </div>
  );
}
