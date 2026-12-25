import { describe, it, expect, vi } from 'vitest';
import {
  MCP_TOOL_DESCRIPTORS,
  SynthesizeByokFalMediaInputSchema,
  executeSophiaMcpTool,
  executeSophiaMcpToolAsync,
  synthesizeByokFalMediaInWorkerRam,
} from '@/tree/mcp-video-agent';

const OWNER_CTX = { ownerId: 'owner_w55_falmcp_01', keyId: 'key_w55_01' };
const FAKE_FAL_KEY = 'fal_live_secret_9876543210abcdef_c9e2';
const VALID_SHA256 = 'a1b2c3d4e5f60718293a4b5c6d7e8f90123456789abcdef0123456789abcdef0';

const BASE_CAMPAIGN_ARGS = {
  campaignId: 'camp_global_saas_w55',
  dealSlug: 'pictory',
  brandName: 'Pictory',
  productUrl: 'https://pictory.ai/pricing',
  network: 'firstpromoter',
  humanApprovalProof: 'founder-approved-2026-12-25-ticket-w55',
  disclosureText:
    '#ad Affiliate Disclosure: This video uses a direct-brand SaaS partner link at zero extra cost to you.',
  verifiedClaims: [
    {
      claim: 'Converts long scripts into captioned 1080p clips directly in the browser.',
      evidenceSha256: VALID_SHA256,
      sourceUrl: 'https://pictory.ai/features',
    },
  ],
  nowUnixSec: 1_766_534_400,
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('byok-fal-media-synthesizer (Worker-RAM BYOK fal.ai)', () => {
  it('synthesizes Global English Kokoro TTS + 9:16 Flux Schnell B-Roll concurrently without leaking FAL_KEY', async () => {
    const calls: Array<{ url: string; auth: string | null; body: Record<string, unknown> }> = [];
    const mockFetch: typeof fetch = vi.fn(async (input, init) => {
      const url = typeof input === 'string' ? input : input.toString();
      const headers = new Headers(init?.headers);
      const body = JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>;
      calls.push({ url, auth: headers.get('Authorization'), body });

      if (url === 'https://fal.run/fal-ai/kokoro/american-english') {
        return jsonResponse({
          audio: { url: 'https://v3.fal.media/files/audio/kokoro-en-01.wav' },
        });
      }
      if (url === 'https://fal.run/fal-ai/flux/schnell') {
        return jsonResponse({
          images: [{ url: 'https://v3.fal.media/files/images/flux-9x16-01.png' }],
        });
      }
      return jsonResponse({ error: 'unexpected url' }, 404);
    });

    const request = SynthesizeByokFalMediaInputSchema.parse({
      enabled: true,
      voiceId: 'af_heart',
      speed: 1.05,
    });

    const result = await synthesizeByokFalMediaInWorkerRam(
      {
        ownerId: OWNER_CTX.ownerId,
        brandName: 'Pictory',
        defaultVoiceoverText: 'Watch Pictory turn long scripts into captioned clips in seconds.',
        request,
      },
      {
        lookupKey: async () => ({ status: 'FOUND', key: FAKE_FAL_KEY }),
        fetchImpl: mockFetch,
      },
    );

    expect(result.status).toBe('SYNTHESIZED');
    expect(result.maskedKey).toMatch(/\*\*\*.*c9e2$/);
    expect(result.tts).toMatchObject({
      ok: true,
      provider: 'fal-ai',
      model: 'fal-ai/kokoro/american-english',
      failoverUsed: false,
      voiceId: 'af_heart',
      speed: 1.05,
      audioUrl: 'https://v3.fal.media/files/audio/kokoro-en-01.wav',
    });
    expect(result.broll).toMatchObject({
      ok: true,
      provider: 'fal-ai',
      model: 'fal-ai/flux/schnell',
      imageSize: 'portrait_16_9',
      imageUrl: 'https://v3.fal.media/files/images/flux-9x16-01.png',
    });

    expect(calls).toHaveLength(2);
    expect(calls.every((c) => c.auth === `Key ${FAKE_FAL_KEY}`)).toBe(true);
    const fluxCall = calls.find((c) => c.url.includes('flux/schnell'));
    expect(fluxCall?.body.image_size).toBe('portrait_16_9');
    expect(fluxCall?.body.enable_safety_checker).toBe(true);

    // Zero plaintext FAL_KEY leakage in serialized response
    const serialized = JSON.stringify(result);
    expect(serialized).not.toContain(FAKE_FAL_KEY);
    expect(serialized).not.toContain('9876543210');
  });

  it('automatically fails over from Kokoro (HTTP 503) to Minimax Speech-02 Turbo (HTTP 200)', async () => {
    const calledUrls: string[] = [];
    const mockFetch: typeof fetch = vi.fn(async (input) => {
      const url = typeof input === 'string' ? input : input.toString();
      calledUrls.push(url);

      if (url === 'https://fal.run/fal-ai/kokoro/american-english') {
        return jsonResponse({ detail: 'service unavailable' }, 503);
      }
      if (url === 'https://fal.run/fal-ai/minimax/speech-02-turbo') {
        return jsonResponse({
          audio_url: { url: 'https://v3.fal.media/files/audio/minimax-turbo-02.mp3' },
        });
      }
      if (url === 'https://fal.run/fal-ai/flux/schnell') {
        return jsonResponse({
          images: [{ url: 'https://v3.fal.media/files/images/flux-9x16-02.png' }],
        });
      }
      return jsonResponse({ error: 'unexpected url' }, 404);
    });

    const result = await synthesizeByokFalMediaInWorkerRam(
      {
        ownerId: OWNER_CTX.ownerId,
        brandName: 'Pictory',
        defaultVoiceoverText: 'Global SaaS attribution walkthrough with verified metrics.',
        request: SynthesizeByokFalMediaInputSchema.parse({ enabled: true }),
      },
      {
        lookupKey: async () => ({ status: 'FOUND', key: FAKE_FAL_KEY }),
        fetchImpl: mockFetch,
      },
    );

    expect(result.status).toBe('SYNTHESIZED');
    expect(result.tts).toMatchObject({
      ok: true,
      model: 'fal-ai/minimax/speech-02-turbo',
      failoverUsed: true,
      voiceId: 'Wise_Woman',
      audioUrl: 'https://v3.fal.media/files/audio/minimax-turbo-02.mp3',
    });
    expect(calledUrls).toContain('https://fal.run/fal-ai/kokoro/american-english');
    expect(calledUrls).toContain('https://fal.run/fal-ai/minimax/speech-02-turbo');
    expect(calledUrls).toContain('https://fal.run/fal-ai/flux/schnell');
    expect(JSON.stringify(result)).not.toContain(FAKE_FAL_KEY);
  });

  it('returns NOT_CONFIGURED gracefully when the account has no fal-ai BYOK key', async () => {
    const mockFetch = vi.fn();
    const result = await synthesizeByokFalMediaInWorkerRam(
      {
        ownerId: OWNER_CTX.ownerId,
        brandName: 'Pictory',
        defaultVoiceoverText: 'Sample voiceover text.',
        request: SynthesizeByokFalMediaInputSchema.parse({ enabled: true }),
      },
      {
        lookupKey: async () => ({ status: 'NOT_CONFIGURED' }),
        fetchImpl: mockFetch,
      },
    );

    expect(result).toEqual({
      status: 'NOT_CONFIGURED',
      maskedKey: null,
      tts: null,
      broll: null,
      message: 'No active fal-ai BYOK key configured for this account.',
    });
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it('rejects unsafe SSRF/non-HTTPS media URLs returned by upstream', async () => {
    const mockFetch: typeof fetch = vi.fn(async (input) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.includes('kokoro') || url.includes('minimax')) {
        return jsonResponse({ audio: { url: 'http://127.0.0.1/internal.wav' } });
      }
      return jsonResponse({ images: [{ url: 'https://169.254.169.254/latest/meta-data' }] });
    });

    const result = await synthesizeByokFalMediaInWorkerRam(
      {
        ownerId: OWNER_CTX.ownerId,
        brandName: 'Pictory',
        defaultVoiceoverText: 'Sample voiceover text.',
        request: SynthesizeByokFalMediaInputSchema.parse({ enabled: true }),
      },
      {
        lookupKey: async () => ({ status: 'FOUND', key: FAKE_FAL_KEY }),
        fetchImpl: mockFetch,
      },
    );

    expect(result.status).toBe('UPSTREAM_ERROR');
    expect(result.tts?.ok).toBe(false);
    expect(result.tts?.audioUrl).toBeNull();
    expect(result.broll?.ok).toBe(false);
    expect(result.broll?.imageUrl).toBeNull();
  });

  it('integrates end-to-end with executeSophiaMcpToolAsync while keeping MCP_TOOL_DESCRIPTORS at 18 and sync handler unchanged', async () => {
    expect(MCP_TOOL_DESCRIPTORS).toHaveLength(18);

    const mockFetch: typeof fetch = vi.fn(async (input) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url === 'https://fal.run/fal-ai/kokoro/american-english') {
        return jsonResponse({
          audio: { url: 'https://v3.fal.media/files/audio/e2e-short01.wav' },
        });
      }
      return jsonResponse({
        images: [{ url: 'https://v3.fal.media/files/images/e2e-backdrop.png' }],
      });
    });

    const asyncRes = await executeSophiaMcpToolAsync(
      'sophia_execute_marketing_campaign',
      {
        ...BASE_CAMPAIGN_ARGS,
        synthesizeByokFalMedia: { enabled: true },
      },
      OWNER_CTX,
      {
        byokFalMedia: {
          lookupKey: async () => ({ status: 'FOUND', key: FAKE_FAL_KEY }),
          fetchImpl: mockFetch,
        },
      },
    );

    expect(asyncRes.ok).toBe(true);
    if (asyncRes.ok) {
      const data = asyncRes.data as Record<string, unknown>;
      expect(data.campaignId).toBe(BASE_CAMPAIGN_ARGS.campaignId);
      expect(data.byokFalMedia).toMatchObject({
        status: 'SYNTHESIZED',
        tts: {
          ok: true,
          model: 'fal-ai/kokoro/american-english',
          audioUrl: 'https://v3.fal.media/files/audio/e2e-short01.wav',
        },
        broll: {
          ok: true,
          model: 'fal-ai/flux/schnell',
          imageSize: 'portrait_16_9',
          imageUrl: 'https://v3.fal.media/files/images/e2e-backdrop.png',
        },
      });
      expect(JSON.stringify(data)).not.toContain(FAKE_FAL_KEY);
    }

    // Synchronous handler remains 100% pure & deterministic without byokFalMedia
    const syncRes = executeSophiaMcpTool(
      'sophia_execute_marketing_campaign',
      BASE_CAMPAIGN_ARGS,
      OWNER_CTX,
    );
    expect(syncRes.ok).toBe(true);
    if (syncRes.ok) {
      expect((syncRes.data as Record<string, unknown>).byokFalMedia).toBeUndefined();
    }
  });

  it('rejects banned hype phrases in synthesizeByokFalMedia.voiceoverText and brollPrompt fail-closed before calling lookupKey or fetch', async () => {
    const lookupKey = vi.fn(async () => ({ status: 'FOUND' as const, key: FAKE_FAL_KEY }));
    const fetchImpl = vi.fn();

    const voiceoverHypeRes = await executeSophiaMcpToolAsync(
      'sophia_execute_marketing_campaign',
      {
        ...BASE_CAMPAIGN_ARGS,
        synthesizeByokFalMedia: {
          enabled: true,
          voiceoverText: 'Join today for guaranteed millions with zero effort.',
        },
      },
      OWNER_CTX,
      { byokFalMedia: { lookupKey, fetchImpl } },
    );
    expect(voiceoverHypeRes.ok).toBe(false);
    if (!voiceoverHypeRes.ok) {
      expect(voiceoverHypeRes.code).toBe('INVALID_PARAMS');
      expect(voiceoverHypeRes.message).toContain('guaranteed millions');
    }

    const brollHypeRes = await executeSophiaMcpToolAsync(
      'sophia_execute_marketing_campaign',
      {
        ...BASE_CAMPAIGN_ARGS,
        synthesizeByokFalMedia: {
          enabled: true,
          brollPrompt: 'Neon banner showing fake countdown timer and 100% free money.',
        },
      },
      OWNER_CTX,
      { byokFalMedia: { lookupKey, fetchImpl } },
    );
    expect(brollHypeRes.ok).toBe(false);

    const blockedNetworkRes = await executeSophiaMcpToolAsync(
      'sophia_execute_marketing_campaign',
      {
        ...BASE_CAMPAIGN_ARGS,
        network: 'clickbank',
        synthesizeByokFalMedia: { enabled: true },
      },
      OWNER_CTX,
      { byokFalMedia: { lookupKey, fetchImpl } },
    );
    expect(blockedNetworkRes.ok).toBe(false);

    expect(lookupKey).not.toHaveBeenCalled();
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('handles VAULT_UNAVAILABLE, lookupKey exceptions, empty ownerId, enabled: false, and 1500-char voiceover cap', async () => {
    const mockFetch = vi.fn();

    const vaultErr = await synthesizeByokFalMediaInWorkerRam(
      {
        ownerId: OWNER_CTX.ownerId,
        brandName: 'Pictory',
        defaultVoiceoverText: 'Sample text.',
        request: SynthesizeByokFalMediaInputSchema.parse({ enabled: true }),
      },
      {
        lookupKey: async () => ({ status: 'STORE_UNAVAILABLE' }),
        fetchImpl: mockFetch,
      },
    );
    expect(vaultErr.status).toBe('VAULT_UNAVAILABLE');

    const thrownErr = await synthesizeByokFalMediaInWorkerRam(
      {
        ownerId: OWNER_CTX.ownerId,
        brandName: 'Pictory',
        defaultVoiceoverText: 'Sample text.',
        request: SynthesizeByokFalMediaInputSchema.parse({ enabled: true }),
      },
      {
        lookupKey: async () => {
          throw new Error('D1 binding unavailable');
        },
        fetchImpl: mockFetch,
      },
    );
    expect(thrownErr.status).toBe('VAULT_UNAVAILABLE');

    const emptyOwner = await synthesizeByokFalMediaInWorkerRam(
      {
        ownerId: '   ',
        brandName: 'Pictory',
        defaultVoiceoverText: 'Sample text.',
        request: SynthesizeByokFalMediaInputSchema.parse({ enabled: true }),
      },
      {
        lookupKey: async () => ({ status: 'FOUND', key: FAKE_FAL_KEY }),
        fetchImpl: mockFetch,
      },
    );
    expect(emptyOwner.status).toBe('NOT_CONFIGURED');

    const disabledRes = await executeSophiaMcpToolAsync(
      'sophia_execute_marketing_campaign',
      {
        ...BASE_CAMPAIGN_ARGS,
        synthesizeByokFalMedia: { enabled: false },
      },
      OWNER_CTX,
      {
        byokFalMedia: {
          lookupKey: async () => ({ status: 'FOUND', key: FAKE_FAL_KEY }),
          fetchImpl: mockFetch,
        },
      },
    );
    expect(disabledRes.ok).toBe(true);
    if (disabledRes.ok) {
      expect((disabledRes.data as Record<string, unknown>).byokFalMedia).toBeUndefined();
    }
    expect(mockFetch).not.toHaveBeenCalled();

    // Verify defaultVoiceoverText > 1500 chars is capped at 1500 chars
    let capturedPromptLength = 0;
    const capFetch: typeof fetch = vi.fn(async (input, init) => {
      const url = typeof input === 'string' ? input : input.toString();
      const body = JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>;
      if (url === 'https://fal.run/fal-ai/kokoro/american-english') {
        capturedPromptLength = String(body.prompt ?? '').length;
        return jsonResponse({ audio: { url: 'https://v3.fal.media/files/audio/capped.wav' } });
      }
      return jsonResponse({ images: [{ url: 'https://v3.fal.media/files/images/capped.png' }] });
    });

    await synthesizeByokFalMediaInWorkerRam(
      {
        ownerId: OWNER_CTX.ownerId,
        brandName: 'Pictory',
        defaultVoiceoverText: 'A'.repeat(2500),
        request: SynthesizeByokFalMediaInputSchema.parse({ enabled: true }),
      },
      {
        lookupKey: async () => ({ status: 'FOUND', key: FAKE_FAL_KEY }),
        fetchImpl: capFetch,
      },
    );
    expect(capturedPromptLength).toBe(1500);
  });
});
