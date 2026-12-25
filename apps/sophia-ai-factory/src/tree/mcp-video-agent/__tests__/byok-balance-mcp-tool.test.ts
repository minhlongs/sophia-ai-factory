import { describe, expect, it, vi } from 'vitest';
import {
  CHECK_BYOK_BALANCE_TOOL_DESCRIPTOR,
  executeCheckByokBalanceTool,
  executeSophiaMcpTool,
  type ByokProviderBalanceCheck,
} from '../index';
import type { UserApiKeyLookupResult } from '@/tree/byok/user-api-key-store';

interface BalanceToolData {
  ownerId: string;
  checkedAtIso: string;
  providers: ByokProviderBalanceCheck[];
  summary: {
    requestedCount: number;
    configuredCount: number;
    fundedCount: number;
    exhaustedCount: number;
  };
}

function makeResponse(status: number, body: unknown): Response {
  const payload = typeof body === 'string' ? body : JSON.stringify(body);
  return new Response(payload, {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

describe('sophia_check_byok_balance MCP tool', () => {
  it('exposes descriptor metadata and requires async execution from sync dispatcher', () => {
    expect(CHECK_BYOK_BALANCE_TOOL_DESCRIPTOR.name).toBe('sophia_check_byok_balance');
    const syncRes = executeSophiaMcpTool(
      'sophia_check_byok_balance',
      { providers: ['fal-ai'] },
      { ownerId: 'owner_sync_test' },
    );
    expect(syncRes.ok).toBe(false);
    if (!syncRes.ok) {
      expect(syncRes.code).toBe('EXECUTION_ERROR');
      expect(syncRes.message).toContain('executeSophiaMcpToolAsync');
    }
  });

  it('fails closed when ownerId is empty or input parameters are invalid', async () => {
    const missingOwner = await executeCheckByokBalanceTool({}, { ownerId: '   ' });
    expect(missingOwner.ok).toBe(false);
    if (!missingOwner.ok) expect(missingOwner.code).toBe('INVALID_PARAMS');

    const badProvider = await executeCheckByokBalanceTool(
      { providers: ['unsupported-provider'] },
      { ownerId: 'owner_1' },
    );
    expect(badProvider.ok).toBe(false);
    if (!badProvider.ok) expect(badProvider.code).toBe('INVALID_PARAMS');

    const badTimeout = await executeCheckByokBalanceTool(
      { timeoutMs: 250 },
      { ownerId: 'owner_1' },
    );
    expect(badTimeout.ok).toBe(false);
    if (!badTimeout.ok) expect(badTimeout.code).toBe('INVALID_PARAMS');
  });

  it('reports NOT_CONFIGURED and VAULT_UNAVAILABLE cleanly without calling upstream', async () => {
    const fetchMock = vi.fn<typeof fetch>();
    const lookupMock = vi.fn(async (_ownerId: string, provider: string): Promise<UserApiKeyLookupResult> => {
      if (provider === 'fal-ai') return { status: 'NOT_CONFIGURED' };
      return { status: 'STORE_UNAVAILABLE' };
    });

    const res = await executeCheckByokBalanceTool(
      { providers: ['fal-ai', 'openrouter'] },
      { ownerId: 'owner_vault_01' },
      { lookupKey: lookupMock, fetchImpl: fetchMock },
    );

    expect(fetchMock).not.toHaveBeenCalled();
    expect(res.ok).toBe(true);
    if (res.ok) {
      const data = res.data as BalanceToolData;
      expect(data.providers).toHaveLength(2);
      expect(data.providers[0]).toMatchObject({
        provider: 'fal-ai',
        configured: false,
        maskedKey: null,
        valid: false,
        hasMoney: false,
        balanceStatus: 'NOT_CONFIGURED',
        currentBalanceUsd: null,
      });
      expect(data.providers[1]).toMatchObject({
        provider: 'openrouter',
        configured: false,
        maskedKey: null,
        valid: false,
        hasMoney: false,
        balanceStatus: 'VAULT_UNAVAILABLE',
        lookupStatus: 'STORE_UNAVAILABLE',
      });
      expect(data.summary).toEqual({
        requestedCount: 2,
        configuredCount: 0,
        fundedCount: 0,
        exhaustedCount: 0,
      });
    }
  });

  it('checks fal.ai ADMIN billing credits (FUNDED and EXHAUSTED_ZERO) and never leaks raw key', async () => {
    const rawFalKey = 'fal_secret_live_99999999:abcd1234efgh5678';
    const lookupMock = vi.fn(async (): Promise<UserApiKeyLookupResult> => ({
      status: 'FOUND',
      key: rawFalKey,
    }));

    const fundedFetch = vi.fn<typeof fetch>(async () =>
      makeResponse(200, {
        username: 'creator_fal',
        credits: { current_balance: 42.5, currency: 'USD' },
      }),
    );

    const fundedRes = await executeCheckByokBalanceTool(
      undefined,
      { ownerId: 'owner_fal_01' },
      { lookupKey: lookupMock, fetchImpl: fundedFetch },
    );
    expect(fundedRes.ok).toBe(true);
    expect(JSON.stringify(fundedRes)).not.toContain(rawFalKey);
    if (fundedRes.ok) {
      const data = fundedRes.data as BalanceToolData;
      expect(data.providers[0]).toMatchObject({
        provider: 'fal-ai',
        configured: true,
        maskedKey: '****...5678',
        valid: true,
        hasMoney: true,
        balanceStatus: 'FUNDED',
        currentBalanceUsd: 42.5,
        currency: 'USD',
        billingScopeGranted: true,
        username: 'creator_fal',
      });
      expect(data.summary.fundedCount).toBe(1);
    }

    const zeroFetch = vi.fn<typeof fetch>(async () =>
      makeResponse(200, {
        username: 'creator_zero',
        credits: { current_balance: 0, currency: 'USD' },
      }),
    );
    const zeroRes = await executeCheckByokBalanceTool(
      { providers: ['fal-ai'] },
      { ownerId: 'owner_fal_01' },
      { lookupKey: lookupMock, fetchImpl: zeroFetch },
    );
    expect(zeroRes.ok).toBe(true);
    if (zeroRes.ok) {
      const data = zeroRes.data as BalanceToolData;
      expect(data.providers[0]).toMatchObject({
        balanceStatus: 'EXHAUSTED_ZERO',
        valid: true,
        hasMoney: false,
        currentBalanceUsd: 0,
        billingScopeGranted: true,
      });
      expect(data.summary.exhaustedCount).toBe(1);
    }
  });

  it('handles fal.ai 401 INVALID_KEY, 402 EXHAUSTED_LOCKED, and 403 API-scope-only fallback', async () => {
    const rawKey = 'fal_api_only_key_supersecret_9876';
    const lookupMock = vi.fn(async (): Promise<UserApiKeyLookupResult> => ({
      status: 'FOUND',
      key: rawKey,
    }));

    // 401 -> INVALID_KEY
    const invalidRes = await executeCheckByokBalanceTool(
      { providers: ['fal-ai'] },
      { ownerId: 'owner_1' },
      { lookupKey: lookupMock, fetchImpl: vi.fn(async () => makeResponse(401, { detail: 'Unauthorized' })) },
    );
    expect(invalidRes.ok).toBe(true);
    if (invalidRes.ok) {
      expect((invalidRes.data as BalanceToolData).providers[0]).toMatchObject({
        valid: false,
        hasMoney: false,
        balanceStatus: 'INVALID_KEY',
        maskedKey: '****...9876',
      });
    }

    // 403 billing -> fallback models 200 + queue 404 (not locked) -> ACTIVE_API_SCOPE_ONLY
    const activeApiFetch = vi.fn<typeof fetch>(async (input) => {
      const url = String(input);
      if (url.includes('/v1/account/billing')) return makeResponse(403, { detail: 'ADMIN scope required' });
      if (url.includes('/v1/models/requests')) return makeResponse(200, { items: [] });
      return makeResponse(404, { detail: 'Request not found' });
    });
    const activeApiRes = await executeCheckByokBalanceTool(
      { providers: ['fal-ai'] },
      { ownerId: 'owner_1' },
      { lookupKey: lookupMock, fetchImpl: activeApiFetch },
    );
    expect(activeApiRes.ok).toBe(true);
    expect(JSON.stringify(activeApiRes)).not.toContain(rawKey);
    if (activeApiRes.ok) {
      expect((activeApiRes.data as BalanceToolData).providers[0]).toMatchObject({
        valid: true,
        hasMoney: true,
        balanceStatus: 'ACTIVE_API_SCOPE_ONLY',
        currentBalanceUsd: null,
        billingScopeGranted: false,
      });
    }

    // 403 billing -> fallback queue 403 with "Exhausted balance. User is locked" -> EXHAUSTED_LOCKED
    const lockedFallbackFetch = vi.fn<typeof fetch>(async (input) => {
      const url = String(input);
      if (url.includes('/v1/account/billing')) return makeResponse(403, { detail: 'ADMIN scope required' });
      if (url.includes('/v1/models/requests')) return makeResponse(200, { items: [] });
      return makeResponse(403, { detail: 'Exhausted balance. User is locked.' });
    });
    const lockedFallbackRes = await executeCheckByokBalanceTool(
      { providers: ['fal-ai'] },
      { ownerId: 'owner_1' },
      { lookupKey: lookupMock, fetchImpl: lockedFallbackFetch },
    );
    expect(lockedFallbackRes.ok).toBe(true);
    if (lockedFallbackRes.ok) {
      expect((lockedFallbackRes.data as BalanceToolData).providers[0]).toMatchObject({
        valid: true,
        hasMoney: false,
        balanceStatus: 'EXHAUSTED_LOCKED',
        currentBalanceUsd: 0,
        billingScopeGranted: false,
      });
    }
  });

  it('checks openrouter and elevenlabs quotas, deduplicates providers, and sanitizes upstream timeouts', async () => {
    const rawOrKey = 'sk-or-v1-secret-openrouter-key-4321';
    const rawElKey = 'xi-elevenlabs-secret-key-8765';
    const lookupMock = vi.fn(async (_ownerId: string, provider: string): Promise<UserApiKeyLookupResult> => {
      if (provider === 'openrouter') return { status: 'FOUND', key: rawOrKey };
      if (provider === 'elevenlabs') return { status: 'FOUND', key: rawElKey };
      return { status: 'FOUND', key: 'fal-timeout-key-1111' };
    });

    const fetchMock = vi.fn<typeof fetch>(async (input) => {
      const url = String(input);
      if (url.includes('openrouter.ai')) {
        return makeResponse(200, { data: { limit_remaining: 18.75, usage: 1.25 } });
      }
      if (url.includes('elevenlabs.io')) {
        return makeResponse(200, { subscription: { character_count: 10_000, character_limit: 10_000 } });
      }
      const abortErr = new Error('The operation was aborted');
      abortErr.name = 'AbortError';
      throw abortErr;
    });

    const res = await executeCheckByokBalanceTool(
      { providers: ['openrouter', 'elevenlabs', 'fal-ai'] },
      { ownerId: 'owner_multi_01' },
      { lookupKey: lookupMock, fetchImpl: fetchMock },
    );

    expect(res.ok).toBe(true);
    const serialized = JSON.stringify(res);
    expect(serialized).not.toContain(rawOrKey);
    expect(serialized).not.toContain(rawElKey);
    expect(serialized).not.toContain('fal-timeout-key-1111');

    if (res.ok) {
      const data = res.data as BalanceToolData;
      expect(data.providers[0]).toMatchObject({
        provider: 'openrouter',
        maskedKey: '****...4321',
        valid: true,
        hasMoney: true,
        balanceStatus: 'FUNDED',
        currentBalanceUsd: 18.75,
        usageUsd: 1.25,
      });
      expect(data.providers[1]).toMatchObject({
        provider: 'elevenlabs',
        maskedKey: '****...8765',
        valid: true,
        hasMoney: false,
        balanceStatus: 'EXHAUSTED_ZERO',
        currency: 'CHARACTERS',
        characterCount: 10_000,
        characterLimit: 10_000,
        charactersRemaining: 0,
      });
      expect(data.providers[2]).toMatchObject({
        provider: 'fal-ai',
        maskedKey: '****...1111',
        valid: false,
        hasMoney: false,
        balanceStatus: 'UPSTREAM_ERROR',
      });
      expect(data.summary).toEqual({
        requestedCount: 3,
        configuredCount: 3,
        fundedCount: 1,
        exhaustedCount: 1,
      });
    }

    // Deduplication and malformed HTTP 200 non-JSON guard
    const malformedFetch = vi.fn<typeof fetch>(async () => makeResponse(200, '<html>Gateway</html>'));
    const dedupRes = await executeCheckByokBalanceTool(
      { providers: ['openrouter', 'openrouter', 'elevenlabs'] },
      { ownerId: 'owner_multi_01' },
      { lookupKey: lookupMock, fetchImpl: malformedFetch },
    );
    expect(dedupRes.ok).toBe(true);
    if (dedupRes.ok) {
      const data = dedupRes.data as BalanceToolData;
      expect(data.providers).toHaveLength(2);
      expect(data.providers[0]?.balanceStatus).toBe('UPSTREAM_ERROR');
      expect(data.providers[1]?.balanceStatus).toBe('UPSTREAM_ERROR');
    }
  });
});
