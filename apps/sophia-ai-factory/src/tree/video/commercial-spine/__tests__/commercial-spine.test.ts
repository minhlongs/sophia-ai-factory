/**
 * @vitest-environment node
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { reset as resetCircuitBreaker } from '@/seed/security/circuit-breaker';
import {
  FAL_COMMERCIAL_BGM_MODEL,
  MAX_VISUAL_TOAST_CHARS,
  MODERN_TECH_UGC_PORTRAIT_PROMPT,
  POST_METADATA_DISCLOSURE,
  VEO31_FAST_NATIVE_DIALOGUE_MODEL,
  VEO31_MAX_WORDS_PER_8S_CLIP,
  VEO31_REFERENCE_NATIVE_DIALOGUE_MODEL,
  assertNoSilentFaceInBrollPrompt,
  buildFalMultiAudioComposeTracks,
  buildNonFaceMacroBrollPrompt,
  formatVeo31NativeDialoguePrompt,
  planCommercial5BeatTimeline,
  pollFalCommercialBgmJob,
  pollVeo31NativeDialogueClip,
  sanitizeCommercialNarrationAndCta,
  submitFalCommercialBgmJob,
  submitVeo31NativeDialogueClip,
} from '../index';

function jsonResponse(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

describe('commercial-script-cta-sanitizer', () => {
  it('strips EN disclosures & raw tracking URLs and clamps CTA toast <= 48 chars', () => {
    const res = sanitizeCommercialNarrationAndCta({
      rawScript:
        'Try Sophia Studio at https://aff.mekongmind.com/api/track/LI8hDkyi! Commission possible. Affiliate disclosure: partner link. #ad',
      productName: 'Sophia Studio',
      vanityCoupon: 'SOPHIA30',
      locale: 'en',
    });
    expect(res.spokenScript).not.toMatch(/commission possible|affiliate disclosure|#ad|aff\.mekongmind\.com/i);
    expect(res.spokenScript).toContain('via the link in the pinned comment');
    expect(res.postMetadataDisclosure).toBe(POST_METADATA_DISCLOSURE);
    expect(res.visualToastHeadline).toBe('Code: SOPHIA30');
    expect(res.visualToastHeadline.length).toBeLessThanOrEqual(MAX_VISUAL_TOAST_CHARS);
    expect(res.visualToastSubline.length).toBeLessThanOrEqual(MAX_VISUAL_TOAST_CHARS);
    expect(res.strippedUrls).toEqual(['https://aff.mekongmind.com/api/track/LI8hDkyi']);
  });

  it('strips VI disclosures & bare track paths and clamps overly long coupons', () => {
    const viRes = sanitizeCommercialNarrationAndCta({
      rawScript: 'Đăng ký tại aff.mekongmind.com/api/track/abc123 ngay. Có thể nhận hoa hồng. #ad',
      productName: 'Sophia',
      vanityCoupon: null,
      locale: 'vi',
    });
    expect(viRes.spokenScript).not.toMatch(/hoa hồng|\/api\/track\/|#ad/i);
    expect(viRes.spokenScript).toContain('qua link ghim ở bình luận đầu');
    expect(viRes.visualToastHeadline).toBe('Dùng thử miễn phí qua đối tác');
    expect(viRes.visualToastSubline).toBe('Link ghim ở bình luận đầu & bio');

    const longCoupon = sanitizeCommercialNarrationAndCta({
      rawScript: 'Grab your deal now.',
      productName: 'Sophia',
      vanityCoupon: 'SUPER-LONG-VIP-PARTNER-EXCLUSIVE-ANNUAL-DISCOUNT-CODE-2026',
      locale: 'en',
    });
    expect(longCoupon.visualToastHeadline.length).toBeLessThanOrEqual(MAX_VISUAL_TOAST_CHARS);
    expect(longCoupon.visualToastHeadline.endsWith('…')).toBe(true);
  });
});

describe('lipsync-cutback-planner', () => {
  it('plans 5 beats with 0 static data_card beats and 3 lip-sync A-roll cutbacks', () => {
    const timeline = planCommercial5BeatTimeline({
      productName: 'Sophia AI',
      actionSummary: 'automated affiliate video workflow',
      preferredLipSyncEngine: 'kling_avatar_v2',
      hasHarvestedProductVideo: true,
    });

    expect(timeline.beats).toHaveLength(5);
    expect(timeline.invariants).toEqual({ zeroStaticCards: true, noSilentSpeakerFace: true });
    expect(timeline.beats.filter((b) => b.kind === 'lipsync_aroll').map((b) => b.role)).toEqual([
      'hook',
      'trust_cutback',
      'cta',
    ]);
    expect(timeline.beats.filter((b) => b.kind === 'moving_product_broll').every((b) => Boolean(b.brollPrompt))).toBe(true);
    expect(MODERN_TECH_UGC_PORTRAIT_PROMPT).toContain('iPhone 16 Pro 24mm f/1.78');
    expect(MODERN_TECH_UGC_PORTRAIT_PROMPT).toContain('5400K natural white balance');
    expect(MODERN_TECH_UGC_PORTRAIT_PROMPT).toContain('zero neon LEDs');
    expect(MODERN_TECH_UGC_PORTRAIT_PROMPT).not.toMatch(/indigo|obsidian|glowing\s+aluminum|mechanical\s+keyboard/i);
  });

  it('enforces NO_SILENT_SPEAKER_FACE guardrail on macro B-Roll prompts', () => {
    const prompt = buildNonFaceMacroBrollPrompt('Sophia AI', 'presenter portrait clicking dashboard');
    expect(prompt).toContain('strictly NO human face');
    expect(() => assertNoSilentFaceInBrollPrompt(prompt)).not.toThrow();
    expect(() => assertNoSilentFaceInBrollPrompt('Close-up portrait of a man crossing arms')).toThrow(/NO_SILENT_SPEAKER_FACE/);
    expect(() => assertNoSilentFaceInBrollPrompt('Close-up hands on keyboard')).toThrow(/NO_SILENT_SPEAKER_FACE/);
    expect(() => assertNoSilentFaceInBrollPrompt('   ')).toThrow(/NO_SILENT_SPEAKER_FACE/);
  });
});

describe('veo31-native-dialogue-client & commercial-soundscape-planner', () => {
  beforeEach(() => resetCircuitBreaker('fal-ai'));
  afterEach(() => vi.restoreAllMocks());

  it('caps Veo 3.1 inline dialogue <= 22 words, sends generate_audio: true, and validates SSRF', async () => {
    const formatted = formatVeo31NativeDialoguePrompt({
      spokenLine:
        'Stop wasting hours editing videos manually when Sophia builds your entire affiliate campaign automatically at https://aff.mekongmind.com/api/track/xyz right now today with zero coding skills required Commission possible #ad',
      productName: 'Sophia',
      shotStyle: 'podcast_desk_ugc',
    });
    expect(formatted.wordCount).toBeLessThanOrEqual(VEO31_MAX_WORDS_PER_8S_CLIP);
    expect(formatted.wasTruncated).toBe(true);
    expect(formatted.prompt).toContain(`"${formatted.sanitizedLine}"`);

    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(jsonResponse({ request_id: 'req_fast', status_url: 'https://queue.fal.run/s/1' }))
      .mockResolvedValueOnce(jsonResponse({ request_id: 'req_ref', video: { url: 'https://v3.fal.media/out.mp4' } }))
      .mockResolvedValueOnce(jsonResponse({ status: 'COMPLETED', response_url: 'https://queue.fal.run/r/1' }))
      .mockResolvedValueOnce(jsonResponse({ video: { url: 'https://v3.fal.media/final.mp4' } }));

    const fastRes = await submitVeo31NativeDialogueClip({
      apiKey: 'fal_test_key',
      spokenLine: 'This workflow cut our ad production time in half.',
      productName: 'Sophia',
    });
    expect(fastRes.ok).toBe(true);
    const fastBody = JSON.parse(String(fetchSpy.mock.calls[0]?.[1]?.body));
    expect(fetchSpy.mock.calls[0]?.[0]).toBe(`https://queue.fal.run/${VEO31_FAST_NATIVE_DIALOGUE_MODEL}`);
    expect(fastBody.generate_audio).toBe(true);

    const refRes = await submitVeo31NativeDialogueClip({
      apiKey: 'fal_test_key',
      spokenLine: 'Watch how fast this ships.',
      productName: 'Sophia',
      referenceImageUrls: ['https://v3.fal.media/ref1.png'],
    });
    expect(refRes.ok).toBe(true);
    expect(fetchSpy.mock.calls[1]?.[0]).toBe(`https://queue.fal.run/${VEO31_REFERENCE_NATIVE_DIALOGUE_MODEL}`);

    const ssrfRes = await submitVeo31NativeDialogueClip({
      apiKey: 'fal_test_key',
      spokenLine: 'Hello world',
      productName: 'Sophia',
      referenceImageUrls: ['http://127.0.0.1/secret.png'],
    });
    expect(ssrfRes.ok).toBe(false);

    const polled = await pollVeo31NativeDialogueClip({
      apiKey: 'fal_test_key',
      statusUrl: 'https://queue.fal.run/s/1',
    });
    expect(polled.ok).toBe(true);
    if (polled.ok) expect(polled.value.videoUrl).toBe('https://v3.fal.media/final.mp4');
  });

  it('submits BGM job clamped to [15, 30], polls audio_file.url, and builds SSRF-safe 3-bus tracks[]', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(jsonResponse({ request_id: 'bgm_1', status_url: 'https://queue.fal.run/s/bgm' }))
      .mockResolvedValueOnce(jsonResponse({ status: 'COMPLETED', response_url: 'https://queue.fal.run/r/bgm' }))
      .mockResolvedValueOnce(jsonResponse({ audio_file: { url: 'https://v3.fal.media/bgm.wav' } }));

    const bgmRes = await submitFalCommercialBgmJob({ apiKey: 'fal_test_key', durationSec: 45, mood: 'upbeat_tech_ugc' });
    expect(bgmRes.ok).toBe(true);
    expect(fetchSpy.mock.calls[0]?.[0]).toBe(`https://queue.fal.run/${FAL_COMMERCIAL_BGM_MODEL}`);
    expect(JSON.parse(String(fetchSpy.mock.calls[0]?.[1]?.body)).duration).toBe(30);

    const polled = await pollFalCommercialBgmJob({ apiKey: 'fal_test_key', statusUrl: 'https://queue.fal.run/s/bgm' });
    expect(polled.ok).toBe(true);
    if (polled.ok) expect(polled.value.audioUrl).toBe('https://v3.fal.media/bgm.wav');

    const composed = buildFalMultiAudioComposeTracks({
      visualSegments: [
        { url: 'https://v3.fal.media/hook.mp4', timestampMs: 0, durationMs: 4500 },
        { url: 'https://v3.fal.media/broll.mp4', timestampMs: 4500, durationMs: 6500 },
      ],
      voiceoverUrl: 'https://v3.fal.media/vo.mp3',
      totalDurationMs: 21500,
      bgmUrl: 'https://v3.fal.media/bgm.wav',
      transitionSfxUrls: [{ url: 'https://v3.fal.media/whoosh.wav', timestampMs: 4400, durationMs: 400 }],
    });
    expect(composed.tracks.map((t) => `${t.id}:${t.type}`)).toEqual([
      'primary_video:video',
      'voiceover:audio',
      'bgm_bed:audio',
      'transition_sfx:audio',
    ]);

    expect(() =>
      buildFalMultiAudioComposeTracks({
        visualSegments: [{ url: 'http://169.254.169.254/latest/meta-data', timestampMs: 0, durationMs: 3000 }],
        voiceoverUrl: 'https://v3.fal.media/vo.mp3',
        totalDurationMs: 3000,
      }),
    ).toThrow(/INVALID_MEDIA_URL/);
  });
});
