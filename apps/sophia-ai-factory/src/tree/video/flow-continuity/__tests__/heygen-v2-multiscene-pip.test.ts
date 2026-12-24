/**
 * Unit tests for HeyGen v2 Multi-Scene PiP Cloud Builder & SSRF-Safe Submitter.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  HEYGEN_V2_GENERATE_URL,
  buildHeyGenV2MultiScenePipPayload,
  submitHeyGenV2MultiScenePip,
} from '../index';

const DEMO_CLIP = 'https://cdn.example.com/demo/saas-flow.mp4';
const OG_IMAGE = 'https://cdn.example.com/demo/saas-og.png';
const AUDIO_URL = 'https://cdn.example.com/audio/scene.mp3';

function mockJsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function makeSampleInput() {
  return {
    avatarId: 'avatar_alex_01',
    title: 'AcmeFlow 21.5s Micro-Demo',
    hookVoice: { type: 'audio' as const, audioUrl: AUDIO_URL },
    demoScenes: [
      { voice: { type: 'audio' as const, audioUrl: AUDIO_URL }, backgroundType: 'video' as const, backgroundUrl: DEMO_CLIP },
      { voice: { type: 'audio' as const, audioUrl: AUDIO_URL }, backgroundType: 'video' as const, backgroundUrl: DEMO_CLIP },
      { voice: { type: 'text' as const, inputText: 'Only $29/mo', voiceId: 'v_01' }, backgroundType: 'image' as const, backgroundUrl: OG_IMAGE },
    ] as const,
    ctaVoice: { type: 'audio' as const, audioUrl: AUDIO_URL },
  };
}

describe('flow-continuity / heygen-v2-multiscene-pip', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('builds 5-scene 9:16 PiP payload with consistent avatarId across all scenes', () => {
    const payload = buildHeyGenV2MultiScenePipPayload(makeSampleInput());

    expect(payload.dimension).toEqual({ width: 1080, height: 1920 });
    expect(payload.caption).toBe(false);
    expect(payload.video_inputs).toHaveLength(5);
    expect(payload.video_inputs.every((s) => s.character.avatar_id === 'avatar_alex_01')).toBe(true);
    expect(payload.video_inputs[0]?.character.avatar_style).toBe('normal');
    expect(payload.video_inputs[1]?.character).toEqual({
      type: 'avatar',
      avatar_id: 'avatar_alex_01',
      avatar_style: 'circle',
      scale: 0.36,
      offset: { x: 0.28, y: 0.32 },
    });
    expect(payload.video_inputs[1]?.background).toEqual({
      type: 'video',
      url: DEMO_CLIP,
      play_style: 'fit_to_scene',
    });
    expect(payload.video_inputs[3]?.background).toEqual({
      type: 'image',
      url: OG_IMAGE,
      fit: 'cover',
    });
    expect(payload.video_inputs[4]?.character.avatar_style).toBe('normal');
  });

  it('submits payload to HeyGen v2 endpoint and handles HTTP/missing-id failures', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(mockJsonResponse({ data: { video_id: 'hg_pip_99' } }))
      .mockResolvedValueOnce(mockJsonResponse({ error: 'rate limit' }, 429))
      .mockResolvedValueOnce(mockJsonResponse({ data: {} }, 200));

    const okRes = await submitHeyGenV2MultiScenePip({
      apiKey: 'hg-key',
      input: makeSampleInput(),
      userId: 'u-hg-ok',
    });
    expect(okRes.ok).toBe(true);
    if (okRes.ok) expect(okRes.value.videoId).toBe('hg_pip_99');
    expect(fetchSpy.mock.calls[0]?.[0]).toBe(HEYGEN_V2_GENERATE_URL);

    const errRes = await submitHeyGenV2MultiScenePip({
      apiKey: 'hg-key',
      input: makeSampleInput(),
      userId: 'u-hg-429',
    });
    expect(errRes.ok).toBe(false);
    if (!errRes.ok) expect(errRes.error.statusCode).toBe(429);

    const missingId = await submitHeyGenV2MultiScenePip({
      apiKey: 'hg-key',
      input: makeSampleInput(),
      userId: 'u-hg-missing',
    });
    expect(missingId.ok).toBe(false);
    if (!missingId.ok) expect(missingId.error.code).toBe('MISSING_VIDEO_ID');
  });

  it('blocks SSRF background URLs and empty avatarId in builder and submitter', async () => {
    const badInput = {
      ...makeSampleInput(),
      demoScenes: [
        { voice: { type: 'audio' as const, audioUrl: AUDIO_URL }, backgroundType: 'video' as const, backgroundUrl: 'https://169.254.169.254/latest' },
        { voice: { type: 'audio' as const, audioUrl: AUDIO_URL }, backgroundType: 'video' as const, backgroundUrl: DEMO_CLIP },
        { voice: { type: 'audio' as const, audioUrl: AUDIO_URL }, backgroundType: 'image' as const, backgroundUrl: OG_IMAGE },
      ] as const,
    };

    expect(() => buildHeyGenV2MultiScenePipPayload(badInput)).toThrow(/SSRF_BLOCKED/);
    const submitRes = await submitHeyGenV2MultiScenePip({ apiKey: 'k', input: badInput });
    expect(submitRes.ok).toBe(false);
    if (!submitRes.ok) expect(submitRes.error.code).toBe('INVALID_PIP_PAYLOAD');

    expect(() =>
      buildHeyGenV2MultiScenePipPayload({ ...makeSampleInput(), avatarId: '   ' }),
    ).toThrow(/INVALID_AVATAR_ID/);

    const blankKey = await submitHeyGenV2MultiScenePip({ apiKey: '   ', input: makeSampleInput() });
    expect(blankKey.ok).toBe(false);
    if (!blankKey.ok) expect(blankKey.error.code).toBe('INVALID_API_KEY');
  });
});
