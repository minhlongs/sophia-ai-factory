/**
 * 1-Click Pro Handover NLE XML + CapCut Draft + UTF-8 SRT Bundle Builder
 *
 * Wraps Sophia's FCPXML 1.10 (`exportFcpxml110`) and CapCut / JianYing Draft
 * (`exportJianYingDraftJson`) serializers with deterministic subtitle cue
 * synthesis and standards-compliant UTF-8 SRT generation (`$0.00` COGS).
 *
 * Layer: tree (pure domain logic — imports sibling tree modules only)
 * @module tree/video/pro-handover-finisher/handover-nle-xml-builder
 */

import {
  exportFcpxml110,
  exportJianYingDraftJson,
  type CinemaTimelineInput,
  type TimelineSubtitleCue,
} from '@/tree/video/cn-cinema-director/jianying-fcpxml-draft-exporter';

export type ProHandoverAspectRatio = '9:16' | '16:9' | '1:1' | '4:5';

export interface HandoverWordTiming {
  readonly word: string;
  readonly startMs: number;
  readonly endMs: number;
}

export interface HandoverProExportInput {
  readonly runId: string;
  readonly productName: string;
  readonly videoUrl: string;
  readonly durationSec?: number;
  readonly scriptText?: string;
  readonly wordTimings?: ReadonlyArray<HandoverWordTiming>;
  readonly aspectRatio?: ProHandoverAspectRatio;
  readonly fps?: number;
}

export interface HandoverProExportBundle {
  readonly runId: string;
  readonly productName: string;
  readonly aspectRatio: ProHandoverAspectRatio;
  readonly width: number;
  readonly height: number;
  readonly fps: number;
  readonly durationMs: number;
  readonly subtitleCues: ReadonlyArray<TimelineSubtitleCue>;
  readonly fcpxml: string;
  readonly capcutDraftJson: string;
  readonly srt: string;
  readonly filenames: {
    readonly fcpxml: string;
    readonly capcutJson: string;
    readonly srt: string;
  };
}

export const PRO_ASPECT_DIMENSIONS: Readonly<
  Record<ProHandoverAspectRatio, { readonly width: number; readonly height: number }>
> = {
  '9:16': { width: 1080, height: 1920 },
  '16:9': { width: 1920, height: 1080 },
  '1:1': { width: 1080, height: 1080 },
  '4:5': { width: 1080, height: 1350 },
};

const DEFAULT_DURATION_SEC = 24;
const DEFAULT_FPS = 30;
const MIN_CUE_DURATION_MS = 200;

function resolveDurationMs(durationSec?: number): number {
  const safeSec =
    typeof durationSec === 'number' && Number.isFinite(durationSec) && durationSec > 0
      ? durationSec
      : DEFAULT_DURATION_SEC;
  return Math.round(safeSec * 1000);
}

function resolveFps(fps?: number): number {
  return typeof fps === 'number' && Number.isFinite(fps) && fps > 0
    ? Math.round(fps)
    : DEFAULT_FPS;
}

function computePhraseChunkSizes(totalWords: number): number[] {
  const sizes: number[] = [];
  let remaining = totalWords;
  while (remaining > 0) {
    if (remaining === 5) {
      sizes.push(3, 2);
      break;
    }
    if (remaining <= 4) {
      sizes.push(remaining);
      break;
    }
    sizes.push(4);
    remaining -= 4;
  }
  return sizes;
}

function synthesizeCuesFromWordTimings(
  wordTimings: ReadonlyArray<HandoverWordTiming>,
): TimelineSubtitleCue[] {
  const validWords = wordTimings
    .map((item) => ({
      word: item.word.trim(),
      startMs: Number.isFinite(item.startMs) && item.startMs >= 0 ? Math.round(item.startMs) : 0,
      endMs: Number.isFinite(item.endMs) && item.endMs >= 0 ? Math.round(item.endMs) : 0,
    }))
    .filter((item) => item.word.length > 0);

  if (validWords.length === 0) return [];

  const sizes = computePhraseChunkSizes(validWords.length);
  const cues: TimelineSubtitleCue[] = [];
  let cursor = 0;

  for (let idx = 0; idx < sizes.length; idx += 1) {
    const chunk = validWords.slice(cursor, cursor + sizes[idx]!);
    cursor += sizes[idx]!;
    const startMs = chunk[0]!.startMs;
    const rawEndMs = chunk[chunk.length - 1]!.endMs;
    const durationMs = Math.max(MIN_CUE_DURATION_MS, rawEndMs - startMs);
    cues.push({
      id: `cue_${idx + 1}`,
      text: chunk.map((w) => w.word).join(' '),
      startMs,
      durationMs,
      stylePreset: 'douyin_bold',
    });
  }

  return cues;
}

function synthesizeCuesFromScript(
  scriptText: string | undefined,
  totalDurationMs: number,
): TimelineSubtitleCue[] {
  const words = (scriptText ?? '')
    .trim()
    .split(/\s+/)
    .filter((token) => token.length > 0);

  if (words.length === 0) return [];

  const sizes = computePhraseChunkSizes(words.length);
  const slotMs = totalDurationMs / sizes.length;
  const cues: TimelineSubtitleCue[] = [];
  let cursor = 0;

  for (let idx = 0; idx < sizes.length; idx += 1) {
    const chunk = words.slice(cursor, cursor + sizes[idx]!);
    cursor += sizes[idx]!;
    const startMs = Math.round(idx * slotMs);
    const endMs = Math.round((idx + 1) * slotMs);
    cues.push({
      id: `cue_${idx + 1}`,
      text: chunk.join(' '),
      startMs,
      durationMs: Math.max(MIN_CUE_DURATION_MS, endMs - startMs),
      stylePreset: 'douyin_bold',
    });
  }

  return cues;
}

/** Format milliseconds into standards-compliant SRT timestamp `HH:MM:SS,mmm`. */
export function formatSrtTimestamp(ms: number): string {
  const safeMs = Number.isFinite(ms) && ms > 0 ? Math.round(ms) : 0;
  const hours = Math.floor(safeMs / 3_600_000);
  const minutes = Math.floor((safeMs % 3_600_000) / 60_000);
  const seconds = Math.floor((safeMs % 60_000) / 1000);
  const millis = safeMs % 1000;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')},${String(millis).padStart(3, '0')}`;
}

/** Build a UTF-8 SubRip (`.srt`) document from timeline subtitle cues. */
export function buildSrtDocument(cues: ReadonlyArray<TimelineSubtitleCue>): string {
  if (cues.length === 0) return '';
  return cues
    .map((cue, idx) => {
      const start = formatSrtTimestamp(cue.startMs);
      const end = formatSrtTimestamp(cue.startMs + Math.max(MIN_CUE_DURATION_MS, cue.durationMs));
      return `${idx + 1}\n${start} --> ${end}\n${cue.text}`;
    })
    .join('\n\n')
    .concat('\n');
}

function slugifyFilename(raw: string): string {
  const normalized = raw
    .replace(/[đĐ]/g, 'd')
    .normalize('NFKD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return normalized || 'sophia-video';
}

/**
 * Build a complete 1-click Pro Handover export bundle containing:
 * - Premiere Pro / DaVinci Resolve FCPXML 1.10 (`.fcpxml`)
 * - CapCut / JianYing Draft JSON (`.json`)
 * - UTF-8 SubRip Subtitles (`.srt`)
 */
export function buildHandoverProExportBundle(
  input: HandoverProExportInput,
): HandoverProExportBundle {
  const aspectRatio: ProHandoverAspectRatio = input.aspectRatio ?? '9:16';
  const { width, height } = PRO_ASPECT_DIMENSIONS[aspectRatio];
  const fps = resolveFps(input.fps);
  const durationMs = resolveDurationMs(input.durationSec);
  const cleanProductName = input.productName.trim() || 'Sophia Video';
  const cleanRunId = input.runId.trim() || 'run_default';

  const wordCues = input.wordTimings?.length
    ? synthesizeCuesFromWordTimings(input.wordTimings)
    : [];
  const subtitleCues =
    wordCues.length > 0 ? wordCues : synthesizeCuesFromScript(input.scriptText, durationMs);

  const timeline: CinemaTimelineInput = {
    projectId: cleanRunId,
    title: `${cleanProductName} (${aspectRatio})`,
    width,
    height,
    fps,
    videoTracks: [
      {
        id: 'main_video',
        name: cleanProductName,
        sourceUri: input.videoUrl,
        startMs: 0,
        durationMs,
        lane: 1,
      },
    ],
    audioTracks: [],
    subtitleCues,
  };

  const fcpxml = exportFcpxml110(timeline);
  const capcutDraftJson = JSON.stringify(exportJianYingDraftJson(timeline), null, 2);
  const srt = buildSrtDocument(subtitleCues);

  const baseSlug = slugifyFilename(cleanProductName);
  const aspectTag = aspectRatio.replace(':', 'x');

  return {
    runId: cleanRunId,
    productName: cleanProductName,
    aspectRatio,
    width,
    height,
    fps,
    durationMs,
    subtitleCues,
    fcpxml,
    capcutDraftJson,
    srt,
    filenames: {
      fcpxml: `${baseSlug}-${aspectTag}.fcpxml`,
      capcutJson: `${baseSlug}-${aspectTag}-capcut-draft.json`,
      srt: `${baseSlug}-${aspectTag}.srt`,
    },
  };
}
