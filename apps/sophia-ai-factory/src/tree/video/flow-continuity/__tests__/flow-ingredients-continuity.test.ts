/**
 * Unit tests for Veo 3.1 Ingredients Continuity Client & Director Planner.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  VEO31_EXTEND_VIDEO_MODEL,
  VEO31_FAST_IMAGE_TO_VIDEO_MODEL,
  VEO31_FIRST_LAST_FRAME_MODEL,
  VEO31_REFERENCE_TO_VIDEO_MODEL,
  MICRO_DEMO_FOCAL_ZOOM,
  submitVeo31IngredientsClip,
  submitVeo31FirstLastFrameClip,
  submitVeo31ExtendClip,
  pollVeo31ContinuityClip,
  buildLockedFlowIngredientsPlan,
} from '../index';

const PORTRAIT = 'https://cdn.example.com/kol/alex-portrait.png';
const STUDIO_REF = 'https://cdn.example.com/kol/home-studio.png';
const DEMO_CLIP = 'https://cdn.example.com/demo/saas-flow.mp4';
const OG_IMAGE = 'https://cdn.example.com/demo/saas-og.png';

function mockJsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('flow-continuity / veo31-ingredients-client', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('submits live-verified reference-to-video payload with 1-3 image_urls and duration 8s', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      mockJsonResponse({
        request_id: 'req_r2v_1',
        status_url: 'https://queue.fal.run/fal-ai/veo3.1/requests/req_r2v_1/status',
        response_url: 'https://queue.fal.run/fal-ai/veo3.1/requests/req_r2v_1',
      }),
    );

    const res = await submitVeo31IngredientsClip({
      apiKey: 'fal-test-key',
      ingredientsImageUrls: [PORTRAIT, STUDIO_REF],
      prompt: 'Creator talks to camera in home studio',
      aspectRatio: '9:16',
      durationSec: 6,
      generateAudio: false,
      userId: 'u-r2v',
    });

    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.value.modelId).toBe(VEO31_REFERENCE_TO_VIDEO_MODEL);
    expect(res.value.usedFallback).toBe(false);
    expect(res.value.estimatedCostCents).toBe(160);

    const [url, init] = fetchSpy.mock.calls[0]!;
    expect(url).toBe(`https://queue.fal.run/${VEO31_REFERENCE_TO_VIDEO_MODEL}`);
    expect(JSON.parse(String(init?.body))).toEqual({
      prompt: 'Creator talks to camera in home studio',
      image_urls: [PORTRAIT, STUDIO_REF],
      aspect_ratio: '9:16',
      duration: '8s',
      resolution: '1080p',
      generate_audio: false,
    });
  });

  it('auto-fails over to veo3.1/fast/image-to-video anchored on ingredientsImageUrls[0] on 422/5xx', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(mockJsonResponse({ detail: 'unprocessable' }, 422))
      .mockResolvedValueOnce(
        mockJsonResponse({ request_id: 'req_i2v_fb', video: { url: 'https://v3.fal.media/files/out.mp4' } }),
      );

    const res = await submitVeo31IngredientsClip({
      apiKey: 'fal-test-key',
      ingredientsImageUrls: [PORTRAIT, STUDIO_REF],
      prompt: 'Same creator gesturing at desk',
      aspectRatio: '9:16',
      durationSec: 6,
      userId: 'u-fb',
    });

    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.value.usedFallback).toBe(true);
    expect(res.value.modelId).toBe(VEO31_FAST_IMAGE_TO_VIDEO_MODEL);
    expect(res.value.status).toBe('COMPLETED');
    expect(res.value.videoUrl).toBe('https://v3.fal.media/files/out.mp4');

    const [fbUrl, fbInit] = fetchSpy.mock.calls[1]!;
    expect(fbUrl).toBe(`https://queue.fal.run/${VEO31_FAST_IMAGE_TO_VIDEO_MODEL}`);
    expect(JSON.parse(String(fbInit?.body))).toMatchObject({ image_url: PORTRAIT, duration: '6s' });
  });

  it('does not fail over on 401 auth errors and rejects SSRF/invalid inputs', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(mockJsonResponse({ detail: 'unauthorized' }, 401));

    const authErr = await submitVeo31IngredientsClip({
      apiKey: 'bad-key',
      ingredientsImageUrls: [PORTRAIT],
      prompt: 'test',
      aspectRatio: '9:16',
      userId: 'u-401',
    });
    expect(authErr.ok).toBe(false);
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    const ssrf = await submitVeo31IngredientsClip({
      apiKey: 'k', ingredientsImageUrls: ['https://metadata.google.internal/evil.png'], prompt: 'test', aspectRatio: '9:16',
    });
    expect(ssrf.ok).toBe(false);
    if (!ssrf.ok) expect(ssrf.error.code).toBe('INVALID_MEDIA_URL');

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      mockJsonResponse({ request_id: 'req_bad_out', video: { url: 'http://127.0.0.1/evil.mp4' } }),
    );
    const badInlineOut = await submitVeo31IngredientsClip({
      apiKey: 'k', ingredientsImageUrls: [PORTRAIT], prompt: 'test', aspectRatio: '9:16', userId: 'u-bad-out',
    });
    expect(badInlineOut.ok).toBe(false);
    if (!badInlineOut.ok) expect(badInlineOut.error.code).toBe('INVALID_MEDIA_URL');

    const empty = await submitVeo31IngredientsClip({
      apiKey: 'k', ingredientsImageUrls: [], prompt: 'test', aspectRatio: '9:16',
    });
    expect(empty.ok).toBe(false);
    if (!empty.ok) expect(empty.error.code).toBe('INVALID_INGREDIENTS');
  });

  it('submits first-last-frame-to-video, extend-video, and polls completed video URL', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(mockJsonResponse({ request_id: 'req_flf' }))
      .mockResolvedValueOnce(mockJsonResponse({ request_id: 'req_ext' }))
      .mockResolvedValueOnce(
        mockJsonResponse({ status: 'COMPLETED', response_url: 'https://queue.fal.run/fal-ai/veo3.1/requests/req_ext' }),
      )
      .mockResolvedValueOnce(mockJsonResponse({ video: { url: 'https://v3.fal.media/files/ext.mp4' } }));

    const flf = await submitVeo31FirstLastFrameClip({
      apiKey: 'k',
      firstFrameUrl: PORTRAIT,
      lastFrameUrl: STUDIO_REF,
      prompt: 'Smooth transition',
      durationSec: 4,
      negativePrompt: 'no morphing',
      userId: 'u-flf',
    });
    expect(flf.ok).toBe(true);
    expect(fetchSpy.mock.calls[0]?.[0]).toBe(`https://queue.fal.run/${VEO31_FIRST_LAST_FRAME_MODEL}`);
    expect(JSON.parse(String(fetchSpy.mock.calls[0]?.[1]?.body))).toMatchObject({
      first_frame_url: PORTRAIT,
      last_frame_url: STUDIO_REF,
      aspect_ratio: '9:16',
      duration: '4s',
      resolution: '1080p',
      negative_prompt: 'no morphing',
    });

    const ext = await submitVeo31ExtendClip({
      apiKey: 'k',
      videoUrl: DEMO_CLIP,
      prompt: 'Continue shot seamlessly',
      userId: 'u-ext',
    });
    expect(ext.ok).toBe(true);
    expect(fetchSpy.mock.calls[1]?.[0]).toBe(`https://queue.fal.run/${VEO31_EXTEND_VIDEO_MODEL}`);
    expect(JSON.parse(String(fetchSpy.mock.calls[1]?.[1]?.body))).toMatchObject({
      video_url: DEMO_CLIP,
      aspect_ratio: '9:16',
      duration: '7s',
      resolution: '720p',
    });

    const polled = await pollVeo31ContinuityClip({
      apiKey: 'k',
      statusUrl: 'https://queue.fal.run/fal-ai/veo3.1/requests/req_ext/status',
      userId: 'u-ext',
    });
    expect(polled.ok).toBe(true);
    if (polled.ok) expect(polled.value.videoUrl).toBe('https://v3.fal.media/files/ext.mp4');
  });

  it('builds locked 21.5s Ingredients plan with anti-slop guard and zero AI UI text', () => {
    const plan = buildLockedFlowIngredientsPlan({
      kolPortraitHttpsUrl: PORTRAIT,
      studioRefImageUrls: [STUDIO_REF],
      proofCard: {
        url: 'https://acmeflow.example.com',
        title: 'AcmeFlow AI',
        pricingSignals: ['$29/mo'],
        demoActionSteps: ['Connect CRM', 'Click Auto-Sync', 'Verify 3x faster pipeline'],
        ogImageUrl: OG_IMAGE,
      },
      customerScreenClipUrl: DEMO_CLIP,
    });

    expect(plan.totalDurationSec).toBe(21.5);
    expect(plan.creatorAnchor.ingredientsImageUrls).toEqual([PORTRAIT, STUDIO_REF]);
    expect(plan.microDemoStages).toHaveLength(3);
    expect(plan.microDemoStages[0].focalPoint.zoom).toBe(MICRO_DEMO_FOCAL_ZOOM);
    expect(plan.microDemoStages[2].pricingAnchor).toBe('$29/mo');
    expect(plan.microDemoStages.every((s) => s.allowAiGeneratedUiText === false)).toBe(true);
    expect(plan.microDemoStages[0].backgroundMediaType).toBe('video');
    expect(plan.guardedPrompts.hook).toContain('no garbled text on screens');
    expect(plan.guardedPrompts.agitationBroll).toContain('no random secondary actors');
    expect(plan.guardedPrompts.ctaOutro).toContain('maintain exact reference character identity');
  });
});
