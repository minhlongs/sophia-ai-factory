/**
 * @vitest-environment node
 */
import { describe, it, expect, vi, afterEach } from 'vitest';
import {
  FAL_MUSE_VIDEO2_REF2V_MODEL,
  FAL_MUSE_VIDEO2_I2V_MODEL,
  MUSE_VIDEO2_BLOCKED_EDIT_MODELS,
  MUSE_VIDEO2_DEFAULT_HOOK_MAX_SEC,
  FAL_KLING_AVATAR_V2_PRO_MODEL,
  evaluateMuseVideo2SafetyAndCostGuard,
  buildDefaultMuse2ContinuityLock,
  normalizeSpokenDialogueForContinuousLipSync,
  buildMuseVideo2ActingPrompt,
  buildMuseVideo2HookPayload,
  submitSmartLocaleActingHook,
  pollMuseVideo2ActingHookJob,
  buildMuse2To1080p30SeamPlan,
} from '../index';
import { resolvePlatformAiDisclosurePlan } from '@/tree/video/c2pa-credentials/platform-ai-label-matrix';
import { reset as resetCircuitBreaker } from '@/seed/security/circuit-breaker';

describe('Meta Muse Video 2 safety/cost guards, prompt sanitizer & payload builder', () => {
  it('blocks double-billing edit endpoints (continue-video & video-to-video)', () => {
    expect(MUSE_VIDEO2_BLOCKED_EDIT_MODELS.has('meta/muse-video-2/continue-video')).toBe(true);
    expect(MUSE_VIDEO2_BLOCKED_EDIT_MODELS.has('meta/muse-video-2/video-to-video')).toBe(true);

    const continueRes = evaluateMuseVideo2SafetyAndCostGuard({
      modelId: 'meta/muse-video-2/continue-video',
      durationSec: 5,
      subjectType: 'fictional_synthetic_persona',
    });
    expect(continueRes.allowed).toBe(false);
    expect(continueRes.code).toBe('MUSE2_DOUBLE_BILL_ENDPOINT_BLOCKED');

    const v2vRes = evaluateMuseVideo2SafetyAndCostGuard({
      modelId: 'META/MUSE-VIDEO-2/VIDEO-TO-VIDEO',
      durationSec: 5,
      subjectType: 'fictional_synthetic_persona',
    });
    expect(v2vRes.allowed).toBe(false);
    expect(v2vRes.code).toBe('MUSE2_DOUBLE_BILL_ENDPOINT_BLOCKED');
  });

  it('rejects non-integer or out-of-range durations outside [4, 30]', () => {
    for (const badSec of [3, 4.5, 31, 0, -5]) {
      const res = evaluateMuseVideo2SafetyAndCostGuard({
        modelId: FAL_MUSE_VIDEO2_REF2V_MODEL,
        durationSec: badSec,
        subjectType: 'fictional_synthetic_persona',
      });
      expect(res.allowed).toBe(false);
      expect(res.code).toBe('MUSE2_INVALID_DURATION');
    }
  });

  it('enforces default 6s hook budget cap and allows extended duration only with explicit override', () => {
    expect(MUSE_VIDEO2_DEFAULT_HOOK_MAX_SEC).toBe(6);

    const blocked30s = evaluateMuseVideo2SafetyAndCostGuard({
      modelId: FAL_MUSE_VIDEO2_REF2V_MODEL,
      durationSec: 30,
      subjectType: 'fictional_synthetic_persona',
    });
    expect(blocked30s.allowed).toBe(false);
    expect(blocked30s.code).toBe('MUSE2_HOOK_BUDGET_CAP_EXCEEDED');
    expect(blocked30s.estimatedCostUsd).toBe(2.4);
    expect(blocked30s.estimatedCostCents).toBe(240);

    const allowed30s = evaluateMuseVideo2SafetyAndCostGuard({
      modelId: FAL_MUSE_VIDEO2_REF2V_MODEL,
      durationSec: 30,
      subjectType: 'fictional_synthetic_persona',
      allowExtendedDuration: true,
    });
    expect(allowed30s.allowed).toBe(true);
    expect(allowed30s.code).toBe('ALLOWED');
    expect(allowed30s.estimatedCostUsd).toBe(2.4);
    expect(allowed30s.estimatedCostCents).toBe(240);
  });

  it('enforces biometric consent for real faces while allowing fictional synthetic personas', () => {
    const blockedRealFace = evaluateMuseVideo2SafetyAndCostGuard({
      modelId: FAL_MUSE_VIDEO2_REF2V_MODEL,
      durationSec: 5,
      subjectType: 'real_founder_or_customer_face',
    });
    expect(blockedRealFace.allowed).toBe(false);
    expect(blockedRealFace.code).toBe('MUSE2_BIOMETRIC_CONSENT_REQUIRED');

    const allowedRealFace = evaluateMuseVideo2SafetyAndCostGuard({
      modelId: FAL_MUSE_VIDEO2_REF2V_MODEL,
      durationSec: 5,
      subjectType: 'real_founder_or_customer_face',
      explicitBiometricConsentConfirmed: true,
    });
    expect(allowedRealFace.allowed).toBe(true);
    expect(allowedRealFace.code).toBe('ALLOWED');

    const allowedSynthetic = evaluateMuseVideo2SafetyAndCostGuard({
      modelId: FAL_MUSE_VIDEO2_REF2V_MODEL,
      durationSec: 6,
      subjectType: 'fictional_synthetic_persona',
    });
    expect(allowedSynthetic.allowed).toBe(true);
    expect(allowedSynthetic.estimatedCostUsd).toBe(0.48);
    expect(allowedSynthetic.estimatedCostCents).toBe(48);
  });

  it('normalizes dialogue for continuous lip-sync (tags, quotes, $, %, mid-sentence stops) and emits unquoted colon default with Music: None.', () => {
    const normalizedEn = normalizeSpokenDialogueForContinuousLipSync(
      '[excited] Wait — stop paying $300/mo... Cometly tracks 40% more ad revenue. Ready to see how?',
    );
    expect(normalizedEn).toBe(
      'Wait, stop paying 300 dollars per month, Cometly tracks 40 percent more ad revenue, Ready to see how?',
    );

    const normalizedDecimals = normalizeSpokenDialogueForContinuousLipSync(
      'Version 3.5 saves $1,200.50; zero setup!',
    );
    expect(normalizedDecimals).toBe('Version 3.5 saves 1200.50 dollars, zero setup.');

    const normalizedVi = normalizeSpokenDialogueForContinuousLipSync(
      '[pause] Tiết kiệm $300/mo... tăng 40% doanh thu!',
      'vi',
    );
    expect(normalizedVi).toBe('Tiết kiệm 300 đô la mỗi tháng, tăng 40 phần trăm doanh thu.');

    expect(normalizeSpokenDialogueForContinuousLipSync('Save $300k/yr today?!')).toBe(
      'Save 300 thousand dollars per year today?',
    );
    expect(normalizeSpokenDialogueForContinuousLipSync('[pause] ...')).toBe('');

    const emptyDialoguePrompt = buildMuseVideo2ActingPrompt({
      spokenDialogue: '[pause] ...',
    });
    expect(emptyDialoguePrompt).not.toContain('says:');
    expect(emptyDialoguePrompt).toContain('Music: None.');

    const prompt = buildMuseVideo2ActingPrompt({
      spokenDialogue: 'Wait — this "one-click" workflow\nliterally cut\tmy ad prep in half!',
      voiceRefTag: '@Audio1',
    });

    expect(prompt).toContain('@Image1');
    expect(prompt).toContain('voice tone matching @Audio1');
    expect(prompt).toContain('speaks in English directly to camera');
    expect(prompt).toContain(
      'The creator says: Wait, this one-click workflow literally cut my ad prep in half.',
    );
    expect(prompt).not.toContain('"');
    expect(prompt).not.toMatch(/[\r\n\t]/);
    expect(prompt).toContain('subtle natural micro-expressions');
    expect(prompt).toContain(
      'directional soft 5400K window key light from camera left with natural background shadow falloff',
    );
    expect(prompt).toContain('handheld iPhone 16 Pro 24mm chest-up medium shot');
    expect(prompt).toContain('natural home-office room acoustics, zero studio reverb');
    expect(prompt).toMatch(/Music: None\.$/);
  });

  it('supports quoted_fallback opt-in and locks 5-stem continuity consistently across kol_hook..kol_cta', () => {
    const lock = buildDefaultMuse2ContinuityLock('Cometly Launch Pack');
    expect(lock.consistencySeedTag).toBe('muse2-continuity-cometly-launch-pack');
    expect(lock.keyLightDirection).toContain('5400K window key light from camera left');

    const quotedPrompt = buildMuseVideo2ActingPrompt({
      spokenDialogue: 'Quick check: are you tracking 40% more revenue?',
      quoteStyle: 'quoted_fallback',
      speakerPronoun: 'She',
      continuityLock: lock,
    });
    expect(quotedPrompt).toContain(
      'She says: "Quick check, are you tracking 40 percent more revenue?"',
    );
    expect(quotedPrompt).toContain('Music: None.');

    const stems = ['kol_hook', 'kol_hook_2', 'kol_hook_3', 'kol_trust', 'kol_cta'] as const;
    const stemPrompts = stems.map((stem) =>
      buildMuseVideo2ActingPrompt({
        spokenDialogue: `Stem ${stem} — ready to convert $300/mo?`,
        speakerPronoun: 'He',
        continuityLock: lock,
      }),
    );
    for (const stemPrompt of stemPrompts) {
      expect(stemPrompt).toContain(lock.keyLightDirection);
      expect(stemPrompt).toContain(lock.cameraFraming);
      expect(stemPrompt).toContain(lock.roomAcousticsCue);
      expect(stemPrompt).toContain('He says: ');
      expect(stemPrompt).not.toContain('"');
      expect(stemPrompt).toMatch(/Music: None\.$/);
    }
  });

  it('builds valid reference-to-video and image-to-video payloads', () => {
    const ref2v = buildMuseVideo2HookPayload({
      mode: 'reference-to-video',
      portraitImageUrl: 'https://cdn.example.com/kol-1.jpg',
      extraReferenceImageUrls: ['https://cdn.example.com/kol-angle-2.jpg'],
      referenceAudioUrls: ['https://cdn.example.com/voice-ref.wav'],
      prompt: '@Image1 says: "Hello world"',
      durationSec: 5,
    });
    expect(ref2v.ok).toBe(true);
    if (ref2v.ok) {
      expect(ref2v.value.modelId).toBe(FAL_MUSE_VIDEO2_REF2V_MODEL);
      expect(ref2v.value.payload).toEqual({
        prompt: '@Image1 says: "Hello world"',
        reference_image_urls: [
          'https://cdn.example.com/kol-1.jpg',
          'https://cdn.example.com/kol-angle-2.jpg',
        ],
        reference_audio_urls: ['https://cdn.example.com/voice-ref.wav'],
        duration: 5,
      });
    }

    const i2v = buildMuseVideo2HookPayload({
      mode: 'image-to-video',
      portraitImageUrl: 'https://cdn.example.com/kol-1.jpg',
      prompt: '@Image1 says: "Quick tip"',
      durationSec: 4,
    });
    expect(i2v.ok).toBe(true);
    if (i2v.ok) {
      expect(i2v.value.modelId).toBe(FAL_MUSE_VIDEO2_I2V_MODEL);
      expect(i2v.value.payload).toEqual({
        prompt: '@Image1 says: "Quick tip"',
        image_url: 'https://cdn.example.com/kol-1.jpg',
        duration: 4,
        resolution: '720p',
      });
    }

    const verticalRef2v = buildMuseVideo2HookPayload({
      mode: 'reference-to-video',
      aspectRatio: '9:16',
      portraitImageUrl: 'https://cdn.example.com/kol-1.jpg',
      prompt: '@Image1 says: "Vertical 9:16"',
      durationSec: 5,
    });
    expect(verticalRef2v.ok).toBe(true);
    if (verticalRef2v.ok) {
      expect(verticalRef2v.value.payload.aspect_ratio).toBe('9:16');
    }

    const verticalI2v = buildMuseVideo2HookPayload({
      mode: 'image-to-video',
      aspectRatio: '9:16',
      portraitImageUrl: 'https://cdn.example.com/kol-1.jpg',
      prompt: '@Image1 says: "Vertical 9:16 i2v"',
      durationSec: 4,
    });
    expect(verticalI2v.ok).toBe(true);
    if (verticalI2v.ok) {
      expect(verticalI2v.value.payload.aspect_ratio).toBe('9:16');
    }
  });

  it('rejects SSRF/private URLs and enforces max reference image (20) & audio (5) caps', () => {
    const ssrfPortrait = buildMuseVideo2HookPayload({
      portraitImageUrl: 'https://169.254.169.254/latest/meta-data',
      prompt: 'test',
      durationSec: 5,
    });
    expect(ssrfPortrait.ok).toBe(false);
    expect(!ssrfPortrait.ok && ssrfPortrait.error.code).toBe('INVALID_MEDIA_URL');

    const ssrfAudio = buildMuseVideo2HookPayload({
      portraitImageUrl: 'https://cdn.example.com/kol.jpg',
      referenceAudioUrls: ['https://127.0.0.1/internal.wav'],
      prompt: 'test',
      durationSec: 5,
    });
    expect(ssrfAudio.ok).toBe(false);
    expect(!ssrfAudio.ok && ssrfAudio.error.code).toBe('INVALID_MEDIA_URL');

    const tooManyImages = buildMuseVideo2HookPayload({
      portraitImageUrl: 'https://cdn.example.com/kol-0.jpg',
      extraReferenceImageUrls: Array.from(
        { length: 20 },
        (_, i) => `https://cdn.example.com/kol-${i + 1}.jpg`,
      ),
      prompt: 'test',
      durationSec: 5,
    });
    expect(tooManyImages.ok).toBe(false);
    expect(!tooManyImages.ok && tooManyImages.error.code).toBe('MUSE2_TOO_MANY_REFERENCE_IMAGES');

    const tooManyAudios = buildMuseVideo2HookPayload({
      portraitImageUrl: 'https://cdn.example.com/kol-0.jpg',
      referenceAudioUrls: Array.from(
        { length: 6 },
        (_, i) => `https://cdn.example.com/audio-${i + 1}.wav`,
      ),
      prompt: 'test',
      durationSec: 5,
    });
    expect(tooManyAudios.ok).toBe(false);
    expect(!tooManyAudios.ok && tooManyAudios.error.code).toBe('MUSE2_TOO_MANY_REFERENCE_AUDIOS');
  });
});

describe('Smart EN/VI locale router & retryable failover', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('routes EN hooks to Meta Muse Video 2 and polls allowlisted queue output', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        Response.json({
          request_id: 'req_muse2_en_1',
          status_url: `https://queue.fal.run/${FAL_MUSE_VIDEO2_REF2V_MODEL}/requests/req_muse2_en_1/status`,
          response_url: `https://queue.fal.run/${FAL_MUSE_VIDEO2_REF2V_MODEL}/requests/req_muse2_en_1`,
        }),
      )
      .mockResolvedValueOnce(
        Response.json({
          status: 'COMPLETED',
          response_url: `https://queue.fal.run/${FAL_MUSE_VIDEO2_REF2V_MODEL}/requests/req_muse2_en_1`,
        }),
      )
      .mockResolvedValueOnce(
        Response.json({ video: { url: 'https://v3.fal.media/files/muse2-hook.mp4' } }),
      );
    vi.stubGlobal('fetch', fetchMock);

    const res = await submitSmartLocaleActingHook({
      apiKey: 'fal-key-muse2',
      locale: 'en',
      portraitImageUrl: 'https://cdn.example.com/kol-portrait.jpg',
      spokenDialogue: 'Stop paying $300 for boring stock hooks.',
      durationSec: 5,
      userId: 'u-muse2-en-1',
    });

    expect(res.ok).toBe(true);
    expect(fetchMock.mock.calls[0]?.[0]).toBe(
      `https://queue.fal.run/${FAL_MUSE_VIDEO2_REF2V_MODEL}`,
    );
    const submittedBody = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body ?? '{}')) as Record<
      string,
      unknown
    >;
    expect(submittedBody.aspect_ratio).toBe('9:16');
    if (res.ok) {
      expect(res.value.routedEngine).toBe('meta_muse_video_2');
      expect(res.value.modelId).toBe(FAL_MUSE_VIDEO2_REF2V_MODEL);
      expect(res.value.estimatedCostUsd).toBe(0.4);
      expect(res.value.estimatedCostCents).toBe(40);
    }

    const polled = await pollMuseVideo2ActingHookJob({
      apiKey: 'fal-key-muse2',
      statusUrl: res.ok ? (res.value.statusUrl ?? '') : '',
      userId: 'u-muse2-en-1',
      pollIntervalMs: 1,
    });
    expect(polled.ok).toBe(true);
    expect(polled.ok && polled.value.videoUrl).toBe('https://v3.fal.media/files/muse2-hook.mp4');
    resetCircuitBreaker('fal-ai', 'u-muse2-en-1');
  });

  it('fails closed immediately on guard failure without calling fetch or failing over', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    const res = await submitSmartLocaleActingHook({
      apiKey: 'fal-key-guard',
      locale: 'en',
      portraitImageUrl: 'https://cdn.example.com/founder.jpg',
      spokenDialogue: 'Founder demo hook',
      subjectType: 'real_founder_or_customer_face',
      fallbackTtsAudioUrl: 'https://cdn.example.com/voice.mp3',
      durationSec: 5,
      userId: 'u-muse2-guard-fail',
    });

    expect(res.ok).toBe(false);
    expect(!res.ok && res.error.code).toBe('MUSE2_BIOMETRIC_CONSENT_REQUIRED');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('fails over automatically from Muse Video 2 to Kling AI Avatar v2 Pro on 503 and 429', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response('service unavailable', { status: 503 }))
      .mockResolvedValueOnce(
        Response.json({
          request_id: 'req_kling_failover_503',
          status_url: `https://queue.fal.run/${FAL_KLING_AVATAR_V2_PRO_MODEL}/requests/req_kling_failover_503/status`,
        }),
      )
      .mockResolvedValueOnce(new Response('rate limited', { status: 429 }))
      .mockResolvedValueOnce(
        Response.json({
          request_id: 'req_kling_failover_429',
          status_url: `https://queue.fal.run/${FAL_KLING_AVATAR_V2_PRO_MODEL}/requests/req_kling_failover_429/status`,
        }),
      );
    vi.stubGlobal('fetch', fetchMock);

    const res503 = await submitSmartLocaleActingHook({
      apiKey: 'fal-key-fo',
      locale: 'en',
      portraitImageUrl: 'https://cdn.example.com/kol.jpg',
      spokenDialogue: 'Watch this live dashboard update.',
      fallbackTtsAudioUrl: 'https://cdn.example.com/tts-en.mp3',
      durationSec: 5,
      userId: 'u-muse2-fo-503',
    });
    expect(res503.ok).toBe(true);
    if (res503.ok) {
      expect(res503.value.routedEngine).toBe('kling_avatar_v2_failover');
      expect(res503.value.modelId).toBe(FAL_KLING_AVATAR_V2_PRO_MODEL);
      expect(res503.value.failoverReason).toContain('HTTP_503');
    }

    const res429 = await submitSmartLocaleActingHook({
      apiKey: 'fal-key-fo',
      locale: 'en',
      portraitImageUrl: 'https://cdn.example.com/kol.jpg',
      spokenDialogue: 'Second hook retryable 429.',
      fallbackTtsAudioUrl: 'https://cdn.example.com/tts-en.mp3',
      durationSec: 5,
      userId: 'u-muse2-fo-429',
    });
    expect(res429.ok).toBe(true);
    if (res429.ok) {
      expect(res429.value.routedEngine).toBe('kling_avatar_v2_failover');
      expect(res429.value.modelId).toBe(FAL_KLING_AVATAR_V2_PRO_MODEL);
      expect(res429.value.failoverReason).toContain('HTTP_429');
    }

    resetCircuitBreaker('fal-ai', 'u-muse2-fo-503');
    resetCircuitBreaker('fal-ai', 'u-muse2-fo-429');
  });

  it('fails over to Kling on 404 and 422 using concise anti-subtitle klingFallbackPrompt', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response('unprocessable', { status: 422 }))
      .mockResolvedValueOnce(
        Response.json({
          request_id: 'req_kling_fo_422',
          status_url: `https://queue.fal.run/${FAL_KLING_AVATAR_V2_PRO_MODEL}/requests/req_kling_fo_422/status`,
        }),
      )
      .mockResolvedValueOnce(new Response('not found', { status: 404 }))
      .mockResolvedValueOnce(
        Response.json({
          request_id: 'req_kling_fo_404',
          status_url: `https://queue.fal.run/${FAL_KLING_AVATAR_V2_PRO_MODEL}/requests/req_kling_fo_404/status`,
        }),
      );
    vi.stubGlobal('fetch', fetchMock);

    const customKlingPrompt =
      'Tech founder speaking waist-up, subtle nods, strictly NO subtitles, NO yellow text';
    const res422 = await submitSmartLocaleActingHook({
      apiKey: 'fal-key-fo-422',
      locale: 'en',
      portraitImageUrl: 'https://cdn.example.com/kol.jpg',
      spokenDialogue: 'Quoted dialogue should not leak into Kling fallback prompt.',
      klingFallbackPrompt: customKlingPrompt,
      fallbackTtsAudioUrl: 'https://cdn.example.com/tts-en.mp3',
      durationSec: 5,
      userId: 'u-muse2-fo-422',
    });
    expect(res422.ok).toBe(true);
    if (res422.ok) {
      expect(res422.value.routedEngine).toBe('kling_avatar_v2_failover');
      expect(res422.value.prompt).toBe(customKlingPrompt);
    }
    const klingBody422 = JSON.parse(String(fetchMock.mock.calls[1]?.[1]?.body ?? '{}')) as Record<
      string,
      unknown
    >;
    expect(String(klingBody422.prompt)).toContain('NO subtitles');
    expect(String(klingBody422.prompt)).not.toContain('Quoted dialogue');

    const res404 = await submitSmartLocaleActingHook({
      apiKey: 'fal-key-fo-404',
      locale: 'en',
      portraitImageUrl: 'https://cdn.example.com/kol.jpg',
      spokenDialogue: 'Second quoted dialogue.',
      fallbackTtsAudioUrl: 'https://cdn.example.com/tts-en.mp3',
      durationSec: 5,
      userId: 'u-muse2-fo-404',
    });
    expect(res404.ok).toBe(true);
    if (res404.ok) {
      expect(res404.value.routedEngine).toBe('kling_avatar_v2_failover');
      expect(res404.value.prompt).toContain('NO subtitles');
    }

    resetCircuitBreaker('fal-ai', 'u-muse2-fo-422');
    resetCircuitBreaker('fal-ai', 'u-muse2-fo-404');
  });

  it('does not fail over on non-retryable 401 auth errors', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(new Response('unauthorized', { status: 401 }));
    vi.stubGlobal('fetch', fetchMock);

    const res = await submitSmartLocaleActingHook({
      apiKey: 'bad-key',
      locale: 'en',
      portraitImageUrl: 'https://cdn.example.com/kol.jpg',
      spokenDialogue: 'Auth failure test',
      fallbackTtsAudioUrl: 'https://cdn.example.com/tts-en.mp3',
      durationSec: 5,
      userId: 'u-muse2-401',
    });

    expect(res.ok).toBe(false);
    expect(!res.ok && res.error.statusCode).toBe(401);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    resetCircuitBreaker('fal-ai', 'u-muse2-401');
  });

  it('routes VI locale directly to Kling AI Avatar v2 Pro 1080p phoneme-lock and requires fallbackTtsAudioUrl', async () => {
    const missingAudio = await submitSmartLocaleActingHook({
      apiKey: 'fal-key-vi',
      locale: 'vi',
      portraitImageUrl: 'https://cdn.example.com/kol-vi.jpg',
      spokenDialogue: 'Chốt đơn tự động chỉ trong ba phút.',
      durationSec: 5,
      userId: 'u-muse2-vi-missing',
    });
    expect(missingAudio.ok).toBe(false);
    expect(!missingAudio.ok && missingAudio.error.code).toBe('MUSE2_FALLBACK_TTS_AUDIO_REQUIRED');

    const fetchMock = vi.fn().mockResolvedValueOnce(
      Response.json({
        request_id: 'req_vi_kling_1080p',
        status_url: `https://queue.fal.run/${FAL_KLING_AVATAR_V2_PRO_MODEL}/requests/req_vi_kling_1080p/status`,
      }),
    );
    vi.stubGlobal('fetch', fetchMock);

    const viRes = await submitSmartLocaleActingHook({
      apiKey: 'fal-key-vi',
      locale: 'vi',
      portraitImageUrl: 'https://cdn.example.com/kol-vi.jpg',
      spokenDialogue: 'Chốt đơn tự động chỉ trong ba phút.',
      fallbackTtsAudioUrl: 'https://cdn.example.com/vi-tts-6tone.mp3',
      durationSec: 5,
      userId: 'u-muse2-vi-ok',
    });

    expect(viRes.ok).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0]?.[0]).toBe(
      `https://queue.fal.run/${FAL_KLING_AVATAR_V2_PRO_MODEL}`,
    );
    if (viRes.ok) {
      expect(viRes.value.routedEngine).toBe('kling_avatar_v2_1080p_phoneme_lock');
      expect(viRes.value.locale).toBe('vi');
      expect(viRes.value.modelId).toBe(FAL_KLING_AVATAR_V2_PRO_MODEL);
    }
    resetCircuitBreaker('fal-ai', 'u-muse2-vi-ok');
  });

  it('routes EN hook with requireNative1080pFullFrame directly to Kling AI Avatar v2 Pro', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(
      Response.json({
        request_id: 'req_en_1080p_direct',
        status_url: `https://queue.fal.run/${FAL_KLING_AVATAR_V2_PRO_MODEL}/requests/req_en_1080p_direct/status`,
      }),
    );
    vi.stubGlobal('fetch', fetchMock);

    const res = await submitSmartLocaleActingHook({
      apiKey: 'fal-key-1080p',
      locale: 'en',
      requireNative1080pFullFrame: true,
      portraitImageUrl: 'https://cdn.example.com/kol-en.jpg',
      spokenDialogue: 'Full-frame 1080p launch opener.',
      fallbackTtsAudioUrl: 'https://cdn.example.com/en-tts.mp3',
      durationSec: 5,
      userId: 'u-muse2-1080p-direct',
    });

    expect(res.ok).toBe(true);
    expect(fetchMock.mock.calls[0]?.[0]).toBe(
      `https://queue.fal.run/${FAL_KLING_AVATAR_V2_PRO_MODEL}`,
    );
    if (res.ok) {
      expect(res.value.routedEngine).toBe('kling_avatar_v2_1080p_phoneme_lock');
    }
    resetCircuitBreaker('fal-ai', 'u-muse2-1080p-direct');
  });
});

describe('720p@24fps -> 1080p@30fps FFmpeg seam planner & Meta C2PA disclosure parity', () => {
  it('plans split_top_kol_bottom_ui, pip_corner_kol_over_ui (L-safe-zone), and fullframe_upscaled_hook cleanly', () => {
    const splitPlan = buildMuse2To1080p30SeamPlan({ layoutMode: 'split_top_kol_bottom_ui' });
    expect(splitPlan.kolBox).toEqual({ x: 0, y: 0, width: 1080, height: 960 });
    expect(splitPlan.pixelDensityRatio).toBeGreaterThanOrEqual(1.0);
    expect(splitPlan.requiresUpscaleGrainCompensation).toBe(false);
    expect(splitPlan.filterComplex).toContain('fps=30');
    expect(splitPlan.filterComplex).toContain('vstack=inputs=2');

    const pipPlan = buildMuse2To1080p30SeamPlan({
      layoutMode: 'pip_corner_kol_over_ui',
      targetFps: 60,
    });
    expect(pipPlan.kolBox).toEqual({ x: 64, y: 880, width: 420, height: 560 });
    expect(pipPlan.kolBox.x + pipPlan.kolBox.width).toBeLessThan(pipPlan.safeZoneBounds.rightLow);
    expect(pipPlan.kolBox.y + pipPlan.kolBox.height).toBeLessThan(
      pipPlan.safeZoneBounds.captionBottom,
    );
    expect(pipPlan.pixelDensityRatio).toBeGreaterThanOrEqual(1.0);
    expect(pipPlan.requiresUpscaleGrainCompensation).toBe(false);
    expect(pipPlan.filterComplex).toContain('fps=60');
    expect(pipPlan.filterComplex).toContain('overlay=x=64:y=880');

    const fullframePlan = buildMuse2To1080p30SeamPlan({ layoutMode: 'fullframe_upscaled_hook' });
    expect(fullframePlan.kolBox).toEqual({ x: 0, y: 0, width: 1080, height: 1920 });
    expect(fullframePlan.pixelDensityRatio).toBeLessThan(1.0);
    expect(fullframePlan.requiresUpscaleGrainCompensation).toBe(true);
    expect(fullframePlan.videoFilter).toContain('flags=lanczos');
    expect(fullframePlan.videoFilter).toContain('noise=alls=4:allf=t+u');
  });

  it('aligns platformDisclosureInput with resolvePlatformAiDisclosurePlan for Meta ai_info & C2PA', () => {
    const plan = buildMuse2To1080p30SeamPlan({ layoutMode: 'pip_corner_kol_over_ui' });
    expect(plan.platformDisclosureInput).toEqual({
      productionMode: 'hybrid_real_ui_ai_hook',
      hasSyntheticAvatar: true,
    });
    expect(plan.metaContentSealMetadata).toEqual({
      generator: 'meta/muse-video-2',
      contentSealExpected: true,
      c2paJumbfPreservationRequired: true,
      metaAiInfoFlag: true,
    });

    const disclosure = resolvePlatformAiDisclosurePlan({
      ...plan.platformDisclosureInput,
      targetPlatforms: ['meta_instagram', 'meta_facebook'],
    });
    expect(disclosure).toBeDefined();
    expect(JSON.stringify(disclosure)).toMatch(/ai_info|meta|c2pa/i);
  });
});
