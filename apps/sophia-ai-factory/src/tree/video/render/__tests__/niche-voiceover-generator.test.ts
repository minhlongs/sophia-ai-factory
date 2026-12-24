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
    expect(passedVoiceId).toBe('cjVigY5qzO86Huf0OWal');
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

  it('strips spoken affiliate disclosures and raw tracking URLs before sending text to ElevenLabs TTS', async () => {
    const synthesize = vi.fn().mockResolvedValue({
      audio_url: 'https://r2.example.com/audio-clean.mp3',
      duration: 14,
      provider: 'elevenlabs',
      isMock: false,
    });

    await generateNicheCampaignVoiceover(
      {
        planId: 'plan_sanitize_1',
        userId: 'user_1',
        productName: 'ElevenLabs AI',
        narrationText:
          'Try ElevenLabs at https://aff.mekongmind.com/api/track/trk_999 — commission possible, #ad.',
        locale: 'en',
        niche: 'saas_global',
      },
      {
        resolveByokKeyStatus: async () => ({ status: 'FOUND', key: 'el-byok-key' }),
        synthesize,
      },
    );

    const passedText = synthesize.mock.calls[0]?.[0]?.text as string;
    expect(passedText.toLowerCase()).not.toContain('commission possible');
    expect(passedText.toLowerCase()).not.toContain('#ad');
    expect(passedText).not.toContain('https://');
    expect(passedText).not.toContain('/api/track/');
    expect(passedText).toContain('via the link in the pinned comment');
  });

  it('discovers a gender-matched conversational voice via /v1/voices and defaults ugcMode/withTimestamps to true', async () => {
    const synthesize = vi.fn().mockResolvedValue({
      audio_url: 'https://r2.example.com/audio-ugc.mp3',
      duration: 15,
      provider: 'elevenlabs',
      isMock: false,
    });
    const fetchImpl = vi.fn(async () =>
      new Response(
        JSON.stringify({
          voices: [
            {
              voice_id: 'JBFqnCBsd6RMkjVDRZzb',
              name: 'George',
              labels: { gender: 'male', age: 'middle_aged', use_case: 'conversational' },
            },
            {
              voice_id: 'MatchedMaleUgcVoice1',
              name: 'Noah UGC',
              description: 'Natural casual social media creator',
              labels: { gender: 'male', age: 'young', use_case: 'social_media' },
            },
            {
              voice_id: 'FemaleVoiceShouldSkip',
              name: 'Chloe',
              description: 'Conversational ugc female',
              labels: { gender: 'female', age: 'young', use_case: 'conversational' },
            },
          ],
        }),
        { status: 200 },
      ),
    ) as unknown as typeof fetch;

    const result = await generateNicheCampaignVoiceover(
      {
        planId: 'plan_ugc_match',
        userId: 'user_ugc',
        narrationText: 'Quick demo of the product.',
        locale: 'en',
        niche: 'crypto_global',
      },
      {
        resolveByokKeyStatus: async () => ({ status: 'FOUND', key: 'el-byok-ugc-key' }),
        synthesize,
        fetchImpl,
      },
    );

    expect(result.success).toBe(true);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    const callArg = synthesize.mock.calls[0]?.[0] as {
      voiceId?: string;
      ugcMode?: boolean;
      withTimestamps?: boolean;
    };
    expect(callArg.voiceId).toBe('MatchedMaleUgcVoice1');
    expect(callArg.ugcMode).toBe(true);
    expect(callArg.withTimestamps).toBe(true);
  });

  it('falls back to 1-Key FAL_KEY unified TTS when elevenlabs is NOT_CONFIGURED and fal-ai is FOUND', async () => {
    const synthesizeFalTts = vi.fn().mockResolvedValue({
      ok: true,
      value: {
        audioUrl: 'https://v3.fal.media/files/onekey-vo.mp3',
        durationSec: 11.2,
        modelId: 'fal-ai/elevenlabs/tts/eleven-v3',
        provider: 'fal-tts',
        wordTimings: [{ word: 'Xin', startSec: 0, endSec: 0.3 }],
        usedFallbackModel: false,
      },
    });

    const result = await generateNicheCampaignVoiceover(
      {
        planId: 'plan_onekey_1',
        userId: 'user_onekey',
        tenantId: 'org_onekey',
        narrationText: 'Xin chào — commission possible, #ad.',
        locale: 'vi',
        niche: 'saas_global',
        hookCue: 'excited',
      },
      {
        resolveByokKeyStatus: async () => ({ status: 'NOT_CONFIGURED' }),
        resolveFalByokKeyStatus: async (owner) =>
          owner === 'org_onekey'
            ? { status: 'FOUND', key: 'fal-tenant-key' }
            : { status: 'NOT_CONFIGURED' },
        synthesizeFalTts,
      },
    );

    expect(result.success).toBe(true);
    expect(result.provider).toBe('fal-tts');
    expect(result.audioUrl).toBe('https://v3.fal.media/files/onekey-vo.mp3');
    expect(result.durationSec).toBe(11.2);
    expect(result.wordTimings).toEqual([{ word: 'Xin', startSec: 0, endSec: 0.3 }]);
    expect(result.providerRequestDispatched).toBe(true);
    expect(result.outcomeUncertain).toBe(false);
    expect(synthesizeFalTts).toHaveBeenCalledTimes(1);
    const passedText = synthesizeFalTts.mock.calls[0]?.[0]?.text as string;
    expect(passedText).toContain('[excited]');
    expect(passedText.toLowerCase()).not.toContain('#ad');
  });

  it('keeps STORE_FAILED fail-closed and never falls back to fal-ai when ElevenLabs store lookup fails', async () => {
    const synthesizeFalTts = vi.fn();

    const result = await generateNicheCampaignVoiceover(
      {
        planId: 'plan_store_fail',
        userId: 'user_sf',
        narrationText: 'Store outage test.',
      },
      {
        resolveByokKeyStatus: async () => ({ status: 'STORE_UNAVAILABLE' }),
        resolveFalByokKeyStatus: async () => ({ status: 'FOUND', key: 'fal-should-not-run' }),
        synthesizeFalTts,
      },
    );

    expect(result.success).toBe(false);
    expect(result.errorCode).toBe('CREDENTIALS_MISSING');
    expect(result.providerRequestDispatched).toBe(false);
    expect(synthesizeFalTts).not.toHaveBeenCalled();
  });

  it('keeps dedicated ElevenLabs key ahead of fal-ai when both are configured', async () => {
    const synthesize = vi.fn().mockResolvedValue({
      audio_url: 'https://r2.example.com/direct-el.mp3',
      duration: 9,
      provider: 'elevenlabs',
      isMock: false,
    });
    const synthesizeFalTts = vi.fn();

    const result = await generateNicheCampaignVoiceover(
      {
        planId: 'plan_el_wins',
        userId: 'user_dual',
        narrationText: 'Dedicated key wins.',
      },
      {
        resolveByokKeyStatus: async () => ({ status: 'FOUND', key: 'el-direct-key' }),
        resolveFalByokKeyStatus: async () => ({ status: 'FOUND', key: 'fal-backup-key' }),
        synthesize,
        synthesizeFalTts,
      },
    );

    expect(result.success).toBe(true);
    expect(result.provider).toBe('elevenlabs');
    expect(synthesize).toHaveBeenCalledTimes(1);
    expect(synthesizeFalTts).not.toHaveBeenCalled();
  });

  it('fails over to 1-Key FAL_KEY unified TTS when ElevenLabs throws a deterministic 401/402/429 error', async () => {
    const synthesize = vi.fn().mockRejectedValue(new Error('ElevenLabs HTTP 401 Unauthorized'));
    const synthesizeFalTts = vi.fn().mockResolvedValue({
      ok: true,
      value: {
        audioUrl: 'https://v3.fal.media/files/failover-from-expired-el.mp3',
        durationSec: 8.5,
        modelId: 'fal-ai/elevenlabs/tts/eleven-v3',
        provider: 'fal-tts',
        usedFallbackModel: false,
      },
    });

    const result = await generateNicheCampaignVoiceover(
      {
        planId: 'plan_expired_el',
        userId: 'user_legacy_el',
        tenantId: 'org_legacy_el',
        narrationText: 'Expired ElevenLabs key should fail over to FAL.',
        locale: 'en',
        niche: 'saas_global',
      },
      {
        resolveByokKeyStatus: async () => ({ status: 'FOUND', key: 'el-expired-key' }),
        resolveFalByokKeyStatus: async () => ({ status: 'FOUND', key: 'fal-funded-key' }),
        synthesize,
        synthesizeFalTts,
      },
    );

    expect(result.success).toBe(true);
    expect(result.provider).toBe('fal-tts');
    expect(result.audioUrl).toBe('https://v3.fal.media/files/failover-from-expired-el.mp3');
    expect(synthesize).toHaveBeenCalledTimes(1);
    expect(synthesizeFalTts).toHaveBeenCalledTimes(1);
  });

  it('routes straight to 1-Key FAL_KEY unified TTS without touching ElevenLabs when preferFalTts is true', async () => {
    const synthesize = vi.fn();
    const synthesizeFalTts = vi.fn().mockResolvedValue({
      ok: true,
      value: {
        audioUrl: 'https://v3.fal.media/files/prefer-fal-direct.mp3',
        durationSec: 7.2,
        modelId: 'fal-ai/elevenlabs/tts/eleven-v3',
        provider: 'fal-tts',
        usedFallbackModel: false,
      },
    });

    const result = await generateNicheCampaignVoiceover(
      {
        planId: 'plan_prefer_fal',
        userId: 'user_prefer_fal',
        narrationText: 'Direct 1-Key FAL TTS mode.',
        locale: 'en',
        niche: 'saas_global',
        preferFalTts: true,
      },
      {
        resolveByokKeyStatus: async () => ({ status: 'FOUND', key: 'el-should-not-be-called' }),
        resolveFalByokKeyStatus: async () => ({ status: 'FOUND', key: 'fal-direct-key' }),
        synthesize,
        synthesizeFalTts,
      },
    );

    expect(result.success).toBe(true);
    expect(result.provider).toBe('fal-tts');
    expect(synthesize).not.toHaveBeenCalled();
    expect(synthesizeFalTts).toHaveBeenCalledTimes(1);
  });

  it('fails closed without calling ElevenLabs when preferFalTts is true and fal-ai store lookup fails', async () => {
    const synthesize = vi.fn();
    const synthesizeFalTts = vi.fn();

    const result = await generateNicheCampaignVoiceover(
      {
        planId: 'plan_prefer_fal_store_fail',
        userId: 'user_prefer_fal_sf',
        narrationText: 'Store failure fail-closed check.',
        preferFalTts: true,
      },
      {
        resolveByokKeyStatus: async () => ({ status: 'FOUND', key: 'el-should-not-be-called' }),
        resolveFalByokKeyStatus: async () => ({ status: 'STORE_UNAVAILABLE' }),
        synthesize,
        synthesizeFalTts,
      },
    );

    expect(result.success).toBe(false);
    expect(result.errorCode).toBe('CREDENTIALS_MISSING');
    expect(synthesize).not.toHaveBeenCalled();
    expect(synthesizeFalTts).not.toHaveBeenCalled();
  });
});
