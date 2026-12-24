/**
 * Sophia FAL-RTK — 5-Modality Classifier & Prompt/TTS/LLM Compressor
 *
 * Strips AI-slop buzzwords, text-hallucination triggers, talking-head camera-shake verbs,
 * zero-width characters, raw URLs, and unvoiced markdown before payloads reach fal.ai.
 *
 * Layer: tree (pure deterministic TS)
 * @module tree/video/fal-rtk/fal-rtk-prompt-compressor
 */

import type {
  FalModality,
  FalRtkLlmBudget,
  FalRtkLlmPromptResult,
  FalRtkPromptCompressionOptions,
  FalRtkPromptCompressionResult,
  FalRtkTtsCompressionOptions,
  FalRtkTtsCompressionResult,
} from './fal-rtk-types';

export const RTK_ANTI_GIBBERISH_NEGATIVE_PROMPT =
  'blur, distort, garbled text, warped letters, fake UI overlay, plastic waxy skin, extra fingers, morphed teeth, watermark, cartoon';
export const RTK_TALKING_HEAD_DEFAULT_DIRECTIVE =
  'Natural handheld eye contact, subtle conversational nod, calm authentic expression, steady framing';
export const RTK_TALKING_HEAD_MAX_WORDS = 18;
export const RTK_VISUAL_MAX_WORDS = 52;
export const RTK_FOLEY_MAX_WORDS = 32;
export const RTK_LLM_DEFAULT_BUDGET: FalRtkLlmBudget = { maxTokens: 320, temperature: 0.55 };

const ZERO_WIDTH_PATTERN = /[\u200B-\u200D\uFEFF\u00AD]/g;
const RAW_URL_PATTERN = /\bhttps?:\/\/[^\s)>"']+/gi;
const EMOTION_TAG_PATTERN = /\[([a-zA-Z0-9_\-\s]{1,24})\]/g;
const LEADING_BRACKETS_PATTERN = /^((?:\[[^\]]+\](?:\s+then\s+)?)+)\s*/i;

type PatternEntry = readonly [label: string, regex: RegExp];

const AI_SLOP_PATTERNS: readonly PatternEntry[] = [
  ['photorealistic 8k', /\bphotorealistic\s+8k\b/gi], ['4k ultra hd', /\b4k\s+ultra\s+hd\b/gi],
  ['ultra hd', /\bultra\s+hd\b/gi], ['8k', /\b8k\b/gi], ['4k', /\b4k\b/gi],
  ['masterpiece', /\bmasterpiece\b/gi], ['best quality', /\bbest\s+quality\b/gi],
  ['trending on artstation', /\btrending\s+on\s+artstation\b/gi],
  ['unreal engine', /\bunreal\s+engine(?:\s*5)?\b/gi], ['octane render', /\boctane\s+render\b/gi],
  ['hyperrealistic', /\bhyper[-\s]?realistic\b/gi], ['futuristic hologram', /\bfuturistic\s+hologram(?:s)?\b/gi],
  ['floating holographic UI', /\bfloating\s+holographic\s+ui\b/gi], ['cyberpunk neon', /\bcyberpunk\s+neon\b/gi],
];

const TEXT_HALLUCINATION_PATTERNS: readonly PatternEntry[] = [
  ['floating text', /\bfloating\s+text\b/gi], ['infographic labels', /\binfographic\s+labels?\b/gi],
  ['holographic dashboard', /\bholographic\s+dashboard\b/gi], ['floating UI', /\bfloating\s+ui\b/gi],
];

const TALKING_HEAD_CAMERA_PATTERNS: readonly PatternEntry[] = [
  ['whip pan', /\bwhip\s+pan\b/gi], ['drone', /\bdrone(?:\s+shot|\s+flyover)?\b/gi],
  ['orbit', /\borbit(?:ing|al)?\b/gi], ['zoom', /\bzoom(?:ing)?(?:\s+in|\s+out)?\b/gi],
  ['pan', /\bpan(?:ning)?(?:\s+left|\s+right|\s+across)?\b/gi], ['whip', /\bwhip(?:ping)?\b/gi],
];

export function classifyFalModelModality(modelId: string): FalModality {
  const slug = modelId.trim().toLowerCase();
  if (/ai-avatar|omnihuman|sadtalker|liveportrait|hedra|talking-head|lipsync|latentsync/.test(slug)) return 'talking_head';
  if (/elevenlabs|minimax\/speech|kokoro|f5-tts|playht|chatterbox|dia-tts|\/tts\b/.test(slug)) return 'tts_audio';
  if (/mmaudio|stable-audio|cassetteai|text-to-audio|video-to-audio|foley/.test(slug)) return 'foley_audio';
  if (/ffmpeg/.test(slug)) return 'ffmpeg_compose';
  if (/openrouter|any-llm|anthropic|openai|claude|gpt-|gemini|deepseek|qwen/.test(slug)) return 'llm_text';
  if (/flux|ideogram|recraft|imagen|sdxl|stable-diffusion|bria|text-to-image|image-to-image/.test(slug)) return 'image_portrait';
  return 'cinema_video';
}

function stripMarkdown(text: string): string {
  return text
    .replace(/[*`]+/g, '')
    .replace(/(^|\s)_+|_+(?=\s|$|[.,!?;:])/g, '$1')
    .replace(/(^|\s)#+\s+/g, '$1');
}

function dedupeClauses(text: string): string {
  const seen = new Set<string>();
  const kept: string[] = [];
  for (const part of text.split(/,(?!\d)/).map((p) => p.trim()).filter(Boolean)) {
    const key = part.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      kept.push(part);
    }
  }
  return kept.join(', ');
}

function clampWords(text: string, maxWords: number): string {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length <= maxWords) return words.join(' ');
  return words.slice(0, maxWords).join(' ').replace(/[,;:\-]+$/, '').trim();
}

function applyPatterns(input: string, patterns: readonly PatternEntry[], removed: string[]): string {
  let out = input;
  for (const [label, regex] of patterns) {
    if (regex.test(out)) {
      removed.push(label);
      regex.lastIndex = 0;
      out = out.replace(regex, ' ');
    }
    regex.lastIndex = 0;
  }
  return out;
}

export function compressPromptForFalModality(
  rawPrompt: string,
  modality: FalModality,
  opts?: FalRtkPromptCompressionOptions,
): FalRtkPromptCompressionResult {
  const originalChars = rawPrompt.length;
  const strippedSlopTokens: string[] = [];
  const strippedCameraVerbs: string[] = [];

  const cleaned = stripMarkdown(rawPrompt.replace(ZERO_WIDTH_PATTERN, '').replace(RAW_URL_PATTERN, ' '));
  const bracketMatch = modality === 'cinema_video' ? cleaned.match(LEADING_BRACKETS_PATTERN) : null;
  const bracketPrefix = bracketMatch?.[1]?.trim() ?? '';
  let body = bracketPrefix ? cleaned.slice(bracketMatch![0].length) : cleaned;

  body = applyPatterns(body, AI_SLOP_PATTERNS, strippedSlopTokens);
  if ((modality === 'cinema_video' || modality === 'image_portrait') && !opts?.allowTitleCardText) {
    body = applyPatterns(body, TEXT_HALLUCINATION_PATTERNS, strippedSlopTokens);
  }
  if (modality === 'talking_head') {
    body = applyPatterns(body, TALKING_HEAD_CAMERA_PATTERNS, strippedCameraVerbs);
  }

  body = dedupeClauses(
    body.replace(/\s*,(?!\d)\s*/g, ', ').replace(/(?:,\s*){2,}/g, ', ').replace(/^,\s*|\s*,$/g, '').replace(/\s+/g, ' ').trim(),
  );

  const defaultMax =
    modality === 'talking_head' ? RTK_TALKING_HEAD_MAX_WORDS : modality === 'foley_audio' ? RTK_FOLEY_MAX_WORDS : RTK_VISUAL_MAX_WORDS;
  const prefixWords = bracketPrefix ? bracketPrefix.split(/\s+/).filter(Boolean).length : 0;
  const clampedBody = clampWords(body, Math.max(4, (opts?.maxWords ?? defaultMax) - prefixWords));

  let prompt = bracketPrefix ? (clampedBody ? `${bracketPrefix} ${clampedBody}` : bracketPrefix) : clampedBody;
  if (modality === 'talking_head' && !prompt) prompt = RTK_TALKING_HEAD_DEFAULT_DIRECTIVE;

  return {
    prompt,
    originalChars,
    compiledChars: prompt.length,
    savedChars: Math.max(0, originalChars - prompt.length),
    strippedSlopTokens,
    strippedCameraVerbs,
    wordCount: prompt ? prompt.split(/\s+/).filter(Boolean).length : 0,
  };
}

export function compressTtsTextRtk(
  rawText: string,
  opts?: FalRtkTtsCompressionOptions,
): FalRtkTtsCompressionResult {
  const originalChars = rawText.length;
  const strippedTags: string[] = [];
  let text = stripMarkdown(rawText.replace(ZERO_WIDTH_PATTERN, '').replace(RAW_URL_PATTERN, ' '));
  if (opts?.supportsEmotionTags === false) {
    text = text.replace(EMOTION_TAG_PATTERN, (match) => {
      strippedTags.push(match);
      return ' ';
    });
  }
  text = text
    .replace(/(?:\.\.\.\s*){2,}/g, '... ')
    .replace(/!{2,}/g, '!')
    .replace(/\?{2,}/g, '?')
    .replace(/\s+([.,!?;:])/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
  return { text, originalChars, compiledChars: text.length, savedChars: Math.max(0, originalChars - text.length), strippedTags };
}

export function buildRtkLlmRequestBudget(
  rawPrompt: string,
  overrides?: Partial<FalRtkLlmBudget>,
): FalRtkLlmPromptResult {
  const originalChars = rawPrompt.length;
  const prompt = rawPrompt
    .replace(ZERO_WIDTH_PATTERN, '')
    .split('\n')
    .map((line) => line.replace(/[ \t]+/g, ' ').trim())
    .filter(Boolean)
    .join('\n');
  return {
    prompt,
    maxTokens: overrides?.maxTokens ?? RTK_LLM_DEFAULT_BUDGET.maxTokens,
    temperature: overrides?.temperature ?? RTK_LLM_DEFAULT_BUDGET.temperature,
    originalChars,
    compiledChars: prompt.length,
    savedChars: Math.max(0, originalChars - prompt.length),
  };
}
