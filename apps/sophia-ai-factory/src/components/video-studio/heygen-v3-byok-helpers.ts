'use client';

/**
 * API helpers and outcome resolvers for HeyGen v3 BYOK Quick Video Studio.
 *
 * @module components/video-studio/heygen-v3-byok-helpers
 */

import { getCsrfHeaders } from '@/seed/security/use-csrf-token';
import type { StudioCopy, StudioLocale, VideoPlatform } from './heygen-v3-byok-copy';

export { getStudioCopy, type StudioCopy, type StudioLocale, type VideoPlatform } from './heygen-v3-byok-copy';

export type StudioPhase = 'idle' | 'submitting' | 'rendering' | 'completed' | 'error';

export const HEYGEN_POLL_INTERVAL_MS = 5000;

export interface HeygenAvatarOption {
  avatar_id: string;
  name: string;
  gender?: string;
  preview_image_url?: string;
}

export interface AutoVideoResponse {
  missionId?: string;
  status?: 'succeeded' | 'render_queued' | 'blocked' | 'failed';
  blockReason?: string;
  error?: string;
  message?: string;
  video?: {
    videoId: string;
    heygenJobId: string;
    status: 'processing' | 'completed';
    videoUrl?: string;
  };
}

export interface HeygenStatusResponse {
  status?: 'pending' | 'processing' | 'completed' | 'failed';
  video_url?: string | null;
  thumbnail_url?: string | null;
  duration_sec?: number | null;
  error?: string | null;
}

export interface SubmitAutoVideoParams {
  topic: string;
  niche: string;
  platform: VideoPlatform;
  language: StudioLocale;
  avatarId: string;
}

export interface SubmissionOutcome {
  phase: StudioPhase;
  videoId: string | null;
  heygenJobId: string | null;
  errorMessage: string | null;
  needsByok: boolean;
}

export function buildVideoStreamUrl(videoId: string): string {
  return `/api/videos/${encodeURIComponent(videoId)}/url`;
}

export async function fetchHeygenAvatars(): Promise<{
  avatars: HeygenAvatarOption[];
  unavailable: boolean;
}> {
  try {
    const res = await fetch('/api/heygen/avatars', { cache: 'no-store' });
    if (!res.ok) return { avatars: [], unavailable: true };
    const data = (await res.json()) as { avatars?: HeygenAvatarOption[] };
    const avatars = Array.isArray(data.avatars) ? data.avatars : [];
    return { avatars, unavailable: avatars.length === 0 };
  } catch {
    return { avatars: [], unavailable: true };
  }
}

export async function submitAutoVideoMission(
  params: SubmitAutoVideoParams,
): Promise<{ ok: boolean; status: number; data: AutoVideoResponse }> {
  const payload: Record<string, unknown> = {
    topic: params.topic.trim(),
    primaryLanguage: params.language,
    keywords: [params.platform],
  };
  if (params.niche.trim()) payload.nicheHint = params.niche.trim();
  if (params.avatarId) payload.avatarId = params.avatarId;

  const res = await fetch('/api/missions/auto-video', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...getCsrfHeaders(),
    },
    body: JSON.stringify(payload),
  });

  let data: AutoVideoResponse = {};
  try {
    data = (await res.json()) as AutoVideoResponse;
  } catch {
    data = {};
  }
  return { ok: res.ok, status: res.status, data };
}

export function resolveSubmissionOutcome(
  result: { ok: boolean; status: number; data: AutoVideoResponse },
  copy: StudioCopy,
): SubmissionOutcome {
  const { ok, status, data } = result;
  const isMissingByok =
    status === 412 || data.error === 'BYOK_REQUIRED' || data.blockReason === 'NO_BYOK';

  if (isMissingByok) {
    return {
      phase: 'error',
      videoId: null,
      heygenJobId: null,
      errorMessage: data.message || copy.errorMissingByok,
      needsByok: true,
    };
  }
  if (!ok || !data.video?.videoId) {
    return {
      phase: 'error',
      videoId: null,
      heygenJobId: null,
      errorMessage: data.message || data.error || copy.errorGeneric,
      needsByok: false,
    };
  }
  if (data.video.status === 'completed') {
    return {
      phase: 'completed',
      videoId: data.video.videoId,
      heygenJobId: data.video.heygenJobId,
      errorMessage: null,
      needsByok: false,
    };
  }
  return {
    phase: 'rendering',
    videoId: data.video.videoId,
    heygenJobId: data.video.heygenJobId,
    errorMessage: null,
    needsByok: false,
  };
}
