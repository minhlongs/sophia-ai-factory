import { describe, it, expect, vi, afterEach } from 'vitest';
import { generateElevenLabsVoiceover } from '../elevenlabs-api-client';
import { reset as resetCircuitBreaker } from '@/seed/security/circuit-breaker';

describe('forest/ai/elevenlabs-api-client', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    resetCircuitBreaker('elevenlabs');
  });

  it('uses eleven_multilingual_v2 with tier-aware style for both BASIC and ENTERPRISE', async () => {
    const bodies: Array<Record<string, unknown>> = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (_url: string, init?: RequestInit) => {
        bodies.push(JSON.parse(String(init?.body)) as Record<string, unknown>);
        return new Response(new Uint8Array([0xff, 0xfb, 0x90, 0x00]), { status: 200 });
      }),
    );

    const basicRes = await generateElevenLabsVoiceover('Basic script', 'BASIC', 'el-key-basic');
    const entRes = await generateElevenLabsVoiceover('Enterprise script', 'ENTERPRISE', 'el-key-ent');

    expect(basicRes.audio_url).toContain('data:audio/mpeg;base64,');
    expect(entRes.audio_url).toContain('data:audio/mpeg;base64,');
    expect(bodies[0]?.model_id).toBe('eleven_multilingual_v2');
    expect(bodies[0]?.voice_settings).toEqual({
      stability: 0.38,
      similarity_boost: 0.78,
      style: 0.15,
      use_speaker_boost: false,
    });
    expect(bodies[1]?.voice_settings).toEqual({
      stability: 0.38,
      similarity_boost: 0.78,
      style: 0.22,
      use_speaker_boost: true,
    });
  });
});
