/**
 * ArcReel-Style Multi-Track NLE Draft Exporter (`0 bytes` R2, `$0.00` COGS)
 *
 * Pure deterministic CapCut / JianYing (`draft_content.json`) serializer with
 * per-lane track grouping, microsecond timeranges (`startMs * 1000`), and strict
 * HTTPS media URI validation, plus re-export of `exportFcpxml110`.
 *
 * Layer: tree (imports sibling types, FCPXML exporter, and SSRF validator only)
 * @module tree/video/cn-cinema-director/jianying-fcpxml-draft-exporter
 */

import { assertHttpsMediaUrl } from '@/tree/video/realism/fal-queue-ssrf-client';
import { exportFcpxml110 } from './fcpxml-110-exporter';
import type {
  CinemaTimelineInput,
  JianYingDraftContent,
  JianYingSegment,
  JianYingTimeRangeUs,
  TimelineAudioClip,
  TimelineSubtitleCue,
  TimelineVideoClip,
} from './jianying-draft-types';

export {
  exportFcpxml110,
  type CinemaTimelineInput,
  type JianYingDraftContent,
  type JianYingSegment,
  type JianYingTimeRangeUs,
  type TimelineAudioClip,
  type TimelineSubtitleCue,
  type TimelineVideoClip,
};

function sanitizeMs(ms: number): number {
  return Number.isFinite(ms) && ms > 0 ? ms : 0;
}

function toMicroseconds(ms: number): number {
  return Math.round(sanitizeMs(ms) * 1000);
}

function computeTotalDurationMs(input: CinemaTimelineInput): number {
  let maxEnd = 0;
  for (const clip of input.videoTracks) {
    maxEnd = Math.max(maxEnd, sanitizeMs(clip.startMs) + sanitizeMs(clip.durationMs));
  }
  for (const clip of input.audioTracks) {
    maxEnd = Math.max(maxEnd, sanitizeMs(clip.startMs) + sanitizeMs(clip.durationMs));
  }
  for (const cue of input.subtitleCues) {
    maxEnd = Math.max(maxEnd, sanitizeMs(cue.startMs) + sanitizeMs(cue.durationMs));
  }
  return maxEnd;
}

function resolveCanvasRatio(width: number, height: number): string {
  if (width === 1080 && height === 1920) return '9:16';
  if (width === 1920 && height === 1080) return '16:9';
  if (width === height) return '1:1';
  return `${width}:${height}`;
}

function dbToLinearGain(volumeDb?: number): number {
  if (volumeDb === undefined || !Number.isFinite(volumeDb)) return 1;
  const clamped = Math.min(12, Math.max(-60, volumeDb));
  return Number(Math.pow(10, clamped / 20).toFixed(3));
}

function groupByLane<T extends { lane?: number }>(
  items: readonly T[],
  defaultLane: number,
  buildSegment: (item: T, idx: number) => JianYingSegment,
): Array<{ lane: number; segments: JianYingSegment[] }> {
  const buckets = new Map<number, JianYingSegment[]>();
  items.forEach((item, idx) => {
    const lane = typeof item.lane === 'number' && Number.isFinite(item.lane) ? Math.trunc(item.lane) : defaultLane;
    const list = buckets.get(lane) ?? [];
    list.push(buildSegment(item, idx));
    buckets.set(lane, list);
  });
  return [...buckets.entries()]
    .sort(([a], [b]) => a - b)
    .map(([lane, segments]) => ({ lane, segments }));
}

/** Serialize a multi-track cinema timeline into CapCut / JianYing `draft_content.json`. */
export function exportJianYingDraftJson(input: CinemaTimelineInput): JianYingDraftContent {
  const width = typeof input.width === 'number' && Number.isFinite(input.width) && input.width > 0 ? Math.round(input.width) : 1080;
  const height = typeof input.height === 'number' && Number.isFinite(input.height) && input.height > 0 ? Math.round(input.height) : 1920;
  const fps = typeof input.fps === 'number' && Number.isFinite(input.fps) && input.fps > 0 ? Math.round(input.fps) : 30;
  const totalDurationUs = toMicroseconds(computeTotalDurationMs(input));

  const videos = input.videoTracks.map((clip, idx) => ({
    id: `mat_v_${idx}_${clip.id}`,
    material_name: clip.name,
    path: assertHttpsMediaUrl(clip.sourceUri, `videoTracks[${idx}].sourceUri`),
    type: 'video' as const,
    width,
    height,
    duration: toMicroseconds(clip.durationMs),
  }));

  const audios = input.audioTracks.map((clip, idx) => ({
    id: `mat_a_${idx}_${clip.id}`,
    name: clip.name,
    path: assertHttpsMediaUrl(clip.sourceUri, `audioTracks[${idx}].sourceUri`),
    type: 'extract_music' as const,
    duration: toMicroseconds(clip.durationMs),
  }));

  const texts = input.subtitleCues.map((cue, idx) => ({
    id: `mat_t_${idx}_${cue.id}`,
    content: cue.text,
    type: 'subtitle' as const,
    style_preset: cue.stylePreset ?? 'douyin_bold',
  }));

  const videoTracks = groupByLane(input.videoTracks, 0, (clip, idx) => ({
    id: `seg_v_${idx}_${clip.id}`,
    material_id: `mat_v_${idx}_${clip.id}`,
    target_timerange: { start: toMicroseconds(clip.startMs), duration: toMicroseconds(clip.durationMs) },
    source_timerange: { start: toMicroseconds(clip.sourceOffsetMs ?? 0), duration: toMicroseconds(clip.durationMs) },
    visible: true,
  })).map(({ lane, segments }) => ({ id: `track_video_lane_${lane}`, type: 'video' as const, segments }));

  const audioTracks = groupByLane(input.audioTracks, -1, (clip, idx) => ({
    id: `seg_a_${idx}_${clip.id}`,
    material_id: `mat_a_${idx}_${clip.id}`,
    target_timerange: { start: toMicroseconds(clip.startMs), duration: toMicroseconds(clip.durationMs) },
    source_timerange: { start: toMicroseconds(clip.sourceOffsetMs ?? 0), duration: toMicroseconds(clip.durationMs) },
    visible: true,
    volume: dbToLinearGain(clip.volumeDb),
  })).map(({ lane, segments }) => ({ id: `track_audio_lane_${lane}`, type: 'audio' as const, segments }));

  const textSegments: JianYingSegment[] = input.subtitleCues.map((cue, idx) => ({
    id: `seg_t_${idx}_${cue.id}`,
    material_id: `mat_t_${idx}_${cue.id}`,
    target_timerange: { start: toMicroseconds(cue.startMs), duration: toMicroseconds(cue.durationMs) },
    source_timerange: { start: 0, duration: toMicroseconds(cue.durationMs) },
    visible: true,
  }));

  return {
    id: input.projectId,
    name: input.title,
    version: 360000,
    fps,
    duration: totalDurationUs,
    canvas_config: { width, height, ratio: resolveCanvasRatio(width, height) },
    materials: { videos, audios, texts },
    tracks: [
      ...videoTracks,
      ...audioTracks,
      { id: 'track_text_subtitles', type: 'text', segments: textSegments },
    ],
  };
}
