import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const mockLookupCache = vi.fn();

vi.mock('@/land/llm/cache/llm-cache', () => ({
  lookupCache: (...args: unknown[]) => mockLookupCache(...args),
  writeCache: vi.fn().mockResolvedValue(undefined),
}));

import { summarizeWithAI } from './weekly-digest-ai';

describe('weekly-digest-ai summarizeWithAI', () => {
  const origKey = process.env.OPENROUTER_API_KEY;

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    if (origKey === undefined) {
      delete process.env.OPENROUTER_API_KEY;
    } else {
      process.env.OPENROUTER_API_KEY = origKey;
    }
  });

  it('returns raw eventsSummary when OPENROUTER_API_KEY is unset', async () => {
    delete process.env.OPENROUTER_API_KEY;
    const summary = await summarizeWithAI('signup: 12');
    expect(summary).toBe('signup: 12');
    expect(mockLookupCache).not.toHaveBeenCalled();
  });

  it('returns cached AI summary when OPENROUTER_API_KEY is set and cache hits', async () => {
    process.env.OPENROUTER_API_KEY = 'sk-synthetic-weekly-digest';
    mockLookupCache.mockResolvedValueOnce({ response: 'Cached weekly digest summary' });

    const summary = await summarizeWithAI('signup: 12');

    expect(summary).toBe('Cached weekly digest summary');
    expect(mockLookupCache).toHaveBeenCalledOnce();
  });
});
