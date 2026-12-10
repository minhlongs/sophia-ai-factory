'use client';

/**
 * Pilot Free Edge TTS Voice-Over + CapCut/TikTok Ready Pack + Product Images Picker.
 *
 * Keeps `FirstValueMp4AffiliateCard` modular while giving MMO affiliates:
 * - 1-5 local product images (client-side ObjectURLs) for the 9:16 MP4 background
 * - Free Vietnamese/English Edge TTS voice-over (.mp3) via `/api/first-value/voice`
 * - Scene-timed `.srt` subtitles (`src/tree/subtitles/subtitle-formatter`)
 * - 1-click Copy Caption + Hashtag + Pinned Comment with active shortlink
 *
 * @module components/first-value/pilot-voice-and-capcut-pack
 */

import { useEffect, useRef, useState, type MutableRefObject } from 'react';
import { useTranslations } from 'next-intl';
import { Link } from '@/navigation';
import type { ScriptOutput } from '@/seed/ai/script-generator';
import { getCsrfHeaders } from '@/seed/security/use-csrf-token';
import {
  buildCapCutPublishCopy,
  buildNarrationTextFromScript,
  buildSrtFromScript,
  extractThreeShortClipsFromLongScript,
  triggerTextFileDownload,
  type RepurposedShortClip,
} from './pilot-capcut-pack-helpers';
import { checkBrowserAacEncoderSupport } from './pilot-browser-audio-encoder';
import {
  renderAndDownloadPilotMp4,
  renderNarratedPilotMp4Blob,
} from './pilot-browser-mp4-renderer';

export interface PilotVoiceAndCapCutPackProps {
  readonly orgId?: string;
  readonly artifactId: string;
  readonly script: ScriptOutput;
  readonly ctaText: string;
  readonly shortUrl: string;
  readonly disclosureTag: string;
  readonly busy: boolean;
  readonly productImageUrls: readonly string[];
  readonly onProductImagesChange: (urls: readonly string[]) => void;
}

const VOICE_OPTIONS = [
  { id: 'vi-VN-Harper:MAI-Voice-2.1-Flash', locale: 'vi' as const, gender: 'female' as const, label: 'Tiếng Việt — Harper (MAI-Voice-2.1-Flash • BYOK $15/1M ký tự)' },
  { id: 'vi-VN-Grant:MAI-Voice-2.1-Flash', locale: 'vi' as const, gender: 'male' as const, label: 'Tiếng Việt — Grant (MAI-Voice-2.1-Flash • BYOK $15/1M ký tự)' },
  { id: 'en-US-Harper:MAI-Voice-2.1-Flash', locale: 'en' as const, gender: 'female' as const, label: 'English — Harper (MAI-Voice-2.1-Flash • BYOK $15/1M chars)' },
] as const;

async function fetchVoiceAudioBlob(params: {
  readonly orgId?: string;
  readonly artifactId: string;
  readonly script: ScriptOutput;
  readonly ctaText: string;
  readonly selectedVoiceId: string;
}): Promise<Blob | null> {
  const voiceOption =
    VOICE_OPTIONS.find((v) => v.id === params.selectedVoiceId) ?? VOICE_OPTIONS[0];
  const text = buildNarrationTextFromScript(params.script, params.ctaText);
  const response = await fetch('/api/first-value/voice', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...getCsrfHeaders() },
    body: JSON.stringify({
      ...(params.orgId ? { orgId: params.orgId } : {}),
      text,
      locale: voiceOption.locale,
      gender: voiceOption.gender,
      voice: voiceOption.id,
      filename: `sophia-voice-${params.artifactId}`,
    }),
  });
  if (!response.ok) return null;
  return response.blob();
}

function ProductImagesSection({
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

function NarratedVideoResult({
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

function VoiceOverControlsSection({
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

function RepurposeThreeShortsSection({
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

async function uploadDistributionAsset(params: {
  readonly orgId: string;
  readonly artifactId: string;
  readonly durationSec: number;
  readonly blob: Blob;
}): Promise<{ readonly videoId?: string; readonly error?: string }> {
  const res = await fetch('/api/first-value/distribution-asset', {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'video/mp4',
      'x-sophia-org-id': params.orgId,
      'x-sophia-artifact-id': params.artifactId,
      'x-sophia-duration-sec': String(params.durationSec || 30),
      ...getCsrfHeaders(),
    },
    body: params.blob,
  });
  const data = (await res.json().catch(() => ({}))) as { videoId?: string; error?: string };
  if (!res.ok || !data.videoId) {
    return { error: data.error ?? 'Không thể lưu video lên kho phân phối.' };
  }
  return { videoId: data.videoId };
}

function CapCutPackSection({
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

function useVoiceAndNarratedMp4Actions(params: {
  readonly props: PilotVoiceAndCapCutPackProps;
  readonly scriptFingerprint: string;
  readonly fingerprintRef: MutableRefObject<string>;
  readonly voiceSeqRef: MutableRefObject<number>;
  readonly renderSeqRef: MutableRefObject<number>;
  readonly selectedVoiceId: string;
  readonly voiceTargetMode: 'narrated_mp4' | 'mp3_only';
  readonly audioUrl: string | null;
  readonly audioBlob: Blob | null;
  readonly narratedLoading: boolean;
  readonly narratedVideoUrl: string | null;
  readonly narratedVideoBlob: Blob | null;
  readonly savingDist: boolean;
  readonly setVoiceLoading: (v: boolean) => void;
  readonly setVoiceError: (v: string | null) => void;
  readonly setAudioBlob: (v: Blob | null) => void;
  readonly setAudioUrl: (v: string | null) => void;
  readonly setNarratedLoading: (v: boolean) => void;
  readonly setNarratedError: (v: string | null) => void;
  readonly setNarratedVideoBlob: (v: Blob | null) => void;
  readonly setNarratedVideoUrl: (v: string | null) => void;
  readonly setSavingDist: (v: boolean) => void;
  readonly setSavedVideoId: (v: string | null) => void;
  readonly setSaveDistError: (v: string | null) => void;
}) {
  const t = useTranslations('firstValue');
  const {
    props,
    scriptFingerprint,
    fingerprintRef,
    voiceSeqRef,
    renderSeqRef,
    selectedVoiceId,
    voiceTargetMode,
    audioUrl,
    audioBlob,
    narratedLoading,
    narratedVideoUrl,
    narratedVideoBlob,
    savingDist,
    setVoiceLoading,
    setVoiceError,
    setAudioBlob,
    setAudioUrl,
    setNarratedLoading,
    setNarratedError,
    setNarratedVideoBlob,
    setNarratedVideoUrl,
    setSavingDist,
    setSavedVideoId,
    setSaveDistError,
  } = params;

  const isCurrentVoiceReq = (fp: string, seq: number) =>
    fingerprintRef.current === fp && voiceSeqRef.current === seq;

  async function handleGenerateVoice() {
    const reqFp = scriptFingerprint;
    const reqSeq = voiceSeqRef.current + 1;
    voiceSeqRef.current = reqSeq;
    setVoiceLoading(true);
    setVoiceError(null);
    try {
      if (voiceTargetMode === 'narrated_mp4') {
        const support = await checkBrowserAacEncoderSupport();
        if (!isCurrentVoiceReq(reqFp, reqSeq)) return;
        if (!support.supported) {
          setVoiceError(
            support.reason ??
              'Trình duyệt không hỗ trợ mã hóa AAC-LC cho MP4 có giọng đọc. Hãy chọn chế độ chỉ tải .mp3.',
          );
          return;
        }
      }
      const blob = await fetchVoiceAudioBlob({
        orgId: props.orgId,
        artifactId: props.artifactId,
        script: props.script,
        ctaText: props.ctaText,
        selectedVoiceId,
      });
      if (!isCurrentVoiceReq(reqFp, reqSeq)) return;
      if (!blob) {
        setVoiceError(t('pilotVoiceError'));
        return;
      }
      if (audioUrl) URL.revokeObjectURL(audioUrl);
      setAudioBlob(blob);
      setAudioUrl(URL.createObjectURL(blob));
      setNarratedVideoUrl(null);
      setNarratedError(null);
    } catch {
      if (isCurrentVoiceReq(reqFp, reqSeq)) setVoiceError(t('pilotVoiceError'));
    } finally {
      if (isCurrentVoiceReq(reqFp, reqSeq)) setVoiceLoading(false);
    }
  }

  async function handleRenderNarratedMp4() {
    if (!audioBlob || narratedLoading) return;
    const reqFp = scriptFingerprint;
    const reqSeq = renderSeqRef.current + 1;
    renderSeqRef.current = reqSeq;
    setNarratedLoading(true);
    setNarratedError(null);
    try {
      const audioBytes = await audioBlob.arrayBuffer();
      if (fingerprintRef.current !== reqFp || renderSeqRef.current !== reqSeq) return;
      const { blob } = await renderNarratedPilotMp4Blob({
        artifactId: props.artifactId,
        script: props.script,
        ctaText: props.ctaText,
        shortUrl: props.shortUrl,
        disclosureTag: props.disclosureTag,
        productImageUrls: props.productImageUrls,
        aspectRatio: '9:16',
        audioBytes,
      });
      if (fingerprintRef.current !== reqFp || renderSeqRef.current !== reqSeq) return;
      if (narratedVideoUrl) URL.revokeObjectURL(narratedVideoUrl);
      setNarratedVideoBlob(blob);
      setNarratedVideoUrl(URL.createObjectURL(blob));
      setSavedVideoId(null);
      setSaveDistError(null);
    } catch (err) {
      if (fingerprintRef.current === reqFp && renderSeqRef.current === reqSeq) {
        setNarratedError(
          err instanceof Error
            ? err.message
            : 'Không thể ghép giọng đọc vào MP4. Không tự động hạ cấp sang video không tiếng.',
        );
      }
    } finally {
      if (fingerprintRef.current === reqFp && renderSeqRef.current === reqSeq) setNarratedLoading(false);
    }
  }

  async function handleSaveForDistribution() {
    if (!narratedVideoBlob || !props.orgId || savingDist) return;
    const reqFp = scriptFingerprint;
    setSavingDist(true);
    setSaveDistError(null);
    try {
      const result = await uploadDistributionAsset({
        orgId: props.orgId,
        artifactId: props.artifactId,
        durationSec: props.script.total_duration,
        blob: narratedVideoBlob,
      });
      if (fingerprintRef.current !== reqFp) return;
      if (result.error || !result.videoId) {
        setSaveDistError(result.error ?? 'Không thể lưu video lên kho phân phối.');
        return;
      }
      setSavedVideoId(result.videoId);
    } catch {
      if (fingerprintRef.current === reqFp) setSaveDistError('Không thể lưu video lên kho phân phối.');
    } finally {
      if (fingerprintRef.current === reqFp) setSavingDist(false);
    }
  }

  return { handleGenerateVoice, handleRenderNarratedMp4, handleSaveForDistribution };
}

export function PilotVoiceAndCapCutPack(props: PilotVoiceAndCapCutPackProps) {
  const [selectedVoiceId, setSelectedVoiceId] = useState<string>(VOICE_OPTIONS[0].id);
  const [voiceTargetMode, setVoiceTargetMode] = useState<'narrated_mp4' | 'mp3_only'>('narrated_mp4');
  const [voiceLoading, setVoiceLoading] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [narratedLoading, setNarratedLoading] = useState(false);
  const [narratedError, setNarratedError] = useState<string | null>(null);
  const [narratedVideoUrl, setNarratedVideoUrl] = useState<string | null>(null);
  const [narratedVideoBlob, setNarratedVideoBlob] = useState<Blob | null>(null);
  const [savingDist, setSavingDist] = useState(false);
  const [savedVideoId, setSavedVideoId] = useState<string | null>(null);
  const [saveDistError, setSaveDistError] = useState<string | null>(null);
  const [copiedPack, setCopiedPack] = useState(false);
  const [renderingClipIdx, setRenderingClipIdx] = useState<number | null>(null);
  const repurposedClips = extractThreeShortClipsFromLongScript(props.script);

  useEffect(() => () => { if (audioUrl) URL.revokeObjectURL(audioUrl); }, [audioUrl]);
  useEffect(() => () => { if (narratedVideoUrl) URL.revokeObjectURL(narratedVideoUrl); }, [narratedVideoUrl]);

  const scriptFingerprint = `${props.orgId ?? ''}:${props.artifactId}:${props.script.title}:${props.ctaText}:${props.shortUrl}:${props.productImageUrls.join(',')}:${props.script.scenes.map((s) => s.narration).join('|')}`;
  const fingerprintRef = useRef(scriptFingerprint);
  const voiceSeqRef = useRef(0);
  const renderSeqRef = useRef(0);

  useEffect(() => {
    fingerprintRef.current = scriptFingerprint;
    voiceSeqRef.current += 1;
    renderSeqRef.current += 1;
    setAudioBlob(null);
    setAudioUrl(null);
    setNarratedVideoUrl(null);
    setNarratedVideoBlob(null);
    setSavedVideoId(null);
    setSaveDistError(null);
    setNarratedError(null);
    setVoiceError(null);
  }, [scriptFingerprint]);

  const { handleGenerateVoice, handleRenderNarratedMp4, handleSaveForDistribution } =
    useVoiceAndNarratedMp4Actions({
      props,
      scriptFingerprint,
      fingerprintRef,
      voiceSeqRef,
      renderSeqRef,
      selectedVoiceId,
      voiceTargetMode,
      audioUrl,
      audioBlob,
      narratedLoading,
      narratedVideoUrl,
      narratedVideoBlob,
      savingDist,
      setVoiceLoading,
      setVoiceError,
      setAudioBlob,
      setAudioUrl,
      setNarratedLoading,
      setNarratedError,
      setNarratedVideoBlob,
      setNarratedVideoUrl,
      setSavingDist,
      setSavedVideoId,
      setSaveDistError,
    });

  function handleSelectImages(files: FileList | null) {
    if (!files || files.length === 0) return;
    const nextUrls = [...props.productImageUrls];
    for (const file of Array.from(files)) {
      if (nextUrls.length >= 5) break;
      if (!file.type.startsWith('image/')) continue;
      nextUrls.push(URL.createObjectURL(file));
    }
    props.onProductImagesChange(nextUrls);
  }

  function handleRemoveImage(index: number) {
    const target = props.productImageUrls[index];
    if (target) URL.revokeObjectURL(target);
    props.onProductImagesChange(props.productImageUrls.filter((_, idx) => idx !== index));
  }

  async function handleExportRepurposedClip(clip: RepurposedShortClip) {
    setRenderingClipIdx(clip.clipIndex);
    try {
      await renderAndDownloadPilotMp4({
        artifactId: `${props.artifactId}-short-${clip.clipIndex}`,
        script: clip.script,
        ctaText: props.ctaText,
        shortUrl: props.shortUrl,
        disclosureTag: props.disclosureTag,
        productImageUrls: props.productImageUrls,
        aspectRatio: '9:16',
      });
    } finally {
      setRenderingClipIdx(null);
    }
  }

  async function handleCopyCapCutPack() {
    const copyText = buildCapCutPublishCopy({
      script: props.script,
      ctaText: props.ctaText,
      shortUrl: props.shortUrl,
      disclosureTag: props.disclosureTag,
    });
    if (typeof navigator === 'undefined' || !navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(copyText);
      setCopiedPack(true);
      setTimeout(() => setCopiedPack(false), 2000);
    } catch {
      // Ignore clipboard failure in restricted browser contexts
    }
  }

  return (
    <div className="space-y-4 rounded-lg border border-border bg-background/60 p-4">
      <ProductImagesSection
        busy={props.busy}
        productImageUrls={props.productImageUrls}
        onSelectImages={handleSelectImages}
        onRemoveImage={handleRemoveImage}
      />

      <VoiceOverControlsSection
        busy={props.busy}
        artifactId={props.artifactId}
        orgId={props.orgId}
        selectedVoiceId={selectedVoiceId}
        voiceTargetMode={voiceTargetMode}
        voiceLoading={voiceLoading}
        voiceError={voiceError}
        audioUrl={audioUrl}
        narratedLoading={narratedLoading}
        narratedError={narratedError}
        narratedVideoUrl={narratedVideoUrl}
        savingDist={savingDist}
        savedVideoId={savedVideoId}
        saveDistError={saveDistError}
        onVoiceIdChange={setSelectedVoiceId}
        onVoiceTargetModeChange={setVoiceTargetMode}
        onGenerateVoice={() => void handleGenerateVoice()}
        onRenderNarratedMp4={() => void handleRenderNarratedMp4()}
        onSaveForDistribution={() => void handleSaveForDistribution()}
      />

      <CapCutPackSection
        copiedPack={copiedPack}
        onDownloadSrt={() =>
          triggerTextFileDownload(
            `sophia-subtitles-${props.artifactId}.srt`,
            buildSrtFromScript(props.script, props.ctaText),
            'application/x-subrip;charset=utf-8',
          )
        }
        onCopyPack={() => void handleCopyCapCutPack()}
      />

      {repurposedClips.length === 3 && (
        <RepurposeThreeShortsSection
          repurposedClips={repurposedClips}
          artifactId={props.artifactId}
          ctaText={props.ctaText}
          busy={props.busy}
          renderingClipIdx={renderingClipIdx}
          onExportClip={(clip) => void handleExportRepurposedClip(clip)}
        />
      )}
    </div>
  );
}
