import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  resolveMatchedConversationalVoiceId,
  scoreConversationalUgcVoice,
  clearElevenLabsVoiceMatchCache,
  OVERUSED_STOCK_VOICE_IDS,
  type ElevenLabsVoiceRecord,
} from '../index';
import {
  ELEVENLABS_INFINITY_PRESET_VOICE_IDS,
  LEGACY_SUNSET_DEFAULT_VOICE_IDS,
} from '../elevenlabs-voice-matcher';

const MOCK_VOICES: ElevenLabsVoiceRecord[] = [
  {
    voice_id: OVERUSED_STOCK_VOICE_IDS.sarah,
    name: 'Sarah',
    description: 'Conversational female voice',
    labels: { gender: 'female', age: 'young', use_case: 'conversational' },
  },
  {
    voice_id: OVERUSED_STOCK_VOICE_IDS.george,
    name: 'George',
    description: 'Warm narrative male voice',
    labels: { gender: 'male', age: 'middle_aged', use_case: 'conversational' },
  },
  {
    voice_id: 'AbCdEfGhIjKlMnOpQr01',
    name: 'Mia Casual UGC',
    description: 'Natural casual social media creator voice, multilingual',
    labels: { gender: 'female', age: 'young', use_case: 'social_media', language: 'multilingual' },
  },
  {
    voice_id: 'XyZaBcDeFgHiJkLmNo02',
    name: 'Liam Handheld',
    description: 'Conversational natural ugc founder voice',
    labels: { gender: 'male', age: 'young', use_case: 'conversational' },
  },
  {
    voice_id: 'OldNewsVoiceId123456',
    name: 'Walter Anchor',
    description: 'Old raspy news audiobook narrator',
    labels: { gender: 'male', age: 'old', use_case: 'news' },
  },
];

describe('elevenlabs-voice-matcher', () => {
  beforeEach(() => {
    clearElevenLabsVoiceMatchCache();
  });

  it('returns explicit valid ElevenLabs Voice ID immediately with zero HTTP calls', async () => {
    const fetchMock = vi.fn() as unknown as typeof fetch;
    const id = await resolveMatchedConversationalVoiceId({
      apiKey: 'el-key-1',
      locale: 'en',
      targetGender: 'female',
      explicitVoiceId: 'CustomVoiceId1234567',
      fetchImpl: fetchMock,
    });
    expect(id).toBe('CustomVoiceId1234567');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('hard-filters opposite gender and de-prioritizes overused Sarah/George', () => {
    const maleScoreOnFemaleTarget = scoreConversationalUgcVoice(MOCK_VOICES[3]!, {
      locale: 'en',
      targetGender: 'female',
    });
    expect(maleScoreOnFemaleTarget).toBe(-Infinity);

    const sarahScore = scoreConversationalUgcVoice(MOCK_VOICES[0]!, { locale: 'en', targetGender: 'female' });
    const miaScore = scoreConversationalUgcVoice(MOCK_VOICES[2]!, { locale: 'en', targetGender: 'female' });
    expect(miaScore).toBeGreaterThan(sarahScore);

    const georgeScore = scoreConversationalUgcVoice(MOCK_VOICES[1]!, { locale: 'en', targetGender: 'male' });
    const liamScore = scoreConversationalUgcVoice(MOCK_VOICES[3]!, { locale: 'en', targetGender: 'male' });
    const newsScore = scoreConversationalUgcVoice(MOCK_VOICES[4]!, { locale: 'en', targetGender: 'male' });
    expect(liamScore).toBeGreaterThan(georgeScore);
    expect(georgeScore).toBeGreaterThan(newsScore);
  });

  it('selects gender-matched conversational UGC voices over Sarah & George via /v1/voices', async () => {
    const fetchMock = vi.fn(async () =>
      new Response(JSON.stringify({ voices: MOCK_VOICES }), { status: 200 }),
    ) as unknown as typeof fetch;

    const femaleId = await resolveMatchedConversationalVoiceId({
      apiKey: 'el-key-female',
      locale: 'vi',
      targetGender: 'female',
      explicitVoiceId: 'prof-en-us-invalid-slug',
      fetchImpl: fetchMock,
    });
    expect(femaleId).toBe('AbCdEfGhIjKlMnOpQr01');

    const maleId = await resolveMatchedConversationalVoiceId({
      apiKey: 'el-key-female',
      locale: 'en',
      targetGender: 'male',
      fetchImpl: fetchMock,
    });
    expect(maleId).toBe('XyZaBcDeFgHiJkLmNo02');
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('caches per short key hash + gender + locale for 10 minutes with strict key isolation', async () => {
    const fetchMock = vi.fn(async () =>
      new Response(JSON.stringify({ voices: MOCK_VOICES }), { status: 200 }),
    ) as unknown as typeof fetch;

    const t0 = 1_700_000_000_000;
    const first = await resolveMatchedConversationalVoiceId({
      apiKey: 'tenant-key-A',
      locale: 'en',
      targetGender: 'male',
      fetchImpl: fetchMock,
      nowMs: t0,
    });
    const secondCached = await resolveMatchedConversationalVoiceId({
      apiKey: 'tenant-key-A',
      locale: 'en',
      targetGender: 'male',
      fetchImpl: fetchMock,
      nowMs: t0 + 5 * 60 * 1000,
    });
    expect(first).toBe('XyZaBcDeFgHiJkLmNo02');
    expect(secondCached).toBe(first);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    // Different API key must NOT share cache entry
    await resolveMatchedConversationalVoiceId({
      apiKey: 'tenant-key-B',
      locale: 'en',
      targetGender: 'male',
      fetchImpl: fetchMock,
      nowMs: t0 + 5 * 60 * 1000,
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);

    // Expired TTL (> 10 minutes) re-fetches
    await resolveMatchedConversationalVoiceId({
      apiKey: 'tenant-key-A',
      locale: 'en',
      targetGender: 'male',
      fetchImpl: fetchMock,
      nowMs: t0 + 11 * 60 * 1000,
    });
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('falls back to Infinity-era gender-matched preset when /v1/voices fails or returns zero matching gender', async () => {
    const errorFetch = vi.fn(async () => new Response('Server Error', { status: 500 })) as unknown as typeof fetch;
    const maleFallback = await resolveMatchedConversationalVoiceId({
      apiKey: 'el-key-err',
      locale: 'en',
      targetGender: 'male',
      fetchImpl: errorFetch,
    });
    expect(maleFallback).toBe(ELEVENLABS_INFINITY_PRESET_VOICE_IDS.male);

    const femaleOnlyFetch = vi.fn(async () =>
      new Response(JSON.stringify({ voices: [MOCK_VOICES[2]] }), { status: 200 }),
    ) as unknown as typeof fetch;
    const noMaleMatchFallback = await resolveMatchedConversationalVoiceId({
      apiKey: 'el-key-only-female',
      locale: 'en',
      targetGender: 'male',
      fetchImpl: femaleOnlyFetch,
    });
    expect(noMaleMatchFallback).toBe(ELEVENLABS_INFINITY_PRESET_VOICE_IDS.male);

    // Unlabeled gender ranks below confirmed gender-matched voice; verified_languages boosts vi
    const unlabeledScore = scoreConversationalUgcVoice(
      {
        voice_id: 'UnlabeledVoice123456',
        description: 'Casual voice',
        verified_languages: [{ language: 'vi', model_id: 'eleven_multilingual_v2' }],
      },
      { locale: 'vi', targetGender: 'female' },
    );
    const confirmedFemaleScore = scoreConversationalUgcVoice(MOCK_VOICES[2]!, {
      locale: 'vi',
      targetGender: 'female',
    });
    expect(confirmedFemaleScore).toBeGreaterThan(unlabeledScore);

    // Network throw / timeout falls back to Infinity gender-matched preset
    const throwingFetch = vi.fn(async () => {
      throw new Error('Request timed out');
    }) as unknown as typeof fetch;
    const timeoutFallback = await resolveMatchedConversationalVoiceId({
      apiKey: 'el-key-timeout',
      locale: 'vi',
      targetGender: 'female',
      fetchImpl: throwingFetch,
    });
    expect(timeoutFallback).toBe(ELEVENLABS_INFINITY_PRESET_VOICE_IDS.female);

    // Empty API key returns Infinity preset without fetch
    const emptyKeyId = await resolveMatchedConversationalVoiceId({
      apiKey: '   ',
      locale: 'en',
      targetGender: 'male',
    });
    expect(emptyKeyId).toBe(ELEVENLABS_INFINITY_PRESET_VOICE_IDS.male);
  });

  it('enforces 2026-12-31 sunset penalty (-60 pre-sunset, -Infinity on/after 2027-01-01) and boosts Infinity/Voice Design v4', () => {
    expect(LEGACY_SUNSET_DEFAULT_VOICE_IDS).toEqual(OVERUSED_STOCK_VOICE_IDS);

    const preSunsetMs = Date.parse('2026-12-31T23:59:59Z');
    const postSunsetMs = Date.parse('2027-01-01T00:00:00Z');

    const sarahPre = scoreConversationalUgcVoice(MOCK_VOICES[0]!, {
      locale: 'en',
      targetGender: 'female',
      nowMs: preSunsetMs,
    });
    expect(sarahPre).toBe(20); // +40 gender +25 conversational +15 young -60 sunset penalty

    const sarahPost = scoreConversationalUgcVoice(MOCK_VOICES[0]!, {
      locale: 'en',
      targetGender: 'female',
      nowMs: postSunsetMs,
    });
    expect(sarahPost).toBe(-Infinity);

    const georgePost = scoreConversationalUgcVoice(MOCK_VOICES[1]!, {
      locale: 'en',
      targetGender: 'male',
      nowMs: postSunsetMs,
    });
    expect(georgePost).toBe(-Infinity);

    const infinityVoice: ElevenLabsVoiceRecord = {
      voice_id: 'InfVoiceDesignV40001',
      name: 'Hana Infinity',
      category: 'infinity',
      description: 'Conversational natural voice_design_v4 creator',
      labels: { gender: 'female', age: 'young', use_case: 'conversational' },
    };
    const baseVoice: ElevenLabsVoiceRecord = {
      voice_id: 'BaseConvVoice0000001',
      name: 'Hana Standard',
      category: 'premade',
      description: 'Conversational natural creator',
      labels: { gender: 'female', age: 'young', use_case: 'conversational' },
    };
    const infinityScore = scoreConversationalUgcVoice(infinityVoice, {
      locale: 'en',
      targetGender: 'female',
      nowMs: preSunsetMs,
    });
    const baseScore = scoreConversationalUgcVoice(baseVoice, {
      locale: 'en',
      targetGender: 'female',
      nowMs: preSunsetMs,
    });
    expect(infinityScore - baseScore).toBe(20);
  });
});
