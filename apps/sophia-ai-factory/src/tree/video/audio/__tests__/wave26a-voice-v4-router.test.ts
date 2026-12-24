/**
 * @vitest-environment node
 */
import { describe, it, expect, vi, afterEach } from 'vitest';
import {
  DEPRECATED_OPENAI_TTS_MODELS,
  ELEVENLABS_V4_MODEL_ID,
  ELEVENLABS_V4_TURBO_MODEL_ID,
  assertNotDeprecatedTtsModel,
  buildVoiceDesignV4PersonaPrompt,
  formatUgcScriptWithCue,
  scrubUnsupportedSsmlTagsForElevenV4,
} from '@/seed/ai/elevenlabs-ugc-helpers';
import { reset as resetCircuitBreaker } from '@/seed/security/circuit-breaker';
import {
  FAL_ELEVENLABS_V4_TURBO_TTS_MODEL,
  FAL_MINIMAX_SPEECH_26_HD_MODEL,
  FAL_MINIMAX_SPEECH_26_TURBO_MODEL,
  resolveFalElevenInfinityVoice,
  synthesizeFalUnifiedTts,
} from '../fal-unified-tts-client';
import {
  CARTESIA_SONIC_36_MODEL,
  CARTESIA_TTS_BYTES_ENDPOINT,
  FISH_AUDIO_S3_PRO_MODEL,
  FISH_AUDIO_TTS_ENDPOINT,
  selectOptimalByokVoiceTier,
  synthesizeCartesiaSonic36PreviewByok,
  synthesizeFishAudioS3ProByok,
  trimAudioFirstSilenceWindow,
} from '../byok-voice-tier-router';

describe('Wave-26A ElevenLabs v4 helpers & deprecated OpenAI TTS sunset guard', () => {
  it('exposes ElevenLabs v4 constants and fails closed on retiring OpenAI tts-1 / tts-1-hd', () => {
    expect(ELEVENLABS_V4_MODEL_ID).toBe('eleven_v4');
    expect(ELEVENLABS_V4_TURBO_MODEL_ID).toBe('eleven_v4_turbo');
    expect(DEPRECATED_OPENAI_TTS_MODELS).toEqual(['tts-1', 'tts-1-hd']);

    expect(() => assertNotDeprecatedTtsModel('tts-1')).toThrow(/DEPRECATED_TTS_MODEL_SUNSET_2027_01_06/);
    expect(() => assertNotDeprecatedTtsModel('  TTS-1-HD  ')).toThrow(
      /DEPRECATED_TTS_MODEL_SUNSET_2027_01_06/,
    );
    expect(() => assertNotDeprecatedTtsModel(ELEVENLABS_V4_TURBO_MODEL_ID)).not.toThrow();
    expect(() => assertNotDeprecatedTtsModel(FAL_MINIMAX_SPEECH_26_TURBO_MODEL)).not.toThrow();
  });

  it('scrubs unsupported SSML <break> tags to ellipsis and formats Voice Design v4 persona prompts', () => {
    const raw =
      '<speak><prosody rate="fast">Đừng bỏ qua ưu đãi này <break time="0.6s"/> chỉ còn hôm nay!</prosody></speak>';
    expect(scrubUnsupportedSsmlTagsForElevenV4(raw)).toBe(
      'Đừng bỏ qua ưu đãi này... chỉ còn hôm nay!',
    );

    expect(formatUgcScriptWithCue('Honestly I was skeptical at first.', 'casual')).toBe(
      '[casual] Honestly I was skeptical at first.',
    );

    const persona = buildVoiceDesignV4PersonaPrompt({
      ageRange: 'late 20s',
      accentOrRegion: 'Southern Vietnamese',
      energyLevel: 'upbeat',
      roleArchetype: 'SaaS founder',
      locale: 'vi',
    });
    expect(persona).toContain('late 20s');
    expect(persona).toContain('Southern Vietnamese');
    expect(persona).toContain('SaaS founder');
    expect(persona).toContain('Locale: vi.');
  });

  it('exposes fal.ai v4/MiniMax 2.6 model IDs and remaps sunsetting Brian/Rachel/Sarah/George defaults', async () => {
    expect(FAL_ELEVENLABS_V4_TURBO_TTS_MODEL).toBe('fal-ai/elevenlabs/tts/eleven-v4-turbo');
    expect(FAL_MINIMAX_SPEECH_26_HD_MODEL).toBe('fal-ai/minimax/speech-2.6-hd');
    expect(FAL_MINIMAX_SPEECH_26_TURBO_MODEL).toBe('fal-ai/minimax/speech-2.6-turbo');

    expect(resolveFalElevenInfinityVoice('Brian', 'male')).toBe('Liam');
    expect(resolveFalElevenInfinityVoice('Rachel', 'female')).toBe('Aria');
    expect(resolveFalElevenInfinityVoice('Sarah', 'female')).toBe('Aria');
    expect(resolveFalElevenInfinityVoice('George', 'male')).toBe('Liam');
    expect(resolveFalElevenInfinityVoice('CustomCreator', 'female')).toBe('CustomCreator');

    const fetchMock = vi.fn(async () =>
      Response.json({
        audio: { url: 'https://v3.fal.media/files/v4-scrubbed.mp3', duration: 4.1 },
      }),
    ) as unknown as typeof fetch;

    const res = await synthesizeFalUnifiedTts({
      apiKey: 'fal-test-key',
      text: 'Hold on <break time="0.4s"/> look at this price!',
      voice: 'Rachel',
      targetGender: 'female',
      userId: 'u-w26a-scrub',
      fetchImpl: fetchMock,
    });
    expect(res.ok).toBe(true);
    const [, init] = (fetchMock as unknown as ReturnType<typeof vi.fn>).mock.calls[0] as [
      string,
      RequestInit,
    ];
    const body = JSON.parse(String(init.body)) as { text: string; voice: string };
    expect(body.text).toBe('Hold on... look at this price!');
    expect(body.voice).toBe('Aria');
    resetCircuitBreaker('fal-tts', 'u-w26a-scrub');
  });
});

describe('Wave-26A 4-Tier BYOK AI Voice Router & Silence Trimmer', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('routes all 4 BYOK voice tiers deterministically by use case, cost ceiling, and key availability', () => {
    const hero = selectOptimalByokVoiceTier({
      useCase: 'hero_commercial',
      locale: 'vi',
      availableKeys: { elevenLabs: true, fishAudio: true, cartesia: true, falKey: true },
    });
    expect(hero.tier).toBe('tier1_hero_eleven_v4');
    expect(hero.provider).toBe('elevenlabs');
    expect(hero.modelId).toBe(ELEVENLABS_V4_MODEL_ID);

    const batch = selectOptimalByokVoiceTier({
      useCase: 'hook_batch_ab',
      locale: 'vi',
      batchVariantCount: 10,
      availableKeys: { elevenLabs: true, fishAudio: true, falKey: true },
    });
    expect(batch.tier).toBe('tier2_batch_fish_s3_pro');
    expect(batch.provider).toBe('fish-audio');
    expect(batch.estimatedCostPer30sUsd).toBe(0.0095);

    const preview = selectOptimalByokVoiceTier({
      useCase: 'instant_preview',
      locale: 'en',
      availableKeys: { cartesia: true, elevenLabs: true },
    });
    expect(preview.tier).toBe('tier3_realtime_cartesia_sonic36');
    expect(preview.expectedTtfbMs).toBeLessThan(90);

    const economy = selectOptimalByokVoiceTier({
      useCase: 'economy_fallback',
      locale: 'vi',
      availableKeys: { falKey: true },
    });
    expect(economy.tier).toBe('tier4_economy_minimax_26');
    expect(economy.modelId).toBe(FAL_MINIMAX_SPEECH_26_TURBO_MODEL);
  });

  it('invokes Fish Audio S3 Pro and Cartesia Sonic 3.6 with strict no-redirect SSRF guards', async () => {
    const fishFetch = vi.fn(async () =>
      new Response(new Uint8Array([0x49, 0x44, 0x33, 0x04]), {
        status: 200,
        headers: { 'Content-Type': 'audio/mpeg' },
      }),
    ) as unknown as typeof fetch;

    const fishRes = await synthesizeFishAudioS3ProByok({
      apiKey: 'fish-test-key',
      text: '[excited] Giá chỉ 9 đô <break time="0.3s"/> chốt ngay!',
      referenceId: 'vn-creator-01',
      userId: 'u-fish-1',
      fetchImpl: fishFetch,
    });
    expect(fishRes.ok).toBe(true);
    const [fishUrl, fishInit] = (fishFetch as unknown as ReturnType<typeof vi.fn>).mock.calls[0] as [
      string,
      RequestInit,
    ];
    expect(fishUrl).toBe(FISH_AUDIO_TTS_ENDPOINT);
    expect(fishInit.redirect).toBe('manual');
    const fishBody = JSON.parse(String(fishInit.body)) as { text: string; reference_id: string };
    expect(fishBody.text).toBe('Giá chỉ 9 đô... chốt ngay!');
    expect(fishBody.reference_id).toBe('vn-creator-01');
    if (fishRes.ok) {
      expect(fishRes.value.modelId).toBe(FISH_AUDIO_S3_PRO_MODEL);
      expect(fishRes.value.audioBytes.byteLength).toBe(4);
    }
    resetCircuitBreaker('fish-audio-tts', 'u-fish-1');

    const cartesiaFetch = vi.fn(async () =>
      new Response(new Uint8Array([0x52, 0x49, 0x46, 0x46]), {
        status: 200,
        headers: { 'Content-Type': 'audio/wav' },
      }),
    ) as unknown as typeof fetch;

    const cartesiaRes = await synthesizeCartesiaSonic36PreviewByok({
      apiKey: 'cartesia-test-key',
      text: 'Quick preview line',
      voiceId: 'voice-preview-1',
      language: 'en',
      userId: 'u-cartesia-1',
      fetchImpl: cartesiaFetch,
    });
    expect(cartesiaRes.ok).toBe(true);
    const [cUrl, cInit] = (cartesiaFetch as unknown as ReturnType<typeof vi.fn>).mock.calls[0] as [
      string,
      RequestInit,
    ];
    expect(cUrl).toBe(CARTESIA_TTS_BYTES_ENDPOINT);
    expect(cInit.redirect).toBe('manual');
    if (cartesiaRes.ok) {
      expect(cartesiaRes.value.modelId).toBe(CARTESIA_SONIC_36_MODEL);
      expect(cartesiaRes.value.provider).toBe('cartesia');
    }
    resetCircuitBreaker('cartesia-tts', 'u-cartesia-1');

    const redirectFetch = vi.fn(
      async () => new Response(null, { status: 302, headers: { Location: 'https://evil.test' } }),
    ) as unknown as typeof fetch;
    const redirErr = await synthesizeFishAudioS3ProByok({
      apiKey: 'fish-test-key',
      text: 'Redirect block test',
      userId: 'u-fish-redir',
      fetchImpl: redirectFetch,
    });
    expect(redirErr.ok).toBe(false);
    expect(!redirErr.ok && redirErr.error.message).toContain('HTTP redirect rejected');
    resetCircuitBreaker('fish-audio-tts', 'u-fish-redir');
  });

  it('trims dead leading and trailing silence before billing avatar/OmniHuman seconds', () => {
    const sampleRate = 16000;
    const totalSamples = sampleRate * 3; // 3.0s
    const pcm = new Float32Array(totalSamples);
    // Active speech only in [1.0s, 2.0s]
    for (let i = sampleRate; i < sampleRate * 2; i += 1) {
      pcm[i] = 0.25 * Math.sin((2 * Math.PI * 300 * i) / sampleRate);
    }

    const trimmed = trimAudioFirstSilenceWindow(pcm, sampleRate, { thresholdDbfs: -45, padMs: 50 });
    expect(trimmed.originalDurationMs).toBe(3000);
    expect(trimmed.trimmedLeadingMs).toBeGreaterThanOrEqual(940);
    expect(trimmed.trimmedTrailingMs).toBeGreaterThanOrEqual(940);
    expect(trimmed.trimmedDurationMs).toBeLessThanOrEqual(1120);
    expect(trimmed.savedBillableSeconds).toBeGreaterThanOrEqual(1.8);

    const allSilent = trimAudioFirstSilenceWindow(new Float32Array(8000), sampleRate);
    expect(allSilent.samples.length).toBe(0);
    expect(allSilent.trimmedDurationMs).toBe(0);
  });
});
