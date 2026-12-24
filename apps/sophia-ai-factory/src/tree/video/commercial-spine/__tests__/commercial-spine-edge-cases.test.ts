/**
 * @vitest-environment node
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { reset as resetCircuitBreaker } from '@/seed/security/circuit-breaker';
import {
  buildFalMultiAudioComposeTracks,
  buildNonFaceMacroBrollPrompt,
  planCommercial5BeatTimeline,
  pollFalCommercialBgmJob,
  pollVeo31NativeDialogueClip,
  sanitizeCommercialNarrationAndCta,
  submitFalCommercialBgmJob,
  submitVeo31NativeDialogueClip,
} from '../index';

function jsonResponse(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('commercial-spine edge cases & error branches', () => {
  beforeEach(() => resetCircuitBreaker('fal-ai'));
  afterEach(() => vi.restoreAllMocks());

  it('deduplicates adjacent spoken link phrases, strips (#ad)/"#ad", and cleans vanityCoupon', () => {
    const res = sanitizeCommercialNarrationAndCta({
      rawScript: 'Click https://a.test/1 https://b.test/2 now (#ad) "#ad".',
      productName: 'Sophia',
      vanityCoupon: 'Code: SAVE20 https://evil.test/x',
      locale: 'en',
    });
    expect(res.spokenScript).not.toMatch(/#ad/i);
    expect(res.spokenScript).toContain('via the link in the pinned comment');
    expect(res.visualToastHeadline).toBe('Code: SAVE20');
  });

  it('scales 5-beat timeline proportionally and scrubs repeated face terms globally', () => {
    const prompt = buildNonFaceMacroBrollPrompt('Portrait Studio', 'portrait mode and portrait retouching');
    expect(prompt).toContain('strictly NO human face');
    const scaled = planCommercial5BeatTimeline({
      productName: 'Portrait Studio',
      actionSummary: 'portrait mode and portrait retouching',
      totalDurationSec: 30,
    });
    expect(scaled.totalDurationSec).toBe(30);
    expect(scaled.beats[0].startSec).toBe(0);
    expect(scaled.beats[4].endSec).toBe(30);
    expect(scaled.beats[0].lipSyncEngineHint).toBe('omnihuman_v15');
  });

  it('rejects invalid Veo 3.1 inputs and missing video.url on poll', async () => {
    const noKey = await submitVeo31NativeDialogueClip({ apiKey: '  ', spokenLine: 'Hi', productName: 'Sophia' });
    expect(noKey.ok).toBe(false);
    if (!noKey.ok) expect(noKey.error.code).toBe('INVALID_API_KEY');

    const emptyLine = await submitVeo31NativeDialogueClip({
      apiKey: 'fal_key',
      spokenLine: 'Commission possible. #ad',
      productName: 'Sophia',
    });
    expect(emptyLine.ok).toBe(false);
    if (!emptyLine.ok) expect(emptyLine.error.code).toBe('EMPTY_SPOKEN_DIALOGUE');

    const tooManyRefs = await submitVeo31NativeDialogueClip({
      apiKey: 'fal_key',
      spokenLine: 'Hi there',
      productName: 'Sophia',
      referenceImageUrls: [
        'https://v3.fal.media/1.png',
        'https://v3.fal.media/2.png',
        'https://v3.fal.media/3.png',
        'https://v3.fal.media/4.png',
      ],
    });
    expect(tooManyRefs.ok).toBe(false);
    if (!tooManyRefs.ok) expect(tooManyRefs.error.code).toBe('INVALID_REFERENCE_IMAGES');

    vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(jsonResponse({ status: 'COMPLETED', response_url: 'https://queue.fal.run/r/empty' }))
      .mockResolvedValueOnce(jsonResponse({}));
    const missingVideo = await pollVeo31NativeDialogueClip({
      apiKey: 'fal_key',
      statusUrl: 'https://queue.fal.run/s/empty',
    });
    expect(missingVideo.ok).toBe(false);
    if (!missingVideo.ok) expect(missingVideo.error.code).toBe('FAL_MISSING_VIDEO_URL');
  });

  it('validates BGM API key, min duration clamp, missing audio on poll, and compose timing errors', async () => {
    const noKey = await submitFalCommercialBgmJob({ apiKey: '', durationSec: 20 });
    expect(noKey.ok).toBe(false);
    if (!noKey.ok) expect(noKey.error.code).toBe('INVALID_API_KEY');

    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(jsonResponse({ request_id: 'bgm_min', audio: { url: 'https://v3.fal.media/min.mp3' } }))
      .mockResolvedValueOnce(jsonResponse({ status: 'COMPLETED', response_url: 'https://queue.fal.run/r/noaudio' }))
      .mockResolvedValueOnce(jsonResponse({}));

    const minBgm = await submitFalCommercialBgmJob({ apiKey: 'fal_key', durationSec: 5 });
    expect(minBgm.ok).toBe(true);
    expect(JSON.parse(String(fetchSpy.mock.calls[0]?.[1]?.body)).duration).toBe(15);

    const missingAudio = await pollFalCommercialBgmJob({
      apiKey: 'fal_key',
      statusUrl: 'https://queue.fal.run/s/noaudio',
    });
    expect(missingAudio.ok).toBe(false);
    if (!missingAudio.ok) expect(missingAudio.error.code).toBe('FAL_MISSING_AUDIO_URL');

    expect(() =>
      buildFalMultiAudioComposeTracks({ visualSegments: [], voiceoverUrl: 'https://v3.fal.media/v.mp3', totalDurationMs: 5000 }),
    ).toThrow(/INVALID_COMPOSE_TRACKS/);
    expect(() =>
      buildFalMultiAudioComposeTracks({
        visualSegments: [{ url: 'https://v3.fal.media/a.mp4', timestampMs: -1, durationMs: 1000 }],
        voiceoverUrl: 'https://v3.fal.media/v.mp3',
        totalDurationMs: 5000,
      }),
    ).toThrow(/INVALID_COMPOSE_TIMING/);
    expect(() =>
      buildFalMultiAudioComposeTracks({
        visualSegments: [{ url: 'https://v3.fal.media/a.mp4', timestampMs: 0, durationMs: 0 }],
        voiceoverUrl: 'https://v3.fal.media/v.mp3',
        totalDurationMs: 5000,
      }),
    ).toThrow(/INVALID_COMPOSE_TIMING/);
  });
});
