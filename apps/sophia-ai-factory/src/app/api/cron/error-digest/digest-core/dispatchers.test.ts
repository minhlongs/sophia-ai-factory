// @vitest-environment node
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const { sendOpsAlert, mockResilientChatCompletion } = vi.hoisted(() => ({
  sendOpsAlert: vi.fn(),
  mockResilientChatCompletion: vi.fn(),
}));

vi.mock('@/seed/observability/ops-alert', () => ({ sendOpsAlert }));
vi.mock('@/seed/security/circuit-breaker', () => ({
  shouldAllowRequest: vi.fn(),
  recordSuccess: vi.fn(),
  recordFailure: vi.fn(),
}));
vi.mock('@/seed/inference/openrouter-client', () => ({
  resilientChatCompletion: (...args: unknown[]) => mockResilientChatCompletion(...args),
}));

import { callOpenRouter, sendTelegram } from './dispatchers';

describe('error digest operations notification', () => {
  it('never forwards report/model output and preserves honest delivery result', async () => {
    sendOpsAlert.mockResolvedValue({ sent: false, reason: 'timeout' });
    expect(await sendTelegram('private report with raw exception/token/customer@email.invalid'))
      .toEqual({ sent: false, reason: 'timeout' });
    expect(sendOpsAlert).toHaveBeenCalledExactlyOnceWith({ severity: 'medium', eventType: 'error_digest' });
  });
});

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
