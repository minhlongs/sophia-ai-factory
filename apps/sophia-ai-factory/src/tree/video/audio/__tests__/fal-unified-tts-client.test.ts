/**
 * @vitest-environment node
 */
import { describe, it, expect, vi, afterEach } from 'vitest';
import { reset as resetCircuitBreaker } from '@/seed/security/circuit-breaker';
import {
  FAL_ELEVENLABS_V3_TTS_MODEL,
  FAL_MINIMAX_SPEECH_HD_MODEL,
  FAL_MINIMAX_SPEECH_TURBO_MODEL,
  FAL_RUN_BASE,
  extractFalWordTimings,
  synthesizeFalUnifiedTts,
} from '../fal-unified-tts-client';

describe('synthesizeFalUnifiedTts — 1-Key FAL_KEY Unified TTS Engine', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('calls fal-ai/elevenlabs/tts/eleven-v3 with timestamps:true and normalizes wordTimings', async () => {
    const fetchMock = vi.fn(async () =>
      Response.json({
        audio: { url: 'https://v3.fal.media/files/eleven-v3-out.mp3', duration: 6.4 },
        timestamps: [
          { text: 'Xin', start: 0.0, end: 0.25 },
          { text: 'chào', start: 0.26, end: 0.6 },
        ],
      }),
    ) as unknown as typeof fetch;

    const res = await synthesizeFalUnifiedTts({
      apiKey: 'fal-live-key',
      text: '[excited] Xin chào mọi người!',
      locale: 'vi',
      targetGender: 'female',
      withTimestamps: true,
      userId: 'u-fal-tts-1',
      fetchImpl: fetchMock,
    });

    expect(res.ok).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = (fetchMock as unknown as ReturnType<typeof vi.fn>).mock.calls[0] as [
      string,
      RequestInit,
    ];
    expect(url).toBe(`${FAL_RUN_BASE}/${FAL_ELEVENLABS_V3_TTS_MODEL}`);
    expect((init.headers as Record<string, string>).Authorization).toBe('Key fal-live-key');
    expect(init.redirect).toBe('manual');
    const body = JSON.parse(String(init.body)) as Record<string, unknown>;
    expect(body.timestamps).toBe(true);
    expect(body.voice).toBe('Aria');

    if (res.ok) {
      expect(res.value.audioUrl).toBe('https://v3.fal.media/files/eleven-v3-out.mp3');
      expect(res.value.durationSec).toBe(6.4);
      expect(res.value.modelId).toBe(FAL_ELEVENLABS_V3_TTS_MODEL);
      expect(res.value.provider).toBe('fal-tts');
      expect(res.value.usedFallbackModel).toBe(false);
      expect(res.value.wordTimings).toEqual([
        { word: 'Xin', startSec: 0, endSec: 0.25 },
        { word: 'chào', startSec: 0.26, endSec: 0.6 },
      ]);
    }
    resetCircuitBreaker('fal-tts', 'u-fal-tts-1');
  });

  it('fails over to HD studio fal-ai/minimax/speech-02-hd on 429/503 and strips [...] emotion cues, then to speech-02-turbo if HD fails', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response('rate limited', { status: 429 }))
      .mockResolvedValueOnce(
        Response.json({
          audio: { url: 'https://v3.fal.media/files/minimax-hd-out.mp3' },
        }),
      ) as unknown as typeof fetch;

    const res = await synthesizeFalUnifiedTts({
      apiKey: 'fal-live-key',
      text: '[skeptical] Wait — why pay $49/month when one key works?',
      locale: 'en',
      targetGender: 'male',
      userId: 'u-fal-tts-failover',
      fetchImpl: fetchMock,
    });

    expect(res.ok).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const [secondUrl, secondInit] = (fetchMock as unknown as ReturnType<typeof vi.fn>).mock
      .calls[1] as [string, RequestInit];
    expect(secondUrl).toBe(`${FAL_RUN_BASE}/${FAL_MINIMAX_SPEECH_HD_MODEL}`);
    const fallbackBody = JSON.parse(String(secondInit.body)) as {
      text: string;
      language_boost: string;
      english_normalization: boolean;
      voice_setting: { voice_id: string };
    };
    expect(fallbackBody.text).not.toContain('[skeptical]');
    expect(fallbackBody.text).toContain('Wait');
    expect(fallbackBody.language_boost).toBe('English');
    expect(fallbackBody.english_normalization).toBe(true);
    expect(fallbackBody.voice_setting.voice_id).toBe('Deep_Voice_Man');

    if (res.ok) {
      expect(res.value.modelId).toBe(FAL_MINIMAX_SPEECH_HD_MODEL);
      expect(res.value.usedFallbackModel).toBe(true);
      expect(res.value.durationSec).toBeGreaterThan(0);
    }
    resetCircuitBreaker('fal-tts', 'u-fal-tts-failover');

    const turboFetch = vi
      .fn()
      .mockResolvedValueOnce(new Response('rate limited', { status: 429 }))
      .mockResolvedValueOnce(new Response('hd busy', { status: 503 }))
      .mockResolvedValueOnce(
        Response.json({
          audio: { url: 'https://v3.fal.media/files/minimax-turbo-out.mp3' },
        }),
      ) as unknown as typeof fetch;

    const turboRes = await synthesizeFalUnifiedTts({
      apiKey: 'fal-live-key',
      text: '3-tier failover test',
      locale: 'en',
      userId: 'u-fal-tts-3tier',
      fetchImpl: turboFetch,
    });
    expect(turboRes.ok).toBe(true);
    expect(turboFetch).toHaveBeenCalledTimes(3);
    const [thirdUrl] = (turboFetch as unknown as ReturnType<typeof vi.fn>).mock.calls[2] as [
      string,
      RequestInit,
    ];
    expect(thirdUrl).toBe(`${FAL_RUN_BASE}/${FAL_MINIMAX_SPEECH_TURBO_MODEL}`);
    if (turboRes.ok) {
      expect(turboRes.value.modelId).toBe(FAL_MINIMAX_SPEECH_TURBO_MODEL);
      expect(turboRes.value.usedFallbackModel).toBe(true);
    }
    resetCircuitBreaker('fal-tts', 'u-fal-tts-3tier');
  });

  it('rejects non-*.fal.media SSRF audio URLs and HTTP 3xx redirects', async () => {
    const ssrfFetch = vi
      .fn()
      .mockResolvedValueOnce(
        Response.json({ audio: { url: 'https://169.254.169.254/latest/meta-data' } }),
      )
      .mockResolvedValueOnce(
        Response.json({ audio: { url: 'https://evil.example.com/payload-hd.mp3' } }),
      )
      .mockResolvedValueOnce(
        Response.json({ audio: { url: 'https://evil.example.com/payload.mp3' } }),
      ) as unknown as typeof fetch;

    const ssrfRes = await synthesizeFalUnifiedTts({
      apiKey: 'fal-live-key',
      text: 'Hello SSRF guard',
      userId: 'u-fal-tts-ssrf',
      fetchImpl: ssrfFetch,
    });
    expect(ssrfRes.ok).toBe(false);
    expect(!ssrfRes.ok && ssrfRes.error.code).toBe('FAL_SSRF_BLOCKED');

    const redirectFetch = vi.fn(
      async () => new Response(null, { status: 302, headers: { Location: 'https://evil.test' } }),
    ) as unknown as typeof fetch;
    const redirRes = await synthesizeFalUnifiedTts({
      apiKey: 'fal-live-key',
      text: 'Hello redirect guard',
      userId: 'u-fal-tts-redir',
      fetchImpl: redirectFetch,
    });
    expect(redirRes.ok).toBe(false);
    expect(!redirRes.ok && redirRes.error.message).toContain('HTTP redirect rejected');

    resetCircuitBreaker('fal-tts', 'u-fal-tts-ssrf');
    resetCircuitBreaker('fal-tts', 'u-fal-tts-redir');
  });

  it('short-circuits immediately on 401 auth failure without attempting MiniMax failover', async () => {
    const fetchMock = vi.fn(async () => new Response('Unauthorized', { status: 401 })) as unknown as typeof fetch;

    const res = await synthesizeFalUnifiedTts({
      apiKey: 'fal-bad-key',
      text: 'Auth test',
      userId: 'u-fal-tts-401',
      fetchImpl: fetchMock,
    });

    expect(res.ok).toBe(false);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(!res.ok && res.error.statusCode).toBe(401);
    resetCircuitBreaker('fal-tts', 'u-fal-tts-401');
  });

  it('extracts word timings from character alignment payloads cleanly', () => {
    const words = extractFalWordTimings({
      alignment: {
        characters: ['H', 'i', ' ', 'a', 'l', 'l'],
        character_start_times_seconds: [0, 0.1, 0.2, 0.25, 0.3, 0.35],
        character_end_times_seconds: [0.1, 0.2, 0.25, 0.3, 0.35, 0.45],
      },
    });
    expect(words).toEqual([
      { word: 'Hi', startSec: 0, endSec: 0.2 },
      { word: 'all', startSec: 0.25, endSec: 0.45 },
    ]);
  });

  it('replaces private ElevenLabs 20-char UIDs with preset fal-ai eleven-v3 voice names', async () => {
    const fetchMock = vi.fn(async () =>
      Response.json({
        audio: { url: 'https://v3.fal.media/files/preset-voice-out.mp3', duration: 5.0 },
      }),
    ) as unknown as typeof fetch;

    const res = await synthesizeFalUnifiedTts({
      apiKey: 'fal-live-key',
      text: 'Failover from private ElevenLabs clone UID.',
      voice: '21m00Tcm4TlvDq8ikWAM',
      targetGender: 'male',
      userId: 'u-fal-tts-uid-remap',
      fetchImpl: fetchMock,
    });

    expect(res.ok).toBe(true);
    const [, init] = (fetchMock as unknown as ReturnType<typeof vi.fn>).mock.calls[0] as [
      string,
      RequestInit,
    ];
    const body = JSON.parse(String(init.body)) as Record<string, unknown>;
    expect(body.voice).toBe('Liam');
    resetCircuitBreaker('fal-tts', 'u-fal-tts-uid-remap');
  });

  it('passes native MiniMax language_boost for global locales (ja, de, ko, pt)', async () => {
    const cases: ReadonlyArray<['ja' | 'de' | 'ko' | 'pt', string]> = [
      ['ja', 'Japanese'],
      ['de', 'German'],
      ['ko', 'Korean'],
      ['pt', 'Portuguese'],
    ];

    for (const [locale, expectedBoost] of cases) {
      const userId = `u-fal-tts-global-${locale}`;
      const fetchMock = vi
        .fn()
        .mockResolvedValueOnce(new Response('service busy', { status: 503 }))
        .mockResolvedValueOnce(
          Response.json({
            audio: { url: `https://v3.fal.media/files/minimax-${locale}.mp3`, duration: 4.2 },
          }),
        ) as unknown as typeof fetch;

      const res = await synthesizeFalUnifiedTts({
        apiKey: 'fal-live-key',
        text: 'Native global voiceover sample',
        locale,
        userId,
        fetchImpl: fetchMock,
      });

      expect(res.ok).toBe(true);
      const [, secondInit] = (fetchMock as unknown as ReturnType<typeof vi.fn>).mock.calls[1] as [
        string,
        RequestInit,
      ];
      const fallbackBody = JSON.parse(String(secondInit.body)) as { language_boost: string };
      expect(fallbackBody.language_boost).toBe(expectedBoost);
      resetCircuitBreaker('fal-tts', userId);
    }
  });
});
