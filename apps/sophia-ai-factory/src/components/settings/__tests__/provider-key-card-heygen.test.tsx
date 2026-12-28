import { describe, it, expect } from 'vitest';
import { PROVIDERS as UI_PROVIDERS } from '../provider-key-card';
import { PROVIDERS as API_PROVIDERS, PostSchema } from '@/app/api/user/byok/byok-route-helpers';
import { validateProviderKey } from '@/tree/byok/key-format-validators';

describe('BYOK Settings provider catalog & schema alignment', () => {
  it('orders 1-Key fal-ai first, followed by WaveSpeedAI & Replicate failover pillars, optional overrides, and deprecated legacy', () => {
    const ids = UI_PROVIDERS.map(({ id }) => id);
    expect(ids).toEqual([
      'fal-ai',
      'wavespeed',
      'replicate',
      'openrouter',
      'elevenlabs',
      'anthropic',
      'heygen',
      'screenshotone',
      'shotstack',
      'inngest',
      'firecrawl',
      'scrapecreators',
      'monid',
      'd-id',
      'muapi',
    ]);
    expect(UI_PROVIDERS).toHaveLength(15);
  });

  it('exposes heygen as legacy optional override and wavespeed as failover pillar #2', () => {
    const heygenUi = UI_PROVIDERS.find((p) => p.id === 'heygen');
    expect(heygenUi).toBeDefined();
    expect(heygenUi?.name).toContain('HeyGen');
    expect(heygenUi?.name).toContain('Legacy Optional');
    expect(heygenUi?.tierGroup).toBe('optional');

    const wavespeedUi = UI_PROVIDERS.find((p) => p.id === 'wavespeed');
    expect(wavespeedUi).toBeDefined();
    expect(wavespeedUi?.name).toContain('WaveSpeedAI');
    expect(wavespeedUi?.tierGroup).toBe('failover');
  });

  it('accepts heygen and wavespeed in /api/user/byok PostSchema and validates format', () => {
    expect(API_PROVIDERS).toContain('heygen');
    expect(API_PROVIDERS).toContain('wavespeed');

    const validHeygen = PostSchema.safeParse({ provider: 'heygen', key: 'hg_live_token_1234567890abcdef' });
    expect(validHeygen.success).toBe(true);

    const invalidHeygen = PostSchema.safeParse({ provider: 'heygen', key: 'short' });
    expect(invalidHeygen.success).toBe(false);

    const validWaveSpeed = PostSchema.safeParse({ provider: 'wavespeed', key: 'ws_live_1234567890abcdef' });
    expect(validWaveSpeed.success).toBe(true);

    const invalidWaveSpeed = PostSchema.safeParse({ provider: 'wavespeed', key: 'https://api.wavespeed.ai' });
    expect(invalidWaveSpeed.success).toBe(false);
  });

  it('validates heygen token format via validateProviderKey', () => {
    expect(validateProviderKey('heygen', 'M2ViYzQ4N2ItOTk4OS00Y2I0LThhZjI=')).toEqual({
      ok: true,
    });
    expect(validateProviderKey('heygen', 'bad key with spaces!!').ok).toBe(false);
  });
});
