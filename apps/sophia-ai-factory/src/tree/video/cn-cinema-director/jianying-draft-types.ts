/**
 * Multi-Track NLE Timeline & CapCut / JianYing Draft Schema Types
 *
 * Layer: tree (pure types — zero runtime code)
 * @module tree/video/cn-cinema-director/jianying-draft-types
 */

export interface TimelineVideoClip {
  id: string;
  name: string;
  sourceUri: string;
  startMs: number;
  durationMs: number;
  sourceOffsetMs?: number;
  lane?: number;
  scale?: number;
  opacity?: number;
}

export interface TimelineAudioClip {
  id: string;
  name: string;
  sourceUri: string;
  startMs: number;
  durationMs: number;
  sourceOffsetMs?: number;
  volumeDb?: number;
  lane?: number;
}

export interface TimelineSubtitleCue {
  id: string;
  text: string;
  startMs: number;
  durationMs: number;
  stylePreset?: 'douyin_bold' | 'cinema_clean' | 'coupon_toast';
}

export interface CinemaTimelineInput {
  projectId: string;
  title: string;
  width?: number;
  height?: number;
  fps?: number;
  videoTracks: readonly TimelineVideoClip[];
  audioTracks: readonly TimelineAudioClip[];
  subtitleCues: readonly TimelineSubtitleCue[];
}

export interface JianYingTimeRangeUs {
  start: number;
  duration: number;
}

export interface JianYingSegment {
  id: string;
  material_id: string;
  target_timerange: JianYingTimeRangeUs;
  source_timerange: JianYingTimeRangeUs;
  visible: boolean;
  volume?: number;
}

export interface JianYingDraftContent {
  id: string;
  name: string;
  version: number;
  fps: number;
  duration: number;
  canvas_config: {
    width: number;
    height: number;
    ratio: string;
  };
  materials: {
    videos: Array<{
      id: string;
      material_name: string;
      path: string;
      type: 'video';
      width: number;
      height: number;
      duration: number;
    }>;
    audios: Array<{
      id: string;
      name: string;
      path: string;
      type: 'extract_music';
      duration: number;
    }>;
    texts: Array<{
      id: string;
      content: string;
      type: 'subtitle';
      style_preset: string;
    }>;
  };
  tracks: Array<{
    id: string;
    type: 'video' | 'audio' | 'text';
    segments: JianYingSegment[];
  }>;
}
