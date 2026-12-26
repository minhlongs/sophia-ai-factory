import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  MARKETING_EXECUTION_TOOL_DESCRIPTORS,
  SynthesizeByokFalMediaInputSchema,
} from '../marketing-execution-schemas';
import { submitViralPackInWorkerRam } from '../byok-fal-viral-pack-queue';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('Per-short body TTS spine (short2BodyText & short3BodyText)', () => {
  it('accepts valid short2BodyText and short3BodyText and rejects banned hype phrases in both fields', () => {
    const valid = SynthesizeByokFalMediaInputSchema.safeParse({
      enabled: true,
      mode: 'submit_viral_pack',
      hookText: 'Stop losing ad revenue to broken cookies.',
      bodyText: 'Fragmented dashboards quietly hide wasted spend.',
      short2BodyText: 'First open server-side event routing inside the live workspace.',
      short3BodyText: 'Published customer benchmarks document verified revenue lift.',
      ctaText: 'Grab the direct walkthrough link pinned in bio.',
    });
    expect(valid.success).toBe(true);

    const hypeInShort2 = SynthesizeByokFalMediaInputSchema.safeParse({
      enabled: true,
      mode: 'submit_viral_pack',
      short2BodyText: 'Use this tool for guaranteed millions in ad revenue.',
    });
    expect(hypeInShort2.success).toBe(false);
    if (!hypeInShort2.success) {
      expect(hypeInShort2.error.issues[0]?.path).toEqual(['short2BodyText']);
    }

    const hypeInShort3 = SynthesizeByokFalMediaInputSchema.safeParse({
      enabled: true,
      mode: 'submit_viral_pack',
      short3BodyText: 'Watch how teams get rich overnight with zero effort.',
    });
    expect(hypeInShort3.success).toBe(false);
    if (!hypeInShort3.success) {
      expect(hypeInShort3.error.issues[0]?.path).toEqual(['short3BodyText']);
    }

    // Verify JSON Schema descriptor exposes both fields
    const executeTool = MARKETING_EXECUTION_TOOL_DESCRIPTORS.find(
      (tool) => tool.name === 'sophia_execute_marketing_campaign',
    );
    const props = (
      executeTool?.inputSchema.properties as Record<string, { properties?: Record<string, unknown> }>
    )?.synthesizeByokFalMedia?.properties;
    expect(props?.short2BodyText).toBeDefined();
    expect(props?.short3BodyText).toBeDefined();
  });

  it('synthesizes short2Body and short3Body concurrently via ElevenLabs v3 in submitViralPackInWorkerRam', async () => {
    const synthesizedTexts: string[] = [];
    let segCounter = 0;

    const mockFetch: typeof fetch = vi.fn(async (input, init) => {
      const url = typeof input === 'string' ? input : input.toString();

      if (url === 'https://fal.run/fal-ai/elevenlabs/tts/eleven-v3') {
        const body = JSON.parse(String(init?.body ?? '{}')) as { text?: string };
        synthesizedTexts.push(body.text ?? '');
        segCounter += 1;
        return jsonResponse({
          audio: {
            url: `https://v3.fal.media/files/audio/spine-seg-${segCounter}.mp3`,
            duration: 5.5 + segCounter,
          },
          timestamps: [
            { word: 'Verified', start: 0.0, end: 0.5 },
            { word: 'narration', start: 0.55, end: 1.1 },
          ],
        });
      }

      if (url === 'https://fal.run/fal-ai/flux/dev') {
        return jsonResponse({
          images: [{ url: 'https://v3.fal.media/files/images/kol-portrait.jpg' }],
        });
      }

      if (url === 'https://queue.fal.run/meta/muse-video-2/reference-to-video') {
        return jsonResponse({
          request_id: 'req_muse_w71b',
          status_url: 'https://queue.fal.run/meta/muse-video-2/requests/req_muse_w71b/status',
          response_url: 'https://queue.fal.run/meta/muse-video-2/requests/req_muse_w71b',
        });
      }

      if (url === 'https://queue.fal.run/fal-ai/mmaudio-v2/text-to-audio') {
        return jsonResponse({
          request_id: 'req_foley_w71b',
          status_url: 'https://queue.fal.run/fal-ai/mmaudio-v2/requests/req_foley_w71b/status',
          response_url: 'https://queue.fal.run/fal-ai/mmaudio-v2/requests/req_foley_w71b',
        });
      }

      return jsonResponse({ error: `Unexpected URL: ${url}` }, 404);
    });

    vi.stubGlobal('fetch', mockFetch);

    const parsedRequest = SynthesizeByokFalMediaInputSchema.parse({
      enabled: true,
      mode: 'submit_viral_pack',
      hookText: 'Stop losing ad revenue to broken browser tracking.',
      hook2Text: 'Look at the live Cometly interface below in seconds.',
      hook3Text: 'Before scaling spend see verified customer lift live.',
      bodyText: 'Short 1 tight pain teardown narration.',
      short2BodyText: 'Short 2 live UI speedrun walking through workspace filters.',
      short3BodyText: 'Short 3 verified customer ROI receipt evaluation breakdown.',
      ctaText: 'Grab the direct walkthrough link pinned in bio.',
      skipCinemaBroll: true,
    });

    const result = await submitViralPackInWorkerRam({
      falKey: 'fal_test_key_w71b_spine',
      maskedKey: 'fal_****spine',
      ownerId: 'owner_w71b_spine',
      brandName: 'Cometly',
      defaultVoiceoverText: 'Default voiceover narration.',
      request: parsedRequest,
      fetchImpl: mockFetch,
    });

    expect(result.status).toBe('VIRAL_PACK_QUEUED');
    expect(synthesizedTexts).toContain(
      'Short 2 live UI speedrun walking through workspace filters.',
    );
    expect(synthesizedTexts).toContain(
      'Short 3 verified customer ROI receipt evaluation breakdown.',
    );
    expect(result.ttsSegments.short2Body?.ok).toBe(true);
    expect(result.ttsSegments.short2Body?.audioUrl).toMatch(/^https:\/\/v3\.fal\.media\//);
    expect(result.ttsSegments.short2Body?.wordTimings.length).toBeGreaterThan(0);
    expect(result.ttsSegments.short3Body?.ok).toBe(true);
    expect(result.ttsSegments.short3Body?.audioUrl).toMatch(/^https:\/\/v3\.fal\.media\//);
    expect(result.ttsSegments.short3Body?.wordTimings.length).toBeGreaterThan(0);
  });
});
