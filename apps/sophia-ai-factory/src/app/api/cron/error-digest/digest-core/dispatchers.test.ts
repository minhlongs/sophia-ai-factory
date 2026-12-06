import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const mockResilientChatCompletion = vi.fn();

vi.mock('@/seed/inference/openrouter-client', () => ({
  resilientChatCompletion: (...args: unknown[]) => mockResilientChatCompletion(...args),
}));

import { callOpenRouter } from './dispatchers';

describe('error-digest dispatchers callOpenRouter', () => {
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

  it('returns default message when OPENROUTER_API_KEY is unset', async () => {
    delete process.env.OPENROUTER_API_KEY;
    const result = await callOpenRouter([
      { msg_class: 'TypeError', fingerprint: 'fp-1', c: 3 },
    ]);
    expect(result).toBe('No errors in the past 24 hours.');
    expect(mockResilientChatCompletion).not.toHaveBeenCalled();
  });

  it('calls resilientChatCompletion when OPENROUTER_API_KEY is set', async () => {
    process.env.OPENROUTER_API_KEY = 'sk-synthetic-ops-digest';
    mockResilientChatCompletion.mockResolvedValueOnce('  - Top error: TypeError  ');

    const result = await callOpenRouter([
      { msg_class: 'TypeError', fingerprint: 'fp-1', c: 3 },
    ]);

    expect(result).toBe('- Top error: TypeError');
    expect(mockResilientChatCompletion).toHaveBeenCalledOnce();
  });
});
