import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockResolveUserApiKey = vi.fn();
const mockGenerateElevenLabsVoiceover = vi.fn();
const mockGenerateMockVoiceover = vi.fn();
const mockTrackUsage = vi.fn();

vi.mock('@/tree/byok/resolve-user-api-key', () => ({
  resolveUserApiKey: (...args: unknown[]) => mockResolveUserApiKey(...args),
}));

vi.mock('./elevenlabs-api-client', () => ({
  generateElevenLabsVoiceover: (...args: unknown[]) => mockGenerateElevenLabsVoiceover(...args),
  generateMockVoiceover: (...args: unknown[]) => mockGenerateMockVoiceover(...args),
}));

vi.mock('@/tree/usage-metering', () => ({
  trackUsage: (...args: unknown[]) => mockTrackUsage(...args),
  hashLicenseKey: () => 'hashed-license',
  calculateCredits: () => 5,
  startTimer: () => () => 12,
}));

vi.mock('@/tree/usage-metering/context', () => ({
  getUsageContext: () => null,
}));

import { generateVoiceover } from './text-to-speech-generator-elevenlabs';
import type { Tier } from '@/seed/types';

describe('text-to-speech-generator-elevenlabs', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockTrackUsage.mockResolvedValue(undefined);
    mockGenerateMockVoiceover.mockResolvedValue({
      audio_url: 'mock://audio.mp3',
      duration_sec: 5,
    });
    mockGenerateElevenLabsVoiceover.mockResolvedValue({
      audio_url: 'https://cdn.example/voice.mp3',
      duration_sec: 6,
    });
  });

  it('uses mock fallback when user BYOK ElevenLabs key is absent', async () => {
    mockResolveUserApiKey.mockResolvedValueOnce(null);

    const out = await generateVoiceover({
      text: 'Hello Sophia',
      tier: 'BASIC' as Tier,
      userId: 'user-no-key',
    });

    expect(mockResolveUserApiKey).toHaveBeenCalledWith('user-no-key', 'elevenlabs');
    expect(mockGenerateElevenLabsVoiceover).not.toHaveBeenCalled();
    expect(mockGenerateMockVoiceover).toHaveBeenCalledOnce();
    expect(out.audio_url).toBe('mock://audio.mp3');
  });

  it('invokes ElevenLabs with resolved user BYOK key when configured', async () => {
    mockResolveUserApiKey.mockResolvedValueOnce('sk-synthetic-user-eleven');

    const out = await generateVoiceover({
      text: 'Hello Sophia',
      tier: 'PREMIUM' as Tier,
      userId: 'user-with-key',
      voiceId: 'voice-1',
    });

    expect(mockResolveUserApiKey).toHaveBeenCalledWith('user-with-key', 'elevenlabs');
    expect(mockGenerateElevenLabsVoiceover).toHaveBeenCalledWith(
      'Hello Sophia',
      'PREMIUM',
      'sk-synthetic-user-eleven',
      'voice-1',
    );
    expect(out.audio_url).toBe('https://cdn.example/voice.mp3');
  });
});
