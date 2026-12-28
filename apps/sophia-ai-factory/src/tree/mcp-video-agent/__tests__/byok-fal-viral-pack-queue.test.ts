import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  MCP_TOOL_DESCRIPTORS,
  SynthesizeByokFalMediaInputSchema,
  buildProportionalWordTimings,
  executeSophiaMcpToolAsync,
  synthesizeByokFalMediaInWorkerRam,
} from '@/tree/mcp-video-agent';

const FAKE_FAL_KEY = 'fal_live_secret_w56a_9988776655_a7b3';
const VALID_SHA256 = 'a1b2c3d4e5f60718293a4b5c6d7e8f90123456789abcdef0123456789abcdef0';

const BASE_CAMPAIGN_ARGS = {
  campaignId: 'camp_viral_pack_w56a',
  dealSlug: 'pictory',
  brandName: 'Pictory',
  productUrl: 'https://pictory.ai/pricing',
  network: 'firstpromoter',
  humanApprovalProof: 'founder-approved-2026-12-25-w56a',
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

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('byok-fal-viral-pack-queue (W56-A stateless Worker-RAM queue engine)', () => {
  it('submit_viral_pack runs 3 ElevenLabs v3 TTS segments + Flux Dev portrait + 5 async queue jobs with zero FAL_KEY leak', async () => {
    expect(MCP_TOOL_DESCRIPTORS).toHaveLength(18);

    const calledUrls: string[] = [];
    let ttsCounter = 0;

    const mockFetch: typeof fetch = vi.fn(async (input) => {
      const url = typeof input === 'string' ? input : input.toString();
      calledUrls.push(url);

      if (url === 'https://fal.run/fal-ai/elevenlabs/tts/eleven-v3') {
        ttsCounter += 1;
        return jsonResponse({
          audio: { url: `https://v3.fal.media/files/audio/seg-${ttsCounter}.mp3`, duration: 4.2 },
          timestamps: [
            { word: 'Stop', start: 0.0, end: 0.4 },
            { word: 'wasting', start: 0.42, end: 0.9 },
            { word: 'hours', start: 0.92, end: 1.4 },
          ],
        });
      }

      if (url === 'https://fal.run/fal-ai/flux/dev') {
        return jsonResponse({
          images: [{ url: 'https://v3.fal.media/files/images/kol-daylight-5400k.jpg' }],
        });
      }

      if (url === 'https://queue.fal.run/meta/muse-video-2/reference-to-video') {
        return jsonResponse({
          request_id: 'req_muse2_ref_01',
          status_url: 'https://queue.fal.run/meta/muse-video-2/requests/req_muse2_ref_01/status',
          response_url: 'https://queue.fal.run/meta/muse-video-2/requests/req_muse2_ref_01',
        });
      }

      if (url === 'https://queue.fal.run/fal-ai/veo3.1/fast') {
        return jsonResponse({
          request_id: 'req_veo_01',
          status_url: 'https://queue.fal.run/fal-ai/veo3.1/requests/req_veo_01/status',
          response_url: 'https://queue.fal.run/fal-ai/veo3.1/requests/req_veo_01',
        });
      }

      if (url === 'https://queue.fal.run/fal-ai/mmaudio-v2/text-to-audio') {
        return jsonResponse({
          request_id: 'req_foley_01',
          status_url: 'https://queue.fal.run/fal-ai/mmaudio-v2/requests/req_foley_01/status',
          response_url: 'https://queue.fal.run/fal-ai/mmaudio-v2/requests/req_foley_01',
        });
      }

      return jsonResponse({ error: `unexpected url: ${url}` }, 404);
    });

    vi.stubGlobal('fetch', mockFetch);

    const res = await executeSophiaMcpToolAsync(
      'sophia_execute_marketing_campaign',
      {
        ...BASE_CAMPAIGN_ARGS,
        synthesizeByokFalMedia: {
          enabled: true,
          mode: 'submit_viral_pack',
          hookText: 'Stop wasting hours manually captioning vertical videos.',
          bodyText: 'Pictory turns long scripts into crisp captioned clips right in your browser.',
          ctaText: 'Grab the verified partner link below to test it today.',
          speakerGender: 'male',
          talkingHeadTier: 'cost_optimized',
          brollPrompt1: 'Sunlit modern desk showing Pictory browser timeline with crisp captions.',
          brollPrompt2: 'Creator reviewing vertical export settings on laptop in natural daylight.',
          foleyPrompt: 'Soft home office room tone with faint keyboard taps.',
        },
      },
      { ownerId: 'owner_w56a_submit_01', keyId: 'key_w56a_01' },
      {
        byokFalMedia: {
          lookupKey: async () => ({ status: 'FOUND', key: FAKE_FAL_KEY }),
          fetchImpl: mockFetch,
        },
      },
    );

    expect(res.ok).toBe(true);
    if (!res.ok) return;

    const data = res.data as Record<string, unknown>;
    const viral = data.byokFalMedia as Record<string, unknown>;
    expect(viral.status).toBe('VIRAL_PACK_QUEUED');
    expect(viral.maskedKey).toMatch(/\*\*\*.*a7b3$/);
    expect(viral.portraitUrl).toBe('https://v3.fal.media/files/images/kol-daylight-5400k.jpg');
    expect(viral.portraitModel).toBe('fal-ai/flux/dev');

    const ttsSegments = viral.ttsSegments as Record<string, Record<string, unknown>>;
    expect(ttsSegments.hook.ok).toBe(true);
    expect(ttsSegments.body.ok).toBe(true);
    expect(ttsSegments.cta.ok).toBe(true);
    expect((ttsSegments.hook.wordTimings as unknown[]).length).toBeGreaterThan(0);
    expect((ttsSegments.body.wordTimings as unknown[]).length).toBeGreaterThan(0);
    expect((ttsSegments.cta.wordTimings as unknown[]).length).toBeGreaterThan(0);

    const jobs = viral.jobs as Array<Record<string, unknown>>;
    expect(jobs).toHaveLength(5);
    expect(jobs.map((j) => j.jobKey)).toEqual(['kol_hook', 'kol_cta', 'broll_1', 'broll_2', 'foley']);
    expect(jobs.every((j) => j.status === 'PENDING')).toBe(true);
    expect(jobs[0].modelId).toBe('meta/muse-video-2/reference-to-video');
    expect(jobs[0].fallbackImageUrl).toBe('https://v3.fal.media/files/images/kol-daylight-5400k.jpg');
    expect(jobs[0].fallbackAudioUrl).toMatch(/^https:\/\/v3\.fal\.media\/files\/audio\/seg-/);
    expect(jobs[2].modelId).toBe('fal-ai/veo3.1/fast');
    expect(jobs[4].modelId).toBe('fal-ai/mmaudio-v2/text-to-audio');

    expect(calledUrls.filter((u) => u.includes('eleven-v3'))).toHaveLength(3);
    expect(calledUrls.filter((u) => u.includes('meta/muse-video-2/reference-to-video'))).toHaveLength(
      2,
    );
    expect(calledUrls.filter((u) => u.includes('veo3.1/fast'))).toHaveLength(2);
    expect(calledUrls.filter((u) => u.includes('mmaudio-v2/text-to-audio'))).toHaveLength(1);

    // Zero plaintext FAL_KEY leakage
    const serialized = JSON.stringify(res);
    expect(serialized).not.toContain(FAKE_FAL_KEY);
    expect(serialized).not.toContain('9988776655');
  });

  it('builds deterministic proportional wordTimings when MiniMax fallback omits timestamps and fails over Flux Dev -> Schnell & Veo -> Wan', async () => {
    const mockFetch: typeof fetch = vi.fn(async (input) => {
      const url = typeof input === 'string' ? input : input.toString();

      if (url === 'https://fal.run/fal-ai/elevenlabs/tts/eleven-v3') {
        return jsonResponse({ detail: 'rate limited' }, 429);
      }
      if (url === 'https://fal.run/fal-ai/minimax/speech-02-hd') {
        return jsonResponse({
          audio: { url: 'https://v3.fal.media/files/audio/minimax-fallback.mp3', duration: 6.0 },
        });
      }
      if (url === 'https://fal.run/fal-ai/flux/dev') {
        return jsonResponse({ detail: 'overloaded' }, 503);
      }
      if (url === 'https://fal.run/fal-ai/flux/schnell') {
        return jsonResponse({
          images: [{ url: 'https://v3.fal.media/files/images/kol-schnell.jpg' }],
        });
      }
      if (url === 'https://queue.fal.run/fal-ai/veo3.1/fast') {
        return jsonResponse({ detail: 'rate limited' }, 429);
      }
      if (url === 'https://queue.fal.run/fal-ai/wan/v2.2-a14b/text-to-video') {
        return jsonResponse({
          request_id: 'req_wan_01',
          status_url: 'https://queue.fal.run/fal-ai/wan/requests/req_wan_01/status',
          response_url: 'https://queue.fal.run/fal-ai/wan/requests/req_wan_01',
        });
      }
      if (url === 'https://queue.fal.run/fal-ai/kling-video/ai-avatar/v2/standard') {
        return jsonResponse({
          request_id: 'req_kling_02',
          status_url: 'https://queue.fal.run/fal-ai/kling-video/requests/req_kling_02/status',
          response_url: 'https://queue.fal.run/fal-ai/kling-video/requests/req_kling_02',
        });
      }
      if (url === 'https://queue.fal.run/fal-ai/mmaudio-v2/text-to-audio') {
        return jsonResponse({
          request_id: 'req_foley_02',
          status_url: 'https://queue.fal.run/fal-ai/mmaudio-v2/requests/req_foley_02/status',
          response_url: 'https://queue.fal.run/fal-ai/mmaudio-v2/requests/req_foley_02',
        });
      }
      return jsonResponse({ error: `unexpected url: ${url}` }, 404);
    });

    vi.stubGlobal('fetch', mockFetch);

    const request = SynthesizeByokFalMediaInputSchema.parse({
      enabled: true,
      mode: 'submit_viral_pack',
      kolEngine: 'kling_v2',
      hookText: 'Quick demo of automated workflow.',
      bodyText: 'See how teams cut editing time in half with verified templates.',
      ctaText: 'Try the link below right now.',
    });

    const result = await synthesizeByokFalMediaInWorkerRam(
      {
        ownerId: 'owner_w56a_fallback_02',
        brandName: 'Pictory',
        defaultVoiceoverText: 'Default voiceover copy for Pictory.',
        request,
      },
      {
        lookupKey: async () => ({ status: 'FOUND', key: FAKE_FAL_KEY }),
        fetchImpl: mockFetch,
      },
    );

    expect(result.status).toBe('VIRAL_PACK_QUEUED');
    expect(result.portraitModel).toBe('fal-ai/flux/schnell');
    expect(result.ttsSegments?.hook.usedFallbackModel).toBe(true);
    expect(result.ttsSegments?.hook.wordTimings.length).toBe(5);
    expect(result.ttsSegments?.hook.wordTimings[0].startSec).toBe(0);
    expect(result.ttsSegments?.hook.wordTimings[4].endSec).toBe(6);

    const broll1 = result.jobs?.find((j) => j.jobKey === 'broll_1');
    expect(broll1?.modelId).toBe('fal-ai/wan/v2.2-a14b/text-to-video');
    expect(broll1?.failoverUsed).toBe(true);

    // Direct check of buildProportionalWordTimings helper
    const timings = buildProportionalWordTimings('[excited] Hello world!', 2.0);
    expect(timings).toHaveLength(2);
    expect(timings[0].word).toBe('Hello');
    expect(timings[1].endSec).toBe(2);
  });

  it('poll_viral_pack transitions PENDING -> COMPLETED and extracts allowlisted *.fal.media URLs', async () => {
    let pollRound = 0;
    const mockFetch: typeof fetch = vi.fn(async (input) => {
      const url = typeof input === 'string' ? input : input.toString();

      if (url === 'https://queue.fal.run/fal-ai/kling-video/requests/req_1/status') {
        if (pollRound === 1) {
          return jsonResponse({ status: 'IN_PROGRESS' });
        }
        return jsonResponse({
          status: 'COMPLETED',
          response_url: 'https://queue.fal.run/fal-ai/kling-video/requests/req_1',
        });
      }
      if (url === 'https://queue.fal.run/fal-ai/kling-video/requests/req_1') {
        return jsonResponse({
          video: { url: 'https://v3.fal.media/files/video/kol-hook-1080p.mp4' },
        });
      }
      if (url === 'https://queue.fal.run/fal-ai/mmaudio-v2/requests/req_2/status') {
        return jsonResponse({
          status: 'COMPLETED',
          response_url: 'https://queue.fal.run/fal-ai/mmaudio-v2/requests/req_2',
        });
      }
      if (url === 'https://queue.fal.run/fal-ai/mmaudio-v2/requests/req_2') {
        return jsonResponse({
          audio: { url: 'https://v3.fal.media/files/audio/room-tone.wav' },
        });
      }
      return jsonResponse({ error: `unexpected url: ${url}` }, 404);
    });

    vi.stubGlobal('fetch', mockFetch);

    const request = SynthesizeByokFalMediaInputSchema.parse({
      enabled: true,
      mode: 'poll_viral_pack',
      pollJobs: [
        {
          jobKey: 'kol_hook',
          modelId: 'fal-ai/kling-video/ai-avatar/v2/standard',
          statusUrl: 'https://queue.fal.run/fal-ai/kling-video/requests/req_1/status',
          responseUrl: 'https://queue.fal.run/fal-ai/kling-video/requests/req_1',
        },
        {
          jobKey: 'foley',
          modelId: 'fal-ai/mmaudio-v2/text-to-audio',
          statusUrl: 'https://queue.fal.run/fal-ai/mmaudio-v2/requests/req_2/status',
          responseUrl: 'https://queue.fal.run/fal-ai/mmaudio-v2/requests/req_2',
        },
      ],
    });

    // Round 1: kol_hook still IN_PROGRESS, foley COMPLETED -> VIRAL_PACK_PENDING
    pollRound = 1;
    const round1 = await synthesizeByokFalMediaInWorkerRam(
      {
        ownerId: 'owner_w56a_poll_03',
        brandName: 'Pictory',
        defaultVoiceoverText: 'Sample.',
        request,
      },
      { lookupKey: async () => ({ status: 'FOUND', key: FAKE_FAL_KEY }) },
    );

    expect(round1.status).toBe('VIRAL_PACK_PENDING');
    expect(round1.jobs?.[0]).toMatchObject({
      jobKey: 'kol_hook',
      status: 'PENDING',
      statusUrl: 'https://queue.fal.run/fal-ai/kling-video/requests/req_1/status',
    });
    expect(round1.jobs?.[1]).toMatchObject({
      jobKey: 'foley',
      status: 'COMPLETED',
      mediaUrl: 'https://v3.fal.media/files/audio/room-tone.wav',
    });

    // Round 2: both COMPLETED -> VIRAL_PACK_COMPLETED
    pollRound = 2;
    const round2 = await synthesizeByokFalMediaInWorkerRam(
      {
        ownerId: 'owner_w56a_poll_03',
        brandName: 'Pictory',
        defaultVoiceoverText: 'Sample.',
        request,
      },
      { lookupKey: async () => ({ status: 'FOUND', key: FAKE_FAL_KEY }) },
    );

    expect(round2.status).toBe('VIRAL_PACK_COMPLETED');
    expect(round2.jobs?.[0]).toMatchObject({
      jobKey: 'kol_hook',
      status: 'COMPLETED',
      mediaUrl: 'https://v3.fal.media/files/video/kol-hook-1080p.mp4',
    });
    expect(JSON.stringify(round2)).not.toContain(FAKE_FAL_KEY);
  });

  it('poll_viral_pack blocks SSRF on non-queue.fal.run statusUrl without calling fetch', async () => {
    const mockFetch = vi.fn();
    vi.stubGlobal('fetch', mockFetch);

    const request = SynthesizeByokFalMediaInputSchema.parse({
      enabled: true,
      mode: 'poll_viral_pack',
      pollJobs: [
        {
          jobKey: 'broll_1',
          modelId: 'fal-ai/veo3.1/fast',
          statusUrl: 'https://evil-attacker.example.com/steal-key',
        },
        {
          jobKey: 'broll_2',
          modelId: 'fal-ai/veo3.1/fast',
          statusUrl: 'https://fal.run/not-queue-host',
        },
      ],
    });

    const result = await synthesizeByokFalMediaInWorkerRam(
      {
        ownerId: 'owner_w56a_ssrf_04',
        brandName: 'Pictory',
        defaultVoiceoverText: 'Sample.',
        request,
      },
      { lookupKey: async () => ({ status: 'FOUND', key: FAKE_FAL_KEY }) },
    );

    expect(mockFetch).not.toHaveBeenCalled();
    expect(result.status).toBe('UPSTREAM_ERROR');
    expect(result.jobs).toHaveLength(2);
    expect(result.jobs?.[0].status).toBe('FAILED');
    expect(result.jobs?.[0].error).toContain('FAL_SSRF_BLOCKED');
    expect(result.jobs?.[1].status).toBe('FAILED');
    expect(result.jobs?.[1].error).toContain('FAL_SSRF_BLOCKED');
  });

  it('poll_viral_pack keeps PENDING with fallback metadata on transient HTTP 503', async () => {
    const mockFetch: typeof fetch = vi.fn(async () =>
      jsonResponse({ detail: 'temporarily unavailable' }, 503),
    );
    vi.stubGlobal('fetch', mockFetch);

    const request = SynthesizeByokFalMediaInputSchema.parse({
      enabled: true,
      mode: 'poll_viral_pack',
      pollJobs: [
        {
          jobKey: 'broll_1',
          modelId: 'fal-ai/veo3.1/fast',
          statusUrl: 'https://queue.fal.run/fal-ai/veo3.1/requests/req_transient_503/status',
          fallbackPrompt: 'Sunlit workspace walkthrough.',
        },
      ],
    });

    const result = await synthesizeByokFalMediaInWorkerRam(
      {
        ownerId: 'owner_w56a_transient_06',
        brandName: 'Pictory',
        defaultVoiceoverText: 'Sample.',
        request,
      },
      { lookupKey: async () => ({ status: 'FOUND', key: FAKE_FAL_KEY }) },
    );

    expect(result.status).toBe('VIRAL_PACK_PENDING');
    expect(result.jobs?.[0]).toMatchObject({
      jobKey: 'broll_1',
      status: 'PENDING',
      fallbackPrompt: 'Sunlit workspace walkthrough.',
    });
    expect(result.jobs?.[0].error).toContain('HTTP_503');
  });

  it('marks submitted queue job FAILED when upstream returns neither allowlisted mediaUrl nor statusUrl', async () => {
    const mockFetch: typeof fetch = vi.fn(async (input) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url === 'https://fal.run/fal-ai/elevenlabs/tts/eleven-v3') {
        return jsonResponse({
          audio: { url: 'https://v3.fal.media/files/audio/seg.mp3', duration: 3.0 },
        });
      }
      if (url === 'https://queue.fal.run/fal-ai/veo3.1/fast') {
        return jsonResponse({ request_id: 'req_broken_no_status' });
      }
      return jsonResponse({
        request_id: 'req_ok',
        status_url: 'https://queue.fal.run/fal-ai/ok/requests/req_ok/status',
      });
    });
    vi.stubGlobal('fetch', mockFetch);

    const request = SynthesizeByokFalMediaInputSchema.parse({
      enabled: true,
      mode: 'submit_viral_pack',
      kolPortraitUrl: 'https://v3.fal.media/files/images/provided-portrait.jpg',
    });

    const result = await synthesizeByokFalMediaInWorkerRam(
      {
        ownerId: 'owner_w56a_nostatus_07',
        brandName: 'Pictory',
        defaultVoiceoverText: 'Verified workflow demo for Pictory.',
        request,
      },
      {
        lookupKey: async () => ({ status: 'FOUND', key: FAKE_FAL_KEY }),
        fetchImpl: mockFetch,
      },
    );

    const broll1 = result.jobs?.find((j) => j.jobKey === 'broll_1');
    expect(broll1?.status).toBe('FAILED');
    expect(broll1?.error).toContain('FAL_INVALID_QUEUE_RESPONSE');
  });

  it('poll_viral_pack self-heals FAL_JOB_FAILED via secondary failover (Kling -> OmniHuman v2, Veo -> Wan v2.2)', async () => {
    const mockFetch: typeof fetch = vi.fn(async (input) => {
      const url = typeof input === 'string' ? input : input.toString();

      if (url === 'https://queue.fal.run/fal-ai/kling-video/requests/req_kling_fail/status') {
        return jsonResponse({ status: 'FAILED', error: 'pose estimation error' });
      }
      if (url === 'https://queue.fal.run/fal-ai/bytedance/omnihuman/v2') {
        return jsonResponse({
          request_id: 'req_omni_heal_01',
          status_url: 'https://queue.fal.run/fal-ai/bytedance/requests/req_omni_heal_01/status',
          response_url: 'https://queue.fal.run/fal-ai/bytedance/requests/req_omni_heal_01',
        });
      }
      if (url === 'https://queue.fal.run/fal-ai/veo3.1/requests/req_veo_422/status') {
        return jsonResponse({ status: 'FAILED', error: 'render aborted' });
      }
      if (url === 'https://queue.fal.run/fal-ai/wan/v2.2-a14b/text-to-video') {
        return jsonResponse({
          request_id: 'req_wan_heal_01',
          status_url: 'https://queue.fal.run/fal-ai/wan/requests/req_wan_heal_01/status',
          response_url: 'https://queue.fal.run/fal-ai/wan/requests/req_wan_heal_01',
        });
      }
      return jsonResponse({ error: `unexpected url: ${url}` }, 404);
    });

    vi.stubGlobal('fetch', mockFetch);

    const request = SynthesizeByokFalMediaInputSchema.parse({
      enabled: true,
      mode: 'poll_viral_pack',
      pollJobs: [
        {
          jobKey: 'kol_hook',
          modelId: 'fal-ai/kling-video/ai-avatar/v2/standard',
          statusUrl: 'https://queue.fal.run/fal-ai/kling-video/requests/req_kling_fail/status',
          fallbackImageUrl: 'https://v3.fal.media/files/images/kol.jpg',
          fallbackAudioUrl: 'https://v3.fal.media/files/audio/hook.mp3',
          fallbackPrompt: 'Natural conversational creator speaking to camera.',
        },
        {
          jobKey: 'broll_1',
          modelId: 'fal-ai/veo3.1/fast',
          statusUrl: 'https://queue.fal.run/fal-ai/veo3.1/requests/req_veo_422/status',
          fallbackPrompt: 'Sunlit SaaS dashboard on desk in natural daylight.',
        },
      ],
    });

    const result = await synthesizeByokFalMediaInWorkerRam(
      {
        ownerId: 'owner_w56a_heal_05',
        brandName: 'Pictory',
        defaultVoiceoverText: 'Sample.',
        request,
      },
      { lookupKey: async () => ({ status: 'FOUND', key: FAKE_FAL_KEY }) },
    );

    expect(result.status).toBe('VIRAL_PACK_PENDING');
    expect(result.jobs?.[0]).toMatchObject({
      jobKey: 'kol_hook',
      modelId: 'fal-ai/bytedance/omnihuman/v2',
      status: 'PENDING',
      failoverUsed: true,
      statusUrl: 'https://queue.fal.run/fal-ai/bytedance/requests/req_omni_heal_01/status',
      responseUrl: 'https://queue.fal.run/fal-ai/bytedance/requests/req_omni_heal_01',
    });
    expect(result.jobs?.[1]).toMatchObject({
      jobKey: 'broll_1',
      modelId: 'fal-ai/wan/v2.2-a14b/text-to-video',
      status: 'PENDING',
      failoverUsed: true,
      statusUrl: 'https://queue.fal.run/fal-ai/wan/requests/req_wan_heal_01/status',
      responseUrl: 'https://queue.fal.run/fal-ai/wan/requests/req_wan_heal_01',
    });
  });

  it('rejects poll_viral_pack without pollJobs and rejects banned hype phrases in viral pack text fields', () => {
    const missingJobs = SynthesizeByokFalMediaInputSchema.safeParse({
      enabled: true,
      mode: 'poll_viral_pack',
    });
    expect(missingJobs.success).toBe(false);

    const hypeHook = SynthesizeByokFalMediaInputSchema.safeParse({
      enabled: true,
      mode: 'submit_viral_pack',
      hookText: 'Use this trick to get rich overnight effortlessly.',
    });
    expect(hypeHook.success).toBe(false);

    for (const field of ['mechanismText', 'trustText', 'proofText'] as const) {
      const hypeAct = SynthesizeByokFalMediaInputSchema.safeParse({
        enabled: true,
        mode: 'submit_viral_pack',
        [field]: 'This workflow delivers guaranteed millions in one click.',
      });
      expect(hypeAct.success).toBe(false);
    }
  });

  it('submit_viral_pack 5-Act mode synthesizes hook/mechanism/trust/proof/cta, queues kol_trust, skips broll when skipCinemaBroll=true, and enforces 1.35m waist-up + NO subtitles prompts', async () => {
    expect(MCP_TOOL_DESCRIPTORS).toHaveLength(18);

    const fluxPayloads: Array<Record<string, unknown>> = [];
    const klingPayloads: Array<Record<string, unknown>> = [];
    const foleyPayloads: Array<Record<string, unknown>> = [];
    const calledUrls: string[] = [];
    let ttsCounter = 0;

    const mockFetch: typeof fetch = vi.fn(async (input, init) => {
      const url = typeof input === 'string' ? input : input.toString();
      calledUrls.push(url);
      const parsedBody =
        typeof init?.body === 'string' ? (JSON.parse(init.body) as Record<string, unknown>) : {};

      if (url === 'https://fal.run/fal-ai/elevenlabs/tts/eleven-v3') {
        ttsCounter += 1;
        return jsonResponse({
          audio: { url: `https://v3.fal.media/files/audio/act-${ttsCounter}.mp3`, duration: 4.0 },
          timestamps: [{ word: 'Verified', start: 0.0, end: 0.5 }],
        });
      }

      if (url === 'https://fal.run/fal-ai/flux/dev') {
        fluxPayloads.push(parsedBody);
        return jsonResponse({
          images: [{ url: 'https://v3.fal.media/files/images/kol-waist-up-135m.jpg' }],
        });
      }

      if (url === 'https://queue.fal.run/meta/muse-video-2/reference-to-video') {
        klingPayloads.push(parsedBody);
        const idx = klingPayloads.length;
        return jsonResponse({
          request_id: `req_muse2_5act_0${idx}`,
          status_url: `https://queue.fal.run/meta/muse-video-2/requests/req_muse2_5act_0${idx}/status`,
          response_url: `https://queue.fal.run/meta/muse-video-2/requests/req_muse2_5act_0${idx}`,
        });
      }

      if (url === 'https://queue.fal.run/fal-ai/mmaudio-v2/text-to-audio') {
        foleyPayloads.push(parsedBody);
        return jsonResponse({
          request_id: 'req_foley_5act_01',
          status_url: 'https://queue.fal.run/fal-ai/mmaudio-v2/requests/req_foley_5act_01/status',
          response_url: 'https://queue.fal.run/fal-ai/mmaudio-v2/requests/req_foley_5act_01',
        });
      }

      return jsonResponse({ error: `unexpected url: ${url}` }, 404);
    });

    vi.stubGlobal('fetch', mockFetch);

    const request = SynthesizeByokFalMediaInputSchema.parse({
      enabled: true,
      mode: 'submit_viral_pack',
      hookText: 'Your ad spend dashboard is probably missing server-side attribution.',
      mechanismText: 'Cometly captures first-party events directly from checkout webhooks.',
      trustText: 'I verified this live inside a real account before recommending it.',
      proofText: 'Here is the exact attribution breakdown across Meta and Google clicks.',
      ctaText: 'Check the verified partner link below to run a live audit.',
      skipCinemaBroll: true,
      speakerGender: 'male',
      talkingHeadTier: 'cost_optimized',
    });

    const result = await synthesizeByokFalMediaInWorkerRam(
      {
        ownerId: 'owner_w57a_5act_01',
        brandName: 'Cometly',
        defaultVoiceoverText: 'Fallback copy should not trigger an extra body TTS call.',
        request,
      },
      {
        lookupKey: async () => ({ status: 'FOUND', key: FAKE_FAL_KEY }),
        fetchImpl: mockFetch,
      },
    );

    expect(result.status).toBe('VIRAL_PACK_QUEUED');
    // Exactly 5 TTS calls (hook, mechanism, trust, proof, cta) — body reuses mechanism without duplicate call
    expect(calledUrls.filter((u) => u.includes('eleven-v3'))).toHaveLength(5);
    expect(result.ttsSegments?.hook.ok).toBe(true);
    expect(result.ttsSegments?.mechanism?.ok).toBe(true);
    expect(result.ttsSegments?.body.audioUrl).toBe(result.ttsSegments?.mechanism?.audioUrl);
    expect(result.ttsSegments?.trust?.ok).toBe(true);
    expect(result.ttsSegments?.proof?.ok).toBe(true);
    expect(result.ttsSegments?.cta.ok).toBe(true);

    // Jobs: kol_hook, kol_trust, kol_cta, foley — zero broll_1 / broll_2
    expect(result.jobs?.map((j) => j.jobKey)).toEqual(['kol_hook', 'kol_trust', 'kol_cta', 'foley']);
    expect(calledUrls.some((u) => u.includes('veo3.1') || u.includes('wan/v2.2'))).toBe(false);

    // Waist-up 1.35m portrait prompt lock
    expect(fluxPayloads).toHaveLength(1);
    expect(String(fluxPayloads[0].prompt)).toContain('1.35 meters');
    expect(String(fluxPayloads[0].prompt)).toContain('waist-up');
    expect(String(fluxPayloads[0].prompt)).toContain('NO subtitles');

    // Anti-subtitle + 9:16 lock across all 3 talking-head jobs (kol_hook, kol_trust, kol_cta)
    expect(klingPayloads).toHaveLength(3);
    for (const payload of klingPayloads) {
      expect(payload.aspect_ratio).toBe('9:16');
      expect(String(payload.prompt)).toContain('NO subtitles');
      expect(String(payload.prompt)).toContain('@Audio1');
    }

    // Foley duration covers all 5 active segments (5 * 4.0s = 20s)
    expect(foleyPayloads).toHaveLength(1);
    expect(foleyPayloads[0].duration).toBe(20);
  });

  it('submit_viral_pack fails over Muse Video 2 -> Kling v2 Standard on 422/500 and poll_viral_pack fails over failed Muse 2 async job -> Kling v2 Standard', async () => {
    const klingSubmitBodies: Array<Record<string, unknown>> = [];
    const mockFetch: typeof fetch = vi.fn(async (input, init) => {
      const url = typeof input === 'string' ? input : input.toString();
      const body =
        typeof init?.body === 'string' ? (JSON.parse(init.body) as Record<string, unknown>) : {};

      if (url === 'https://fal.run/fal-ai/elevenlabs/tts/eleven-v3') {
        return jsonResponse({
          audio: { url: 'https://v3.fal.media/files/audio/seg-fo.mp3', duration: 4.5 },
          timestamps: [{ word: 'Demo', start: 0, end: 0.5 }],
        });
      }
      if (url === 'https://queue.fal.run/meta/muse-video-2/reference-to-video') {
        return jsonResponse({ detail: 'rate limited' }, 429);
      }
      if (url === 'https://queue.fal.run/fal-ai/kling-video/ai-avatar/v2/standard') {
        klingSubmitBodies.push(body);
        return jsonResponse({
          request_id: `req_kling_fo_${klingSubmitBodies.length}`,
          status_url: `https://queue.fal.run/fal-ai/kling-video/requests/req_kling_fo_${klingSubmitBodies.length}/status`,
          response_url: `https://queue.fal.run/fal-ai/kling-video/requests/req_kling_fo_${klingSubmitBodies.length}`,
        });
      }
      if (url === 'https://queue.fal.run/fal-ai/mmaudio-v2/text-to-audio') {
        return jsonResponse({
          request_id: 'req_foley_fo',
          status_url: 'https://queue.fal.run/fal-ai/mmaudio-v2/requests/req_foley_fo/status',
        });
      }
      if (url === 'https://queue.fal.run/meta/muse-video-2/requests/req_muse_async_fail/status') {
        return jsonResponse({ status: 'FAILED', error: 'render pipeline error' });
      }
      return jsonResponse({ error: `unexpected url: ${url}` }, 404);
    });
    vi.stubGlobal('fetch', mockFetch);

    const submitReq = SynthesizeByokFalMediaInputSchema.parse({
      enabled: true,
      mode: 'submit_viral_pack',
      kolPortraitUrl: 'https://v3.fal.media/files/images/kol-portrait.jpg',
      hookText: 'Stop guessing which ad drove your Stripe revenue.',
      ctaText: 'Check the verified partner link below to try it free.',
      skipCinemaBroll: true,
    });

    const submitRes = await synthesizeByokFalMediaInWorkerRam(
      {
        ownerId: 'owner_w57d_muse2_fo_submit',
        brandName: 'Cometly',
        defaultVoiceoverText: 'Sample.',
        request: submitReq,
      },
      {
        lookupKey: async () => ({ status: 'FOUND', key: FAKE_FAL_KEY }),
        fetchImpl: mockFetch,
      },
    );

    expect(submitRes.status).toBe('VIRAL_PACK_QUEUED');
    const hookJob = submitRes.jobs?.find((j) => j.jobKey === 'kol_hook');
    expect(hookJob?.modelId).toBe('fal-ai/kling-video/ai-avatar/v2/standard');
    expect(hookJob?.failoverUsed).toBe(true);
    expect(String(klingSubmitBodies[0]?.prompt)).toContain('NO subtitles');
    expect(String(klingSubmitBodies[0]?.prompt)).not.toContain('Stop guessing');

    const pollReq = SynthesizeByokFalMediaInputSchema.parse({
      enabled: true,
      mode: 'poll_viral_pack',
      pollJobs: [
        {
          jobKey: 'kol_hook',
          modelId: 'meta/muse-video-2/reference-to-video',
          statusUrl: 'https://queue.fal.run/meta/muse-video-2/requests/req_muse_async_fail/status',
          fallbackImageUrl: 'https://v3.fal.media/files/images/kol-portrait.jpg',
          fallbackAudioUrl: 'https://v3.fal.media/files/audio/seg-fo.mp3',
          fallbackPrompt: 'Tech founder speaking waist-up, subtle nods, strictly NO subtitles',
        },
      ],
    });

    const pollRes = await synthesizeByokFalMediaInWorkerRam(
      {
        ownerId: 'owner_w57d_muse2_fo_poll',
        brandName: 'Cometly',
        defaultVoiceoverText: 'Sample.',
        request: pollReq,
      },
      {
        lookupKey: async () => ({ status: 'FOUND', key: FAKE_FAL_KEY }),
        fetchImpl: mockFetch,
      },
    );

    expect(pollRes.status).toBe('VIRAL_PACK_PENDING');
    expect(pollRes.jobs?.[0]).toMatchObject({
      jobKey: 'kol_hook',
      modelId: 'fal-ai/kling-video/ai-avatar/v2/standard',
      status: 'PENDING',
      failoverUsed: true,
    });
  });

  it('poll_viral_pack handles kol_trust polling and self-healing failover to omnihuman/v2', async () => {
    const mockFetch: typeof fetch = vi.fn(async (input) => {
      const url = typeof input === 'string' ? input : input.toString();

      if (url === 'https://queue.fal.run/fal-ai/kling-video/requests/req_kol_trust_fail/status') {
        return jsonResponse({ status: 'FAILED', error: 'lipsync alignment failed' });
      }
      if (url === 'https://queue.fal.run/fal-ai/bytedance/omnihuman/v2') {
        return jsonResponse({
          request_id: 'req_omni_trust_01',
          status_url: 'https://queue.fal.run/fal-ai/bytedance/requests/req_omni_trust_01/status',
          response_url: 'https://queue.fal.run/fal-ai/bytedance/requests/req_omni_trust_01',
        });
      }
      return jsonResponse({ error: `unexpected url: ${url}` }, 404);
    });

    vi.stubGlobal('fetch', mockFetch);

    const request = SynthesizeByokFalMediaInputSchema.parse({
      enabled: true,
      mode: 'poll_viral_pack',
      pollJobs: [
        {
          jobKey: 'kol_trust',
          modelId: 'fal-ai/kling-video/ai-avatar/v2/standard',
          statusUrl: 'https://queue.fal.run/fal-ai/kling-video/requests/req_kol_trust_fail/status',
          fallbackImageUrl: 'https://v3.fal.media/files/images/kol-waist-up-135m.jpg',
          fallbackAudioUrl: 'https://v3.fal.media/files/audio/trust.mp3',
          fallbackPrompt:
            'Authentic tech founder delivering a calm mid-review insight directly to camera, strictly NO subtitles',
        },
      ],
    });

    const result = await synthesizeByokFalMediaInWorkerRam(
      {
        ownerId: 'owner_w57a_trust_heal_01',
        brandName: 'Cometly',
        defaultVoiceoverText: 'Sample.',
        request,
      },
      { lookupKey: async () => ({ status: 'FOUND', key: FAKE_FAL_KEY }) },
    );

    expect(result.status).toBe('VIRAL_PACK_PENDING');
    expect(result.jobs?.[0]).toMatchObject({
      jobKey: 'kol_trust',
      modelId: 'fal-ai/bytedance/omnihuman/v2',
      status: 'PENDING',
      failoverUsed: true,
      statusUrl: 'https://queue.fal.run/fal-ai/bytedance/requests/req_omni_trust_01/status',
      responseUrl: 'https://queue.fal.run/fal-ai/bytedance/requests/req_omni_trust_01',
    });
  });

  it('submit_viral_pack Shared-Spine mode synthesizes hook2/hook3/longChapters TTS and queues kol_hook_2 & kol_hook_3 reusing the single Flux portrait', async () => {
    const calledUrls: string[] = [];
    const musePayloads: Array<Record<string, unknown>> = [];
    let ttsCounter = 0;

    const mockFetch: typeof fetch = vi.fn(async (input, init) => {
      const url = typeof input === 'string' ? input : input.toString();
      calledUrls.push(url);
      const body =
        typeof init?.body === 'string' ? (JSON.parse(init.body) as Record<string, unknown>) : {};

      if (url === 'https://fal.run/fal-ai/elevenlabs/tts/eleven-v3') {
        ttsCounter += 1;
        return jsonResponse({
          audio: { url: `https://v3.fal.media/files/audio/spine-${ttsCounter}.mp3`, duration: 4.5 },
          timestamps: [
            { word: 'Verified', start: 0.0, end: 0.5 },
            { word: 'proof', start: 0.52, end: 1.0 },
          ],
        });
      }
      if (url === 'https://fal.run/fal-ai/flux/dev') {
        return jsonResponse({
          images: [{ url: 'https://v3.fal.media/files/images/shared-spine-portrait.jpg' }],
        });
      }
      if (url === 'https://queue.fal.run/meta/muse-video-2/reference-to-video') {
        musePayloads.push(body);
        const idx = musePayloads.length;
        return jsonResponse({
          request_id: `req_spine_muse_${idx}`,
          status_url: `https://queue.fal.run/meta/muse-video-2/requests/req_spine_muse_${idx}/status`,
          response_url: `https://queue.fal.run/meta/muse-video-2/requests/req_spine_muse_${idx}`,
        });
      }
      if (url === 'https://queue.fal.run/fal-ai/mmaudio-v2/text-to-audio') {
        return jsonResponse({
          request_id: 'req_spine_foley_01',
          status_url: 'https://queue.fal.run/fal-ai/mmaudio-v2/requests/req_spine_foley_01/status',
          response_url: 'https://queue.fal.run/fal-ai/mmaudio-v2/requests/req_spine_foley_01',
        });
      }
      return jsonResponse({ error: `unexpected url: ${url}` }, 404);
    });
    vi.stubGlobal('fetch', mockFetch);

    const request = SynthesizeByokFalMediaInputSchema.parse({
      enabled: true,
      mode: 'submit_viral_pack',
      hookText: 'Stop guessing which ad drove your Stripe revenue.',
      hook2Text: 'Watch this 30-second live attribution walkthrough.',
      hook3Text: 'Apply partner code PARTNER20 before starting your trial.',
      mechanismText: 'Cometly tracks server-side webhooks automatically.',
      trustText: 'I verified every event inside a live workspace.',
      proofText: 'Here is the clean ROAS comparison across Meta and Google.',
      ctaText: 'Check the verified partner link below to test it today.',
      longChaptersText: [
        'Chapter one: why browser pixels lose 30 percent of ad attribution.',
        'Chapter two: connecting Stripe checkout webhooks in two minutes.',
        'Chapter three: auditing campaign ROAS inside the live dashboard.',
      ],
      skipCinemaBroll: true,
    });

    const result = await synthesizeByokFalMediaInWorkerRam(
      {
        ownerId: 'owner_shared_spine_01',
        brandName: 'Cometly',
        defaultVoiceoverText: 'Sample.',
        request,
      },
      {
        lookupKey: async () => ({ status: 'FOUND', key: FAKE_FAL_KEY }),
        fetchImpl: mockFetch,
      },
    );

    expect(result.status).toBe('VIRAL_PACK_QUEUED');
    // 5 base TTS (hook, mechanism, trust, proof, cta) + 2 hooks + 3 longChapters = 10 TTS calls
    expect(calledUrls.filter((u) => u.includes('eleven-v3'))).toHaveLength(10);
    // Single Flux portrait generated and reused across all 5 talking-head jobs
    expect(calledUrls.filter((u) => u.includes('flux/dev'))).toHaveLength(1);
    expect(result.ttsSegments?.hook2?.ok).toBe(true);
    expect(result.ttsSegments?.hook2?.wordTimings.length).toBeGreaterThan(0);
    expect(result.ttsSegments?.hook3?.ok).toBe(true);
    expect(result.ttsSegments?.longChapters).toHaveLength(3);
    expect(result.ttsSegments?.longChapters?.every((c) => c.ok && c.wordTimings.length > 0)).toBe(true);

    expect(result.jobs?.map((j) => j.jobKey)).toEqual([
      'kol_hook',
      'kol_hook_2',
      'kol_hook_3',
      'kol_trust',
      'kol_cta',
      'foley',
    ]);
    for (const key of ['kol_hook', 'kol_hook_2', 'kol_hook_3'] as const) {
      const job = result.jobs?.find((j) => j.jobKey === key);
      expect(job?.fallbackImageUrl).toBe(
        'https://v3.fal.media/files/images/shared-spine-portrait.jpg',
      );
    }

    // Anti-hype guards cover hook2Text, hook3Text, and longChaptersText
    expect(
      SynthesizeByokFalMediaInputSchema.safeParse({
        enabled: true,
        mode: 'submit_viral_pack',
        hook2Text: 'Use this secret to get rich overnight.',
      }).success,
    ).toBe(false);
    expect(
      SynthesizeByokFalMediaInputSchema.safeParse({
        enabled: true,
        mode: 'submit_viral_pack',
        hook3Text: 'Click here for 100% free money right now.',
      }).success,
    ).toBe(false);
    expect(
      SynthesizeByokFalMediaInputSchema.safeParse({
        enabled: true,
        mode: 'submit_viral_pack',
        longChaptersText: [
          'Valid factual walkthrough chapter.',
          'This software delivers guaranteed millions with zero effort.',
        ],
      }).success,
    ).toBe(false);
  });

  it('submit_viral_pack brollOnly=true skips TTS, Portrait, KOL, and Foley and queues ONLY broll_1 + broll_2', async () => {
    const calledUrls: string[] = [];
    const fetchMock = vi.fn(async (input: string | URL | Request) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
      calledUrls.push(url);
      if (url.includes('queue.fal.run/fal-ai/veo3.1/fast')) {
        const idx = calledUrls.length;
        return new Response(
          JSON.stringify({
            request_id: `req_broll_only_${idx}`,
            status_url: `https://queue.fal.run/fal-ai/veo3.1/fast/requests/req_broll_only_${idx}/status`,
            response_url: `https://queue.fal.run/fal-ai/veo3.1/fast/requests/req_broll_only_${idx}`,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      throw new Error(`Unexpected non-broll URL called in brollOnly mode: ${url}`);
    });
    vi.stubGlobal('fetch', fetchMock);

    const parsed = SynthesizeByokFalMediaInputSchema.parse({
      enabled: true,
      mode: 'submit_viral_pack',
      brollOnly: true,
      skipCinemaBroll: false,
      brollPrompt1: 'Daylight macro shot of a modern SaaS attribution desk with sunlit laptop, 9:16 vertical',
      brollPrompt2: 'Smooth handheld studio office shot of clean analytics screens in natural light, 9:16 vertical',
    });

    const result = await synthesizeByokFalMediaInWorkerRam(
      {
        ownerId: 'owner_broll_only',
        brandName: 'Cometly',
        defaultVoiceoverText: 'Default voiceover text that should not be synthesized.',
        request: parsed,
      },
      {
        lookupKey: async () => ({ status: 'FOUND', key: FAKE_FAL_KEY }),
        fetchImpl: fetchMock as unknown as typeof fetch,
      },
    );

    expect(result.status).toBe('VIRAL_PACK_QUEUED');
    expect(result.portraitUrl).toBeNull();
    expect(result.jobs?.map((j) => j.jobKey)).toEqual(['broll_1', 'broll_2']);
    expect(calledUrls).toHaveLength(2);
    expect(calledUrls.every((u) => u.includes('veo3.1/fast'))).toBe(true);
    expect(calledUrls.some((u) => u.includes('eleven-v3') || u.includes('flux') || u.includes('muse-video-2') || u.includes('mmaudio'))).toBe(false);
  });
});
