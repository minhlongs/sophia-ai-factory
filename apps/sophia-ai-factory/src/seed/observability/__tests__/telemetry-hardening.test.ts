// @vitest-environment node
/**
 * Hardening tests for PII/secret scrubbing and fail-safe telemetry degradation
 * across telegram-telemetry-filter, sentry-forwarder, wae-client, and metrics.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { AnalyticsEngineDataset } from '@cloudflare/workers-types';
import {
  scrubTelegramTelemetry,
  TELEGRAM_FETCH_IGNORE,
} from '../telegram-telemetry-filter';
import { forwardToSentry, stripPii } from '../sentry-forwarder';
import { writeToWAE, writeVideoJobToWAE, writeBatchToWAE } from '../telemetry/wae-client';
import { record, reset, snapshot, setWAEBinding } from '../telemetry/metrics';
import { emitRouteSentrySample } from '../telemetry/metrics-percentiles';
import { reset as resetCircuit, getState } from '@/seed/security/circuit-breaker';

describe('Telegram & secret telemetry scrubbing', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('scrubs Telegram File API URLs and raw bot tokens', () => {
    const fileUrl = 'https://api.telegram.org/file/bot123456789:AAFakeTokenValue12345678901234567890/photos/a.jpg';
    const rawToken = '123456789:AAFakeTokenValue12345678901234567890';
    expect(TELEGRAM_FETCH_IGNORE.test(fileUrl)).toBe(true);

    const scrubbed = scrubTelegramTelemetry({ url: fileUrl, msg: `failed with ${rawToken}` });
    expect(scrubbed.url).not.toContain('AAFakeTokenValue');
    expect(scrubbed.msg).not.toContain('AAFakeTokenValue');
    expect(scrubbed.msg).toContain('[Filtered]');
  });

  it('scrubs BYOK keys, JWTs, Bearer tokens, and emails while preserving plain numeric IDs', () => {
    const payload = {
      msg: 'key=sk-or-v1-1234567890abcdef1234567890 email=ceo@acme.io auth=Bearer tok_abcdef1234567890 jwt=eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.sig',
      ts: '1700000000',
    };
    const result = scrubTelegramTelemetry(payload);
    expect(result.msg).not.toContain('sk-or-v1-');
    expect(result.msg).not.toContain('ceo@acme.io');
    expect(result.msg).not.toContain('tok_abcdef1234567890');
    expect(result.msg).not.toContain('eyJhbGciOiJIUzI1NiJ9');
    expect(result.ts).toBe('1700000000');
  });

  it('scrubs frozen objects and non-writable properties without throwing', () => {
    const frozen = Object.freeze({ msg: 'ceo@acme.io', nested: Object.freeze({ token: 'Bearer dG9rZW5fMTIzNA==' }) });
    const scrubbedFrozen = scrubTelegramTelemetry(frozen);
    expect(scrubbedFrozen.msg).toBe('[Filtered]');
    expect(scrubbedFrozen.nested.token).toBe('Bearer [Filtered]');

    const target: Record<string, unknown> = {};
    Object.defineProperty(target, 'ro', { value: 'ceo@acme.io', writable: false, enumerable: true });
    const scrubbedRo = scrubTelegramTelemetry(target);
    expect(scrubbedRo.ro).toBe('[Filtered]');
  });

  it('scrubs Telegram bot tokens ending with hyphen and padded Base64 Bearer tokens', () => {
    const tokenEndingHyphen = '123456789:AAFakeTokenValue1234567890123456789-';
    const scrubbed = scrubTelegramTelemetry({
      msg: `tok=${tokenEndingHyphen} auth=Bearer YWJjZGVmZ2hpamts==`,
    });
    expect(scrubbed.msg).not.toContain('AAFakeTokenValue');
    expect(scrubbed.msg).not.toContain('YWJjZGVmZ2hpamts');
    expect(scrubbed.msg).toContain('Bearer [Filtered]');
  });
});

describe('Sentry forwarder PII scrubbing & fail-safe degradation', () => {
  beforeEach(() => {
    resetCircuit('sentry');
    process.env.SENTRY_DSN = 'https://key123@o999.ingest.sentry.io/111';
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    delete process.env.SENTRY_DSN;
    delete process.env.NEXT_PUBLIC_SENTRY_DSN;
    resetCircuit('sentry');
  });

  it('scrubs PII/secrets from message, drops sensitive tags, and scrubs allowed extra values', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, status: 200 });
    vi.stubGlobal('fetch', fetchMock);

    await forwardToSentry({
      level: 'error',
      message: 'Webhook failed for ceo@acme.io with Bearer secret_token_12345678',
      tags: {
        stage: 'render',
        apiKey: 'sk-or-v1-1234567890abcdef1234',
        note: 'contact ceo@acme.io',
      },
      extra: {
        userId: 'u_1',
        provider: 'https://api.telegram.org/bot123456789:AAFakeTokenValue12345678901234567890/send',
        email: 'ceo@acme.io',
      },
    });

    expect(fetchMock).toHaveBeenCalledOnce();
    const rawBody = fetchMock.mock.calls[0][1]?.body as string;
    const eventBody = JSON.parse(rawBody.split('\n')[2]);
    expect(eventBody.message).not.toContain('ceo@acme.io');
    expect(eventBody.message).not.toContain('secret_token_12345678');
    expect(eventBody.tags.apiKey).toBeUndefined();
    expect(eventBody.tags.note).not.toContain('ceo@acme.io');
    expect(eventBody.extra.email).toBeUndefined();
    expect(eventBody.extra.provider).not.toContain('AAFakeTokenValue');
  });

  it('records circuit failure on non-2xx Sentry HTTP responses without throwing', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 500 }));
    await expect(
      forwardToSentry({ level: 'error', message: 'server fail' }),
    ).resolves.toBeUndefined();
    expect(getState('sentry').failureCount).toBeGreaterThan(0);
  });

  it('handles circular extra payloads safely without poisoning circuit breaker or throwing', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, status: 200 });
    vi.stubGlobal('fetch', fetchMock);
    const circular: Record<string, unknown> = { a: 1, email: 'ceo@acme.io' };
    circular.self = circular;

    expect(() => stripPii({ userId: circular })).not.toThrow();
    const cleaned = stripPii({ userId: circular });
    expect(JSON.stringify(cleaned)).toContain('[Circular]');
    expect(JSON.stringify(cleaned)).not.toContain('ceo@acme.io');

    await expect(
      forwardToSentry({
        level: 'warning',
        message: 'circular test',
        extra: { userId: circular },
      }),
    ).resolves.toBeUndefined();
    expect(fetchMock).toHaveBeenCalledOnce();
    expect(getState('sentry').failureCount).toBe(0);
  });

  it('stripPii scrubs embedded secrets in allowed string fields', () => {
    const cleaned = stripPii({ provider: 'sk-ant-1234567890abcdefghij', email: 'a@b.com' });
    expect(cleaned).toEqual({ provider: '[Filtered]' });
  });
});

describe('WAE & metrics fail-safe degradation and memory bounds', () => {
  afterEach(() => {
    setWAEBinding(undefined);
    reset();
  });

  it('writeToWAE, writeVideoJobToWAE, and writeBatchToWAE never throw on throwing bindings or NaN values', () => {
    const throwingBinding = {
      writeDataPoint: vi.fn(() => {
        throw new Error('WAE down');
      }),
    } as unknown as AnalyticsEngineDataset;

    expect(() =>
      writeToWAE(throwingBinding, {
        route: '/api/health',
        method: 'GET',
        status: 200,
        durationMs: Number.NaN,
        isError: false,
        timestamp: Number.POSITIVE_INFINITY,
      }),
    ).not.toThrow();

    expect(() =>
      writeVideoJobToWAE(throwingBinding, {
        outcome: 'completed',
        jobId: 'job-1',
        tenantId: 't-1',
        durationSeconds: Number.NaN,
        slow: false,
        timestamp: Date.now(),
      }),
    ).not.toThrow();

    expect(() =>
      writeBatchToWAE(throwingBinding, [
        {
          route: '/api/health',
          method: 'GET',
          status: 200,
          durationMs: 12,
          isError: false,
          timestamp: Date.now(),
        },
      ]),
    ).not.toThrow();
  });

  it('sanitizes non-finite doubles before writing to WAE', () => {
    const writeDataPoint = vi.fn();
    const binding = { writeDataPoint } as unknown as AnalyticsEngineDataset;
    writeToWAE(binding, {
      route: '/api/v1/videos',
      method: 'POST',
      status: 201,
      durationMs: Number.NaN,
      isError: false,
      timestamp: Number.NaN,
    });
    expect(writeDataPoint).toHaveBeenCalledWith(
      expect.objectContaining({ doubles: [0, 0, 0] }),
    );
  });

  it('bounds isolate route map to 500 routes to prevent memory exhaustion', () => {
    reset();
    for (let i = 0; i < 650; i++) {
      record(`/api/dynamic/${i}`, 25, false);
    }
    const snap = snapshot();
    expect(snap.length).toBeLessThanOrEqual(500);
  });

  it('emitRouteSentrySample handles both count > 0 and count === 0 without throwing', () => {
    expect(() =>
      emitRouteSentrySample('/api/test', {
        count: 10,
        errors: 1,
        durations: [10, 20, 30],
        sentryEmitCounter: 0,
      }),
    ).not.toThrow();

    expect(() =>
      emitRouteSentrySample('/api/empty', {
        count: 0,
        errors: 0,
        durations: [],
        sentryEmitCounter: 0,
      }),
    ).not.toThrow();
  });

  it('scrubs frozen arrays cleanly without throwing', () => {
    const frozenArr = Object.freeze(['ceo@acme.io', Object.freeze(['Bearer secret_token_12345'])]);
    const res = scrubTelegramTelemetry(frozenArr);
    expect(res[0]).toBe('[Filtered]');
    expect((res[1] as string[])[0]).toBe('Bearer [Filtered]');
  });
});
