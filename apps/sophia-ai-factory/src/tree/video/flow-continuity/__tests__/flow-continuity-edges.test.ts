/**
 * Edge-case branch coverage tests for Google Flow Ingredients Continuity Engine.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  submitVeo31IngredientsClip,
  submitVeo31FirstLastFrameClip,
  submitVeo31ExtendClip,
  pollVeo31ContinuityClip,
  buildLockedFlowIngredientsPlan,
  buildHeyGenV2MultiScenePipPayload,
  submitHeyGenV2MultiScenePip,
} from '../index';

const PORTRAIT = 'https://cdn.example.com/kol/alex-portrait.png';
const OG_IMAGE = 'https://cdn.example.com/demo/saas-og.png';
const AUDIO_URL = 'https://cdn.example.com/audio/scene.mp3';

function mockJson(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

describe('flow-continuity / edge-case branch coverage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('covers planner ogImageUrl fallback, no-media fallback, and empty pricingSignals', () => {
    const withOg = buildLockedFlowIngredientsPlan({
      kolPortraitHttpsUrl: PORTRAIT,
      proofCard: {
        url: 'https://acme.example.com',
        title: 'Acme',
        pricingSignals: [],
        demoActionSteps: ['Step 1', 'Step 2', 'Step 3'],
        ogImageUrl: OG_IMAGE,
      },
    });
    expect(withOg.microDemoStages[0].backgroundMediaType).toBe('image');
    expect(withOg.microDemoStages[0].backgroundMediaUrl).toBe(OG_IMAGE);
    expect(withOg.microDemoStages[2].pricingAnchor).toBeUndefined();

    const noMedia = buildLockedFlowIngredientsPlan({
      kolPortraitHttpsUrl: PORTRAIT,
      proofCard: {
        url: 'https://acme.example.com',
        title: '   ',
        pricingSignals: ['   '],
        demoActionSteps: [' ', ' ', ' '],
      },
    });
    expect(noMedia.productTitle).toBe('SaaS Workflow');
    expect(noMedia.microDemoStages[0].backgroundMediaUrl).toBeUndefined();
  });

  it('covers Veo 3.1 invalid apiKey/prompt/URLs, 500 failover with default 8s, and poll errors', async () => {
    const noKey = await submitVeo31IngredientsClip({
      apiKey: ' ', ingredientsImageUrls: [PORTRAIT], prompt: 'ok', aspectRatio: '9:16',
    });
    expect(noKey.ok).toBe(false);
    if (!noKey.ok) expect(noKey.error.code).toBe('INVALID_API_KEY');

    const noPrompt = await submitVeo31FirstLastFrameClip({
      apiKey: 'k', firstFrameUrl: PORTRAIT, lastFrameUrl: OG_IMAGE, prompt: ' ',
    });
    expect(noPrompt.ok).toBe(false);
    if (!noPrompt.ok) expect(noPrompt.error.code).toBe('INVALID_PROMPT');

    const badFlf = await submitVeo31FirstLastFrameClip({
      apiKey: 'k', firstFrameUrl: 'http://127.0.0.1/a.png', lastFrameUrl: OG_IMAGE, prompt: 'go',
    });
    expect(badFlf.ok).toBe(false);
    if (!badFlf.ok) expect(badFlf.error.code).toBe('INVALID_MEDIA_URL');

    const badExt = await submitVeo31ExtendClip({
      apiKey: 'k', videoUrl: 'http://localhost/v.mp4', prompt: 'extend',
    });
    expect(badExt.ok).toBe(false);
    if (!badExt.ok) expect(badExt.error.code).toBe('INVALID_MEDIA_URL');

    vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(mockJson({ error: 'boom' }, 502))
      .mockResolvedValueOnce(mockJson({ request_id: 'fb_8s' }));
    const fb502 = await submitVeo31IngredientsClip({
      apiKey: 'k', ingredientsImageUrls: [PORTRAIT], prompt: 'scene', aspectRatio: '16:9', userId: 'u-502',
    });
    expect(fb502.ok).toBe(true);
    if (fb502.ok) expect(fb502.value.usedFallback).toBe(true);

    const pollNoKey = await pollVeo31ContinuityClip({
      apiKey: ' ', statusUrl: 'https://queue.fal.run/fal-ai/veo3.1/requests/1/status',
    });
    expect(pollNoKey.ok).toBe(false);

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(mockJson({ status: 'COMPLETED' }));
    const pollMissing = await pollVeo31ContinuityClip({
      apiKey: 'k', statusUrl: 'https://queue.fal.run/fal-ai/veo3.1/requests/2/status', userId: 'u-miss',
    });
    expect(pollMissing.ok).toBe(false);
    if (!pollMissing.ok) expect(pollMissing.error.code).toBe('MISSING_VIDEO_URL');
  });

  it('covers HeyGen v2 invalid text voice, omitted title, 400 error, and network failure', async () => {
    const demo = [
      { voice: { type: 'audio' as const, audioUrl: AUDIO_URL }, backgroundType: 'image' as const, backgroundUrl: OG_IMAGE },
      { voice: { type: 'audio' as const, audioUrl: AUDIO_URL }, backgroundType: 'image' as const, backgroundUrl: OG_IMAGE },
      { voice: { type: 'audio' as const, audioUrl: AUDIO_URL }, backgroundType: 'image' as const, backgroundUrl: OG_IMAGE },
    ] as const;

    expect(() =>
      buildHeyGenV2MultiScenePipPayload({
        avatarId: 'av1',
        hookVoice: { type: 'text', inputText: ' ', voiceId: 'v1' },
        demoScenes: demo,
        ctaVoice: { type: 'audio', audioUrl: AUDIO_URL },
      }),
    ).toThrow(/INVALID_VOICE_INPUT/);

    const noTitle = buildHeyGenV2MultiScenePipPayload({
      avatarId: 'av1',
      hookVoice: { type: 'audio', audioUrl: AUDIO_URL },
      demoScenes: demo,
      ctaVoice: { type: 'audio', audioUrl: AUDIO_URL },
    });
    expect(noTitle.title).toBeUndefined();

    vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(mockJson({ error: 'bad request' }, 400))
      .mockRejectedValueOnce(new Error('network down'));

    const r400 = await submitHeyGenV2MultiScenePip({
      apiKey: 'hg', input: { avatarId: 'av1', hookVoice: { type: 'audio', audioUrl: AUDIO_URL }, demoScenes: demo, ctaVoice: { type: 'audio', audioUrl: AUDIO_URL } }, userId: 'u-400',
    });
    expect(r400.ok).toBe(false);
    if (!r400.ok) expect(r400.error.statusCode).toBe(400);

    const netErr = await submitHeyGenV2MultiScenePip({
      apiKey: 'hg', input: { avatarId: 'av1', hookVoice: { type: 'audio', audioUrl: AUDIO_URL }, demoScenes: demo, ctaVoice: { type: 'audio', audioUrl: AUDIO_URL } }, userId: 'u-net',
    });
    expect(netErr.ok).toBe(false);
    if (!netErr.ok) expect(netErr.error.code).toBe('NETWORK_ERROR');
  });
});
