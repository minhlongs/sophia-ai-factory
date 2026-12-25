import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  FAL_BILLING_CREDITS_URL,
  FAL_QUEUE_LOCK_PROBE_URL,
  FAL_REQUESTS_LIST_URL,
  probeFalAiKeyAndBalance,
} from '../fal-balance-probe';
import { probeProviderApiKey } from '../provider-probe';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

describe('fal-balance-probe', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it('classifies FUNDED when /v1/account/billing returns positive current_balance', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(
      jsonResponse({ credits: { current_balance: 18.75, currency: 'USD' } }, 200),
    );

    const res = await probeFalAiKeyAndBalance('fal-id-abc:fal-secret-9999', 5_000, fetchMock);
    expect(res.ok).toBe(true);
    expect(res.valid).toBe(true);
    expect(res.status).toBe('ACTIVE');
    expect(res.httpStatus).toBe(200);
    expect(res.balanceUsd).toBe(18.75);
    expect(res.currency).toBe('USD');
    expect(res.hasMoney).toBe(true);
    expect(res.billingScopeGranted).toBe(true);
    expect(res.balanceStatus).toBe('FUNDED');
    expect(res.maskedKey).toBe('****...9999');
    expect(res.message).toContain('$18.75');
    expect(res.message_vi).toContain('$18.75');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith(
      FAL_BILLING_CREDITS_URL,
      expect.objectContaining({
        method: 'GET',
        headers: { Authorization: 'Key fal-id-abc:fal-secret-9999' },
      }),
    );
  });

  it('classifies EXHAUSTED_ZERO when current_balance <= 0 or billing returns 402', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({ credits: { current_balance: 0, currency: 'USD' } }, 200))
      .mockResolvedValueOnce(jsonResponse({ detail: 'Payment Required' }, 402));

    const zeroRes = await probeFalAiKeyAndBalance('fal-zero:secret-1111', 5_000, fetchMock);
    expect(zeroRes.ok).toBe(false);
    expect(zeroRes.valid).toBe(false);
    expect(zeroRes.httpStatus).toBe(402);
    expect(zeroRes.balanceUsd).toBe(0);
    expect(zeroRes.hasMoney).toBe(false);
    expect(zeroRes.billingScopeGranted).toBe(true);
    expect(zeroRes.balanceStatus).toBe('EXHAUSTED_ZERO');
    expect(zeroRes.message).toContain('$0.00');
    expect(zeroRes.message_vi).toContain('$0.00');

    const http402Res = await probeFalAiKeyAndBalance('fal-402:secret-2222', 5_000, fetchMock);
    expect(http402Res.ok).toBe(false);
    expect(http402Res.valid).toBe(false);
    expect(http402Res.httpStatus).toBe(402);
    expect(http402Res.balanceUsd).toBe(0);
    expect(http402Res.hasMoney).toBe(false);
    expect(http402Res.balanceStatus).toBe('EXHAUSTED_ZERO');
  });

  it('classifies INVALID_KEY on 401 and rejects empty or masked keys without network calls', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(jsonResponse({ detail: 'Unauthorized' }, 401));

    const invalid = await probeFalAiKeyAndBalance('fal-bad:secret-3333', 5_000, fetchMock);
    expect(invalid.ok).toBe(false);
    expect(invalid.valid).toBe(false);
    expect(invalid.status).toBe('INVALID');
    expect(invalid.httpStatus).toBe(401);
    expect(invalid.hasMoney).toBe(false);
    expect(invalid.balanceStatus).toBe('INVALID_KEY');

    const blank = await probeFalAiKeyAndBalance('   ', 5_000, fetchMock);
    expect(blank.valid).toBe(false);
    expect(blank.balanceStatus).toBe('INVALID_KEY');

    const masked = await probeFalAiKeyAndBalance('****...3333', 5_000, fetchMock);
    expect(masked.valid).toBe(false);
    expect(masked.balanceStatus).toBe('INVALID_KEY');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('classifies EXHAUSTED_LOCKED immediately when billing 403 body indicates exhausted balance', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(
      jsonResponse({ detail: 'Exhausted balance. User is locked. Top up your balance.' }, 403),
    );

    const locked = await probeFalAiKeyAndBalance('fal-locked:secret-4444', 5_000, fetchMock);
    expect(locked.ok).toBe(false);
    expect(locked.valid).toBe(false);
    expect(locked.httpStatus).toBe(402);
    expect(locked.balanceUsd).toBe(0);
    expect(locked.hasMoney).toBe(false);
    expect(locked.billingScopeGranted).toBe(false);
    expect(locked.balanceStatus).toBe('EXHAUSTED_LOCKED');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('classifies ACTIVE_API_SCOPE_ONLY when billing lacks scope, requests list succeeds, and queue probe returns 404', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({ detail: 'Missing scope billing:usage:read' }, 403))
      .mockResolvedValueOnce(jsonResponse({ items: [] }, 200))
      .mockResolvedValueOnce(jsonResponse({ detail: 'Request not found' }, 404));

    const apiOnly = await probeFalAiKeyAndBalance('fal-api:secret-5555', 5_000, fetchMock);
    expect(apiOnly.ok).toBe(true);
    expect(apiOnly.valid).toBe(true);
    expect(apiOnly.status).toBe('ACTIVE');
    expect(apiOnly.balanceUsd).toBeNull();
    expect(apiOnly.hasMoney).toBe(true);
    expect(apiOnly.billingScopeGranted).toBe(false);
    expect(apiOnly.balanceStatus).toBe('ACTIVE_API_SCOPE_ONLY');
    expect(apiOnly.message).toContain('billing:usage:read');
    expect(apiOnly.message_vi).toContain('billing:usage:read');
    expect(fetchMock).toHaveBeenNthCalledWith(1, FAL_BILLING_CREDITS_URL, expect.any(Object));
    expect(fetchMock).toHaveBeenNthCalledWith(2, FAL_REQUESTS_LIST_URL, expect.any(Object));
    expect(fetchMock).toHaveBeenNthCalledWith(3, FAL_QUEUE_LOCK_PROBE_URL, expect.any(Object));
  });

  it('classifies EXHAUSTED_LOCKED when API-only key is locked on the $0.00 queue status probe', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({ detail: 'Missing scope billing:usage:read' }, 403))
      .mockResolvedValueOnce(jsonResponse({ items: [] }, 200))
      .mockResolvedValueOnce(jsonResponse({ detail: 'User is locked: Exhausted balance' }, 403));

    const locked = await probeFalAiKeyAndBalance('fal-api-locked:secret-6666', 5_000, fetchMock);
    expect(locked.ok).toBe(false);
    expect(locked.valid).toBe(false);
    expect(locked.httpStatus).toBe(402);
    expect(locked.hasMoney).toBe(false);
    expect(locked.balanceUsd).toBe(0);
    expect(locked.balanceStatus).toBe('EXHAUSTED_LOCKED');
  });

  it('gracefully falls back to ACTIVE on generic 200 mock without JSON credits', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce({ ok: true, status: 200 });

    const res = await probeFalAiKeyAndBalance('fal-mock:secret-7777', 5_000, fetchMock);
    expect(res.ok).toBe(true);
    expect(res.valid).toBe(true);
    expect(res.status).toBe('ACTIVE');
    expect(res.httpStatus).toBe(200);
  });

  it('enriches probeProviderApiKey("fal-ai") with live balance fields when Response is returned', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({ items: [] }, 200))
      .mockResolvedValueOnce(jsonResponse({ credits: { current_balance: 42.5, currency: 'USD' } }, 200));
    globalThis.fetch = fetchMock;

    const result = await probeProviderApiKey('fal-ai', 'fal-full:secret-8888');
    expect(result.ok).toBe(true);
    expect(result.valid).toBe(true);
    expect(result.balanceUsd).toBe(42.5);
    expect(result.currency).toBe('USD');
    expect(result.hasMoney).toBe(true);
    expect(result.billingScopeGranted).toBe(true);
    expect(result.balanceStatus).toBe('FUNDED');
  });

  it('degrades gracefully to ACTIVE_API_SCOPE_ONLY when billing returns 503 after 200 requests list', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({ items: [] }, 200))
      .mockResolvedValueOnce(jsonResponse({ detail: 'Service unavailable' }, 503))
      .mockResolvedValueOnce(jsonResponse({ detail: 'Not found' }, 404));
    globalThis.fetch = fetchMock;

    const result = await probeProviderApiKey('fal-ai', 'fal-transient:secret-8889');
    expect(result.ok).toBe(true);
    expect(result.valid).toBe(true);
    expect(result.status).toBe('ACTIVE');
    expect(result.balanceStatus).toBe('ACTIVE_API_SCOPE_ONLY');
    expect(result.balanceUsd).toBeNull();
  });

  it('classifies network timeout as PROVIDER_UNAVAILABLE with UNAVAILABLE balanceStatus', async () => {
    const fetchMock = vi.fn().mockRejectedValueOnce(new Error('TimeoutError: timed out'));

    const res = await probeFalAiKeyAndBalance('fal-timeout:secret-0000', 5_000, fetchMock);
    expect(res.ok).toBe(false);
    expect(res.valid).toBe(false);
    expect(res.status).toBe('PROVIDER_UNAVAILABLE');
    expect(res.httpStatus).toBe(504);
    expect(res.balanceStatus).toBe('UNAVAILABLE');
  });
});
