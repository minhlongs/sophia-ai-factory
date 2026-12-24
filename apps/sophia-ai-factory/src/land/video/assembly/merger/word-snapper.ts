/**
 * Word and sentence boundary snapping for video transcripts
 *
 * @module land/video/assembly/merger/word-snapper
 */

import { SENTENCE_TOLERANCE_MS, type ClipTranscriptWord } from './types';

function collectSentenceBoundaries(words: ClipTranscriptWord[]): {
  starts: number[];
  ends: number[];
} {
  const starts: number[] = [words[0].start];
  const ends: number[] = [];

  for (let i = 0; i < words.length; i++) {
    const word = words[i];
    if (/[.!?]$/.test(word.text.trim())) {
      ends.push(word.end);
      if (i + 1 < words.length) {
        starts.push(words[i + 1].start);
      }
    }
  }

  const lastEnd = words[words.length - 1].end;
  if (!ends.includes(lastEnd)) {
    ends.push(lastEnd);
  }
  return { starts, ends };
}

function findClosestValue(target: number, candidates: number[], maxTolerance = Infinity): number | null {
  let best: number | null = null;
  let minDiff = Infinity;
  for (const val of candidates) {
    const diff = Math.abs(target - val);
    if (diff <= maxTolerance && diff < minDiff) {
      minDiff = diff;
      best = val;
    }
  }
  return best;
}

export function snapToWordOrSentenceBoundary(
  ms: number,
  words: ClipTranscriptWord[],
  isStart: boolean,
): number {
  if (words.length === 0) return ms;

  const { starts, ends } = collectSentenceBoundaries(words);
  const sentenceCandidates = isStart ? starts : ends;
  const snappedSentence = findClosestValue(ms, sentenceCandidates, SENTENCE_TOLERANCE_MS);
  if (snappedSentence !== null) return snappedSentence;

  const wordCandidates = words.map((w) => (isStart ? w.start : w.end));
  return findClosestValue(ms, wordCandidates) ?? ms;
}
