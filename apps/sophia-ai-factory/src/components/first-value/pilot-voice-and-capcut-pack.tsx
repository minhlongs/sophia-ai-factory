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

import { useEffect, useRef, useState } from 'react';
import {
  buildCapCutPublishCopy,
  buildSrtFromScript,
  extractThreeShortClipsFromLongScript,
  triggerTextFileDownload,
  type RepurposedShortClip,
} from './pilot-capcut-pack-helpers';
import { renderAndDownloadPilotMp4 } from './pilot-browser-mp4-renderer';
import {
  useVoiceAndNarratedMp4Actions,
  type PilotVoiceAndCapCutPackProps,
} from './pilot-voice-pack-actions-hook';
import {
  CapCutPackSection,
  ProductImagesSection,
  RepurposeThreeShortsSection,
  VOICE_OPTIONS,
  VoiceOverControlsSection,
} from './pilot-voice-pack-sections';

export type { PilotVoiceAndCapCutPackProps };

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
