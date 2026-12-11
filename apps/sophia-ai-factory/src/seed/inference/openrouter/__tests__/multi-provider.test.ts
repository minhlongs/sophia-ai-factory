import { describe, it, expect, vi, beforeEach } from 'vitest';
import { multiProviderResilientChat } from '../multi-provider';
import type { Provider } from '@/seed/ai/provider-interface';

vi.mock('../circuit-guard', () => ({
  sleep: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/seed/utils/logger-utility', () => ({
  logger: {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
    debug: vi.fn(),
  },
}));

function makeProvider(id: string, chatImpl: ReturnType<typeof vi.fn>): Provider {
  return {
    id,
    chat: chatImpl,
  } as unknown as Provider;
}

describe('multi-provider resilient chat', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns primary response using prompt when messages array is empty', async () => {
    const chat = vi.fn().mockResolvedValue({ content: 'hello back' });
    const res = await multiProviderResilientChat('hi', [], {
      primary: { provider: makeProvider('openrouter', chat) },
    });
    expect(res).toBe('hello back');
    expect(chat).toHaveBeenCalledWith(
      [{ role: 'user', content: 'hi' }],
      expect.objectContaining({ timeoutMs: 120_000 }),
    );
  });

  it('retries retryable primary failures and succeeds on subsequent attempt', async () => {
    const chat = vi
      .fn()
      .mockRejectedValueOnce(new Error('transient 503'))
      .mockResolvedValueOnce({ content: 'recovered' });

    const res = await multiProviderResilientChat(
      'unused',
      [{ role: 'user', content: 'explicit' }],
      {
        primary: { provider: makeProvider('anthropic', chat), model: 'custom-model' },
        maxRetriesPerProvider: 2,
        timeoutMs: 5000,
      },
    );
    expect(res).toBe('recovered');
    expect(chat).toHaveBeenCalledTimes(2);
  });

  it('stops retrying immediately on non-retryable error and falls back to secondary provider', async () => {
    const nonRetryable = Object.assign(new Error('invalid api key'), { retryable: false });
    const primaryChat = vi.fn().mockRejectedValue(nonRetryable);
    const fallbackChat = vi.fn().mockResolvedValue({ content: 'fallback ok' });

    const res = await multiProviderResilientChat('hi', [], {
      primary: { provider: makeProvider('openrouter', primaryChat) },
      fallback: { provider: makeProvider('anthropic', fallbackChat) },
      maxRetriesPerProvider: 3,
    });
    expect(res).toBe('fallback ok');
    expect(primaryChat).toHaveBeenCalledTimes(1);
    expect(fallbackChat).toHaveBeenCalledTimes(1);
  });

  it('throws primary error when both primary and fallback fail', async () => {
    const primaryChat = vi.fn().mockRejectedValue('primary raw fail');
    const fallbackChat = vi.fn().mockRejectedValue('fallback raw fail');

    await expect(
      multiProviderResilientChat('hi', [], {
        primary: { provider: makeProvider('openrouter', primaryChat) },
        fallback: { provider: makeProvider('anthropic', fallbackChat) },
        maxRetriesPerProvider: 1,
      }),
    ).rejects.toThrow('primary raw fail');
  });

  it('throws primary error when primary exhausts retries and no fallback is configured', async () => {
    const primaryChat = vi.fn().mockRejectedValue(new Error('all retries failed'));

    await expect(
      multiProviderResilientChat('hi', [], {
        primary: { provider: makeProvider('openrouter', primaryChat) },
        maxRetriesPerProvider: 0,
      }),
    ).rejects.toThrow('all retries failed');
  });
});
