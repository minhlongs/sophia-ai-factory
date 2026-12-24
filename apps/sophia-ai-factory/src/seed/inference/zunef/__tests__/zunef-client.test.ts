import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { zunefChatCompletion } from '../zunef-client';

const mockShouldAllowRequest = vi.fn();
const mockRecordSuccess = vi.fn();
const mockRecordFailure = vi.fn();
vi.mock('@/seed/security/circuit-breaker', () => ({
  shouldAllowRequest: (...args: unknown[]) => mockShouldAllowRequest(...args),
  recordSuccess: (...args: unknown[]) => mockRecordSuccess(...args),
  recordFailure: (...args: unknown[]) => mockRecordFailure(...args),
}));

vi.mock('../token-manager', () => ({
  getOrCreateDeviceId: vi.fn().mockResolvedValue('dev-1'),
  getOrRefreshToken: vi.fn().mockResolvedValue('tok-1'),
}));

vi.mock('../circuit-state', () => ({
  sleep: vi.fn().mockResolvedValue(undefined),
}));

describe('zunef-client', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    vi.clearAllMocks();
    mockShouldAllowRequest.mockReturnValue(true);
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('throws immediately when circuit breaker is open', async () => {
    mockShouldAllowRequest.mockReturnValue(false);
    await expect(zunefChatCompletion([{ role: 'user', content: 'hi' }])).rejects.toThrow(
      'Circuit breaker open',
    );
  });

  it('returns completion content and records success on HTTP 200', async () => {
    global.fetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ choices: [{ message: { content: 'ok response' } }] }), {
        status: 200,
      }),
    );

    const content = await zunefChatCompletion([{ role: 'user', content: 'hi' }], {
      model: 'claude-3.5-sonnet',
    });
    expect(content).toBe('ok response');
    expect(mockRecordSuccess).toHaveBeenCalledWith('openrouter');
  });

  it('retries on 429, 500 cooldown, 500 generic, and 400 errors then succeeds', async () => {
    global.fetch = vi
      .fn()
      .mockResolvedValueOnce(
        new Response('rate limited', { status: 429, headers: { 'Retry-After': '1' } }),
      )
      .mockResolvedValueOnce(new Response('model is cooling down', { status: 503 }))
      .mockResolvedValueOnce(new Response('internal error', { status: 500 }))
      .mockResolvedValueOnce(new Response('bad request', { status: 400 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ choices: [] }), { status: 200 }));

    const content = await zunefChatCompletion([{ role: 'user', content: 'retry me' }]);
    expect(content).toBe('');
    expect(global.fetch).toHaveBeenCalledTimes(5);
  });

  it('records failure and throws after exhausting all 8 retry attempts', async () => {
    global.fetch = vi.fn().mockImplementation(async () => new Response('down', { status: 500 }));

    await expect(zunefChatCompletion([{ role: 'user', content: 'fail' }])).rejects.toThrow(
      'ZuneF error 500: down',
    );
    expect(mockRecordFailure).toHaveBeenCalledWith('openrouter', expect.anything());
  });
});
