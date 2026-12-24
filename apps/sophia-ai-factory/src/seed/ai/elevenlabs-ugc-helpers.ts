/**
 * ElevenLabs UGC Voice Profile, Inline Emotional Audio Cue Helpers,
 * and Character-to-Word Alignment Parser.
 *
 * Layer: seed (pure primitives, zero external dependencies).
 * @module seed/ai/elevenlabs-ugc-helpers
 */

export const ELEVENLABS_V4_MODEL_ID = 'eleven_v4';
export const ELEVENLABS_V4_TURBO_MODEL_ID = 'eleven_v4_turbo';
export const ELEVENLABS_V3_MODEL_ID = 'eleven_v3';
export const ELEVENLABS_V2_MODEL_ID = 'eleven_multilingual_v2';

export const DEPRECATED_OPENAI_TTS_MODELS = ['tts-1', 'tts-1-hd'] as const;
export type DeprecatedOpenAiTtsModel = (typeof DEPRECATED_OPENAI_TTS_MODELS)[number];

const DEPRECATED_TTS_MODEL_SET: ReadonlySet<string> = new Set(DEPRECATED_OPENAI_TTS_MODELS);

/**
 * Guard against legacy OpenAI TTS models scheduled for sunset on 2027-01-06.
 * Fails closed with a deterministic error code so pipelines never silently fall back to retiring models.
 */
export function assertNotDeprecatedTtsModel(modelId: string): void {
  const normalized = modelId.trim().toLowerCase();
  if (DEPRECATED_TTS_MODEL_SET.has(normalized)) {
    throw new Error(
      `DEPRECATED_TTS_MODEL_SUNSET_2027_01_06: "${normalized}" is retiring on 2027-01-06; use eleven_v4_turbo, eleven_v4, minimax/speech-2.6-turbo, or fish-audio-s3-pro instead`,
    );
  }
}

export interface ElevenLabsVoiceSettings {
  stability: number;
  similarity_boost: number;
  style: number;
  use_speaker_boost: boolean;
}

/**
 * Conversational UGC creator voice profile tuned for short-form KOL delivery
 * (avoids monotone audiobook stability: 0.50–0.85).
 */
export const ELEVENLABS_UGC_VOICE_SETTINGS: Readonly<ElevenLabsVoiceSettings> = Object.freeze({
  stability: 0.38,
  similarity_boost: 0.78,
  style: 0.22,
  use_speaker_boost: true,
});

export interface WordTiming {
  word: string;
  startSec: number;
  endSec: number;
}

export interface ElevenLabsCharacterAlignment {
  characters: string[];
  character_start_times_seconds: number[];
  character_end_times_seconds: number[];
}

const INLINE_AUDIO_TAG_PATTERN = /\[[^[\]\r\n]{1,120}\]/g;
const LEADING_AUDIO_TAG_PATTERN = /^\[[^[\]\r\n]{1,120}\]/;

/**
 * Strip inline ElevenLabs v3 audio performance tags (e.g. `[excited]`, `[pause 0.5s]`,
 * `[sighs, pauses]`, `[hào hứng]`) before falling back to `eleven_multilingual_v2`
 * so older models never speak bracketed tags literally aloud.
 */
export function stripElevenLabsAudioTags(text: string): string {
  return text
    .replace(INLINE_AUDIO_TAG_PATTERN, ' ')
    .replace(/\s+([,.;!?])/g, '$1')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

export type UgcAudioCue =
  | 'excited'
  | 'curious'
  | 'skeptical'
  | 'pause'
  | 'warm'
  | 'confident'
  | 'casual'
  | 'sighs'
  | 'laughs'
  | 'whispers'
  | 'surprised';

const SSML_BREAK_TAG_PATTERN = /<break\b[^>]*\/?>(?:\s*<\/break>)?/gi;
const SSML_UNSUPPORTED_WRAPPER_TAG_PATTERN = /<\/?(?:speak|prosody|phoneme|emphasis|say-as|sub|audio|p|s)\b[^>]*\/?>/gi;

/**
 * Scrub unsupported SSML tags before sending scripts to ElevenLabs v3/v4.
 * Converts `<break .../>` pause markers to natural ellipsis (`...`) and strips
 * raw XML wrappers so models never read markup tags aloud.
 */
export function scrubUnsupportedSsmlTagsForElevenV4(text: string): string {
  return text
    .replace(SSML_BREAK_TAG_PATTERN, ' ... ')
    .replace(SSML_UNSUPPORTED_WRAPPER_TAG_PATTERN, ' ')
    .replace(/\s+([,.;!?])/g, '$1')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

export interface VoiceDesignV4PersonaPromptInput {
  ageRange: string;
  accentOrRegion: string;
  energyLevel: 'calm' | 'conversational' | 'upbeat' | 'high_energy';
  roleArchetype: string;
  locale?: 'en' | 'vi' | string;
}

const ENERGY_DESCRIPTORS: Readonly<Record<VoiceDesignV4PersonaPromptInput['energyLevel'], string>> = {
  calm: 'calm, grounded, steady pacing',
  conversational: 'natural conversational pacing with subtle breath cadence',
  upbeat: 'warm, upbeat, engaging creator energy',
  high_energy: 'crisp, punchy, high-retention short-form hook energy',
};

/**
 * Build a deterministic Voice Design v4 persona prompt for ElevenLabs Infinity / Voice Design v4.
 */
export function buildVoiceDesignV4PersonaPrompt(input: VoiceDesignV4PersonaPromptInput): string {
  const age = input.ageRange.trim() || 'late 20s';
  const accent = input.accentOrRegion.trim() || 'neutral international';
  const role = input.roleArchetype.trim() || 'authentic UGC creator';
  const energy = ENERGY_DESCRIPTORS[input.energyLevel] ?? ENERGY_DESCRIPTORS.conversational;
  const localeHint = input.locale?.trim() ? ` Locale: ${input.locale.trim()}.` : '';
  return `A ${age} ${role} with a ${accent} accent, ${energy}, close-mic smartphone clarity without studio announcer stiffness.${localeHint}`;
}

/**
 * Optionally prepend an inline UGC emotional delivery cue for `eleven_v3`.
 * Safe to pass through `stripElevenLabsAudioTags` if falling back to v2.
 */
export function formatUgcScriptWithCue(text: string, hookCue?: UgcAudioCue): string {
  const trimmed = text.trim();
  if (!trimmed || !hookCue) return trimmed;
  if (LEADING_AUDIO_TAG_PATTERN.test(trimmed)) {
    return trimmed;
  }
  return `[${hookCue}] ${trimmed}`;
}

function findClosingAudioTagIndex(characters: string[], openIndex: number, limit: number): number {
  const maxEnd = Math.min(limit - 1, openIndex + 121);
  for (let j = openIndex + 1; j <= maxEnd; j += 1) {
    const c = characters[j] ?? '';
    if (c === ']') return j;
    if (c === '[' || c === '\r' || c === '\n') return -1;
  }
  return -1;
}

interface WordAccumulator {
  word: string;
  startSec: number | null;
  endSec: number;
}

function flushWord(acc: WordAccumulator, words: WordTiming[]): void {
  if (acc.word.length > 0 && acc.startSec !== null) {
    words.push({
      word: acc.word,
      startSec: Math.round(acc.startSec * 1000) / 1000,
      endSec: Math.round(acc.endSec * 1000) / 1000,
    });
  }
  acc.word = '';
  acc.startSec = null;
  acc.endSec = 0;
}

function appendAlignedChar(acc: WordAccumulator, ch: string, st: number | undefined, en: number | undefined): void {
  if (acc.startSec === null && typeof st === 'number' && Number.isFinite(st)) {
    acc.startSec = st;
  }
  if (typeof en === 'number' && Number.isFinite(en)) {
    acc.endSec = en;
  }
  acc.word += ch;
}

/**
 * Convert ElevenLabs `/with-timestamps` character alignment arrays into
 * millisecond-accurate word timings for karaoke captions, skipping any
 * echoed inline `[...]` audio performance tags (single or multi-word).
 */
export function alignCharactersToWords(
  alignment: ElevenLabsCharacterAlignment | null | undefined,
): WordTiming[] {
  if (!alignment) return [];
  const { characters, character_start_times_seconds: starts, character_end_times_seconds: ends } = alignment;
  if (!Array.isArray(characters) || !Array.isArray(starts) || !Array.isArray(ends)) {
    return [];
  }

  const len = Math.min(characters.length, starts.length, ends.length);
  const words: WordTiming[] = [];
  const acc: WordAccumulator = { word: '', startSec: null, endSec: 0 };

  for (let i = 0; i < len; i += 1) {
    const ch = characters[i] ?? '';
    const closeIdx = ch === '[' ? findClosingAudioTagIndex(characters, i, len) : -1;
    if (closeIdx !== -1) {
      flushWord(acc, words);
      i = closeIdx;
      continue;
    }
    if (/\s/.test(ch)) {
      flushWord(acc, words);
      continue;
    }
    appendAlignedChar(acc, ch, starts[i], ends[i]);
  }
  flushWord(acc, words);

  return words;
}

/**
 * Edge-safe base64-to-Uint8Array decoder (works in Node, Cloudflare Workers, and Vitest).
 */
export function decodeBase64ToBytes(base64: string): Uint8Array {
  if (typeof Buffer !== 'undefined') {
    const buf = Buffer.from(base64, 'base64');
    return new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
  }
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}
