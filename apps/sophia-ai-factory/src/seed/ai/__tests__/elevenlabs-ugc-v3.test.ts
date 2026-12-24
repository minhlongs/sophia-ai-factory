/**
 * @vitest-environment node
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  stripElevenLabsAudioTags,
  formatUgcScriptWithCue,
  alignCharactersToWords,
  ELEVENLABS_V3_MODEL_ID,
  ELEVENLABS_V2_MODEL_ID,
  ELEVENLABS_UGC_VOICE_SETTINGS,
} from '../elevenlabs-ugc-helpers';
import { generateElevenLabsVoiceover } from '../elevenlabs-api-client';
import { generateVoiceover } from '../text-to-speech-generator-elevenlabs';
import { recordSuccess, shouldAllowRequest } from '@/seed/security/circuit-breaker';

describe('ElevenLabs v3 UGC helpers', () => {
  it('strips inline audio performance tags cleanly while preserving Vietnamese diacritics & punctuation', () => {
    const raw =
      '[excited!] Đừng bỏ lỡ công cụ này! [pause 0.5s] Nó tiết kiệm [sighs, pauses] [hào hứng] 3 giờ mỗi ngày.';
    expect(stripElevenLabsAudioTags(raw)).toBe(
      'Đừng bỏ lỡ công cụ này! Nó tiết kiệm 3 giờ mỗi ngày.',
    );
  });

  it('formats UGC hook cue once without duplicating an existing cue', () => {
    expect(formatUgcScriptWithCue('Stop scrolling!', 'excited')).toBe('[excited] Stop scrolling!');
    expect(formatUgcScriptWithCue('[curious] Stop scrolling!', 'excited')).toBe(
      '[curious] Stop scrolling!',
    );
  });

  it('aligns character-level /with-timestamps arrays into millisecond word timings', () => {
    const words = alignCharactersToWords({
      characters: ['H', 'i', ' ', 'b', 'o', 's', 's', '!'],
      character_start_times_seconds: [0.0, 0.05, 0.12, 0.15, 0.2, 0.25, 0.3, 0.35],
      character_end_times_seconds: [0.05, 0.12, 0.15, 0.2, 0.25, 0.3, 0.35, 0.42],
    });
    expect(words).toEqual([
      { word: 'Hi', startSec: 0, endSec: 0.12 },
      { word: 'boss!', startSec: 0.15, endSec: 0.42 },
    ]);
  });

  it('skips single-word, multi-word, and adjacent inline [...] audio tags during alignment', () => {
    const text = '[excited]Hello [pause 0.5s] world [hào hứng]!';
    const chars = Array.from(text);
    const starts = chars.map((_, idx) => idx * 0.05);
    const ends = chars.map((_, idx) => (idx + 1) * 0.05);
    const words = alignCharactersToWords({
      characters: chars,
      character_start_times_seconds: starts,
      character_end_times_seconds: ends,
    });
    expect(words.map((w) => w.word)).toEqual(['Hello', 'world', '!']);
  });
});

describe('generateElevenLabsVoiceover — eleven_v3, v2 tag-stripping fallback & /with-timestamps', () => {
  const keyRef = 'tenant_ugc_v3_test';

  beforeEach(() => {
    recordSuccess('elevenlabs', keyRef);
  });

  it('sends eleven_v3 with UGC voice settings and strips [...] tags automatically on 422 fallback to v2', async () => {
    const sentPayloads: Array<{ url: string; body: Record<string, unknown> }> = [];
    const mockTimeout = vi
      .fn()
      .mockImplementationOnce(async (url: string, init: RequestInit) => {
        sentPayloads.push({ url, body: JSON.parse(String(init.body)) as Record<string, unknown> });
        return new Response('model_not_supported', { status: 422 });
      })
      .mockImplementationOnce(async (url: string, init: RequestInit) => {
        sentPayloads.push({ url, body: JSON.parse(String(init.body)) as Record<string, unknown> });
        return new Response(new Uint8Array([1, 2, 3, 4]).buffer, {
          status: 200,
          headers: { 'Content-Type': 'audio/mpeg' },
        });
      });

    const result = await generateElevenLabsVoiceover(
      '[excited] This tool doubled my clicks! [pause] Try it now.',
      'PREMIUM',
      'el-key-v3',
      'JBFqnCBsd6RMkjVDRZzb',
      {
        withTimeout: mockTimeout,
        uploadToR2: async () => 'https://cdn.test/ugc-v2-fallback.mp3',
        keyRef,
        ugcMode: true,
      },
    );

    expect(sentPayloads).toHaveLength(2);
    expect(sentPayloads[0]?.body.model_id).toBe(ELEVENLABS_V3_MODEL_ID);
    expect(sentPayloads[0]?.body.text).toBe('[excited] This tool doubled my clicks! [pause] Try it now.');
    expect(sentPayloads[0]?.body.voice_settings).toEqual(ELEVENLABS_UGC_VOICE_SETTINGS);

    // Critical safety invariant: v2 fallback MUST strip all [...] tags
    expect(sentPayloads[1]?.body.model_id).toBe(ELEVENLABS_V2_MODEL_ID);
    expect(sentPayloads[1]?.body.text).toBe('This tool doubled my clicks! Try it now.');
    expect(String(sentPayloads[1]?.body.text)).not.toContain('[');
    expect(result.modelId).toBe(ELEVENLABS_V2_MODEL_ID);
    expect(result.audio_url).toBe('https://cdn.test/ugc-v2-fallback.mp3');
    expect(shouldAllowRequest('elevenlabs', keyRef)).toBe(true);
  });

  it('calls /with-timestamps, decodes audio_base64, and returns wordTimings', async () => {
    const fakeMp3Base64 = Buffer.from([0x49, 0x44, 0x33, 0x01, 0x02]).toString('base64');
    const mockTimeout = vi.fn().mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          audio_base64: fakeMp3Base64,
          alignment: {
            characters: ['G', 'o', ' ', 'n', 'o', 'w'],
            character_start_times_seconds: [0.0, 0.1, 0.2, 0.25, 0.35, 0.45],
            character_end_times_seconds: [0.1, 0.2, 0.25, 0.35, 0.45, 0.6],
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    const result = await generateElevenLabsVoiceover(
      'Go now',
      'PREMIUM',
      'el-key-ts',
      'JBFqnCBsd6RMkjVDRZzb',
      {
        withTimeout: mockTimeout,
        uploadToR2: async () => 'https://cdn.test/ugc-ts.mp3',
        keyRef,
        ugcMode: true,
        withTimestamps: true,
      },
    );

    expect(mockTimeout.mock.calls[0]?.[0]).toBe(
      'https://api.elevenlabs.io/v1/text-to-speech/JBFqnCBsd6RMkjVDRZzb/with-timestamps',
    );
    expect(result.modelId).toBe(ELEVENLABS_V3_MODEL_ID);
    expect(result.wordTimings).toEqual([
      { word: 'Go', startSec: 0, endSec: 0.2 },
      { word: 'now', startSec: 0.25, endSec: 0.6 },
    ]);
  });

  it('auto-falls back to an accessible premade voice on 402 paid_plan_required library voice error', async () => {
    const calledUrls: string[] = [];
    const mockTimeout = vi.fn().mockImplementation(async (url: string) => {
      calledUrls.push(url);
      if (calledUrls.length === 1) {
        return new Response(
          JSON.stringify({
            detail: {
              type: 'payment_required',
              code: 'paid_plan_required',
              message: 'Free users cannot use library voices via the API.',
            },
          }),
          { status: 402 },
        );
      }
      return new Response(new Uint8Array([0x49, 0x44, 0x33, 0x01]), {
        status: 200,
        headers: { 'Content-Type': 'audio/mpeg' },
      });
    });

    const origFetch = globalThis.fetch;
    globalThis.fetch = vi.fn().mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          voices: [
            { voice_id: '21m00Tcm4TlvDq8ikWAM', category: 'professional' },
            { voice_id: 'EXAVITQu4vr4xnSDxMaL', category: 'premade' },
          ],
        }),
        { status: 200 },
      ),
    ) as unknown as typeof fetch;

    try {
      const result = await generateElevenLabsVoiceover(
        'Hello world',
        'PREMIUM',
        'el-key-free',
        '21m00Tcm4TlvDq8ikWAM',
        {
          withTimeout: mockTimeout,
          uploadToR2: async () => 'https://cdn.test/premade-fallback.mp3',
          keyRef,
        },
      );
      expect(calledUrls).toHaveLength(2);
      expect(calledUrls[0]).toContain('21m00Tcm4TlvDq8ikWAM');
      expect(calledUrls[1]).toContain('EXAVITQu4vr4xnSDxMaL');
      expect(result.audio_url).toBe('https://cdn.test/premade-fallback.mp3');
    } finally {
      globalThis.fetch = origFetch;
    }
  });

  it('falls back to default premade voice when /v1/voices throws and rethrows real 402 quota errors', async () => {
    const calledUrls: string[] = [];
    const mockTimeout = vi.fn().mockImplementation(async (url: string) => {
      calledUrls.push(url);
      if (calledUrls.length === 1) {
        return new Response('Free users cannot use library voices via the API', { status: 402 });
      }
      return new Response(new Uint8Array([0x49, 0x44, 0x33, 0x01]), {
        status: 200,
        headers: { 'Content-Type': 'audio/mpeg' },
      });
    });

    const origFetch = globalThis.fetch;
    globalThis.fetch = vi.fn().mockRejectedValueOnce(new Error('network timeout')) as unknown as typeof fetch;
    try {
      const result = await generateElevenLabsVoiceover(
        'Fallback voice',
        'PREMIUM',
        'el-key-free-2',
        'pNInz6obpgDQGcFmaJgB',
        { withTimeout: mockTimeout, uploadToR2: async () => 'https://cdn.test/default-premade.mp3', keyRef },
      );
      expect(calledUrls[1]).toContain('EXAVITQu4vr4xnSDxMaL');
      expect(result.audio_url).toBe('https://cdn.test/default-premade.mp3');
    } finally {
      globalThis.fetch = origFetch;
    }

    // Non-ok /v1/voices response when already using default premade voice returns null -> throws 402
    const origFetch2 = globalThis.fetch;
    globalThis.fetch = vi.fn().mockResolvedValueOnce(new Response('denied', { status: 403 })) as unknown as typeof fetch;
    try {
      const alreadyDefaultTimeout = vi.fn().mockResolvedValueOnce(
        new Response('Free users cannot use library voices via the API', { status: 402 }),
      );
      await expect(
        generateElevenLabsVoiceover('Already default', 'PREMIUM', 'el-key-free-3', 'EXAVITQu4vr4xnSDxMaL', {
          withTimeout: alreadyDefaultTimeout,
          keyRef,
        }),
      ).rejects.toThrow();
    } finally {
      globalThis.fetch = origFetch2;
    }

    // Empty premade list falls back to any other returned voice
    const origFetch3 = globalThis.fetch;
    globalThis.fetch = vi.fn().mockResolvedValueOnce(
      new Response(JSON.stringify({ voices: [{ voice_id: 'customVoiceId123456', category: 'cloned' }] }), {
        status: 200,
      }),
    ) as unknown as typeof fetch;
    try {
      const clonedUrls: string[] = [];
      const clonedTimeout = vi.fn().mockImplementation(async (url: string) => {
        clonedUrls.push(url);
        if (clonedUrls.length === 1) return new Response('paid_plan_required', { status: 402 });
        return new Response(new Uint8Array([0x49, 0x44, 0x33, 0x01]), {
          status: 200,
          headers: { 'Content-Type': 'audio/mpeg' },
        });
      });
      const res3 = await generateElevenLabsVoiceover('Cloned voice', 'PREMIUM', 'el-key-free-4', '21m00Tcm4TlvDq8ikWAM', {
        withTimeout: clonedTimeout,
        uploadToR2: async () => 'https://cdn.test/cloned.mp3',
        keyRef,
      });
      expect(clonedUrls[1]).toContain('customVoiceId123456');
      expect(res3.audio_url).toBe('https://cdn.test/cloned.mp3');
    } finally {
      globalThis.fetch = origFetch3;
    }

    const quotaTimeout = vi.fn().mockResolvedValueOnce(
      new Response(JSON.stringify({ detail: { status: 'quota_exceeded' } }), { status: 402 }),
    );
    await expect(
      generateElevenLabsVoiceover('Out of credits', 'PREMIUM', 'el-key-empty', 'EXAVITQu4vr4xnSDxMaL', {
        withTimeout: quotaTimeout,
        keyRef,
      }),
    ).rejects.toThrow();
  });

  it('generateVoiceover forwards ugcMode/withTimestamps, records usage, and handles fallbacks', async () => {
    const trackUsage = vi.fn(async () => undefined);
    const mockTimeout = vi.fn(async () => new Response(new Uint8Array([1, 2, 3]), { status: 200 }));

    const liveRes = await generateVoiceover(
      { text: 'Test hook', tier: 'PREMIUM', voiceId: 'v1', userId: 'u-gv-1', ugcMode: true, withTimestamps: false },
      {
        resolveApiKey: async () => 'el-key-gv',
        withTimeout: mockTimeout,
        uploadToR2: async () => 'https://cdn.test/gv.mp3',
        trackUsage,
        calculateCredits: () => 5,
        startTimer: () => () => 42,
        hashLicenseKey: () => 'hash_1',
      },
    );
    expect(liveRes.provider).toBe('elevenlabs');
    expect(liveRes.isMock).toBe(false);
    expect(trackUsage).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 200, creditsUsed: 5 }));

    // API failure with allowMockFallback=false rethrows
    await expect(
      generateVoiceover(
        { text: 'Fail', tier: 'BASIC', userId: 'u-gv-2' },
        {
          resolveApiKey: async () => 'el-key-fail',
          withTimeout: async () => new Response('err', { status: 500 }),
          allowMockFallback: false,
          trackUsage,
        },
      ),
    ).rejects.toThrow();

    // Missing key with allowMockFallback=false throws BYOK_VOICE_KEY_MISSING
    await expect(
      generateVoiceover(
        { text: 'No key', tier: 'BASIC', userId: 'u-gv-3' },
        {
          resolveApiKey: async () => null,
          allowEnvFallback: false,
          allowMockFallback: false,
        },
      ),
    ).rejects.toThrow('BYOK_VOICE_KEY_MISSING');

    // Missing key with default mock fallback returns mock output
    const mockRes = await generateVoiceover(
      { text: 'Mock fallback', tier: 'BASIC', userId: 'u-gv-4' },
      { allowEnvFallback: false, trackUsage },
    );
    expect(mockRes.provider).toBe('mock');
    expect(mockRes.isMock).toBe(true);
  });
});
