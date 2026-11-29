import { describe, it, expect, vi, beforeEach } from 'vitest';

const mocks = vi.hoisted(() => ({
  getPlatformConfigStrict: vi.fn(),
  setPlatformConfig: vi.fn(),
  loggerWarn: vi.fn(),
  loggerError: vi.fn(),
}));

vi.mock('@/seed/db/platform-config-repo', () => ({
  getPlatformConfigStrict: mocks.getPlatformConfigStrict,
  setPlatformConfig: mocks.setPlatformConfig,
}));

vi.mock('@/seed/utils/logger-utility', () => ({
  logger: {
    info: vi.fn(),
    warn: mocks.loggerWarn,
    error: mocks.loggerError,
  },
}));

import {
  getPublishingQuiescenceState,
  setPublishingQuiescenceState,
  resetPublishingQuiescenceInMemoryCache,
} from '../quiescence-store';

describe('publishing quiescence store', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetPublishingQuiescenceInMemoryCache();
  });

  it('returns { active: false, known: true } when D1 has no value', async () => {
    mocks.getPlatformConfigStrict.mockResolvedValueOnce(null);

    const state = await getPublishingQuiescenceState();
    expect(state).toEqual({ active: false, known: true });
    expect(mocks.getPlatformConfigStrict).toHaveBeenCalledWith('publishing_quiescence_active');
  });

  it('returns { active: true, known: true } when D1 stores "true" and caches it', async () => {
    mocks.getPlatformConfigStrict.mockResolvedValueOnce('true');

    const first = await getPublishingQuiescenceState();
    const second = await getPublishingQuiescenceState();

    expect(first).toEqual({ active: true, known: true });
    expect(second).toEqual({ active: true, known: true });
    expect(mocks.getPlatformConfigStrict).toHaveBeenCalledTimes(1);
  });

  it('returns { active: false, known: false } when D1 read fails', async () => {
    mocks.getPlatformConfigStrict.mockRejectedValueOnce(new Error('D1 unavailable'));

    const state = await getPublishingQuiescenceState();
    expect(state).toEqual({ active: false, known: false });
    expect(mocks.loggerWarn).toHaveBeenCalled();
  });

  it('persists active state to D1 and updates in-memory cache', async () => {
    mocks.setPlatformConfig.mockResolvedValueOnce(true);

    const ok = await setPublishingQuiescenceState(true, 'admin-1');
    expect(ok).toBe(true);
    expect(mocks.setPlatformConfig).toHaveBeenCalledWith(
      'publishing_quiescence_active',
      'true',
      'admin-1',
    );

    const state = await getPublishingQuiescenceState();
    expect(state).toEqual({ active: true, known: true });
    expect(mocks.getPlatformConfigStrict).not.toHaveBeenCalled();
  });

  it('returns false and clears cache when D1 store is unavailable', async () => {
    mocks.setPlatformConfig.mockResolvedValueOnce(false);

    const ok = await setPublishingQuiescenceState(true, 'admin-1');
    expect(ok).toBe(false);

    mocks.getPlatformConfigStrict.mockResolvedValueOnce('false');
    const state = await getPublishingQuiescenceState();
    expect(state).toEqual({ active: false, known: true });
    expect(mocks.getPlatformConfigStrict).toHaveBeenCalledTimes(1);
  });

  it('returns false when D1 persist throws', async () => {
    mocks.setPlatformConfig.mockRejectedValueOnce(new Error('write error'));

    const ok = await setPublishingQuiescenceState(false, 'admin-1');
    expect(ok).toBe(false);
    expect(mocks.loggerError).toHaveBeenCalled();
  });

  it('does not write to KV when D1 persist fails', async () => {
    const kvPut = vi.fn();
    const g = globalThis as unknown as { __AFFILIATE_KV?: { get: ReturnType<typeof vi.fn>; put: ReturnType<typeof vi.fn> } };
    g.__AFFILIATE_KV = { get: vi.fn(), put: kvPut };
    try {
      mocks.setPlatformConfig.mockResolvedValueOnce(false);
      const ok = await setPublishingQuiescenceState(true, 'admin-1');
      expect(ok).toBe(false);
      expect(kvPut).not.toHaveBeenCalled();

      mocks.setPlatformConfig.mockRejectedValueOnce(new Error('d1 down'));
      const ok2 = await setPublishingQuiescenceState(true, 'admin-1');
      expect(ok2).toBe(false);
      expect(kvPut).not.toHaveBeenCalled();
    } finally {
      delete g.__AFFILIATE_KV;
    }
  });
});
