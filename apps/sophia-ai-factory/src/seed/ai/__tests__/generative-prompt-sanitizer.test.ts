/**
 * Generative Media Prompt Sanitizer unit tests.
 *
 * @module seed/ai/__tests__/generative-prompt-sanitizer.test
 */

import { describe, it, expect } from 'vitest';
import {
  sanitizeGenerativeMediaPrompt,
  PROMPT_SAFE_REPLACEMENTS,
  PROMPT_BANNED_TRIGGER_TERMS,
} from '@/seed/ai/generative-prompt-sanitizer';

describe('sanitizeGenerativeMediaPrompt', () => {
  it('strips standalone platform names and replaces fake-UI trigger phrases', () => {
    const result = sanitizeGenerativeMediaPrompt({
      prompt:
        'A SaaS founder for TikTok and YouTube pointing at a dashboard screenshot with a CTA button on an iPhone screen',
    });

    expect(result.sanitizedPrompt).not.toMatch(/\b(?:tiktok|youtube|screenshot|cta)\b/i);
    expect(result.sanitizedPrompt).toContain('ambient monitor glow');
    expect(result.sanitizedPrompt).toContain('clean focal composition');
    expect(result.sanitizedPrompt).toContain('matte glass device');
    expect(result.strippedTerms).toContain('tiktok');
    expect(result.strippedTerms).toContain('youtube');
    expect(result.replacedPhrases).toContain('dashboard screenshot');
    expect(result.replacedPhrases).toContain('cta button');
    expect(result.replacedPhrases).toContain('iphone screen');
  });

  it('preserves protected brand phrases even when they contain banned tokens like UI or Ad', () => {
    const result = sanitizeGenerativeMediaPrompt({
      prompt:
        'Founder showcasing Linear UI and AdScale banner ad for Instagram Reels with UI button',
      protectedPhrases: ['Linear UI', 'AdScale'],
    });

    expect(result.sanitizedPrompt).toContain('Linear UI');
    expect(result.sanitizedPrompt).toContain('AdScale');
    expect(result.sanitizedPrompt).toContain('clean editorial frame');
    expect(result.sanitizedPrompt).toContain('clean tactile surface');
    expect(result.sanitizedPrompt).not.toMatch(/\b(?:instagram|reels)\b/i);
    expect(result.strippedTerms).toContain('instagram');
    expect(result.strippedTerms).toContain('reels');
  });

  it('preserves trailing negative safety clauses verbatim without stripping NO subtitles or NO watermarks', () => {
    const trailingGuard =
      'strictly NO subtitles, NO captions, NO yellow text, NO lower-third graphics, NO watermarks, NO logos, NO on-screen text';
    const result = sanitizeGenerativeMediaPrompt({
      prompt: `Founder portrait for LinkedIn and Pinterest with analytics dashboard, ${trailingGuard}`,
      appendAntiTextGuard: true,
    });

    expect(result.sanitizedPrompt).toContain('clean workspace display');
    expect(result.sanitizedPrompt).not.toMatch(/\b(?:linkedin|pinterest)\b/i);
    expect(result.sanitizedPrompt).toContain(trailingGuard);
    // Must not duplicate the guard when NO subtitles is already present
    expect(result.sanitizedPrompt.match(/NO subtitles/gi)?.length).toBe(1);
  });

  it('appends anti-text guard when requested and not already present', () => {
    const result = sanitizeGenerativeMediaPrompt({
      prompt: 'Clean daylight founder portrait on Facebook with thumbnail mockup',
      appendAntiTextGuard: true,
    });

    expect(result.sanitizedPrompt).not.toMatch(/\b(?:facebook|thumbnail|mockup)\b/i);
    expect(result.sanitizedPrompt).toContain(
      'strictly NO on-screen text, NO subtitles, NO watermarks',
    );
  });

  it('handles empty or whitespace-only prompts gracefully', () => {
    const result = sanitizeGenerativeMediaPrompt({ prompt: '   \n\t  ', appendAntiTextGuard: true });
    expect(result.sanitizedPrompt).toBe('');
    expect(result.strippedTerms).toEqual([]);
    expect(result.replacedPhrases).toEqual([]);
  });

  it('sanitizes banned terms that appear after an inline negative phrase', () => {
    const result = sanitizeGenerativeMediaPrompt({
      prompt:
        'A clean desk with no watermarks, displaying a TikTok dashboard screenshot and CTA button',
    });

    expect(result.sanitizedPrompt).toContain('no watermarks');
    expect(result.sanitizedPrompt).not.toMatch(/\b(?:tiktok|screenshot|cta)\b/i);
    expect(result.sanitizedPrompt).toContain('ambient monitor glow');
    expect(result.sanitizedPrompt).toContain('clean focal composition');
    expect(result.strippedTerms).toContain('tiktok');
  });

  it('avoids period-comma artifacts when appending anti-text guard after a period', () => {
    const result = sanitizeGenerativeMediaPrompt({
      prompt: 'Clean daylight founder portrait.',
      appendAntiTextGuard: true,
    });

    expect(result.sanitizedPrompt).not.toContain('.,');
    expect(result.sanitizedPrompt).toBe(
      'Clean daylight founder portrait. strictly NO on-screen text, NO subtitles, NO watermarks',
    );
  });

  it('exposes non-empty replacement and banned trigger tables', () => {
    expect(PROMPT_SAFE_REPLACEMENTS.length).toBeGreaterThanOrEqual(10);
    expect(PROMPT_BANNED_TRIGGER_TERMS.length).toBeGreaterThanOrEqual(20);
  });
});
