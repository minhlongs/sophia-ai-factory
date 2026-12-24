/**
 * @vitest-environment node
 */
import { describe, it, expect } from 'vitest';
import {
  CN_CINEMA_MODELS,
  buildCnCinemaFalPayload,
  estimateCnCinemaCostUsd,
  resolveCnCinemaRoute,
} from '../cn-cinema-model-router';
import {
  PRE_SHOT_LIPSYNC_MODELS,
  assertSeedance25NoRealHumanFace,
  buildPreShotRealActorLipSyncPlan,
  evaluateThirdPartyDataTrainingGuard,
} from '../late2026-byok-model-guards';

describe('Wave-26A Late-2026 Cinema Model Router (Wan 3.0, Seedance 2.5, Kling 4.0)', () => {
  it('routes logo_text_preservation to Alibaba Wan 3.0 and vietnamese_native_hero to Seedance 2.5 Pro', () => {
    const logoRoute = resolveCnCinemaRoute('logo_text_preservation', true, false);
    expect(logoRoute.primaryModel).toBe(CN_CINEMA_MODELS.ALIBABA_WAN_30_I2V);
    expect(logoRoute.failoverModels[0]).toBe(CN_CINEMA_MODELS.KLING_V4_PRO_I2V);

    const vnHeroRoute = resolveCnCinemaRoute('vietnamese_native_hero', true, false);
    expect(vnHeroRoute.primaryModel).toBe(CN_CINEMA_MODELS.SEEDANCE_25_PRO_I2V);
    expect(vnHeroRoute.failoverModels).toEqual([
      CN_CINEMA_MODELS.KLING_V4_PRO_I2V,
      CN_CINEMA_MODELS.ALIBABA_WAN_30_I2V,
    ]);
  });

  it('builds validated payloads and cost estimates for Wan 3.0, Seedance 2.5 Pro, and Kling 4.0 Pro/Flash', () => {
    const wan = buildCnCinemaFalPayload(CN_CINEMA_MODELS.ALIBABA_WAN_30_I2V, {
      prompt: 'Macro rotating SaaS packaging box preserving crisp Vietnamese typography',
      imageUrl: 'https://cdn.example.com/box.png',
      durationSec: 6,
    });
    expect(wan.ok).toBe(true);
    if (wan.ok) {
      expect(wan.value).toMatchObject({
        image_url: 'https://cdn.example.com/box.png',
        resolution: '1080p',
        duration: 6,
      });
    }

    const kling4Flash = buildCnCinemaFalPayload(CN_CINEMA_MODELS.KLING_V4_FLASH_720P_I2V, {
      prompt: 'Fast 720p synthetic creator B-roll sweep',
      imageUrl: 'https://cdn.example.com/keyframe.png',
      durationSec: 5,
    });
    expect(kling4Flash.ok).toBe(true);
    if (kling4Flash.ok) {
      expect(kling4Flash.value).toMatchObject({
        start_image_url: 'https://cdn.example.com/keyframe.png',
        resolution: '720p',
        duration: '5',
      });
    }

    expect(estimateCnCinemaCostUsd(CN_CINEMA_MODELS.KLING_V4_FLASH_720P_I2V, 5)).toBe(0.3);
    expect(estimateCnCinemaCostUsd(CN_CINEMA_MODELS.ALIBABA_WAN_30_I2V, 5)).toBe(0.45);
    expect(estimateCnCinemaCostUsd(CN_CINEMA_MODELS.SEEDANCE_25_PRO_I2V, 5)).toBe(0.7);
  });
});

describe('Wave-26A Late-2026 Compliance Guards (Seedance 2.5 Face, Training ToS, Pre-Shot LipSync)', () => {
  it('blocks real human faces on Seedance 2.5 with SEEDANCE_25_REAL_FACE_PROHIBITED', () => {
    expect(() =>
      assertSeedance25NoRealHumanFace({
        modelId: CN_CINEMA_MODELS.SEEDANCE_25_PRO_I2V,
        containsRealHumanFace: true,
        prompt: 'Desk reveal',
      }),
    ).toThrow(/SEEDANCE_25_REAL_FACE_PROHIBITED/);

    expect(() =>
      assertSeedance25NoRealHumanFace({
        modelId: CN_CINEMA_MODELS.SEEDANCE_25_PRO_I2V,
        prompt: 'Close-up of a real founder portrait smiling at camera',
      }),
    ).toThrow(/SEEDANCE_25_REAL_FACE_PROHIBITED/);

    expect(() =>
      assertSeedance25NoRealHumanFace({
        modelId: CN_CINEMA_MODELS.SEEDANCE_25_PRO_I2V,
        containsRealHumanFace: false,
        prompt: 'Hands unboxing a matte skincare bottle on oak desk in daylight',
      }),
    ).not.toThrow();

    const blockedPayload = buildCnCinemaFalPayload(CN_CINEMA_MODELS.SEEDANCE_25_PRO_I2V, {
      prompt: 'Creator desk reveal',
      imageUrl: 'https://cdn.example.com/founder.png',
      containsRealHumanFace: true,
    });
    expect(blockedPayload.ok).toBe(false);
    if (!blockedPayload.ok) {
      expect(blockedPayload.error.code).toBe('SEEDANCE_25_REAL_FACE_PROHIBITED');
    }
  });

  it('blocks real founder/customer portraits on non-Enterprise Higgsfield & Sync Labs while allowing synthetic personas', () => {
    const blockedHiggsfield = evaluateThirdPartyDataTrainingGuard({
      provider: 'higgsfield_soul2',
      subjectType: 'real_founder_or_customer_face',
      enterpriseDpaConfirmed: false,
    });
    expect(blockedHiggsfield.allowed).toBe(false);
    expect(blockedHiggsfield.code).toBe('DATA_TRAINING_TOS_BLOCKED');
    expect(blockedHiggsfield.recommendedAlternatives).toEqual([
      'heygen_lipsync_precision',
      'fal_latentsync_16',
    ]);

    const blockedSyncLabs = evaluateThirdPartyDataTrainingGuard({
      provider: 'synclabs_lipsync',
      subjectType: 'real_founder_or_customer_face',
    });
    expect(blockedSyncLabs.allowed).toBe(false);
    expect(blockedSyncLabs.code).toBe('DATA_TRAINING_TOS_BLOCKED');

    const allowedSynthetic = evaluateThirdPartyDataTrainingGuard({
      provider: 'higgsfield_soul2',
      subjectType: 'fictional_synthetic_persona',
    });
    expect(allowedSynthetic.allowed).toBe(true);
    expect(allowedSynthetic.code).toBe('ALLOWED_SYNTHETIC_PERSONA');
    expect(allowedSynthetic.estimatedUnitCostUsd).toBe(0.0032);

    const allowedEnterprise = evaluateThirdPartyDataTrainingGuard({
      provider: 'synclabs_lipsync',
      subjectType: 'real_founder_or_customer_face',
      enterpriseDpaConfirmed: true,
    });
    expect(allowedEnterprise.allowed).toBe(true);
    expect(allowedEnterprise.code).toBe('ALLOWED_ENTERPRISE_DPA');
  });

  it('builds SSRF-validated Pre-Shot Real Actor LipSync plans and enforces DPA on Sync Labs', () => {
    const latentSync = buildPreShotRealActorLipSyncPlan({
      preShotVideoUrl: 'https://v3.fal.media/pre-shot-iphone.mp4',
      voiceoverAudioUrl: 'https://v3.fal.media/voice-v4.mp3',
      engine: 'fal_latentsync_16',
    });
    expect(latentSync.ok).toBe(true);
    if (latentSync.ok) {
      expect(latentSync.value.modelId).toBe(PRE_SHOT_LIPSYNC_MODELS.fal_latentsync_16);
      expect(latentSync.value.mouthOnlySync).toBe(true);
      expect(latentSync.value.preserveOriginalCameraMotion).toBe(true);
      expect(latentSync.value.payload).toMatchObject({
        video_url: 'https://v3.fal.media/pre-shot-iphone.mp4',
        audio_url: 'https://v3.fal.media/voice-v4.mp3',
      });
    }

    const blockedSync = buildPreShotRealActorLipSyncPlan({
      preShotVideoUrl: 'https://v3.fal.media/pre-shot-iphone.mp4',
      voiceoverAudioUrl: 'https://v3.fal.media/voice-v4.mp3',
      engine: 'sync_lipsync_v2_pro',
      subjectType: 'real_founder_or_customer_face',
      enterpriseDpaConfirmed: false,
    });
    expect(blockedSync.ok).toBe(false);
    if (!blockedSync.ok) {
      expect(blockedSync.error.code).toBe('DATA_TRAINING_TOS_BLOCKED');
    }

    const enterpriseSync = buildPreShotRealActorLipSyncPlan({
      preShotVideoUrl: 'https://v3.fal.media/pre-shot-iphone.mp4',
      voiceoverAudioUrl: 'https://v3.fal.media/voice-v4.mp3',
      engine: 'sync_lipsync_v2_pro',
      subjectType: 'real_founder_or_customer_face',
      enterpriseDpaConfirmed: true,
    });
    expect(enterpriseSync.ok).toBe(true);

    const ssrfBlocked = buildPreShotRealActorLipSyncPlan({
      preShotVideoUrl: 'http://169.254.169.254/latest/meta-data',
      voiceoverAudioUrl: 'https://v3.fal.media/voice-v4.mp3',
    });
    expect(ssrfBlocked.ok).toBe(false);
    if (!ssrfBlocked.ok) {
      expect(ssrfBlocked.error.code).toBe('INVALID_MEDIA_URL');
    }
  });
});
