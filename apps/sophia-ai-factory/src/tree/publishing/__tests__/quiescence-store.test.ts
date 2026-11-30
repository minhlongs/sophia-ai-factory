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
  getAuthoritativePublishingQuiescenceState,
  getPublishingQuiescenceState,
  setPublishingQuiescenceState,
  resetPublishingQuiescenceInMemoryCache,
} from '../quiescence-store';
import { evaluatePublishingAdmission } from '../publishing-admission';

describe('publishing quiescence store & authoritative admission', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetPublishingQuiescenceInMemoryCache();
  });

  it('treats absent D1 record (null) as explicitly inactive and known', async () => {
    mocks.getPlatformConfigStrict.mockResolvedValueOnce(null);

    const state = await getPublishingQuiescenceState();
    expect(state).toMatchObject({
      active: false,
      known: true,
      status: 'inactive',
      source: 'd1',
      phase: 'ACTIVE',
    });
    expect(mocks.getPlatformConfigStrict).toHaveBeenCalledWith('publishing_quiescence_active');
  });

  it('bypasses stale isolate memory cache on authoritative reads (default)', async () => {
    mocks.getPlatformConfigStrict
      .mockResolvedValueOnce('false')
      .mockResolvedValueOnce('true');

    const first = await getPublishingQuiescenceState();
    expect(first.active).toBe(false);

    // Another Worker isolate flips D1 to 'true' while this isolate still has 'false' in memory
    const second = await getPublishingQuiescenceState();
    expect(second).toMatchObject({
      active: true,
      known: true,
      status: 'active',
      source: 'd1',
      phase: 'QUIESCED',
    });
    expect(mocks.getPlatformConfigStrict).toHaveBeenCalledTimes(2);
  });

  it('bypasses stale KV value on authoritative admission decisions', async () => {
    const kvGet = vi.fn().mockResolvedValue('false');
    const g = globalThis as unknown as {
      __AFFILIATE_KV?: { get: ReturnType<typeof vi.fn>; put: ReturnType<typeof vi.fn> };
    };
    g.__AFFILIATE_KV = { get: kvGet, put: vi.fn() };
    try {
      mocks.getPlatformConfigStrict.mockResolvedValueOnce('true');

      const decision = await evaluatePublishingAdmission();
      expect(decision.allowed).toBe(false);
      if (!decision.allowed) {
        expect(decision.reason).toBe('PUBLISHING_QUIESCENCE_ACTIVE');
      }
      expect(kvGet).not.toHaveBeenCalled();
      expect(mocks.getPlatformConfigStrict).toHaveBeenCalledTimes(1);
    } finally {
      delete g.__AFFILIATE_KV;
    }
  });

  it('allows non-authoritative diagnostic reads to use memory cache and KV', async () => {
    mocks.getPlatformConfigStrict.mockResolvedValueOnce('true');
    const first = await getPublishingQuiescenceState({ authoritative: false });
    const second = await getPublishingQuiescenceState({ authoritative: false });

    expect(first.active).toBe(true);
    expect(second).toMatchObject({ active: true, known: true, source: 'memory' });
    expect(mocks.getPlatformConfigStrict).toHaveBeenCalledTimes(1);
  });

  it('distinguishes PAUSING vs QUIESCED when active provider operations exist', async () => {
    mocks.getPlatformConfigStrict.mockResolvedValue('true');

    const pausing = await getAuthoritativePublishingQuiescenceState({ activeOperationsCount: 2 });
    expect(pausing.phase).toBe('PAUSING');

    const quiesced = await getAuthoritativePublishingQuiescenceState({ activeOperationsCount: 0 });
    expect(quiesced.phase).toBe('QUIESCED');
  });

  it('fails closed on D1 read failure and never confuses it with known inactive', async () => {
    mocks.getPlatformConfigStrict.mockRejectedValueOnce(new Error('D1 unavailable'));

    const decision = await evaluatePublishingAdmission();
    expect(decision.allowed).toBe(false);
    if (!decision.allowed) {
      expect(decision.reason).toBe('PUBLISHING_QUIESCENCE_UNKNOWN');
      expect(decision.quiescence).toMatchObject({
        active: false,
        known: false,
        status: 'unknown',
        source: 'error',
        phase: 'UNKNOWN',
      });
    }
    expect(mocks.loggerWarn).toHaveBeenCalled();
  });

  it('fails closed on unexpected/corrupt D1 value', async () => {
    mocks.getPlatformConfigStrict.mockResolvedValueOnce('corrupt-value');

    const decision = await evaluatePublishingAdmission();
    expect(decision.allowed).toBe(false);
    if (!decision.allowed) {
      expect(decision.reason).toBe('PUBLISHING_QUIESCENCE_UNKNOWN');
      expect(decision.quiescence.known).toBe(false);
    }
  });

  it('persists to D1 and succeeds even if KV mirror write fails', async () => {
    const kvPut = vi.fn().mockRejectedValueOnce(new Error('KV quota exceeded'));
    const g = globalThis as unknown as {
      __AFFILIATE_KV?: { get: ReturnType<typeof vi.fn>; put: ReturnType<typeof vi.fn> };
    };
    g.__AFFILIATE_KV = { get: vi.fn(), put: kvPut };
    try {
      mocks.setPlatformConfig.mockResolvedValueOnce(true);

      const ok = await setPublishingQuiescenceState(true, 'admin-1');
      expect(ok).toBe(true);
      expect(kvPut).toHaveBeenCalled();
      expect(mocks.loggerWarn).toHaveBeenCalled();
    } finally {
      delete g.__AFFILIATE_KV;
    }
  });

  it('returns false and does not write to KV when D1 persist fails', async () => {
    const kvPut = vi.fn();
    const g = globalThis as unknown as {
      __AFFILIATE_KV?: { get: ReturnType<typeof vi.fn>; put: ReturnType<typeof vi.fn> };
    };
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
      expect(mocks.loggerError).toHaveBeenCalled();
    } finally {
      delete g.__AFFILIATE_KV;
    }
  });

  it('handles concurrent pause and dispatch safely via authoritative D1', async () => {
    let d1Value: string | null = 'false';
    mocks.setPlatformConfig.mockImplementation(async (_k: string, val: string) => {
      d1Value = val;
      return true;
    });
    mocks.getPlatformConfigStrict.mockImplementation(async () => d1Value);

    // Isolate A pauses while Isolate B evaluates admission concurrently
    const [paused, decisionAfterPause] = await Promise.all([
      setPublishingQuiescenceState(true, 'admin-1'),
      Promise.resolve().then(() => evaluatePublishingAdmission()),
    ]);

    expect(paused).toBe(true);
    expect(decisionAfterPause.allowed).toBe(false);
  });
});
