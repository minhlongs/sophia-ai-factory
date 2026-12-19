import { describe, it, expect, vi } from 'vitest';
import { generateNicheCampaignVoiceover } from '../niche-voiceover-generator';

const ELEVENLABS_UID_RE = /^[A-Za-z0-9]{15,32}$/;

describe('generateNicheCampaignVoiceover — ElevenLabs Voice ID resolution', () => {
  it('never passes internal voice profile slugs (e.g. prof-en-us-jenny) to ElevenLabs when niche is set', async () => {
    const synthesize = vi.fn().mockResolvedValue({
      audio_url: 'https://r2.example.com/audio.mp3',
      duration: 12,
      provider: 'elevenlabs',
      isMock: false,
    });

    const result = await generateNicheCampaignVoiceover(
      {
        planId: 'plan_1',
        userId: 'user_1',
        tenantId: 'org_1',
        narrationText: 'Xin chào từ ElevenLabs',
        locale: 'vi',
        niche: 'saas_global',
      },
      {
        resolveByokKeyStatus: async () => ({ status: 'FOUND', key: 'el-byok-key' }),
        synthesize,
      },
    );

    expect(result.success).toBe(true);
    expect(synthesize).toHaveBeenCalledTimes(1);
    const passedVoiceId = synthesize.mock.calls[0]?.[0]?.voiceId as string;
    expect(passedVoiceId).toMatch(ELEVENLABS_UID_RE);
    expect(passedVoiceId).not.toContain('prof-');
  });

  it('falls back to a valid ElevenLabs UID when explicit voiceId is an internal slug', async () => {
    const synthesize = vi.fn().mockResolvedValue({
      audio_url: 'https://r2.example.com/audio.mp3',
      duration: 10,
      provider: 'elevenlabs',
      isMock: false,
    });

    await generateNicheCampaignVoiceover(
      {
        planId: 'plan_2',
        userId: 'user_1',
        narrationText: 'Crypto update',
        locale: 'en',
        niche: 'crypto_global',
        voiceId: 'prof-en-us-jenny',
      },
      {
        resolveByokKeyStatus: async () => ({ status: 'FOUND', key: 'el-byok-key' }),
        synthesize,
      },
    );

    const passedVoiceId = synthesize.mock.calls[0]?.[0]?.voiceId as string;
    expect(passedVoiceId).toBe('pNInz6obpgDQGcFmaJgB');
  });

  it('preserves a valid explicit ElevenLabs 20-char Voice ID', async () => {
    const synthesize = vi.fn().mockResolvedValue({
      audio_url: 'https://r2.example.com/audio.mp3',
      duration: 10,
      provider: 'elevenlabs',
      isMock: false,
    });

    await generateNicheCampaignVoiceover(
      {
        planId: 'plan_3',
        userId: 'user_1',
        narrationText: 'Custom KOL voice',
        locale: 'en',
        niche: 'saas_global',
        voiceId: 'JBFqnCBsd6RMkjVDRZzb',
      },
      {
        resolveByokKeyStatus: async () => ({ status: 'FOUND', key: 'el-byok-key' }),
        synthesize,
      },
    );

    expect(synthesize.mock.calls[0]?.[0]?.voiceId).toBe('JBFqnCBsd6RMkjVDRZzb');
  });
});
