'use client';

/**
 * Voice synthesis, narrated MP4 rendering, and distribution asset upload hooks
 * for `PilotVoiceAndCapCutPack`.
 *
 * @module components/first-value/pilot-voice-pack-actions-hook
 */

import type { MutableRefObject } from 'react';
import { useTranslations } from 'next-intl';
import type { ScriptOutput } from '@/seed/ai/script-generator';
import { getCsrfHeaders } from '@/seed/security/use-csrf-token';
import { buildNarrationTextFromScript } from './pilot-capcut-pack-helpers';
import { checkBrowserAacEncoderSupport } from './pilot-browser-audio-encoder';
import { renderNarratedPilotMp4Blob } from './pilot-browser-mp4-renderer';
import { VOICE_OPTIONS } from './pilot-voice-pack-sections';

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

export async function fetchVoiceAudioBlob(params: {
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

export async function uploadDistributionAsset(params: {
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

export function useVoiceAndNarratedMp4Actions(params: {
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
