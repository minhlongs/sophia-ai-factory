import { describe, expect, it, vi } from 'vitest';
import {
  PRO_VIDEO_BYOK_CATALOG,
  PRO_VIDEO_BYOK_PROVIDERS,
  isProVideoByokProvider,
  resolveOptionalProVideoByokBundle,
  validateProVideoByokKeyFormat,
} from '@/tree/byok/pro-video-provider-catalog';
import type { ByokProvider, UserApiKeyLookupResult } from '@/tree/byok/user-api-key-store';

function makeLookupMock(entries: Record<string, UserApiKeyLookupResult>) {
  return vi.fn(async (userId: string, provider: ByokProvider) => {
    return entries[`${userId}:${provider}`] ?? { status: 'NOT_CONFIGURED' as const };
  });
}

describe('PRO_VIDEO_BYOK_PROVIDERS & isProVideoByokProvider', () => {
  it('recognizes all 4 optional pro video providers and rejects others', () => {
    expect(PRO_VIDEO_BYOK_PROVIDERS).toEqual(['screenshotone', 'urlbox', 'shotstack', 'creatomate']);
    for (const provider of PRO_VIDEO_BYOK_PROVIDERS) {
      expect(isProVideoByokProvider(provider)).toBe(true);
    }
    expect(isProVideoByokProvider('openrouter')).toBe(false);
    expect(isProVideoByokProvider('')).toBe(false);
    expect(isProVideoByokProvider('SHOTSTACK')).toBe(false);
  });
});

describe('PRO_VIDEO_BYOK_CATALOG', () => {
  it('defines complete bilingual specs with $0.00 operator COGS and HTTPS docs URLs', () => {
    expect(PRO_VIDEO_BYOK_CATALOG.screenshotone.estimatedCustomerCostPerVideoUsd).toBe('$0.01');
    expect(PRO_VIDEO_BYOK_CATALOG.urlbox.estimatedCustomerCostPerVideoUsd).toBe('$0.015');
    expect(PRO_VIDEO_BYOK_CATALOG.shotstack.estimatedCustomerCostPerVideoUsd).toBe('$0.07');
    expect(PRO_VIDEO_BYOK_CATALOG.creatomate.estimatedCustomerCostPerVideoUsd).toBe('$0.09');

    for (const id of PRO_VIDEO_BYOK_PROVIDERS) {
      const spec = PRO_VIDEO_BYOK_CATALOG[id];
      expect(spec.id).toBe(id);
      expect(spec.optional).toBe(true);
      expect(spec.sophiaOperatorCogsUsd).toBe('$0.00');
      expect(spec.docsUrl).toMatch(/^https:\/\//);
      expect(spec.label.vi.trim().length).toBeGreaterThan(5);
      expect(spec.label.en.trim().length).toBeGreaterThan(5);
      expect(spec.description.vi.trim().length).toBeGreaterThan(10);
      expect(spec.description.en.trim().length).toBeGreaterThan(10);
    }
    expect(PRO_VIDEO_BYOK_CATALOG.screenshotone.category).toBe('live_ui_scroll_capture');
    expect(PRO_VIDEO_BYOK_CATALOG.urlbox.category).toBe('live_ui_scroll_capture');
    expect(PRO_VIDEO_BYOK_CATALOG.shotstack.category).toBe('cloud_multilayer_nle');
    expect(PRO_VIDEO_BYOK_CATALOG.creatomate.category).toBe('cloud_multilayer_nle');
  });
});

describe('validateProVideoByokKeyFormat', () => {
  it('rejects empty, URLs, oversized, non-ASCII/control chars, and short keys', () => {
    expect(validateProVideoByokKeyFormat('screenshotone', '')).toMatchObject({ ok: false, code: 'EMPTY_KEY' });
    expect(validateProVideoByokKeyFormat('shotstack', '  \t\n ')).toMatchObject({ ok: false, code: 'EMPTY_KEY' });
    expect(validateProVideoByokKeyFormat('urlbox', 'https://urlbox.com/keys')).toMatchObject({
      ok: false,
      code: 'URL_PASTED_INSTEAD_OF_KEY',
    });
    expect(validateProVideoByokKeyFormat('creatomate', 'HTTP://creatomate.com')).toMatchObject({
      ok: false,
      code: 'URL_PASTED_INSTEAD_OF_KEY',
    });
    expect(validateProVideoByokKeyFormat('shotstack', 'a'.repeat(513))).toMatchObject({
      ok: false,
      code: 'KEY_TOO_LONG',
    });
    expect(validateProVideoByokKeyFormat('shotstack', 'shotstack key_space')).toMatchObject({
      ok: false,
      code: 'WHITESPACE_OR_CONTROL_CHARS',
    });
    expect(validateProVideoByokKeyFormat('creatomate', 'creatomate\u0000key')).toMatchObject({
      ok: false,
      code: 'WHITESPACE_OR_CONTROL_CHARS',
    });
    expect(
      validateProVideoByokKeyFormat('screenshotone', `valid_prefix${String.fromCharCode(0x200b)}suffix`),
    ).toMatchObject({
      ok: false,
      code: 'WHITESPACE_OR_CONTROL_CHARS',
    });
    expect(validateProVideoByokKeyFormat('urlbox', 'short_11chr')).toMatchObject({
      ok: false,
      code: 'KEY_TOO_SHORT',
    });
  });

  it('accepts valid printable ASCII keys and trims surrounding whitespace', () => {
    expect(validateProVideoByokKeyFormat('screenshotone', '  s1_valid_key_123456  ')).toEqual({
      ok: true,
      trimmedKey: 's1_valid_key_123456',
    });
    expect(validateProVideoByokKeyFormat('creatomate', '123456789012')).toEqual({
      ok: true,
      trimmedKey: '123456789012',
    });
  });
});

describe('resolveOptionalProVideoByokBundle', () => {
  const allowAll = vi.fn(async () => true);

  it('fails closed when userId is absent or tenantId is blank/wildcard/unauthorized', async () => {
    const lookupFn = makeLookupMock({
      'tenant-1:screenshotone': { status: 'FOUND', key: 's1-secret-123456' },
    });
    expect(await resolveOptionalProVideoByokBundle({ userId: null, tenantId: 'tenant-1', lookupFn, verifyAccessFn: allowAll }))
      .toEqual({ liveScrollCapture: null, cloudMultilayerNle: null });
    for (const badTenant of [null, '', '  ', 'all', 'ALL', '*']) {
      expect(await resolveOptionalProVideoByokBundle({ userId: 'user-1', tenantId: badTenant, lookupFn, verifyAccessFn: allowAll }))
        .toEqual({ liveScrollCapture: null, cloudMultilayerNle: null });
    }
    const denyAccess = vi.fn(async () => false);
    expect(await resolveOptionalProVideoByokBundle({ userId: 'user-1', tenantId: 'tenant-1', lookupFn, verifyAccessFn: denyAccess }))
      .toEqual({ liveScrollCapture: null, cloudMultilayerNle: null });
    const throwAccess = vi.fn(async () => {
      throw new Error('D1 down');
    });
    expect(await resolveOptionalProVideoByokBundle({ userId: 'user-1', tenantId: 'tenant-1', lookupFn, verifyAccessFn: throwAccess }))
      .toEqual({ liveScrollCapture: null, cloudMultilayerNle: null });
    expect(lookupFn).not.toHaveBeenCalled();
  });

  it('prefers screenshotone -> urlbox and shotstack -> creatomate and forwards tenantId', async () => {
    const lookupFn = makeLookupMock({
      'user-1:screenshotone': { status: 'FOUND', key: '  s1-user-key-9999  ' },
      'user-1:urlbox': { status: 'FOUND', key: 'ub-user-key-9999' },
      'user-1:shotstack': { status: 'FOUND', key: 'ss-user-key-9999' },
      'user-1:creatomate': { status: 'FOUND', key: 'cm-user-key-9999' },
    });
    const bundle = await resolveOptionalProVideoByokBundle({
      userId: 'user-1',
      tenantId: 'tenant-1',
      lookupFn,
      verifyAccessFn: allowAll,
    });
    expect(bundle).toEqual({
      liveScrollCapture: { provider: 'screenshotone', apiKey: 's1-user-key-9999' },
      cloudMultilayerNle: { provider: 'shotstack', apiKey: 'ss-user-key-9999' },
    });
    expect(lookupFn).toHaveBeenCalledWith('user-1', 'screenshotone', 'tenant-1');
    expect(lookupFn).toHaveBeenCalledWith('user-1', 'shotstack', 'tenant-1');
  });

  it('falls back to secondary providers and authorized tenantId (with owner dedup)', async () => {
    const secondary = makeLookupMock({
      'user-1:urlbox': { status: 'FOUND', key: 'ub-only-key-1234' },
      'user-1:creatomate': { status: 'FOUND', key: 'cm-only-key-1234' },
    });
    expect(await resolveOptionalProVideoByokBundle({ userId: 'user-1', lookupFn: secondary })).toEqual({
      liveScrollCapture: { provider: 'urlbox', apiKey: 'ub-only-key-1234' },
      cloudMultilayerNle: { provider: 'creatomate', apiKey: 'cm-only-key-1234' },
    });

    const tenantFallback = makeLookupMock({
      'tenant-1:screenshotone': { status: 'FOUND', key: 's1-tenant-key-1234' },
      'tenant-1:creatomate': { status: 'FOUND', key: 'cm-tenant-key-1234' },
    });
    expect(
      await resolveOptionalProVideoByokBundle({
        userId: 'user-empty',
        tenantId: 'tenant-1',
        lookupFn: tenantFallback,
        verifyAccessFn: allowAll,
      }),
    ).toEqual({
      liveScrollCapture: { provider: 'screenshotone', apiKey: 's1-tenant-key-1234' },
      cloudMultilayerNle: { provider: 'creatomate', apiKey: 'cm-tenant-key-1234' },
    });

    const dedupLookup = makeLookupMock({});
    await resolveOptionalProVideoByokBundle({
      userId: 'same-id',
      tenantId: 'same-id',
      lookupFn: dedupLookup,
      verifyAccessFn: allowAll,
    });
    expect(dedupLookup).toHaveBeenCalledTimes(4);
  });

  it('degrades gracefully to null on store failures or thrown lookup errors', async () => {
    const lookupFn = vi.fn(async (_owner: string, provider: ByokProvider) => {
      if (provider === 'screenshotone') return { status: 'STORE_UNAVAILABLE' as const };
      if (provider === 'shotstack') throw new Error('D1 transient error');
      return { status: 'DECRYPT_FAILED' as const };
    });
    expect(await resolveOptionalProVideoByokBundle({ userId: 'user-1', lookupFn })).toEqual({
      liveScrollCapture: null,
      cloudMultilayerNle: null,
    });
  });
});
