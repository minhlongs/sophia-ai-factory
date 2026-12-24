import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const {
  mockCreateServerClient,
  mockHmacSha256,
  mockLoggerError,
  mockLoggerWarn,
  mockLoggerDebug,
  mockShouldAllowRequest,
  mockRecordSuccess,
  mockRecordFailure,
  mockClassifyError,
} = vi.hoisted(() => ({
  mockCreateServerClient: vi.fn(),
  mockHmacSha256: vi.fn(),
  mockLoggerError: vi.fn(),
  mockLoggerWarn: vi.fn(),
  mockLoggerDebug: vi.fn(),
  mockShouldAllowRequest: vi.fn(),
  mockRecordSuccess: vi.fn(),
  mockRecordFailure: vi.fn(),
  mockClassifyError: vi.fn(),
}));

vi.mock('@/seed/db/client', () => ({
  createServerClient: mockCreateServerClient,
}));

vi.mock('@/tree/audit/crypto-utils', () => ({
  hmacSha256: mockHmacSha256,
}));

vi.mock('@/seed/utils/logger-utility', () => ({
  logger: {
    error: mockLoggerError,
    warn: mockLoggerWarn,
    debug: mockLoggerDebug,
    info: vi.fn(),
  },
}));

vi.mock('@/seed/security/circuit-breaker', () => ({
  shouldAllowRequest: mockShouldAllowRequest,
  recordSuccess: mockRecordSuccess,
  recordFailure: mockRecordFailure,
}));

vi.mock('@/seed/types/failure-kind', () => ({
  classifyError: mockClassifyError,
}));

import { fireMissionWebhook } from '../fire-webhook';

const baseMission: {
  id: string;
  user_id: string;
  command: string;
  status: string;
  result: string | null;
  error: string | null;
  credits_used: number;
  created_at: number;
  completed_at: number | null;
} = {
  id: 'mission-1',
  user_id: 'user-1',
  command: '/campaign',
  status: 'completed',
  result: '{"videoUrl":"https://example.com/v.mp4"}',
  error: null,
  credits_used: 5,
  created_at: 1700000000,
  completed_at: 1700000060,
};

function createMockDb(options: {
  mission: typeof baseMission | null;
  secret?: string | null;
  updateError?: unknown;
}) {
  const updateEq = vi.fn().mockImplementation(async () => {
    if (options.updateError !== undefined) {
      throw options.updateError;
    }
    return { data: null, error: null };
  });
  const update = vi.fn(() => ({ eq: updateEq }));

  const from = vi.fn((table: string) => {
    if (table === 'engine_missions') {
      return {
        select: vi.fn(() => ({
          eq: vi.fn(() => ({
            single: vi.fn().mockResolvedValue({ data: options.mission, error: null }),
          })),
        })),
        update,
      };
    }
    if (table === 'user_provider_credentials') {
      return {
        select: vi.fn(() => ({
          eq: vi.fn(() => ({
            eq: vi.fn(() => ({
              single: vi.fn().mockResolvedValue({
                data: options.secret ? { encrypted_value: options.secret } : null,
                error: null,
              }),
            })),
          })),
        })),
      };
    }
    throw new Error(`Unexpected table: ${table}`);
  });

  return { from, update, updateEq };
}

describe('fireMissionWebhook', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
    mockShouldAllowRequest.mockReturnValue(true);
    mockHmacSha256.mockReturnValue('sig-hex-123');
    mockClassifyError.mockReturnValue('SERVER_ERROR');
  });

  afterEach(() => {
    vi.useRealTimers();
    globalThis.fetch = originalFetch;
  });

  it('logs error and returns when mission is not found', async () => {
    mockCreateServerClient.mockReturnValueOnce(createMockDb({ mission: null }));
    const fetchMock = vi.fn();
    globalThis.fetch = fetchMock;

    await fireMissionWebhook('missing-id', 'https://hook.example.com');

    expect(mockLoggerError).toHaveBeenCalledWith('[Webhook] Mission not found', {
      missionId: 'missing-id',
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('skips delivery when circuit breaker is open', async () => {
    mockCreateServerClient.mockReturnValueOnce(createMockDb({ mission: baseMission }));
    mockShouldAllowRequest.mockReturnValueOnce(false);
    const fetchMock = vi.fn();
    globalThis.fetch = fetchMock;

    await fireMissionWebhook('mission-1', 'https://hook.example.com');

    expect(mockLoggerWarn).toHaveBeenCalledWith(
      '[Webhook] Circuit breaker open for webhooks, skipping delivery',
      { missionId: 'mission-1', url: 'https://hook.example.com' },
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('delivers signed webhook payload and records webhook_fired_at on success', async () => {
    const db = createMockDb({ mission: baseMission, secret: 'super-secret' });
    mockCreateServerClient.mockReturnValueOnce(db);

    const fetchMock = vi.fn().mockResolvedValue({ ok: true, status: 200 });
    globalThis.fetch = fetchMock;

    await fireMissionWebhook('mission-1', 'https://hook.example.com');

    expect(mockHmacSha256).toHaveBeenCalledWith(expect.any(String), 'super-secret');
    expect(fetchMock).toHaveBeenCalledWith('https://hook.example.com', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': 'Sophia-AI-Factory/1.0',
        'x-sophia-signature': 'sig-hex-123',
      },
      body: JSON.stringify({
        id: 'mission-1',
        command: '/campaign',
        status: 'completed',
        result: { videoUrl: 'https://example.com/v.mp4' },
        error: null,
        credits_used: 5,
        created_at: 1700000000,
        completed_at: 1700000060,
      }),
    });
    expect(mockRecordSuccess).toHaveBeenCalledWith('webhooks');
    expect(db.update).toHaveBeenCalledWith({ webhook_fired_at: expect.any(Number) });
    expect(db.updateEq).toHaveBeenCalledWith('id', 'mission-1');
    expect(mockLoggerDebug).toHaveBeenCalledWith('[Webhook] Delivered', {
      missionId: 'mission-1',
      url: 'https://hook.example.com',
      attempt: 0,
    });
  });

  it('omits signature header when no secret exists and handles null result/completed_at', async () => {
    const db = createMockDb({
      mission: { ...baseMission, result: null, completed_at: null, error: 'partial' },
      secret: null,
    });
    mockCreateServerClient.mockReturnValueOnce(db);

    const fetchMock = vi.fn().mockResolvedValue({ ok: true, status: 200 });
    globalThis.fetch = fetchMock;

    await fireMissionWebhook('mission-1', 'https://hook.example.com');

    expect(mockHmacSha256).not.toHaveBeenCalled();
    const callInit = fetchMock.mock.calls[0][1] as RequestInit;
    expect(callInit.headers).toEqual({
      'Content-Type': 'application/json',
      'User-Agent': 'Sophia-AI-Factory/1.0',
    });
  });

  it('does not throw when DB webhook_fired_at update fails after successful delivery', async () => {
    const dbErr = createMockDb({
      mission: baseMission,
      secret: 'sec',
      updateError: new Error('D1 write failed'),
    });
    mockCreateServerClient.mockReturnValueOnce(dbErr);
    globalThis.fetch = vi.fn().mockResolvedValue({ ok: true, status: 200 });

    await expect(fireMissionWebhook('mission-1', 'https://hook.example.com')).resolves.toBeUndefined();
    expect(mockLoggerWarn).toHaveBeenCalledWith(
      '[Webhook] Failed to record webhook_fired_at after delivery',
      { missionId: 'mission-1', error: 'D1 write failed' },
    );

    const dbStringErr = createMockDb({
      mission: baseMission,
      secret: 'sec',
      updateError: 'raw-db-error',
    });
    mockCreateServerClient.mockReturnValueOnce(dbStringErr);
    await expect(fireMissionWebhook('mission-1', 'https://hook.example.com')).resolves.toBeUndefined();
    expect(mockLoggerWarn).toHaveBeenLastCalledWith(
      '[Webhook] Failed to record webhook_fired_at after delivery',
      { missionId: 'mission-1', error: 'raw-db-error' },
    );
  });

  it('retries with backoff on HTTP failure and succeeds on second attempt', async () => {
    const db = createMockDb({ mission: baseMission, secret: 'sec' });
    mockCreateServerClient.mockReturnValueOnce(db);

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({ ok: false, status: 503 })
      .mockResolvedValueOnce({ ok: true, status: 200 });
    globalThis.fetch = fetchMock;

    const promise = fireMissionWebhook('mission-1', 'https://hook.example.com');
    await vi.advanceTimersByTimeAsync(1_000);
    await promise;

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(mockRecordFailure).toHaveBeenCalledTimes(1);
    expect(mockRecordSuccess).toHaveBeenCalledTimes(1);
    expect(mockLoggerDebug).toHaveBeenCalledWith('[Webhook] Delivered', {
      missionId: 'mission-1',
      url: 'https://hook.example.com',
      attempt: 1,
    });
  });

  it('logs error after 3 failed attempts including network errors', async () => {
    const db = createMockDb({ mission: baseMission, secret: 'sec' });
    mockCreateServerClient.mockReturnValueOnce(db);

    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(new Error('ECONNRESET'))
      .mockRejectedValueOnce('string-network-error')
      .mockResolvedValueOnce({ ok: false, status: 500 });
    globalThis.fetch = fetchMock;

    const promise = fireMissionWebhook('mission-1', 'https://hook.example.com');
    await vi.advanceTimersByTimeAsync(1_000);
    await vi.advanceTimersByTimeAsync(2_000);
    await promise;

    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(mockRecordFailure).toHaveBeenCalledTimes(3);
    expect(mockLoggerError).toHaveBeenCalledWith('[Webhook] Delivery failed after 3 attempts', {
      missionId: 'mission-1',
      url: 'https://hook.example.com',
      lastError: 'HTTP 500',
    });
  });
});
