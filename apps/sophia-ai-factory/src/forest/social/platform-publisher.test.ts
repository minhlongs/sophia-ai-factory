/**
 * @vitest-environment node
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

type StepRunner = {
  run: <T>(id: string, fn: () => Promise<T>) => Promise<T>;
};

type CapturedHandler = (ctx: {
  event: {
    data: {
      jobId: string;
      tenantId?: string;
      userId?: string;
    };
  };
  step: StepRunner;
}) => Promise<unknown>;

const captured = vi.hoisted((): { handler: CapturedHandler | null } => ({ handler: null }));

vi.mock('@/seed/inngest/client', () => ({
  inngest: {
    createFunction: vi.fn((_config: unknown, _trigger: unknown, handler: CapturedHandler) => {
      captured.handler = handler;
      return { id: 'publish-video-job', handler };
    }),
  },
}));

vi.mock('@/tree/credentials/vault', () => ({
  getSafeKey: vi.fn(),
}));

import { PROVIDER_REGISTRY } from '@/seed/config/providers/registry';
import { getSafeKey } from '@/tree/credentials/vault';
import './platform-publisher';

const mockedGetSafeKey = vi.mocked(getSafeKey);

function createStepStub(): StepRunner {
  return {
    run: async <T>(_id: string, fn: () => Promise<T>) => fn(),
  };
}

describe('publishVideoJob (platform-publisher)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('fails closed when tenantId is missing or blank without calling getSafeKey or sophia-global', async () => {
    const handler = captured.handler;
    expect(handler).toBeTypeOf('function');

    for (const badTenantId of [undefined, '', '   ']) {
      await expect(
        handler!({
          event: { data: { jobId: 'job_1', tenantId: badTenantId, userId: 'user_1' } },
          step: createStepStub(),
        }),
      ).rejects.toThrow(/tenantId/i);
    }

    expect(mockedGetSafeKey).not.toHaveBeenCalled();
  });

  it('fails closed when userId is missing or blank without calling getSafeKey', async () => {
    const handler = captured.handler;
    expect(handler).toBeTypeOf('function');

    for (const badUserId of [undefined, '', '   ']) {
      await expect(
        handler!({
          event: { data: { jobId: 'job_2', tenantId: 'tenant_1', userId: badUserId } },
          step: createStepStub(),
        }),
      ).rejects.toThrow(/userId/i);
    }

    expect(mockedGetSafeKey).not.toHaveBeenCalled();
  });

  it('passes explicit tenantId and userId to getSafeKey and triggers webhook on valid event', async () => {
    const handler = captured.handler;
    expect(handler).toBeTypeOf('function');

    mockedGetSafeKey.mockResolvedValueOnce('n8n-secret-token');
    const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => {
      const headers = init?.headers as Record<string, string>;
      expect(headers.Authorization).toBe('Bearer n8n-secret-token');
      const body = JSON.parse(String(init?.body)) as { jobId: string; tenantId: string };
      expect(body.jobId).toBe('job_ok');
      expect(body.tenantId).toBe('tenant_abc');
      return Response.json({ ok: true });
    });
    vi.stubGlobal('fetch', fetchMock);

    const result = await handler!({
      event: {
        data: {
          jobId: 'job_ok',
          tenantId: '  tenant_abc  ',
          userId: '  user_xyz  ',
        },
      },
      step: createStepStub(),
    });

    expect(mockedGetSafeKey).toHaveBeenCalledWith(
      'tenant_abc',
      PROVIDER_REGISTRY.N8N_SYNDICATOR,
      'user_xyz',
    );
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(result).toEqual({ status: 'published', jobId: 'job_ok' });
  });

  it('throws when social automation webhook responds non-OK', async () => {
    const handler = captured.handler;
    expect(handler).toBeTypeOf('function');

    mockedGetSafeKey.mockResolvedValueOnce('n8n-secret-token');
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('error', { status: 502, statusText: 'Bad Gateway' })),
    );

    await expect(
      handler!({
        event: { data: { jobId: 'job_fail', tenantId: 'tenant_1', userId: 'user_1' } },
        step: createStepStub(),
      }),
    ).rejects.toThrow('Failed to trigger social automaton: Bad Gateway');
  });
});
