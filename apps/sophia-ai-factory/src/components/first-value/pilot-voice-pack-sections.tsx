'use client';

/**
 * Presentational sections and voice catalog for `PilotVoiceAndCapCutPack`.
 *
 * @module components/first-value/pilot-voice-pack-sections
 */

import { useTranslations } from 'next-intl';
import { Link } from '@/navigation';
import {
  buildSrtFromScript,
  triggerTextFileDownload,
  type RepurposedShortClip,
} from './pilot-capcut-pack-helpers';

export const VOICE_OPTIONS = [
  {
    id: 'vi-VN-Harper:MAI-Voice-2.1-Flash',
    locale: 'vi' as const,
    gender: 'female' as const,
    label: 'Tiếng Việt — Harper (MAI-Voice-2.1-Flash • BYOK $15/1M ký tự)',
  },
  {
    id: 'vi-VN-Grant:MAI-Voice-2.1-Flash',
    locale: 'vi' as const,
    gender: 'male' as const,
    label: 'Tiếng Việt — Grant (MAI-Voice-2.1-Flash • BYOK $15/1M ký tự)',
  },
  {
    id: 'en-US-Harper:MAI-Voice-2.1-Flash',
    locale: 'en' as const,
    gender: 'female' as const,
    label: 'English — Harper (MAI-Voice-2.1-Flash • BYOK $15/1M chars)',
  },
] as const;

export function ProductImagesSection({
  busy,
  productImageUrls,
  onSelectImages,
  onRemoveImage,
}: {
  readonly busy: boolean;
  readonly productImageUrls: readonly string[];
  readonly onSelectImages: (files: FileList | null) => void;
  readonly onRemoveImage: (index: number) => void;
}) {
  const t = useTranslations('firstValue');
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold text-foreground">
          {t('pilotProductImagesTitle')}
        </span>
        <label className="cursor-pointer rounded-lg border border-border bg-muted px-3 py-1.5 text-xs font-medium text-foreground hover:opacity-90">
          {t('pilotProductImagesBtn')}
          <input
            type="file"
            accept="image/*"
            multiple
            disabled={busy || productImageUrls.length >= 5}
            onChange={(e) => onSelectImages(e.target.files)}
            className="hidden"
          />
        </label>
      </div>
      <p className="mt-1 text-[11px] text-muted-foreground">{t('pilotProductImagesHint')}</p>
      {productImageUrls.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-2">
          {productImageUrls.map((url, idx) => (
            <div
              key={url}
              className="relative h-14 w-10 overflow-hidden rounded border border-border"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={url} alt={`Product ${idx + 1}`} className="h-full w-full object-cover" />
              <button
                type="button"
                onClick={() => onRemoveImage(idx)}
                aria-label="Remove image"
                className="absolute right-0 top-0 bg-black/70 px-1 text-[10px] text-white"
              >
                ×
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function NarratedVideoResult({
  narratedVideoUrl,
  artifactId,
  orgId,
  busy,
  savingDist,
  savedVideoId,
  saveDistError,
  onSaveForDistribution,
}: {
  readonly narratedVideoUrl: string;
  readonly artifactId: string;
  readonly orgId?: string;
  readonly busy: boolean;
  readonly savingDist: boolean;
  readonly savedVideoId: string | null;
  readonly saveDistError: string | null;
  readonly onSaveForDistribution: () => void;
}) {
  const t = useTranslations('firstValue');
  return (
    <div className="mt-3 space-y-2">
      <video
        controls
        data-testid="pilot-narrated-video-player"
        src={narratedVideoUrl}
        className="max-h-72 w-auto rounded-lg border border-border bg-black"
      />
      <div className="flex flex-wrap items-center gap-2">
        <a
          href={narratedVideoUrl}
          data-testid="pilot-download-narrated-mp4-btn"
          download={`sophia-narrated-${artifactId}.mp4`}
          className="inline-flex rounded-lg border border-border bg-muted px-3 py-1.5 text-xs font-semibold text-foreground hover:opacity-90"
        >
          Tải MP4 có giọng đọc (.mp4)
        </a>
        {orgId && (
          <button
            type="button"
            data-testid="pilot-save-for-distribution-btn"
            disabled={busy || savingDist}
            onClick={onSaveForDistribution}
            className="inline-flex rounded-full bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-50"
          >
            {savingDist ? t('loading') : 'Lưu để phân phối'}
          </button>
        )}
        {savedVideoId && (
          <Link
            href={`/dashboard/publish/queue?videoId=${encodeURIComponent(savedVideoId)}`}
            data-testid="pilot-open-saved-distribution-link"
            className="inline-flex rounded-full border border-primary/40 bg-primary/10 px-3 py-1.5 text-xs font-semibold text-primary hover:opacity-90"
          >
            Mở Trung tâm Phân phối ({savedVideoId})
          </Link>
        )}
      </div>
      {saveDistError && <p role="alert" className="text-xs text-destructive">{saveDistError}</p>}
    </div>
  );
}

export function VoiceOverControlsSection({
  busy,
  artifactId,
  orgId,
  selectedVoiceId,
  voiceTargetMode,
  voiceLoading,
  voiceError,
  audioUrl,
  narratedLoading,
  narratedError,
  narratedVideoUrl,
  savingDist,
  savedVideoId,
  saveDistError,
  onVoiceIdChange,
  onVoiceTargetModeChange,
  onGenerateVoice,
  onRenderNarratedMp4,
  onSaveForDistribution,
}: {
  readonly busy: boolean;
  readonly artifactId: string;
  readonly orgId?: string;
  readonly selectedVoiceId: string;
  readonly voiceTargetMode: 'narrated_mp4' | 'mp3_only';
  readonly voiceLoading: boolean;
  readonly voiceError: string | null;
  readonly audioUrl: string | null;
  readonly narratedLoading: boolean;
  readonly narratedError: string | null;
  readonly narratedVideoUrl: string | null;
  readonly savingDist: boolean;
  readonly savedVideoId: string | null;
  readonly saveDistError: string | null;
  readonly onVoiceIdChange: (v: string) => void;
  readonly onVoiceTargetModeChange: (v: 'narrated_mp4' | 'mp3_only') => void;
  readonly onGenerateVoice: () => void;
  readonly onRenderNarratedMp4: () => void;
  readonly onSaveForDistribution: () => void;
}) {
  const t = useTranslations('firstValue');
  return (
    <div className="border-t border-border pt-3">
      <div className="text-xs font-semibold text-foreground">{t('pilotFreeVoiceTitle')}</div>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <select
          value={selectedVoiceId}
          disabled={busy || voiceLoading}
          onChange={(e) => onVoiceIdChange(e.target.value)}
          className="rounded-lg border border-input bg-background px-3 py-1.5 text-xs text-foreground"
        >
          {VOICE_OPTIONS.map((v) => (
            <option key={v.id} value={v.id}>
              {v.label}
            </option>
          ))}
        </select>
        <select
          aria-label="Voice target mode"
          data-testid="pilot-voice-target-mode"
          value={voiceTargetMode}
          disabled={busy || voiceLoading}
          onChange={(e) => onVoiceTargetModeChange(e.target.value as 'narrated_mp4' | 'mp3_only')}
          className="rounded-lg border border-input bg-background px-3 py-1.5 text-xs text-foreground"
        >
          <option value="narrated_mp4">MP4 có giọng đọc (kiểm tra AAC trước)</option>
          <option value="mp3_only">Chỉ xuất file .mp3</option>
        </select>
        <button
          type="button"
          data-testid="pilot-generate-voice-btn"
          disabled={busy || voiceLoading}
          onClick={onGenerateVoice}
          className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
        >
          {voiceLoading ? t('loading') : t('pilotGenerateVoiceBtn')}
        </button>
        {audioUrl && (
          <>
            <a
              href={audioUrl}
              download={`sophia-voice-${artifactId}.mp3`}
              className="rounded-lg border border-border bg-muted px-3 py-1.5 text-xs font-medium text-foreground hover:opacity-90"
            >
              {t('pilotDownloadVoiceBtn')}
            </a>
            <button
              type="button"
              data-testid="pilot-render-narrated-mp4-btn"
              disabled={busy || narratedLoading}
              onClick={onRenderNarratedMp4}
              className="rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-50"
            >
              {narratedLoading ? t('loading') : 'Xuất MP4 có giọng đọc'}
            </button>
          </>
        )}
      </div>
      {voiceError && <p role="alert" className="mt-1 text-xs text-destructive">{voiceError}</p>}
      {narratedError && <p role="alert" className="mt-1 text-xs text-destructive">{narratedError}</p>}
      {audioUrl && <audio controls src={audioUrl} className="mt-2 h-9 w-full max-w-md" />}
      {narratedVideoUrl && (
        <NarratedVideoResult
          narratedVideoUrl={narratedVideoUrl}
          artifactId={artifactId}
          orgId={orgId}
          busy={busy}
          savingDist={savingDist}
          savedVideoId={savedVideoId}
          saveDistError={saveDistError}
          onSaveForDistribution={onSaveForDistribution}
        />
      )}
    </div>
  );
}

export function RepurposeThreeShortsSection({
  repurposedClips,
  artifactId,
  ctaText,
  busy,
  renderingClipIdx,
  onExportClip,
}: {
  readonly repurposedClips: readonly RepurposedShortClip[];
  readonly artifactId: string;
  readonly ctaText: string;
  readonly busy: boolean;
  readonly renderingClipIdx: number | null;
  readonly onExportClip: (clip: RepurposedShortClip) => void;
}) {
  const t = useTranslations('firstValue');
  return (
    <div className="border-t border-border pt-3" data-testid="pilot-repurpose-3-shorts">
      <div className="text-xs font-semibold text-foreground">{t('pilotRepurposeTitle')}</div>
      <p className="mt-0.5 text-[11px] text-muted-foreground">{t('pilotRepurposeHint')}</p>
      <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3">
        {repurposedClips.map((clip) => (
          <div
            key={clip.clipIndex}
            className="flex flex-col justify-between gap-2 rounded-lg border border-border bg-muted/30 p-2.5 text-xs"
          >
            <div>
              <div className="font-semibold text-foreground">
                Short #{clip.clipIndex}: {clip.label}
              </div>
              <div className="text-[11px] text-muted-foreground">
                {clip.script.scenes.length} scene(s) • ~{clip.script.total_duration}s • 9:16
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                data-testid={`pilot-repurpose-mp4-${clip.clipIndex}`}
                disabled={busy || renderingClipIdx !== null}
                onClick={() => onExportClip(clip)}
                className="rounded bg-primary px-2.5 py-1 text-[11px] font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
              >
                {renderingClipIdx === clip.clipIndex ? t('loading') : t('pilotRepurposeMp4Btn')}
              </button>
              <button
                type="button"
                data-testid={`pilot-repurpose-srt-${clip.clipIndex}`}
                onClick={() =>
                  triggerTextFileDownload(
                    `sophia-short-${clip.clipIndex}-${artifactId}.srt`,
                    buildSrtFromScript(clip.script, ctaText),
                    'application/x-subrip;charset=utf-8',
                  )
                }
                className="rounded border border-border bg-background px-2.5 py-1 text-[11px] font-medium text-foreground hover:bg-muted"
              >
                .srt
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function CapCutPackSection({
  copiedPack,
  onDownloadSrt,
  onCopyPack,
}: {
  readonly copiedPack: boolean;
  readonly onDownloadSrt: () => void;
  readonly onCopyPack: () => void;
}) {
  const t = useTranslations('firstValue');
  return (
    <div className="border-t border-border pt-3">
      <div className="text-xs font-semibold text-foreground">{t('pilotCapCutPackTitle')}</div>
      <div className="mt-2 flex flex-wrap gap-2">
        <button
          type="button"
          data-testid="pilot-download-srt-btn"
          onClick={onDownloadSrt}
          className="rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-medium text-foreground hover:bg-muted"
        >
          {t('pilotDownloadSrtBtn')}
        </button>
        <button
          type="button"
          data-testid="pilot-copy-capcut-pack-btn"
          onClick={onCopyPack}
          className="rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-medium text-foreground hover:bg-muted"
        >
          {copiedPack ? t('copiedBtn') : t('pilotCopyCapCutPackBtn')}
        </button>
      </div>
    </div>
  );
}
