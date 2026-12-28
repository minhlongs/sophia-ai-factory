/**
 * PTS-Bounded Temporal Chunk Dense Captioning & Adjacent Continuous-Scene CA-RAG Merger
 *
 * Clean-room Apache-2.0 port adapted idiomatically to TypeScript from:
 * - NVIDIA-AI-Blueprints/video-search-and-summarization (Apache-2.0 License):
 *   https://github.com/NVIDIA-AI-Blueprints/video-search-and-summarization
 *   (INIT_SUMMARIZE_PROMPT / CA-RAG `<start_pts>..<end_pts>` temporal chunking & continuous-scene merging)
 *
 * Pure `tree`-layer module: zero external npm/Python runtime dependencies, zero GPU/Slurm/Docker bloat.
 *
 * @module tree/mcp-video-agent/deep-research/pts-temporal-chunk-autopsy
 */

export interface RawTemporalVideoChunk {
  readonly startPtsSec: number;
  readonly endPtsSec: number;
  readonly subject: string;
  readonly visualAction: string;
  readonly onScreenText?: string;
  readonly spokenBeat?: string;
}

export interface MergedPtsAutopsySegment {
  readonly ptsTag: string;
  readonly startPtsSec: number;
  readonly endPtsSec: number;
  readonly durationSec: number;
  readonly subject: string;
  readonly visualAction: string;
  readonly onScreenText?: string;
  readonly spokenBeat?: string;
  readonly mergedChunkCount: number;
}

export interface PtsTemporalAutopsyResult {
  readonly segments: readonly MergedPtsAutopsySegment[];
  readonly hookFirst3SecBeats: readonly MergedPtsAutopsySegment[];
  readonly totalDurationSec: number;
  readonly mergedCount: number;
  readonly droppedInvalidCount: number;
}

function roundPts(sec: number): number {
  return Math.round(sec * 1000) / 1000;
}

export function formatPtsValue(sec: number): string {
  const rounded = roundPts(sec);
  return Number.isInteger(rounded) ? rounded.toFixed(1) : String(rounded);
}

export function formatPtsRangeTag(startPtsSec: number, endPtsSec: number): string {
  return `<${formatPtsValue(startPtsSec)}..${formatPtsValue(endPtsSec)}>`;
}

function normalizeSubjectKey(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/^subject:/, '')
    .replace(/\s+/g, ' ');
}

function normalizeSubjectDisplay(raw: string): string {
  const cleaned = raw.trim().replace(/\s+/g, ' ');
  return cleaned.length > 0 ? cleaned : 'scene';
}

function mergeDistinctText(prev: string | undefined, next: string | undefined): string | undefined {
  const a = prev?.trim() ?? '';
  const b = next?.trim() ?? '';
  if (!a && !b) return undefined;
  if (!a) return b;
  if (!b) return a;
  if (a.toLowerCase() === b.toLowerCase() || a.toLowerCase().includes(b.toLowerCase())) {
    return a;
  }
  return `${a}; ${b}`;
}

function extractSubjectAndAction(body: string): { subject: string; visualAction: string } {
  const trimmed = body.trim();
  const explicitSubject = /^(subject:[a-z0-9_.-]+)\s*[:\-–—]?\s*(.+)$/i.exec(trimmed);
  if (explicitSubject) {
    return {
      subject: explicitSubject[1].toLowerCase(),
      visualAction: explicitSubject[2].trim(),
    };
  }
  const colonSplit = /^([a-z0-9][a-z0-9 _.-]{1,40}):\s+(.+)$/i.exec(trimmed);
  if (colonSplit) {
    return {
      subject: colonSplit[1].trim(),
      visualAction: colonSplit[2].trim(),
    };
  }
  return {
    subject: 'scene',
    visualAction: trimmed,
  };
}

/**
 * Parse PTS-tagged dense caption lines in either NVIDIA VSS `<start> event <end>`,
 * `<start..end> event`, or `**start-end** event` format.
 * Rejects untagged or invalid-bound (`!(0 <= start < end)`) hallucinated lines.
 */
export function parsePtsTaggedCaptionLines(rawText: string): RawTemporalVideoChunk[] {
  if (typeof rawText !== 'string' || !rawText.trim()) {
    return [];
  }
  const chunks: RawTemporalVideoChunk[] = [];
  const lines = rawText.split(/\r?\n/);

  for (const rawLine of lines) {
    const line = rawLine.trim().replace(/^[-*•]\s+/, '');
    if (!line) continue;

    let startPtsSec = Number.NaN;
    let endPtsSec = Number.NaN;
    let body = '';

    // Format 1: <10.5> event description <11.5>
    const vssBracketMatch = /^<(\d+(?:\.\d+)?)>\s*(.+?)\s*<(\d+(?:\.\d+)?)>$/.exec(line);
    // Format 2: <0.0..1.5> event description
    const rangeTagMatch = /^<(\d+(?:\.\d+)?)\.\.(\d+(?:\.\d+)?)>\s*(.+)$/.exec(line);
    // Format 3: **0.0-1.5** event description (or **0.0 - 1.5** / **0.0..1.5**)
    const boldRangeMatch = /^\*\*(\d+(?:\.\d+)?)\s*(?:-|\.\.|–|—)\s*(\d+(?:\.\d+)?)\*\*\s*[:\-–—]?\s*(.+)$/.exec(line);

    if (vssBracketMatch) {
      startPtsSec = Number(vssBracketMatch[1]);
      body = vssBracketMatch[2].trim();
      endPtsSec = Number(vssBracketMatch[3]);
    } else if (rangeTagMatch) {
      startPtsSec = Number(rangeTagMatch[1]);
      endPtsSec = Number(rangeTagMatch[2]);
      body = rangeTagMatch[3].trim();
    } else if (boldRangeMatch) {
      startPtsSec = Number(boldRangeMatch[1]);
      endPtsSec = Number(boldRangeMatch[2]);
      body = boldRangeMatch[3].trim();
    } else {
      continue;
    }

    if (
      !Number.isFinite(startPtsSec) ||
      !Number.isFinite(endPtsSec) ||
      startPtsSec < 0 ||
      endPtsSec <= startPtsSec ||
      !body
    ) {
      continue;
    }

    const { subject, visualAction } = extractSubjectAndAction(body);
    if (!visualAction) continue;

    chunks.push({
      startPtsSec: roundPts(startPtsSec),
      endPtsSec: roundPts(endPtsSec),
      subject,
      visualAction,
    });
  }

  return chunks;
}

interface NormalizedWorkingChunk {
  startPtsSec: number;
  endPtsSec: number;
  subject: string;
  subjectKey: string;
  visualAction: string;
  onScreenText?: string;
  spokenBeat?: string;
}

function validateAndNormalizeRawChunk(chunk: RawTemporalVideoChunk): NormalizedWorkingChunk | null {
  if (
    !chunk ||
    !Number.isFinite(chunk.startPtsSec) ||
    !Number.isFinite(chunk.endPtsSec) ||
    chunk.startPtsSec < 0 ||
    chunk.endPtsSec <= chunk.startPtsSec
  ) {
    return null;
  }
  const visualAction = typeof chunk.visualAction === 'string' ? chunk.visualAction.trim() : '';
  if (!visualAction) return null;
  const subject = normalizeSubjectDisplay(chunk.subject ?? '');
  return {
    startPtsSec: roundPts(chunk.startPtsSec),
    endPtsSec: roundPts(chunk.endPtsSec),
    subject,
    subjectKey: normalizeSubjectKey(subject),
    visualAction,
    onScreenText: chunk.onScreenText?.trim() || undefined,
    spokenBeat: chunk.spokenBeat?.trim() || undefined,
  };
}

function shouldMergeAdjacentChunks(
  prev: NormalizedWorkingChunk | undefined,
  item: NormalizedWorkingChunk,
  safeGapSec: number,
): boolean {
  if (!prev) return false;
  const gapSec = roundPts(item.startPtsSec - prev.endPtsSec);
  if (gapSec > safeGapSec) return false;
  return prev.subjectKey === item.subjectKey || prev.visualAction.toLowerCase() === item.visualAction.toLowerCase();
}

/**
 * Sort, validate, and CA-RAG merge adjacent continuous-scene PTS chunks separated by <= `maxMergeGapSec` (default 0.3s).
 * Extracts `hookFirst3SecBeats` (`startPtsSec < 3.0`) for viral/ad autopsies.
 */
export function normalizeAndMergePtsVideoChunks(
  chunks: readonly RawTemporalVideoChunk[],
  maxMergeGapSec = 0.3,
): PtsTemporalAutopsyResult {
  const safeGapSec = Number.isFinite(maxMergeGapSec) && maxMergeGapSec >= 0 ? maxMergeGapSec : 0.3;
  let droppedInvalidCount = 0;
  const valid: NormalizedWorkingChunk[] = [];

  for (const chunk of chunks) {
    const normalized = validateAndNormalizeRawChunk(chunk);
    if (!normalized) {
      droppedInvalidCount += 1;
    } else {
      valid.push(normalized);
    }
  }

  valid.sort((a, b) => a.startPtsSec - b.startPtsSec || a.endPtsSec - b.endPtsSec);

  const working: Array<NormalizedWorkingChunk & { mergedChunkCount: number }> = [];
  let mergedCount = 0;

  for (const item of valid) {
    const prev = working[working.length - 1];
    if (prev && shouldMergeAdjacentChunks(prev, item, safeGapSec)) {
      prev.endPtsSec = roundPts(Math.max(prev.endPtsSec, item.endPtsSec));
      prev.visualAction = mergeDistinctText(prev.visualAction, item.visualAction) ?? prev.visualAction;
      prev.onScreenText = mergeDistinctText(prev.onScreenText, item.onScreenText);
      prev.spokenBeat = mergeDistinctText(prev.spokenBeat, item.spokenBeat);
      prev.mergedChunkCount += 1;
      mergedCount += 1;
    } else {
      working.push({ ...item, mergedChunkCount: 1 });
    }
  }

  const segments: MergedPtsAutopsySegment[] = working.map((seg) => ({
    ptsTag: formatPtsRangeTag(seg.startPtsSec, seg.endPtsSec),
    startPtsSec: seg.startPtsSec,
    endPtsSec: seg.endPtsSec,
    durationSec: roundPts(seg.endPtsSec - seg.startPtsSec),
    subject: seg.subject,
    visualAction: seg.visualAction,
    ...(seg.onScreenText ? { onScreenText: seg.onScreenText } : {}),
    ...(seg.spokenBeat ? { spokenBeat: seg.spokenBeat } : {}),
    mergedChunkCount: seg.mergedChunkCount,
  }));

  const hookFirst3SecBeats = segments.filter((seg) => seg.startPtsSec < 3.0);
  const totalDurationSec =
    segments.length > 0 ? roundPts(segments[segments.length - 1].endPtsSec - segments[0].startPtsSec) : 0;

  return {
    segments,
    hookFirst3SecBeats,
    totalDurationSec,
    mergedCount,
    droppedInvalidCount,
  };
}
