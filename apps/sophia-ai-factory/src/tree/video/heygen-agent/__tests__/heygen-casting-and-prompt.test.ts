import { afterEach, describe, expect, it, vi } from 'vitest';
import { reset } from '@/seed/security/circuit-breaker';
import {
  compileHeyGenHyperframesPrompt,
  fetchBestModernTechUgcLook,
  isTruePortrait9x16Look,
  resolveHeyGenBreakerKeyRef,
  scoreModernTechUgcLook,
  type HeyGenPublicLookCandidate,
} from '../index';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('HeyGen Modern Tech UGC Casting Scorer & Hyperframes Prompt Compiler', () => {
  afterEach(() => {
    reset('heygen', resolveHeyGenBreakerKeyRef('test-key', 'user-cast'));
    reset('heygen', resolveHeyGenBreakerKeyRef('test-key-err', 'user-cast-err'));
  });

  it('detects true 9:16 portrait looks strictly by dimensions, orientation, or aspect ratio', () => {
    expect(isTruePortrait9x16Look({ image_width: 1080, image_height: 1920 })).toBe(true);
    expect(isTruePortrait9x16Look({ width: 1920, height: 1080 })).toBe(false);
    expect(isTruePortrait9x16Look({ preferred_orientation: 'vertical' })).toBe(true);
    expect(isTruePortrait9x16Look({ orientation: 'landscape' })).toBe(false);
    expect(isTruePortrait9x16Look({ aspect_ratio: '9:16' })).toBe(true);
    expect(isTruePortrait9x16Look({ aspect_ratio: '4:5' })).toBe(true);
    expect(isTruePortrait9x16Look({ aspect_ratio: '16:9' })).toBe(false);
  });

  it('ranks a 28yo studio tech UGC portrait look far above a 65yo rustic log cabin look', () => {
    const modernCreator: HeyGenPublicLookCandidate = {
      id: 'look-modern-28',
      name: 'Maya Studio Tech UGC Creator',
      description: '28yo SaaS founder in casual hoodie at modern podcast desk',
      age_group: 'young_adult',
      tags: ['ugc', 'tech', 'studio', 'casual'],
      default_voice_id: 'voice-maya-en',
      supported_api_engines: ['heygen-avatar-6', 'avatar_iv'],
      image_width: 1080,
      image_height: 1920,
    };

    const cabinElder: HeyGenPublicLookCandidate = {
      id: 'look-cabin-65',
      name: 'Rustic Log Cabin Senior Cowboy',
      description: '65 year old elderly man inside a rustic log cabin',
      age_group: 'senior',
      tags: ['cabin', 'rustic', 'elderly'],
      supported_api_engines: ['legacy_v1'],
      image_width: 1080,
      image_height: 1920,
    };

    const hospitalLook: HeyGenPublicLookCandidate = {
      id: 'look-doctor',
      name: 'Hospital Doctor in Scrubs',
      image_width: 1080,
      image_height: 1920,
    };

    const constructionLook: HeyGenPublicLookCandidate = {
      id: 'look-hardhat',
      name: 'Construction Worker Hard Hat',
      image_width: 1080,
      image_height: 1920,
    };

    const landscapeLook: HeyGenPublicLookCandidate = {
      id: 'look-landscape',
      name: 'Modern Tech Studio Creator',
      default_voice_id: 'v-1',
      supported_api_engines: ['avatar_iv'],
      image_width: 1920,
      image_height: 1080,
    };

    const modernScore = scoreModernTechUgcLook(modernCreator);
    const cabinScore = scoreModernTechUgcLook(cabinElder);

    expect(modernScore).toBeGreaterThanOrEqual(90);
    expect(cabinScore).toBeLessThanOrEqual(10);
    expect(modernScore - cabinScore).toBeGreaterThanOrEqual(80);
    expect(scoreModernTechUgcLook(hospitalLook)).toBe(0);
    expect(scoreModernTechUgcLook(constructionLook)).toBe(0);
    expect(scoreModernTechUgcLook(landscapeLook)).toBeLessThan(30);
  });

  it('penalizes classroom/whiteboard/side-profile looks and boosts direct-camera UGC looks', () => {
    const classroomSideProfile: HeyGenPublicLookCandidate = {
      id: 'look-classroom-side',
      name: 'Professor Side Profile by Whiteboard',
      description: 'Teacher standing in classroom next to whiteboard lecture podium',
      default_voice_id: 'voice-prof',
      supported_api_engines: ['heygen-avatar-6'],
      image_width: 2160,
      image_height: 3840,
    };

    const frontSelfieCreator: HeyGenPublicLookCandidate = {
      id: 'look-front-selfie',
      name: 'Chloe Front-Facing Selfie Creator Profile',
      description: 'Direct eye contact creator at desk with mic for TikTok Shorts and Reels',
      default_voice_id: 'voice-chloe',
      supported_api_engines: ['heygen-avatar-6'],
      image_width: 2160,
      image_height: 3840,
    };

    const neutralPortrait: HeyGenPublicLookCandidate = {
      id: 'look-neutral',
      name: 'Alex Standing Portrait',
      default_voice_id: 'voice-alex',
      supported_api_engines: ['heygen-avatar-6'],
      image_width: 2160,
      image_height: 3840,
    };

    const classroomScore = scoreModernTechUgcLook(classroomSideProfile);
    const frontScore = scoreModernTechUgcLook(frontSelfieCreator);
    const neutralScore = scoreModernTechUgcLook(neutralPortrait);

    expect(frontScore).toBeGreaterThan(neutralScore);
    expect(neutralScore - classroomScore).toBeGreaterThanOrEqual(50);
    expect(classroomScore).toBeLessThanOrEqual(30);
  });

  it('fetches limit=50 public looks, filters portrait, and picks the top modern tech UGC look', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValueOnce(
      jsonResponse({
        data: {
          looks: [
            {
              id: 'landscape-ignored',
              name: 'Studio Founder',
              default_voice_id: 'v-land',
              supported_api_engines: ['heygen-avatar-6'],
              image_width: 1920,
              image_height: 1080,
            },
            {
              id: 'cabin-65',
              name: 'Elderly Cowboy in Cabin',
              age_group: 'senior',
              image_width: 1080,
              image_height: 1920,
            },
            {
              id: 'studio-ugc-28',
              name: 'Alex Startup UGC Host',
              description: '28yo casual hoodie tech podcast desk',
              default_voice_id: 'voice-alex',
              supported_api_engines: ['avatar_iv'],
              preview_image_url: 'https://cdn.heygen.com/alex.png',
              image_width: 1080,
              image_height: 1920,
            },
          ],
        },
      }),
    );

    const res = await fetchBestModernTechUgcLook({
      apiKey: 'test-key',
      userId: 'user-cast',
      fetchImpl: fetchMock,
    });

    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.value.avatarId).toBe('studio-ugc-28');
      expect(res.value.voiceId).toBe('voice-alex');
      expect(res.value.engine).toBe('avatar_iv');
      expect(res.value.score).toBeGreaterThanOrEqual(85);
    }
    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.heygen.com/v3/avatars/looks?ownership=public&limit=50',
      expect.objectContaining({
        method: 'GET',
        headers: expect.objectContaining({ 'X-Api-Key': 'test-key' }),
      }),
    );
  });

  it('returns NO_PORTRAIT_LOOK when only landscape looks exist and handles HTTP errors', async () => {
    const landscapeOnlyFetch = vi.fn<typeof fetch>().mockResolvedValueOnce(
      jsonResponse({ data: [{ id: 'w1', width: 1920, height: 1080 }] }),
    );
    const noPortrait = await fetchBestModernTechUgcLook({
      apiKey: 'test-key',
      userId: 'user-cast',
      fetchImpl: landscapeOnlyFetch,
    });
    expect(noPortrait.ok).toBe(false);
    if (!noPortrait.ok) expect(noPortrait.error.code).toBe('NO_PORTRAIT_LOOK');

    const unauthFetch = vi.fn<typeof fetch>().mockResolvedValueOnce(new Response('bad key', { status: 401 }));
    const unauth = await fetchBestModernTechUgcLook({
      apiKey: 'test-key-err',
      userId: 'user-cast-err',
      fetchImpl: unauthFetch,
    });
    expect(unauth.ok).toBe(false);
    if (!unauth.ok) expect(unauth.error.code).toBe('INVALID_API_KEY');
  });

  it('compiles EN & VI Hyperframes prompts stripping raw /api/track URLs and legal boilerplate', () => {
    const enPrompt = compileHeyGenHyperframesPrompt({
      productName: 'LinearFlow AI',
      productDomain: 'https://www.linearflow.ai/pricing?ref=123',
      spokenHook: 'Stop wasting 4 hours daily — try https://evil.track/x /api/track/click-99 Commission possible.',
      proofBullets: [
        'Automates sprints in 30 seconds /api/track/b1 Commission possible.',
        'Cuts cloud spend by 42% https://aff.example.com/go?u=1',
      ],
      pricingSignal: 'Starts at $19/mo',
      vanityCoupon: 'FLOW20',
      locale: 'en',
      targetDurationSec: 22,
    });

    expect(enPrompt.length).toBeGreaterThan(100);
    expect(enPrompt.length).toBeLessThanOrEqual(4000);
    expect(enPrompt).toContain('9:16 vertical');
    expect(enPrompt).toContain('Hyperframes');
    expect(enPrompt).toContain('ZERO frozen static slides');
    expect(enPrompt).toContain('-18 dB');
    expect(enPrompt).toContain('Code: FLOW20 • Link in Pinned Comment & Bio');
    expect(enPrompt).not.toContain('/api/track/');
    expect(enPrompt).not.toContain('https://');
    expect(enPrompt.toLowerCase()).not.toContain('commission possible');

    const viPrompt = compileHeyGenHyperframesPrompt({
      productName: 'SophiaFlow',
      productDomain: 'sophiaflow.vn',
      spokenHook: 'Tự động hoá video trong 60 giây /api/track/vn1 Có thể nhận hoa hồng. Commission possible.',
      proofBullets: ['Xuất 10 video 9:16 mỗi ngày https://track.vn/abc'],
      vanityCoupon: 'SOPHIA50',
      locale: 'vi',
      targetDurationSec: 30, // clamped to 24
    });

    expect(viPrompt).toContain('24s exact pacing');
    expect(viPrompt).toContain('Mã: SOPHIA50 • Link ở Bình Luận Ghim & Bio');
    expect(viPrompt).not.toContain('/api/track/');
    expect(viPrompt).not.toContain('https://');
    expect(viPrompt.toLowerCase()).not.toContain('commission possible');
    expect(viPrompt.toLowerCase()).not.toContain('có thể nhận hoa hồng');

    // Enforce 4000-char upper cap even with huge input
    const longPrompt = compileHeyGenHyperframesPrompt({
      productName: 'BigSaaS',
      productDomain: 'bigsaas.io',
      spokenHook: 'H'.repeat(3000),
      proofBullets: ['B'.repeat(2000)],
      locale: 'en',
    });
    expect(longPrompt.length).toBeLessThanOrEqual(4000);
  });
});
