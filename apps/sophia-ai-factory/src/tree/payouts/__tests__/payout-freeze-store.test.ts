import { describe, it, expect, vi, beforeEach } from 'vitest';

const { mockGetPlatformConfigStrict, mockSetPlatformConfig } = vi.hoisted(() => ({
  mockGetPlatformConfigStrict: vi.fn(),
  mockSetPlatformConfig: vi.fn(),
}));

vi.mock('@/seed/db/platform-config-repo', () => ({
  getPlatformConfigStrict: mockGetPlatformConfigStrict,
  setPlatformConfig: mockSetPlatformConfig,
}));

import {
  getAuthoritativePayoutFreezeState,
  setPayoutFreezeState,
} from '../payout-freeze-store';

describe('payout-freeze-store (fail-closed)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns frozen: true, known: true when config is "true"', async () => {
    mockGetPlatformConfigStrict.mockResolvedValue('true');
    expect(await getAuthoritativePayoutFreezeState()).toEqual({ frozen: true, known: true });
  });

  it('returns frozen: false, known: true when config is "false" or null', async () => {
    mockGetPlatformConfigStrict.mockResolvedValue('false');
    expect(await getAuthoritativePayoutFreezeState()).toEqual({ frozen: false, known: true });

    mockGetPlatformConfigStrict.mockResolvedValue(null);
    expect(await getAuthoritativePayoutFreezeState()).toEqual({ frozen: false, known: true });
  });

  it('fails closed (frozen: true, known: false) on D1 read error', async () => {
    mockGetPlatformConfigStrict.mockRejectedValue(new Error('D1_DOWN'));
    expect(await getAuthoritativePayoutFreezeState()).toEqual({
      frozen: true,
      known: false,
      reason: 'D1_DOWN',
    });
  });

  it('fails closed on unrecognized config value', async () => {
    mockGetPlatformConfigStrict.mockResolvedValue('corrupted');
    expect(await getAuthoritativePayoutFreezeState()).toEqual({
      frozen: true,
      known: false,
      reason: 'UNEXPECTED_CONFIG_VALUE',
    });
  });

  it('persists freeze state through setPlatformConfig', async () => {
    mockSetPlatformConfig.mockResolvedValue(true);
    expect(await setPayoutFreezeState(true, 'admin-1')).toBe(true);
    expect(mockSetPlatformConfig).toHaveBeenCalledWith('payout_freeze_active', 'true', 'admin-1');
  });
});
