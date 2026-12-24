import { inngest } from '@/seed/inngest/client';
import {
  updateRepurposeJobStatus,
  insertRepurposeClips,
} from '@/seed/db/repositories/repurpose-jobs-repo';
import { getD1 } from '@/seed/db/client';
import { resolveUserApiKey } from '@/tree/byok/resolve-user-api-key';
import {
  scoreHighlights,
  type HighlightClip,
  type ScoreHighlightsOptions,
  type TranscriptSegment,
} from '@/land/video/generation/highlight-scorer';
import { computeViralityScore99 } from '@/land/video/generation/highlight-scorer-prompt';
import { detectScenes } from '@/land/video/templates/scene-detector';
import {
  mergeClipBoundaries,
  type ClipTranscriptWord,
  type MergedClip,
} from '@/land/video/assembly/clip-boundary-merger';
import { logger } from '@/seed/utils/logger-utility';
import {
  assertSafePublicHttpsUrl,
  isSafePublicHttpsUrl,
} from '@/seed/security/public-url-ssrf-guard';
import { fetchRejectRedirects } from '@/seed/security/fetch-reject-redirects';
import {
  shouldAllowRequest,
  recordSuccess,
  recordFailure,
} from '@/seed/security/circuit-breaker';
import { classifyError, classifyHttpStatus } from '@/seed/types/failure-kind';

const FAL_WIZPER_ENDPOINT = 'https://fal.run/fal-ai/wizper';
const FAL_WIZPER_CIRCUIT_KEY = 'fal-wizper-stt';
const FAL_WIZPER_TIMEOUT_MS = 45_000;
const MAX_MS_PER_WORD = 900;
const BASE_SPOKEN_BUFFER_MS = 1_200;
const LEADING_SILENCE_TRIM_CAP_MS = 350;
const FILLER_TOKEN_RE = /^(?:u+h+m*|u+m+|e+r+m*|a+h+|e+h+|h+m+|ờ+m*|ừ+m*|à+|ơ+)$/i;

function isStandaloneFillerChunk(text: string): boolean {
  const tokens = text
    .normalize('NFC')
    .trim()
    .split(/[\s.,!?…\-–—;:()[\]"']+/)
    .filter(Boolean);
  if (tokens.length === 0) return true;
  return tokens.every((token) => FILLER_TOKEN_RE.test(token));
}

/**
 * Drops isolated hesitation/filler-only chunks ("uh", "um", "ờ", "ừm") and trims
 * leading/trailing dead-air overhang on multi-second chunks whose duration wildly
 * exceeds spoken word density (> words * 900ms + 1200ms).
 */
export function polishTranscriptSegmentsForSmoothClips(
  segments: TranscriptSegment[],
  stripDeadAir = true,
): TranscriptSegment[] {
  if (!stripDeadAir || segments.length === 0) {
    return segments.map((seg) => ({ ...seg }));
  }

  const polished: TranscriptSegment[] = [];

  for (const seg of segments) {
    const trimmedText = seg.text.trim();
    if (!trimmedText || isStandaloneFillerChunk(trimmedText)) {
      continue;
    }

    if (!Number.isFinite(seg.start) || !Number.isFinite(seg.end) || seg.end <= seg.start) {
      continue;
    }

    const durationMs = seg.end - seg.start;
    const wordCount = trimmedText.split(/\s+/).filter(Boolean).length;
    const maxSpokenWindowMs = wordCount * MAX_MS_PER_WORD + BASE_SPOKEN_BUFFER_MS;

    if (durationMs > maxSpokenWindowMs) {
      const overhangMs = durationMs - maxSpokenWindowMs;
      const leadingTrimMs =
        seg.start > 0 && overhangMs >= 2_000
          ? Math.min(LEADING_SILENCE_TRIM_CAP_MS, Math.round(overhangMs * 0.1))
          : 0;
      const nextStart = seg.start + leadingTrimMs;
      const nextEnd = Math.max(nextStart + 1, Math.min(seg.end, nextStart + maxSpokenWindowMs));
      polished.push({ text: trimmedText, start: nextStart, end: nextEnd });
      continue;
    }

    polished.push({ text: trimmedText, start: seg.start, end: seg.end });
  }

  return polished;
}

interface WizperChunk {
  text?: unknown;
  timestamp?: unknown;
}

interface WizperResponse {
  chunks?: WizperChunk[];
}

function buildPublicR2Url(r2Key: string): string | null {
  const baseRaw =
    process.env.R2_PUBLIC_BASE_URL?.trim() ||
    (process.env.R2_PUBLIC_HOSTNAME?.trim()
      ? `https://${process.env.R2_PUBLIC_HOSTNAME.trim()}`
      : '');
  if (!baseRaw) return null;
  const candidate = `${baseRaw.replace(/\/+$/, '')}/${r2Key.replace(/^\/+/, '')}`;
  return isSafePublicHttpsUrl(candidate) ? candidate : null;
}

async function resolveEffectiveVideoUrl(
  jobId: string,
  userId: string,
  eventVideoUrl: string,
): Promise<string> {
  if (eventVideoUrl && isSafePublicHttpsUrl(eventVideoUrl)) {
    return eventVideoUrl.trim();
  }

  try {
    const db = await getD1();
    if (!db) return eventVideoUrl;

    const job = await db
      .prepare('SELECT source_video_id FROM repurpose_jobs WHERE id = ? AND user_id = ? LIMIT 1')
      .bind(jobId, userId)
      .first<{ source_video_id: string }>();

    const sourceId = job?.source_video_id?.trim();
    if (!sourceId) return eventVideoUrl;
    if (isSafePublicHttpsUrl(sourceId)) return sourceId;

    const video = await db
      .prepare('SELECT video_url, r2_key FROM videos WHERE id = ? AND user_id = ? LIMIT 1')
      .bind(sourceId, userId)
      .first<{ video_url: string | null; r2_key: string | null }>();

    if (video?.video_url && isSafePublicHttpsUrl(video.video_url)) {
      return video.video_url.trim();
    }
    if (video?.r2_key) {
      const publicUrl = buildPublicR2Url(video.r2_key);
      if (publicUrl) return publicUrl;
    }
  } catch (err) {
    logger.warn('[repurpose-analyze] Failed to resolve source video URL from D1', {
      jobId,
      error: err instanceof Error ? err.message : String(err),
    });
  }

  return eventVideoUrl;
}

function parseWizperChunks(chunks: WizperChunk[] | undefined): TranscriptSegment[] {
  if (!Array.isArray(chunks)) return [];
  const segments: TranscriptSegment[] = [];

  for (const chunk of chunks) {
    if (typeof chunk?.text !== 'string' || !chunk.text.trim()) continue;
    if (!Array.isArray(chunk.timestamp) || chunk.timestamp.length < 2) continue;

    const rawStart = chunk.timestamp[0];
    const rawEnd = chunk.timestamp[1];
    if (typeof rawStart !== 'number' || !Number.isFinite(rawStart)) continue;

    const endSec =
      typeof rawEnd === 'number' && Number.isFinite(rawEnd) && rawEnd > rawStart
        ? rawEnd
        : rawStart + 2;
    const startMs = Math.max(0, Math.round(rawStart * 1000));
    const endMs = Math.max(startMs + 1, Math.round(endSec * 1000));

    segments.push({ text: chunk.text.trim(), start: startMs, end: endMs });
  }

  return segments;
}

async function transcribeWithFalWizper(
  userId: string,
  audioUrl: string,
): Promise<TranscriptSegment[]> {
  try {
    assertSafePublicHttpsUrl(audioUrl);
    assertSafePublicHttpsUrl(FAL_WIZPER_ENDPOINT);
  } catch (err) {
    logger.warn('[repurpose-analyze] Blocked unsafe URL for fal-ai/wizper STT', {
      userId,
      error: err instanceof Error ? err.message : String(err),
    });
    return [];
  }

  const falKey = await resolveUserApiKey(userId, 'fal-ai');
  if (!falKey) {
    logger.warn('[repurpose-analyze] No FAL_KEY configured for auto-transcription', { userId });
    return [];
  }

  if (!shouldAllowRequest(FAL_WIZPER_CIRCUIT_KEY, userId)) {
    logger.warn('[repurpose-analyze] Circuit breaker open for fal-wizper-stt', { userId });
    return [];
  }

  try {
    const response = await fetchRejectRedirects(FAL_WIZPER_ENDPOINT, {
      method: 'POST',
      headers: {
        Authorization: `Key ${falKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        audio_url: audioUrl,
        task: 'transcribe',
        chunk_level: 'segment',
      }),
      signal: AbortSignal.timeout(FAL_WIZPER_TIMEOUT_MS),
    });

    if (!response.ok) {
      recordFailure(FAL_WIZPER_CIRCUIT_KEY, classifyHttpStatus(response.status), userId);
      logger.warn('[repurpose-analyze] fal-ai/wizper HTTP error', {
        userId,
        status: response.status,
      });
      return [];
    }

    const data = (await response.json()) as WizperResponse;
    recordSuccess(FAL_WIZPER_CIRCUIT_KEY, userId);
    return parseWizperChunks(data.chunks);
  } catch (err) {
    recordFailure(FAL_WIZPER_CIRCUIT_KEY, classifyError(err), userId);
    logger.warn('[repurpose-analyze] fal-ai/wizper transcription failed', {
      userId,
      error: err instanceof Error ? err.message : String(err),
    });
    return [];
  }
}

type EnrichedManifestClip = MergedClip & {
  virality_score_99: number;
  prompt_match_score?: number;
};

function findMatchingHighlight(
  clip: MergedClip,
  highlights: HighlightClip[],
): HighlightClip | undefined {
  return (
    highlights.find((h) => h.title === clip.title && Math.abs(h.start_ms - clip.start_ms) <= 5_000) ??
    highlights.find((h) => h.title === clip.title)
  );
}

function enrichMergedClipsWithVirality(
  mergedClips: MergedClip[],
  highlights: HighlightClip[],
): EnrichedManifestClip[] {
  return mergedClips.map((c) => {
    const matchedHighlight = findMatchingHighlight(c, highlights);
    const viralityScore99 =
      matchedHighlight?.virality_score_99 ??
      computeViralityScore99({
        hook: c.hook_score ?? c.score,
        pacing: c.pacing_score ?? c.score,
        retention: c.retention_score ?? c.score,
        cta: c.cta_score ?? c.score,
        promptMatch: matchedHighlight?.prompt_match_score ?? c.score,
      });

    return {
      ...c,
      virality_score_99: viralityScore99,
      ...(matchedHighlight?.prompt_match_score !== undefined
        ? { prompt_match_score: matchedHighlight.prompt_match_score }
        : {}),
    };
  });
}

export const repurposeAnalyze = inngest.createFunction(
  { id: 'repurpose-analyze', retries: 2 },
  { event: 'repurpose/analyze.requested' },
  async ({ event, step }) => {
    const {
      jobId,
      userId,
      videoUrl,
      transcript: rawTranscript,
      clipPrompt,
      targetDurationRangeSec,
      stripDeadAir,
    } = event.data;

    let effectiveVideoUrl = videoUrl;
    let transcript: TranscriptSegment[] = rawTranscript.map((t) => ({
      text: t.text,
      start: t.start_ms,
      end: t.end_ms,
    }));

    if (transcript.length === 0) {
      const resolved = await step.run('resolve-and-transcribe-source', async () => {
        const resolvedUrl = await resolveEffectiveVideoUrl(jobId, userId, videoUrl);
        if (!resolvedUrl || !isSafePublicHttpsUrl(resolvedUrl)) {
          return { effectiveVideoUrl: resolvedUrl, transcript: [] as TranscriptSegment[] };
        }
        const autoTranscript = await transcribeWithFalWizper(userId, resolvedUrl);
        return { effectiveVideoUrl: resolvedUrl, transcript: autoTranscript };
      });
      effectiveVideoUrl = resolved.effectiveVideoUrl;
      transcript = resolved.transcript;
    }

    const polishedTranscript = polishTranscriptSegmentsForSmoothClips(
      transcript,
      stripDeadAir === true,
    );

    const validTargetMin =
      targetDurationRangeSec &&
      typeof targetDurationRangeSec.min === 'number' &&
      Number.isFinite(targetDurationRangeSec.min) &&
      targetDurationRangeSec.min > 0
        ? targetDurationRangeSec.min * 1000
        : undefined;
    const validTargetMax =
      targetDurationRangeSec &&
      typeof targetDurationRangeSec.max === 'number' &&
      Number.isFinite(targetDurationRangeSec.max) &&
      targetDurationRangeSec.max > 0
        ? targetDurationRangeSec.max * 1000
        : undefined;

    const scoreOptions: ScoreHighlightsOptions | undefined =
      clipPrompt || validTargetMin !== undefined || validTargetMax !== undefined
        ? {
            ...(clipPrompt ? { clipPrompt } : {}),
            ...(validTargetMin !== undefined ? { targetMinMs: validTargetMin } : {}),
            ...(validTargetMax !== undefined ? { targetMaxMs: validTargetMax } : {}),
          }
        : undefined;

    const [scenes, highlights] = await Promise.all([
      step.run('detect-scenes', async () => {
        return detectScenes(effectiveVideoUrl, polishedTranscript);
      }),
      step.run('score-highlights', async () => {
        return scoreOptions
          ? scoreHighlights(userId, polishedTranscript, scoreOptions)
          : scoreHighlights(userId, polishedTranscript);
      }),
    ]);

    const mergedClips = await step.run('merge-boundaries', async () => {
      const words: ClipTranscriptWord[] = polishedTranscript.map((t) => ({
        text: t.text,
        start: t.start,
        end: t.end,
        confidence: 1.0,
      }));
      return mergeClipBoundaries(highlights, scenes, words);
    });

    await step.run('save-manifest', async () => {
      const manifestClips = enrichMergedClipsWithVirality(mergedClips, highlights);

      const clips = manifestClips.map((c, i) => ({
        clipIndex: i,
        startMs: c.start_ms,
        endMs: c.end_ms,
        score: c.score,
        title: c.title,
      }));

      await insertRepurposeClips(jobId, clips);
      await updateRepurposeJobStatus(jobId, 'clips_ready', {
        clipManifest: JSON.stringify(manifestClips),
        totalClips: manifestClips.length,
      });

      logger.info('[repurpose-analyze] Clips ready', { jobId, count: manifestClips.length });
    });

    return { jobId, clipCount: mergedClips.length };
  },
);
