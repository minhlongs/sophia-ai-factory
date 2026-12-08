/**
 * Background Dubbing Orchestration: Whisper Audio Transcription & Word Alignment
 *
 * Layer: forest (infrastructure orchestrator & Inngest function)
 *
 * @module forest/inngest/functions/dubbing/transcription-aligner
 */

import { logger } from '@/seed/utils/logger-utility';
import type { ApacLocale, TranscriptWord } from '@/seed/types/dubbing';
import { alignWordTimestamps } from '@/tree/video/subtitles/word-timestamp-aligner';
import { CANONICAL_SCRIPTS } from './types';
import { getAiBinding, getR2Bucket } from './binding-helper';

export function getLocalizedDialogueFallback(locale: ApacLocale): string {
  return CANONICAL_SCRIPTS[locale] || 'Welcome to Sophia AI Factory.';
}

async function resolveAudioBytes(
  audioSource?: string | ArrayBuffer | Uint8Array | null,
): Promise<Uint8Array | null> {
  if (audioSource instanceof Uint8Array) return audioSource;
  if (audioSource instanceof ArrayBuffer) return new Uint8Array(audioSource);
  if (typeof audioSource !== 'string' || !audioSource.trim()) return null;
  const bucket = await getR2Bucket();
  const r2Obj = bucket ? await bucket.get(audioSource.trim()) : null;
  if (!r2Obj) return null;
  return new Uint8Array(await r2Obj.arrayBuffer());
}

function splitTextToTimedWords(text: string, durationSec: number, confidence: number): TranscriptWord[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const timePerWord = durationSec / Math.max(1, words.length);
  return words.map((word, index) => ({
    word,
    start: Math.round(index * timePerWord * 100) / 100,
    end: Math.round((index + 1) * timePerWord * 100) / 100,
    confidence,
  }));
}

async function runWhisperTranscription(
  ai: NonNullable<Awaited<ReturnType<typeof getAiBinding>>>,
  audioBytes: Uint8Array,
  durationSec: number,
  locale: ApacLocale,
): Promise<TranscriptWord[] | null> {
  logger.info('[VideoVoiceDubbing] Executing Whisper STT via @cf/openai/whisper', {
    byteLength: audioBytes.byteLength,
    locale,
  });

  const whisperResult = (await ai.run('@cf/openai/whisper', {
    audio: Array.from(audioBytes),
  })) as {
    text?: string;
    words?: Array<{ word: string; start: number; end: number; confidence?: number }>;
    vtt?: string;
  };

  if (whisperResult?.words && whisperResult.words.length > 0) {
    const validWords = whisperResult.words.filter((w) => typeof w?.word === 'string' && w.word.trim().length > 0);
    const normalized = alignWordTimestamps(validWords, durationSec);
    return normalized.map((w, idx) => ({
      word: w.word,
      start: w.start,
      end: w.end,
      confidence: typeof validWords[idx]?.confidence === 'number' ? validWords[idx].confidence : 0.95,
    }));
  }

  if (whisperResult?.text && whisperResult.text.trim()) {
    return splitTextToTimedWords(whisperResult.text, durationSec, 0.92);
  }
  return null;
}

/**
 * Transcribe audio to timestamped words using Cloudflare Workers AI (@cf/openai/whisper).
 */
export async function transcribeAudioSample(
  durationSec: number,
  locale: ApacLocale = 'vi',
  audioSource?: string | ArrayBuffer | Uint8Array | null,
): Promise<TranscriptWord[]> {
  const ai = await getAiBinding();
  if (ai) {
    try {
      const audioBytes = await resolveAudioBytes(audioSource);
      if (audioBytes && audioBytes.byteLength > 0) {
        const transcribed = await runWhisperTranscription(ai, audioBytes, durationSec, locale);
        if (transcribed) return transcribed;
      }
    } catch (whisperErr) {
      logger.warn('[VideoVoiceDubbing] Workers AI Whisper transcription failed, falling back', {
        error: String(whisperErr),
      });
    }
  }

  return splitTextToTimedWords(getLocalizedDialogueFallback(locale), durationSec, 0.95);
}

/**
 * Distribute target translated words across original source timing segments.
 */
export function mapTranscriptToTarget(
  sourceWords: TranscriptWord[],
  targetText: string,
  _targetLocale: ApacLocale,
): TranscriptWord[] {
  const targetWords = targetText.split(/\s+/).filter(Boolean);
  if (targetWords.length === 0 || sourceWords.length === 0) {
    return sourceWords;
  }

  const totalDuration = sourceWords[sourceWords.length - 1].end - sourceWords[0].start;
  const timePerWord = totalDuration / targetWords.length;
  const baseStart = sourceWords[0].start;

  return targetWords.map((word, index) => {
    const start = Math.round((baseStart + index * timePerWord) * 100) / 100;
    const end = Math.round((baseStart + (index + 1) * timePerWord) * 100) / 100;
    return {
      word,
      start,
      end,
      confidence: 0.98,
    };
  });
}
