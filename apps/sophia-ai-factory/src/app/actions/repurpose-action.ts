'use server';

import { getCurrentUser } from '@/seed/auth/better-auth-session';
import { getD1 } from '@/seed/db/client';
import { assertSafePublicHttpsUrl } from '@/seed/security/public-url-ssrf-guard';
import { getErrorMessage } from '@/seed/utils/to-error';
import {
  createRepurposeJob,
  getRepurposeJob,
  listRepurposeJobs,
  getRepurposeClips,
} from '@/seed/db/repositories/repurpose-jobs-repo';
import { inngest } from '@/seed/inngest/client';
import type { RepurposeJob, RepurposeClip } from '@/seed/db/repositories/repurpose-jobs-repo';

type ActionResult<T = unknown> =
  | { success: true; data: T }
  | { success: false; error: string };

export interface CreateRepurposeInput {
  sourceVideoId: string;
  videoUrl?: string;
  transcriptText?: string;
  clipPrompt?: string;
  targetDurationRangeSec?: { min: number; max: number };
  stripDeadAir?: boolean;
}

interface RepurposeTranscriptSegment {
  text: string;
  start_ms: number;
  end_ms: number;
}

const URL_SCHEME_PATTERN = /^[a-z][a-z0-9+.-]*:/i;
const TIMESTAMP_LINE_PATTERN = /^\[(?:(\d{1,2}):)?(\d{1,2}):(\d{2})\]\s*(.+)$/;
const WORDS_PER_SECOND = 2.5;
const MIN_SEGMENT_DURATION_MS = 1000;
const MAX_TRANSCRIPT_CHARS = 50_000;
const MAX_CLIP_PROMPT_CHARS = 240;
const MIN_TARGET_DURATION_SEC = 10;
const MAX_TARGET_MIN_DURATION_SEC = 45;
const MIN_TARGET_MAX_DURATION_SEC = 15;
const MAX_TARGET_MAX_DURATION_SEC = 90;
const MIN_DURATION_RANGE_SPAN_SEC = 4;

function stripControlChars(input: string): string {
  let out = '';
  for (let i = 0; i < input.length; i += 1) {
    const code = input.charCodeAt(i);
    out += code < 32 || code === 127 ? ' ' : input[i];
  }
  return out;
}

function sanitizeClipPrompt(raw?: string): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const cleaned = stripControlChars(raw).replace(/\s+/g, ' ').trim();
  if (!cleaned) return undefined;
  return Array.from(cleaned).slice(0, MAX_CLIP_PROMPT_CHARS).join('').trim();
}

function parseFiniteNumber(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : Number.NaN;
}

function sanitizeTargetDurationRangeSec(
  raw?: { min: number; max: number },
): { min: number; max: number } | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const rawMin = parseFiniteNumber(raw.min);
  const rawMax = parseFiniteNumber(raw.max);
  if (!Number.isFinite(rawMin) && !Number.isFinite(rawMax)) return undefined;

  const clampedMin = Number.isFinite(rawMin)
    ? Math.max(MIN_TARGET_DURATION_SEC, Math.min(MAX_TARGET_MIN_DURATION_SEC, Math.round(rawMin)))
    : 15;
  const maxFloor = Math.max(clampedMin + MIN_DURATION_RANGE_SPAN_SEC, MIN_TARGET_MAX_DURATION_SEC);
  const clampedMax = Number.isFinite(rawMax)
    ? Math.max(maxFloor, Math.min(MAX_TARGET_MAX_DURATION_SEC, Math.round(rawMax)))
    : Math.min(MAX_TARGET_MAX_DURATION_SEC, Math.max(maxFloor, 30));

  return { min: clampedMin, max: clampedMax };
}

function isUrlLike(value: string): boolean {
  return URL_SCHEME_PATTERN.test(value.trim());
}

function estimateDurationMs(text: string): number {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(MIN_SEGMENT_DURATION_MS, Math.round((words / WORDS_PER_SECOND) * 1000));
}

function parseTranscriptText(rawText?: string): RepurposeTranscriptSegment[] {
  if (!rawText || !rawText.trim()) return [];

  const lines = rawText
    .slice(0, MAX_TRANSCRIPT_CHARS)
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  if (lines.length === 0) return [];

  const parsed: Array<{ text: string; startMs: number | null }> = lines.map((line) => {
    const match = TIMESTAMP_LINE_PATTERN.exec(line);
    if (!match) return { text: line, startMs: null };
    const hours = match[1] ? Number(match[1]) : 0;
    const minutes = Number(match[2]);
    const seconds = Number(match[3]);
    const text = match[4].trim();
    return {
      text,
      startMs: (hours * 3600 + minutes * 60 + seconds) * 1000,
    };
  });

  const segments: RepurposeTranscriptSegment[] = [];
  let cursorMs = 0;

  for (let i = 0; i < parsed.length; i += 1) {
    const item = parsed[i];
    if (!item.text) continue;

    const startMs = item.startMs !== null ? item.startMs : cursorMs;
    const nextTimed = parsed[i + 1]?.startMs ?? null;
    const estimatedEnd = startMs + estimateDurationMs(item.text);
    const endMs =
      nextTimed !== null && nextTimed > startMs ? nextTimed : estimatedEnd;

    segments.push({
      text: item.text,
      start_ms: startMs,
      end_ms: endMs,
    });
    cursorMs = endMs;
  }

  return segments;
}

async function lookupWorkspaceVideoUrl(
  sourceVideoId: string,
  userId: string,
): Promise<string> {
  try {
    const db = await getD1();
    if (!db) return '';
    const row = await db
      .prepare('SELECT video_url, r2_key FROM videos WHERE id = ? AND user_id = ? LIMIT 1')
      .bind(sourceVideoId, userId)
      .first<{ video_url: string | null; r2_key: string | null }>();

    if (!row) return '';
    if (row.video_url) {
      return assertSafePublicHttpsUrl(row.video_url).toString();
    }
    return row.r2_key ?? '';
  } catch {
    return '';
  }
}

async function verifyWorkspaceVideoOwnership(
  sourceVideoId: string,
  userId: string,
): Promise<boolean> {
  try {
    const db = await getD1();
    if (!db) return false;
    const row = await db
      .prepare('SELECT id FROM videos WHERE id = ? AND user_id = ? LIMIT 1')
      .bind(sourceVideoId, userId)
      .first<{ id: string }>();
    return Boolean(row);
  } catch {
    return false;
  }
}

async function resolveVideoUrlForJob(
  sourceVideoId: string,
  userId: string,
  explicitVideoUrl?: string,
): Promise<string> {
  const trimmedExplicit = explicitVideoUrl?.trim();
  const trimmedSource = sourceVideoId.trim();

  if (trimmedExplicit) {
    const safeExplicit = assertSafePublicHttpsUrl(trimmedExplicit).toString();
    if (trimmedSource && !isUrlLike(trimmedSource)) {
      const owned = await verifyWorkspaceVideoOwnership(trimmedSource, userId);
      if (!owned) {
        throw new Error('Source video not found');
      }
    }
    return safeExplicit;
  }

  if (isUrlLike(trimmedSource)) {
    return assertSafePublicHttpsUrl(trimmedSource).toString();
  }

  return lookupWorkspaceVideoUrl(trimmedSource, userId);
}

export async function createRepurposeAction(
  sourceVideoIdOrInput: string | CreateRepurposeInput,
): Promise<ActionResult<{ jobId: string }>> {
  const user = await getCurrentUser();
  if (!user) return { success: false, error: 'Not authenticated' };

  const normalizedInput: CreateRepurposeInput =
    typeof sourceVideoIdOrInput === 'string'
      ? { sourceVideoId: sourceVideoIdOrInput }
      : sourceVideoIdOrInput;

  const sourceVideoId = normalizedInput.sourceVideoId?.trim() ?? '';
  const explicitVideoUrl = normalizedInput.videoUrl?.trim();

  if (!sourceVideoId && !explicitVideoUrl) {
    return { success: false, error: 'Source video ID or public HTTPS video URL is required' };
  }

  try {
    const resolvedVideoUrl = await resolveVideoUrlForJob(
      sourceVideoId,
      user.id,
      explicitVideoUrl,
    );
    const resolvedSourceId = sourceVideoId || resolvedVideoUrl;
    const transcript = parseTranscriptText(normalizedInput.transcriptText);
    const clipPrompt = sanitizeClipPrompt(normalizedInput.clipPrompt);
    const targetDurationRangeSec = sanitizeTargetDurationRangeSec(
      normalizedInput.targetDurationRangeSec,
    );
    const stripDeadAir =
      typeof normalizedInput.stripDeadAir === 'boolean'
        ? normalizedInput.stripDeadAir
        : undefined;

    const job = await createRepurposeJob({
      userId: user.id,
      sourceVideoId: resolvedSourceId,
    });

    await inngest.send({
      name: 'repurpose/analyze.requested',
      data: {
        jobId: job.id,
        userId: user.id,
        videoUrl: resolvedVideoUrl,
        transcript,
        ...(clipPrompt ? { clipPrompt } : {}),
        ...(targetDurationRangeSec ? { targetDurationRangeSec } : {}),
        ...(stripDeadAir !== undefined ? { stripDeadAir } : {}),
      },
    });

    return { success: true, data: { jobId: job.id } };
  } catch (err) {
    return { success: false, error: getErrorMessage(err) };
  }
}

export async function getRepurposeJobAction(
  jobId: string,
): Promise<ActionResult<{ job: RepurposeJob; clips: RepurposeClip[] }>> {
  const user = await getCurrentUser();
  if (!user) return { success: false, error: 'Not authenticated' };

  const job = await getRepurposeJob(jobId);
  if (!job || job.user_id !== user.id) return { success: false, error: 'Job not found' };

  const clips = await getRepurposeClips(jobId);
  return { success: true, data: { job, clips } };
}

export async function listRepurposeJobsAction(): Promise<ActionResult<RepurposeJob[]>> {
  const user = await getCurrentUser();
  if (!user) return { success: false, error: 'Not authenticated' };

  const jobs = await listRepurposeJobs(user.id);
  return { success: true, data: jobs };
}

export async function approveClipsAction(
  jobId: string,
  clipIds: string[],
): Promise<ActionResult<{ approved: number }>> {
  const user = await getCurrentUser();
  if (!user) return { success: false, error: 'Not authenticated' };

  const job = await getRepurposeJob(jobId);
  if (!job || job.user_id !== user.id) return { success: false, error: 'Job not found' };

  try {
    const resolvedVideoUrl = await resolveVideoUrlForJob(job.source_video_id, user.id);
    const clips = await getRepurposeClips(jobId);
    const approved = clips.filter((c) => clipIds.includes(c.id));

    for (const clip of approved) {
      await inngest.send({
        name: 'repurpose/clip.generate',
        data: {
          clipId: clip.id,
          jobId,
          videoUrl: resolvedVideoUrl,
          startMs: clip.start_ms,
          endMs: clip.end_ms,
          userId: user.id,
        },
      });
    }

    return { success: true, data: { approved: approved.length } };
  } catch (err) {
    return { success: false, error: getErrorMessage(err) };
  }
}
