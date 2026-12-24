import { describe, it, expect, vi } from 'vitest';
import {
  resolveHandoverInitialTier,
  loadHandoverInitialTier,
  VALID_HANDOVER_TIERS,
} from '../handover-tier-helper';

describe('resolveHandoverInitialTier', () => {
  it('returns canonical uppercase tier for all valid tiers', () => {
    for (const tier of VALID_HANDOVER_TIERS) {
      expect(resolveHandoverInitialTier(tier)).toBe(tier);
    }
  });

  it('normalizes lowercase and padded tier strings to uppercase', () => {
    expect(resolveHandoverInitialTier('master')).toBe('MASTER');
    expect(resolveHandoverInitialTier('  premium ')).toBe('PREMIUM');
    expect(resolveHandoverInitialTier('Enterprise')).toBe('ENTERPRISE');
    expect(resolveHandoverInitialTier('basic')).toBe('BASIC');
  });

  it('defaults to BASIC when tier is null, undefined, empty, or unknown', () => {
    expect(resolveHandoverInitialTier(null)).toBe('BASIC');
    expect(resolveHandoverInitialTier(undefined)).toBe('BASIC');
    expect(resolveHandoverInitialTier('')).toBe('BASIC');
    expect(resolveHandoverInitialTier('   ')).toBe('BASIC');
    expect(resolveHandoverInitialTier('PRO')).toBe('BASIC');
    expect(resolveHandoverInitialTier('unknown_tier')).toBe('BASIC');
  });
});

describe('loadHandoverInitialTier', () => {
  it('resolves MASTER for a VIP MASTER user via lookupTier', async () => {
    const lookup = vi.fn().mockResolvedValue('MASTER');
    const tier = await loadHandoverInitialTier('user_alexnguyen', lookup);
    expect(lookup).toHaveBeenCalledWith('user_alexnguyen');
    expect(tier).toBe('MASTER');
  });

  it('defaults to BASIC when lookupTier throws', async () => {
    const lookup = vi.fn().mockRejectedValue(new Error('D1 unavailable'));
    const tier = await loadHandoverInitialTier('user_alexnguyen', lookup);
    expect(tier).toBe('BASIC');
  });

  it('defaults to BASIC when lookupTier returns null or empty string', async () => {
    const lookupNull = vi.fn().mockResolvedValue(null);
    expect(await loadHandoverInitialTier('user_1', lookupNull)).toBe('BASIC');

    const lookupEmpty = vi.fn().mockResolvedValue('');
    expect(await loadHandoverInitialTier('user_2', lookupEmpty)).toBe('BASIC');
  });

  it('short-circuits to BASIC without calling lookupTier when userId is empty', async () => {
    const lookup = vi.fn().mockResolvedValue('MASTER');
    const tier = await loadHandoverInitialTier('', lookup);
    expect(lookup).not.toHaveBeenCalled();
    expect(tier).toBe('BASIC');
  });
});
