/**
 * BYOK Capability Model & Validation Tests
 *
 * Tests:
 * 1. Provider capability resolution for single and multiple providers
 * 2. Missing capability detection
 * 3. Required capabilities check for mission preflight
 * 4. Replicate and fal-ai capability mapping
 *
 * @module seed/ai/__tests__/capability-model.test
 */

import { describe, it, expect } from 'vitest';
import {
  resolveCapabilities,
  hasRequiredCapabilities,
  getProvidersForCapability,
  ALL_CAPABILITIES,
  PROVIDER_CAPABILITIES,
  type AICapability,
} from '@/seed/ai/capability-model';

describe('AI Capability Model', () => {
  it('defines 5 canonical capabilities', () => {
    expect(ALL_CAPABILITIES).toEqual([
      'AI_TEXT',
      'AI_IMAGE',
      'AI_VIDEO',
      'AI_AUDIO',
      'AVATAR',
    ]);
  });

  it('maps fal-ai to all 5 capabilities for 1-Key FAL_KEY All-in-One mode', () => {
    expect(PROVIDER_CAPABILITIES['fal-ai']).toEqual([
      'AI_TEXT',
      'AI_IMAGE',
      'AI_VIDEO',
      'AI_AUDIO',
      'AVATAR',
    ]);
    const res = resolveCapabilities(['fal-ai']);
    expect(res.canGenerateText).toBe(true);
    expect(res.canGenerateImage).toBe(true);
    expect(res.canGenerateVideo).toBe(true);
    expect(res.canGenerateAudio).toBe(true);
    expect(res.canGenerateAvatar).toBe(true);
    expect(res.missingCapabilities).toEqual([]);
    expect(hasRequiredCapabilities(['fal-ai'], ALL_CAPABILITIES)).toBe(true);
  });

  it('maps replicate and wavespeed failover pillars to AI_IMAGE, AI_VIDEO, and AVATAR', () => {
    expect(PROVIDER_CAPABILITIES['replicate']).toEqual(['AI_IMAGE', 'AI_VIDEO', 'AVATAR']);
    expect(PROVIDER_CAPABILITIES['wavespeed']).toEqual(['AI_IMAGE', 'AI_VIDEO', 'AVATAR']);
  });

  it('resolves empty capabilities when no providers configured', () => {
    const res = resolveCapabilities([]);
    expect(res.availableCapabilities).toEqual([]);
    expect(res.missingCapabilities).toEqual([...ALL_CAPABILITIES]);
    expect(res.canGenerateText).toBe(false);
    expect(res.canGenerateImage).toBe(false);
    expect(res.canGenerateVideo).toBe(false);
    expect(res.canGenerateAudio).toBe(false);
    expect(res.canGenerateAvatar).toBe(false);
  });

  it('resolves text capabilities for openrouter', () => {
    const res = resolveCapabilities(['openrouter']);
    expect(res.canGenerateText).toBe(true);
    expect(res.canGenerateAudio).toBe(false);
    expect(res.availableCapabilities).toEqual(['AI_TEXT']);
    expect(res.missingCapabilities).toContain('AI_IMAGE');
    expect(res.missingCapabilities).toContain('AI_VIDEO');
    expect(res.missingCapabilities).toContain('AI_AUDIO');
    expect(res.missingCapabilities).toContain('AVATAR');
  });

  it('resolves full suite of capabilities with recommended provider stack', () => {
    const res = resolveCapabilities(['openrouter', 'elevenlabs', 'fal-ai', 'd-id']);
    expect(res.canGenerateText).toBe(true);
    expect(res.canGenerateAudio).toBe(true);
    expect(res.canGenerateImage).toBe(true);
    expect(res.canGenerateVideo).toBe(true);
    expect(res.canGenerateAvatar).toBe(true);
    expect(res.missingCapabilities).toEqual([]);
  });

  it('validates hasRequiredCapabilities accurately with readonly arrays', () => {
    const videoRequirements = ['AI_TEXT', 'AI_AUDIO', 'AI_VIDEO'] as const;

    // Incomplete stack
    expect(hasRequiredCapabilities(['openrouter'], videoRequirements)).toBe(false);
    expect(hasRequiredCapabilities(['openrouter', 'elevenlabs'], videoRequirements)).toBe(false);

    // Complete stack with replicate
    expect(hasRequiredCapabilities(['openrouter', 'elevenlabs', 'replicate'], videoRequirements)).toBe(true);

    // Complete stack with d-id
    expect(hasRequiredCapabilities(['anthropic', 'elevenlabs', 'd-id'], videoRequirements)).toBe(true);

    // Complete multi-track stack with fal-ai and wan
    expect(
      hasRequiredCapabilities(['anthropic', 'fish-speech', 'fal-ai', 'wan'], [
        'AI_TEXT',
        'AI_AUDIO',
        'AI_IMAGE',
        'AI_VIDEO',
      ] as const),
    ).toBe(true);
  });

  it('maps fish-speech to AI_AUDIO and wan to AI_VIDEO', () => {
    expect(PROVIDER_CAPABILITIES['fish-speech']).toEqual(['AI_AUDIO']);
    expect(PROVIDER_CAPABILITIES['wan']).toEqual(['AI_VIDEO']);
  });

  it('retrieves providers for a specific capability using getProvidersForCapability', () => {
    const audioProviders = getProvidersForCapability('AI_AUDIO');
    expect(audioProviders).toContain('elevenlabs');
    expect(audioProviders).toContain('fish-speech');

    const imageProviders = getProvidersForCapability('AI_IMAGE');
    expect(imageProviders).toContain('fal-ai');
    expect(imageProviders).toContain('replicate');

    const videoProviders = getProvidersForCapability('AI_VIDEO');
    expect(videoProviders).toContain('replicate');
    expect(videoProviders).toContain('wan');
    expect(videoProviders).toContain('heygen');
  });
});
