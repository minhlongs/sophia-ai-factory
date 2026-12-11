import { describe, it, expect, vi, beforeEach } from 'vitest';
import { buildFallbackChain, DEFAULT_FALLBACK_ORDER } from '../provider-definitions';
import type { ProviderId, Provider } from '../../provider-interface';
import type { RegistryEntry } from '../types';

const mockIsCertBlocking = vi.fn();
const mockGetCertification = vi.fn();
vi.mock('@/seed/ai/provider-certification', () => ({
  isCertificationBlocking: (...args: unknown[]) => mockIsCertBlocking(...args),
  getCertification: (...args: unknown[]) => mockGetCertification(...args),
}));

vi.mock('@/seed/utils/logger-utility', () => ({
  logger: {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
    debug: vi.fn(),
  },
}));

function makeEntry(id: ProviderId, healthy: boolean): RegistryEntry {
  return {
    provider: { id } as unknown as Provider,
    health: {
      getHealth: () => ({ healthy, latencyMs: 50, errorRate: 0, lastChecked: 1 }),
    } as unknown as RegistryEntry['health'],
    capabilities: new Map(),
  };
}

describe('provider-definitions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockIsCertBlocking.mockReturnValue(false);
    mockGetCertification.mockReturnValue({ state: 'certified' });
  });

  it('exports default fallback order', () => {
    expect(DEFAULT_FALLBACK_ORDER).toEqual(['openrouter', 'anthropic', 'elevenlabs']);
  });

  it('builds chain with preferred first, then fallback order, then alternates, skipping unhealthy/missing/blocked', () => {
    const entries = new Map<ProviderId, RegistryEntry>([
      ['openrouter', makeEntry('openrouter', true)],
      ['anthropic', makeEntry('anthropic', false)],
      ['elevenlabs', makeEntry('elevenlabs', true)],
      ['wan', makeEntry('wan', true)],
      ['fish-speech', makeEntry('fish-speech', true)],
    ]);

    mockIsCertBlocking.mockImplementation((id: ProviderId) => id === 'elevenlabs');
    mockGetCertification.mockReturnValue({ state: 'revoked' });

    const chain = buildFallbackChain(
      entries,
      ['openrouter', 'anthropic', 'elevenlabs'],
      'wan',
      ['openrouter', 'fish-speech'],
    );

    expect(chain.map((r) => r.id)).toEqual(['wan', 'openrouter', 'fish-speech']);
  });

  it('skips providers not registered in entries', () => {
    const entries = new Map<ProviderId, RegistryEntry>([
      ['openrouter', makeEntry('openrouter', true)],
    ]);

    const chain = buildFallbackChain(entries, ['openrouter', 'anthropic'], 'wan', ['fish-speech']);
    expect(chain.map((r) => r.id)).toEqual(['openrouter']);
  });

  it('skips duplicate preferred provider from fallback order', () => {
    const entries = new Map<ProviderId, RegistryEntry>([
      ['openrouter', makeEntry('openrouter', true)],
      ['anthropic', makeEntry('anthropic', true)],
    ]);

    const chain = buildFallbackChain(entries, ['openrouter', 'anthropic'], 'openrouter');
    expect(chain.map((r) => r.id)).toEqual(['openrouter', 'anthropic']);
  });
});
