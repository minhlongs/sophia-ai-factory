import { describe, expect, it } from 'vitest';
import {
  GLOBAL_VIDEO_LOCALES,
  type GlobalVideoLocale,
} from '@/seed/i18n/global-video-languages';
import {
  compileMultiPlatformViralPack,
  computeGeoPrimeStaggerSchedule,
  evaluatePrePublishViralReadiness,
  extractTriModalNicheHashtags,
  GEO_PRIME_LOCALE_PROFILES,
} from '../index';

const STANDALONE_AD_REGEX = /(?:^|\s)#ad(?:\b|\s|$)/i;
const RAW_URL_REGEX = /(?:https?:\/\/|www\.)\S+/i;

describe('Tri-Modal SEO Metadata Compiler', () => {
  it('extracts 3–5 clean niche hashtags grounded in product, niche, and script (never bare ad/affiliate)', () => {
    const tags = extractTriModalNicheHashtags({
      productName: 'ElevenLabs',
      niche: 'AI Voice SaaS',
      scriptBody:
        'ElevenLabs turns raw creator workflow scripts into studio voiceovers. ' +
        'Every voiceover workflow saves hours for content creators using ElevenLabs. ' +
        'Check https://example.com/ref?id=123 for #ad #affiliate promo.',
      maxTags: 4,
    });

    expect(tags.length).toBeGreaterThanOrEqual(3);
    expect(tags.length).toBeLessThanOrEqual(5);
    expect(tags[0]).toBe('elevenlabs');
    expect(tags).not.toContain('ad');
    expect(tags).not.toContain('affiliate');
    expect(tags).not.toContain('https');
    for (const tag of tags) {
      expect(tag.length).toBeGreaterThanOrEqual(2);
      expect(tag.length).toBeLessThanOrEqual(28);
      expect(tag).toBe(tag.toLowerCase());
    }
  });

  it('falls back to domain-safe tags instead of bare ad/affiliate on minimal input', () => {
    const tags = extractTriModalNicheHashtags({
      productName: '#ad',
      scriptBody: '#affiliate #ad 123 !!!',
      maxTags: 10, // clamped to 5
    });

    expect(tags.length).toBeGreaterThanOrEqual(3);
    expect(tags).not.toContain('ad');
    expect(tags).not.toContain('affiliate');
    expect(tags).toEqual(['techreview', 'productdemo', 'creatorworkflow']);
  });

  it('compiles hook-first FTC-compliant metadata with zero char-0 #ad, zero social URLs, and 3 unique hooks', () => {
    const pack = compileMultiPlatformViralPack({
      productName: 'ElevenLabs',
      niche: 'AI Voice SaaS',
      scriptBody:
        'Stop spending 3 hours recording studio voiceovers manually. ' +
        'ElevenLabs clones realistic narration in 20 seconds for daily shorts. ' +
        'Export crisp 9:16 audio tracks directly into your affiliate workflow at https://elevenlabs.io/pricing.',
      hookText: '#ad Why creators switched to ElevenLabs voiceovers',
      hookVariants: [
        '#ad Cut voiceover editing time by 80% with ElevenLabs',
        'Unpopular opinion: studio mics are slower than ElevenLabs https://spam.example.com',
        '3-step ElevenLabs creator desk setup you should bookmark',
      ],
      vanityCoupon: 'SOPHIA20',
      productLink: 'https://aff.mekongmind.com/go/elevenlabs',
      videoLocale: 'en',
      baseSubId: 'cmp_42',
    });

    expect(pack.videoLocale).toBe('en');
    expect(pack.nicheHashtags.length).toBeGreaterThanOrEqual(3);

    // YouTube assertions
    expect(pack.youtube.title.startsWith('#ad')).toBe(false);
    expect(pack.youtube.title.endsWith('#Shorts')).toBe(true);
    expect(pack.youtube.title.length).toBeLessThanOrEqual(60);
    expect(pack.youtube.description.startsWith('#ad')).toBe(false);
    expect(STANDALONE_AD_REGEX.test(pack.youtube.description)).toBe(true);
    expect(pack.youtube.description).toContain('CODE: SOPHIA20');
    expect(pack.youtube.description).toContain('https://aff.mekongmind.com/go/elevenlabs');
    expect(pack.youtube.hashtags).toContain('shorts');
    expect(pack.youtube.containsSyntheticMedia).toBe(true);
    expect(pack.youtube.assignedHookIndex).toBe(0);
    expect(pack.youtube.assignedSubId).toBe('cmp_42_yt');

    // TikTok assertions
    expect(pack.tiktok.caption.startsWith('#ad')).toBe(false);
    expect(pack.tiktok.title).toBe(pack.tiktok.caption);
    expect(pack.tiktok.caption.length).toBeLessThanOrEqual(145);
    expect(STANDALONE_AD_REGEX.test(pack.tiktok.caption)).toBe(true);
    expect(RAW_URL_REGEX.test(pack.tiktok.caption)).toBe(false);
    expect(pack.tiktok.caption).toContain('Code SOPHIA20 in bio');
    expect(pack.tiktok.caption).toContain('Unpopular opinion');
    expect(pack.tiktok.isAigc).toBe(true);
    expect(pack.tiktok.brandContentToggle).toBe(true);
    expect(pack.tiktok.disableDuet).toBe(false);
    expect(pack.tiktok.disableStitch).toBe(false);
    expect(pack.tiktok.assignedHookIndex).toBe(1);
    expect(pack.tiktok.assignedSubId).toBe('cmp_42_tt');

    // Instagram assertions
    expect(pack.instagram.caption.startsWith('#ad')).toBe(false);
    expect(STANDALONE_AD_REGEX.test(pack.instagram.caption)).toBe(true);
    expect(RAW_URL_REGEX.test(pack.instagram.caption)).toBe(false);
    expect(pack.instagram.caption).toContain('3-step ElevenLabs creator desk setup');
    expect(pack.instagram.caption).toContain('Save this for your desktop setup · Code SOPHIA20 in bio #ad');
    expect(pack.instagram.caption.split('\n').filter((l) => l.startsWith('• '))).toHaveLength(3);
    expect(pack.instagram.shareToFeed).toBe(true);
    expect(pack.instagram.assignedHookIndex).toBe(2);
    expect(pack.instagram.assignedSubId).toBe('cmp_42_ig');
  });

  it('localizes Vietnamese save-bait and coupon phrasing and handles long product names & tight TikTok budgets', () => {
    const pack = compileMultiPlatformViralPack({
      productName: 'Sophia Ultra Enterprise Affiliate Video Automation Studio',
      niche: 'Video AI Affiliate',
      scriptBody: 'Một câu ngắn.',
      hookText:
        'Đây là câu hook cực kỳ dài để kiểm tra cơ chế cắt gọn thông minh trên TikTok mà vẫn giữ nguyên nhãn quảng cáo ở cuối dòng',
      vanityCoupon: 'VIET50',
      videoLocale: 'vi',
    });

    expect(pack.youtube.title.length).toBeLessThanOrEqual(95);
    expect(pack.youtube.title.endsWith('#Shorts')).toBe(true);
    expect(pack.tiktok.caption.length).toBeLessThanOrEqual(145);
    expect(STANDALONE_AD_REGEX.test(pack.tiktok.caption)).toBe(true);
    expect(pack.tiktok.caption).toContain('Mã VIET50 trong bio');
    expect(pack.instagram.caption).toContain('Lưu lại để thiết lập trên máy tính · Mã VIET50 trong bio #ad');
    expect(pack.instagram.caption.split('\n').filter((l) => l.startsWith('• '))).toHaveLength(3);
    expect(pack.youtube.assignedSubId).toBeUndefined();
  });

  it('strictly enforces TikTok <= 145 chars on unspaced long hooks and extreme coupon/tag lengths', () => {
    const unspacedPack = compileMultiPlatformViralPack({
      productName: 'ElevenLabs',
      niche: 'AI Voice SaaS',
      scriptBody: 'ElevenLabs automates studio voiceovers for creators.',
      hookText: 'A'.repeat(120),
      vanityCoupon: 'SAVE20',
      videoLocale: 'en',
    });
    expect(unspacedPack.tiktok.caption.length).toBeLessThanOrEqual(145);
    expect(STANDALONE_AD_REGEX.test(unspacedPack.tiktok.caption)).toBe(true);
    expect(unspacedPack.tiktok.caption).not.toContain('· #ad');

    const extremePack = compileMultiPlatformViralPack({
      productName: 'SuperEnterpriseAutomationPlatform',
      niche: 'InternationalDistributionOptimizationWorkflow',
      scriptBody:
        'EnterpriseWorkflowAutomation accelerates MultiChannelAffiliateDistribution for global creators.',
      hookText: 'Watch how EnterpriseWorkflowAutomation transforms daily short-form affiliate output',
      vanityCoupon: 'SUPERENTERPRISE2026PROMOCODEEXTRA',
      videoLocale: 'en',
    });
    expect(extremePack.tiktok.caption.length).toBeLessThanOrEqual(145);
    expect(STANDALONE_AD_REGEX.test(extremePack.tiktok.caption)).toBe(true);
    expect(RAW_URL_REGEX.test(extremePack.tiktok.caption)).toBe(false);
  });

  it('prevents #Shorts #ad char-0 leak on YouTube titles and guards NaN maxTags', () => {
    const pack = compileMultiPlatformViralPack({
      productName: 'ElevenLabs',
      niche: 'AI Voice',
      scriptBody: 'ElevenLabs generates crisp voiceovers.',
      hookText: '#Shorts #ad Best AI voiceover tool',
      videoLocale: 'en',
    });
    expect(pack.youtube.title.startsWith('#ad')).toBe(false);
    expect(pack.youtube.title.endsWith('#Shorts')).toBe(true);

    const tags = extractTriModalNicheHashtags({
      productName: 'ElevenLabs',
      scriptBody: 'ElevenLabs voiceover creator workflow',
      maxTags: Number.NaN,
    });
    expect(tags.length).toBe(4);
  });

  it('compiles clean packs across vi, en, ja, de, pt locales without char-0 #ad or social URLs', () => {
    const samples: ReadonlyArray<{
      locale: GlobalVideoLocale;
      product: string;
      niche: string;
      script: string;
      hook: string;
    }> = [
      {
        locale: 'vi',
        product: 'HeyGen',
        niche: 'Video AI',
        script: 'HeyGen giúp tạo video AI tự động chỉ trong 2 phút. Giọng đọc tự nhiên và phụ đề chuẩn.',
        hook: 'Cách tạo video AI với HeyGen trong 2 phút',
      },
      {
        locale: 'en',
        product: 'Descript',
        niche: 'Podcast Editing',
        script: 'Descript edits podcast video like a document. Remove filler words in one click.',
        hook: 'Edit podcast clips 5x faster in Descript',
      },
      {
        locale: 'ja',
        product: 'NotionAI',
        niche: '生産性ツール',
        script: 'NotionAIで毎日の議事録とタスク整理を自動化できます。チーム共有も一瞬です。',
        hook: 'NotionAIで議事録を10秒で要約する方法',
      },
      {
        locale: 'de',
        product: 'DeepLPro',
        niche: 'Übersetzung SaaS',
        script: 'DeepLPro übersetzt Fachdokumente präzise in Sekunden. Perfekt für internationale Teams.',
        hook: 'Warum Teams DeepLPro für Fachdokumente nutzen',
      },
      {
        locale: 'pt',
        product: 'CanvaPro',
        niche: 'Design Criador',
        script: 'CanvaPro acelera criação de reels e miniaturas profissionais. Ideal para afiliados digitais.',
        hook: 'Crie reels profissionais no CanvaPro em 3 passos',
      },
    ];

    for (const sample of samples) {
      const pack = compileMultiPlatformViralPack({
        productName: sample.product,
        niche: sample.niche,
        scriptBody: sample.script,
        hookText: sample.hook,
        videoLocale: sample.locale,
      });

      expect(pack.videoLocale).toBe(sample.locale);
      expect(pack.youtube.title.startsWith('#ad')).toBe(false);
      expect(pack.tiktok.caption.startsWith('#ad')).toBe(false);
      expect(pack.instagram.caption.startsWith('#ad')).toBe(false);
      expect(RAW_URL_REGEX.test(pack.tiktok.caption)).toBe(false);
      expect(RAW_URL_REGEX.test(pack.instagram.caption)).toBe(false);
      expect(STANDALONE_AD_REGEX.test(pack.youtube.description)).toBe(true);
      expect(STANDALONE_AD_REGEX.test(pack.tiktok.caption)).toBe(true);
      expect(STANDALONE_AD_REGEX.test(pack.instagram.caption)).toBe(true);
    }
  });
});

describe('5-Gate Pre-Publish Viral Readiness Gate', () => {
  const targetTs = 1_760_000_000;

  const baseCleanInput = {
    platform: 'tiktok' as const,
    width: 1080,
    height: 1920,
    durationSec: 21.5,
    tailSilenceSec: 0.12,
    spokenTranscript:
      'ElevenLabs voiceover automation saves hours for SaaS creators building daily shorts.',
    title: 'Cut voiceover time with ElevenLabs automation',
    caption: 'Cut voiceover time with ElevenLabs · Code SOPHIA20 in bio #elevenlabs #voiceover #saas #ad',
    hashtags: ['elevenlabs', 'voiceover', 'saas'],
    isAigc: true,
    brandContentToggle: true,
    recentChannelPublishTimestampsSec: [targetTs - 6 * 3600, targetTs - 14 * 3600],
    targetPublishAtSec: targetTs,
  };

  it('passes a clean 21.5s 1080x1920 Split-Screen pack with >= 90/100 score and zero blockers', () => {
    const result = evaluatePrePublishViralReadiness(baseCleanInput);
    expect(result.score).toBe(100);
    expect(result.passed).toBe(true);
    expect(result.hardBlockers).toEqual([]);
    expect(result.fixesEn).toEqual([]);
    expect(result.fixesVi).toEqual([]);
    expect(result.dimensions).toEqual({
      aspectAndDuration: 25,
      triModalSeoAlignment: 20,
      hookFirstAndDisclosure: 20,
      platformCleanliness: 20,
      channelCadenceHealth: 15,
    });
  });

  it('awards 20/25 aspectAndDuration for 15..34s outside 18..28s sweet spot and still passes', () => {
    const result = evaluatePrePublishViralReadiness({
      ...baseCleanInput,
      durationSec: 32,
    });
    expect(result.dimensions.aspectAndDuration).toBe(20);
    expect(result.score).toBe(95);
    expect(result.passed).toBe(true);
  });

  it('blocks > 0.3s silent tail with -15 penalty and bilingual remediation', () => {
    const result = evaluatePrePublishViralReadiness({
      ...baseCleanInput,
      tailSilenceSec: 0.65,
    });
    expect(result.passed).toBe(false);
    expect(result.dimensions.aspectAndDuration).toBe(10);
    expect(result.hardBlockers).toContain('SILENT_TAIL_EXCEEDED');
    expect(result.fixesVi.length).toBeGreaterThan(0);
    expect(result.fixesEn.length).toBeGreaterThan(0);
  });

  it('blocks ["ad","affiliate"]-only tags and flags low tri-modal SEO alignment', () => {
    const result = evaluatePrePublishViralReadiness({
      ...baseCleanInput,
      title: 'Check this out now',
      hashtags: ['ad', 'affiliate'],
    });
    expect(result.passed).toBe(false);
    expect(result.hardBlockers).toContain('MISSING_NICHE_HASHTAGS');
    expect(result.dimensions.triModalSeoAlignment).toBe(0);
  });

  it('blocks raw https URLs in TikTok and Instagram captions, but allows them on YouTube', () => {
    const igResult = evaluatePrePublishViralReadiness({
      ...baseCleanInput,
      platform: 'instagram',
      caption: 'Try ElevenLabs here https://aff.example.com/go #elevenlabs #voiceover #ad',
    });
    expect(igResult.passed).toBe(false);
    expect(igResult.hardBlockers).toContain('RAW_URL_IN_SOCIAL_CAPTION');

    const ytResult = evaluatePrePublishViralReadiness({
      ...baseCleanInput,
      platform: 'youtube',
      containsSyntheticMedia: true,
      isAigc: false,
      brandContentToggle: false,
      caption: 'Cut voiceover time #ad\n\nhttps://aff.example.com/go',
    });
    expect(ytResult.passed).toBe(true);
    expect(ytResult.hardBlockers).not.toContain('RAW_URL_IN_SOCIAL_CAPTION');
  });

  it('blocks char-0 #ad, missing synthetic disclosure, and cross-platform watermarks', () => {
    const result = evaluatePrePublishViralReadiness({
      ...baseCleanInput,
      title: '#ad ElevenLabs demo',
      caption: 'Edited via CapCut tiktok.com/@demo',
      isAigc: false,
      containsSyntheticMedia: false,
      brandContentToggle: false,
    });
    expect(result.passed).toBe(false);
    expect(result.hardBlockers).toContain('AD_AT_CHAR_ZERO');
    expect(result.hardBlockers).toContain('MISSING_DISCLOSURE');
    expect(result.hardBlockers).toContain('CROSS_PLATFORM_WATERMARK');
  });

  it('blocks < 4h spam bursts and > 3 posts in trailing 24h', () => {
    const burst = evaluatePrePublishViralReadiness({
      ...baseCleanInput,
      recentChannelPublishTimestampsSec: [targetTs - 2 * 3600],
    });
    expect(burst.passed).toBe(false);
    expect(burst.hardBlockers).toContain('CADENCE_COOLDOWN_VIOLATION');
    expect(burst.dimensions.channelCadenceHealth).toBe(5);

    const dailyFlood = evaluatePrePublishViralReadiness({
      ...baseCleanInput,
      recentChannelPublishTimestampsSec: [
        targetTs - 1 * 3600,
        targetTs - 6 * 3600,
        targetTs - 12 * 3600,
        targetTs - 18 * 3600,
      ],
    });
    expect(dailyFlood.passed).toBe(false);
    expect(dailyFlood.hardBlockers).toContain('CADENCE_COOLDOWN_VIOLATION');
    expect(dailyFlood.hardBlockers).toContain('DAILY_POST_CAP_EXCEEDED');
    expect(dailyFlood.dimensions.channelCadenceHealth).toBe(0);

    // 3 prior posts spaced >= 4h apart means this candidate would be the 4th post in 24h
    const fourthPostIn24h = evaluatePrePublishViralReadiness({
      ...baseCleanInput,
      recentChannelPublishTimestampsSec: [
        targetTs - 5 * 3600,
        targetTs - 11 * 3600,
        targetTs - 17 * 3600,
      ],
    });
    expect(fourthPostIn24h.passed).toBe(false);
    expect(fourthPostIn24h.hardBlockers).toContain('DAILY_POST_CAP_EXCEEDED');
    expect(fourthPostIn24h.hardBlockers).not.toContain('CADENCE_COOLDOWN_VIOLATION');
    expect(fourthPostIn24h.dimensions.channelCadenceHealth).toBe(5);
  });

  it('fails closed on NaN metrics, explicit watermarkMarkers, and simultaneous aspect/duration errors', () => {
    const nanInput = evaluatePrePublishViralReadiness({
      ...baseCleanInput,
      tailSilenceSec: Number.NaN,
      targetPublishAtSec: Number.NaN,
      watermarkMarkers: ['tiktok_logo'],
    });
    expect(nanInput.passed).toBe(false);
    expect(nanInput.hardBlockers).toContain('SILENT_TAIL_EXCEEDED');
    expect(nanInput.hardBlockers).toContain('INVALID_TARGET_PUBLISH_TIMESTAMP');
    expect(nanInput.hardBlockers).toContain('CROSS_PLATFORM_WATERMARK');

    const bothInvalid = evaluatePrePublishViralReadiness({
      ...baseCleanInput,
      width: 1920,
      height: 1080,
      durationSec: 65,
    });
    expect(bothInvalid.passed).toBe(false);
    expect(bothInvalid.hardBlockers).toContain('INVALID_ASPECT_RATIO');
    expect(bothInvalid.hardBlockers).toContain('INVALID_DURATION_WINDOW');
  });

  it('blocks landscape aspect ratio and out-of-range video duration', () => {
    const landscape = evaluatePrePublishViralReadiness({
      ...baseCleanInput,
      width: 1920,
      height: 1080,
    });
    expect(landscape.passed).toBe(false);
    expect(landscape.hardBlockers).toContain('INVALID_ASPECT_RATIO');

    const tooLong = evaluatePrePublishViralReadiness({
      ...baseCleanInput,
      durationSec: 65,
    });
    expect(tooLong.passed).toBe(false);
    expect(tooLong.hardBlockers).toContain('INVALID_DURATION_WINDOW');
  });

  it('integrates seamlessly with compileMultiPlatformViralPack across all 3 platforms (>= 90/100)', () => {
    const script =
      'ElevenLabs voiceover workflow turns short scripts into studio narration. ' +
      'Creators automate voiceover production for daily affiliate shorts.';
    const pack = compileMultiPlatformViralPack({
      productName: 'ElevenLabs',
      niche: 'Voiceover Workflow',
      scriptBody: script,
      hookText: 'Automate studio voiceover workflow with ElevenLabs',
      vanityCoupon: 'CREATOR15',
      productLink: 'https://aff.mekongmind.com/go/elevenlabs',
      videoLocale: 'en',
    });

    const ytScore = evaluatePrePublishViralReadiness({
      platform: 'youtube',
      width: 1080,
      height: 1920,
      durationSec: 21.5,
      tailSilenceSec: 0.1,
      spokenTranscript: script,
      title: pack.youtube.title,
      caption: pack.youtube.description,
      hashtags: pack.youtube.hashtags,
      containsSyntheticMedia: pack.youtube.containsSyntheticMedia,
      recentChannelPublishTimestampsSec: [],
      targetPublishAtSec: targetTs,
    });

    const ttScore = evaluatePrePublishViralReadiness({
      platform: 'tiktok',
      width: 1080,
      height: 1920,
      durationSec: 21.5,
      tailSilenceSec: 0.1,
      spokenTranscript: script,
      title: pack.tiktok.title,
      caption: pack.tiktok.caption,
      hashtags: pack.tiktok.hashtags,
      isAigc: pack.tiktok.isAigc,
      brandContentToggle: pack.tiktok.brandContentToggle,
      recentChannelPublishTimestampsSec: [],
      targetPublishAtSec: targetTs,
    });

    const igScore = evaluatePrePublishViralReadiness({
      platform: 'instagram',
      width: 1080,
      height: 1920,
      durationSec: 21.5,
      tailSilenceSec: 0.1,
      spokenTranscript: script,
      title: pack.instagram.caption.split('\n')[0] ?? '',
      caption: pack.instagram.caption,
      hashtags: pack.instagram.hashtags,
      isAigc: true,
      recentChannelPublishTimestampsSec: [],
      targetPublishAtSec: targetTs,
    });

    expect(ytScore.passed).toBe(true);
    expect(ytScore.score).toBeGreaterThanOrEqual(90);
    expect(ttScore.passed).toBe(true);
    expect(ttScore.score).toBeGreaterThanOrEqual(90);
    expect(igScore.passed).toBe(true);
    expect(igScore.score).toBeGreaterThanOrEqual(90);
  });
});

describe('12-Locale Geo-Prime Stagger Scheduler', () => {
  // 2026-12-23T06:00:00Z
  const nowUnixSec = Math.floor(Date.parse('2026-12-23T06:00:00Z') / 1000);

  it('maps all 12 GlobalVideoLocale codes with ~32m stagger and deterministic -6..+6m jitter', () => {
    expect(Object.keys(GEO_PRIME_LOCALE_PROFILES).sort()).toEqual(
      [...GLOBAL_VIDEO_LOCALES].sort(),
    );

    for (const locale of GLOBAL_VIDEO_LOCALES) {
      const schedule = computeGeoPrimeStaggerSchedule({
        videoLocale: locale,
        nowUnixSec,
        seedKey: `campaign-11a-${locale}`,
      });

      expect(schedule.videoLocale).toBe(locale);
      expect(schedule.baseUnixSec).toBeGreaterThanOrEqual(nowUnixSec + 300);
      expect(schedule.youtubeUnixSec).toBeGreaterThanOrEqual(nowUnixSec + 300);

      // Jitter strictly within -6..+6 minutes (-360..+360s)
      expect(Math.abs(schedule.jitterSeconds.youtube)).toBeLessThanOrEqual(360);
      expect(Math.abs(schedule.jitterSeconds.tiktok)).toBeLessThanOrEqual(360);
      expect(Math.abs(schedule.jitterSeconds.instagram)).toBeLessThanOrEqual(360);

      // Stagger: +0m YT, +32m TikTok, +64m IG (± jitter => 20m..44m gap, never simultaneous)
      const ytToTtGap = schedule.tiktokUnixSec - schedule.youtubeUnixSec;
      const ttToIgGap = schedule.instagramUnixSec - schedule.tiktokUnixSec;
      expect(ytToTtGap).toBeGreaterThanOrEqual(20 * 60);
      expect(ytToTtGap).toBeLessThanOrEqual(44 * 60);
      expect(ttToIgGap).toBeGreaterThanOrEqual(20 * 60);
      expect(ttToIgGap).toBeLessThanOrEqual(44 * 60);

      // Valid ISO strings and human-readable label
      expect(schedule.youtubeIso).toBe(new Date(schedule.youtubeUnixSec * 1000).toISOString());
      expect(schedule.tiktokIso).toBe(new Date(schedule.tiktokUnixSec * 1000).toISOString());
      expect(schedule.instagramIso).toBe(new Date(schedule.instagramUnixSec * 1000).toISOString());
      expect(schedule.localWindowLabel).toMatch(/^(08:00|19:30) .+ \(UTC[+-]\d+(?::\d{2})?\)$/);
    }
  });

  it('formats half-hour UTC+5:30 offset for Hindi (Asia/Kolkata) and negative UTC-5 for English (America/New_York)', () => {
    const hiSchedule = computeGeoPrimeStaggerSchedule({
      videoLocale: 'hi',
      nowUnixSec,
      seedKey: 'seed-hi',
    });
    expect(hiSchedule.localWindowLabel).toContain('Asia/Kolkata (UTC+5:30)');

    const enSchedule = computeGeoPrimeStaggerSchedule({
      videoLocale: 'en',
      nowUnixSec,
      seedKey: 'seed-en',
    });
    expect(enSchedule.localWindowLabel).toContain('America/New_York (UTC-5)');
  });

  it('enforces >= 4h channel cooldown even when a local prime window falls inside the cooldown', () => {
    // Vietnam (UTC+7): 2026-12-23T11:30:00Z is 18:30 local (1h before 19:30 evening peak).
    // If lastChannelPostUnixSec was at 18:00 local, 19:30 is only 1.5h later -> MUST skip to next morning 08:00!
    const nowViEvening = Math.floor(Date.parse('2026-12-23T11:30:00Z') / 1000);
    const lastPostVi = Math.floor(Date.parse('2026-12-23T11:00:00Z') / 1000);

    const schedule = computeGeoPrimeStaggerSchedule({
      videoLocale: 'vi',
      nowUnixSec: nowViEvening,
      seedKey: 'cooldown-test',
      lastChannelPostUnixSec: lastPostVi,
    });

    expect(schedule.windowType).toBe('morning');
    expect(schedule.youtubeUnixSec - lastPostVi).toBeGreaterThanOrEqual(4 * 3600);
    expect(schedule.localWindowLabel).toBe('08:00 Asia/Ho_Chi_Minh (UTC+7)');
  });

  it('is 100% deterministic for the same seedKey and rejects non-finite nowUnixSec', () => {
    const a = computeGeoPrimeStaggerSchedule({
      videoLocale: 'ja',
      nowUnixSec,
      seedKey: 'deterministic-seed-99',
    });
    const b = computeGeoPrimeStaggerSchedule({
      videoLocale: 'ja',
      nowUnixSec,
      seedKey: 'deterministic-seed-99',
    });
    expect(a).toEqual(b);

    expect(() =>
      computeGeoPrimeStaggerSchedule({
        videoLocale: 'en',
        nowUnixSec: Number.NaN,
        seedKey: 'nan-check',
      }),
    ).toThrow(RangeError);
  });
});
