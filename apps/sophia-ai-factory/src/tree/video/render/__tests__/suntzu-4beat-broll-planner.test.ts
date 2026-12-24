import { describe, it, expect } from 'vitest';
import { extractRtkHookOnlyARollScript } from '../hybrid-aroll-extractor';
import {
  extractShortCaptionHook,
  isLikelyLogoOnlyUrl,
  planSunTzu4BeatBroll,
} from '../suntzu-4beat-broll-planner';

describe('planSunTzu4BeatBroll', () => {
  it('structures 4 viral Sun Tzu beats with Proof/ROI card and CTA/Coupon card when no visual showcase is present', () => {
    const plan = planSunTzu4BeatBroll({
      runId: 'run_test_1',
      scriptBody:
        'Stop wasting 10 hours a week on manual CRM updates. Teams lose deals every day to scattered spreadsheets. Linear automates triage and saves 12 hours weekly. Grab 20% off with code SOPHIA20 via the link in bio.',
      productName: 'Linear App',
      niche: 'saas_global',
      vanityCoupon: 'SOPHIA20',
      trackedUrl: 'https://aff.mekongmind.com/api/track/trk_123',
      proofCard: {
        title: 'Linear App',
        pricingTier: 'From $8/user/mo',
        proofBullets: ['2x faster issue triage', '12 hrs/week saved per team'],
      },
      disclosureText: '#ad — Affiliate Partner',
      locale: 'en',
      brollMode: 'standard_4beat',
    });

    expect(plan.brollMode).toBe('standard_4beat');
    expect(plan.beats).toHaveLength(4);
    expect(plan.beats.map((b) => b.role)).toEqual([
      'pain_agitation',
      'proof_roi_card',
      'workflow_solution',
      'cta_coupon_card',
    ]);
    expect(plan.beats[0].kind).toBe('ai_visual');
    expect(plan.beats[0].animateInMotionPro).toBe(true);
    expect(plan.beats[1].kind).toBe('data_card');
    expect(plan.beats[1].cardFields?.type).toBe('proof');
    expect(plan.beats[1].cardFields?.metric1).toBe('2x faster issue triage');
    expect(plan.beats[2].kind).toBe('ai_visual');
    expect(plan.beats[2].animateInMotionPro).toBe(true);
    expect(plan.beats[3].kind).toBe('data_card');
    expect(plan.beats[3].cardFields?.type).toBe('cta');
    expect(plan.beats[3].cardFields?.coupon).toBe('SOPHIA20');
    expect(plan.beats[3].cardFields?.link).toBe('Link pinned in first comment & bio');
    expect(plan.beats[3].cardFields?.link).not.toContain('/api/track/');
    expect(plan.captionLines.join(' ')).not.toContain('/api/track/');
    expect(plan.captionLines).toHaveLength(4);
  });

  it('always closes motion_pro_i2v on a data_card Vanity Coupon + Pinned-Comment CTA Card while keeping Beats 1-4 animated', () => {
    const plan = planSunTzu4BeatBroll({
      runId: 'run_test_2',
      scriptBody: 'Single line pitch without punctuation',
      brollMode: 'motion_pro_i2v',
    });
    expect(plan.brollMode).toBe('motion_pro_i2v');
    expect(plan.beats).toHaveLength(5);
    expect(plan.beats.filter((b) => b.kind === 'data_card')).toHaveLength(1);
    expect(plan.beats.filter((b) => b.animateInMotionPro)).toHaveLength(4);
    expect(plan.beats[4].role).toBe('cta_coupon_card');
    expect(plan.beats[4].kind).toBe('data_card');
    expect(plan.beats[4].animateInMotionPro).toBe(false);
    expect(plan.beats[4].cardFields?.type).toBe('cta');
    for (const beat of plan.beats) {
      expect(beat.prompt).toContain('strictly NO human face');
      expect(beat.prompt).toContain('NO portrait');
    }
  });

  it('wires ui_showcase metadata and closing data_card CTA in motion_pro_i2v with ogImage + creatorAvatarUrl', () => {
    const plan = planSunTzu4BeatBroll({
      runId: 'run_test_3',
      scriptBody:
        'I tested a dozen AI voice tools this month and deleted almost all of them. Manual voiceovers burned hours every week. ElevenLabs generates studio audio in seconds. Pinned code SOPHIA30 in bio.',
      productName: 'ElevenLabs AI',
      productUrl: 'https://elevenlabs.io',
      vanityCoupon: 'SOPHIA30',
      trackedUrl: 'https://aff.mekongmind.com/api/track/trk_el',
      creatorAvatarUrl: 'https://v3b.fal.media/files/creator-portrait.png',
      proofCard: {
        title: 'ElevenLabs AI',
        pricingTier: 'Free tier + $5/mo',
        proofBullets: ['Studio-grade AI voice synthesis', 'Instant multilingual dubbing'],
        ogImageUrl: 'https://elevenlabs.io/cover.png',
      },
      brollMode: 'motion_pro_i2v',
    });

    expect(plan.beats).toHaveLength(5);
    expect(plan.beats.slice(0, 4).every((b) => b.kind !== 'data_card')).toBe(true);
    expect(plan.beats[1].kind).toBe('ai_visual');
    expect(plan.beats[1].animateInMotionPro).toBe(true);
    expect(plan.beats[1].cardFields?.type).toBe('ui_showcase');
    expect(plan.beats[1].cardFields?.ogImage).toBe('https://elevenlabs.io/cover.png');
    expect(plan.beats[1].cardFields?.domain).toBe('elevenlabs.io');
    expect(plan.beats[1].cardFields?.avatar).toBe('https://v3b.fal.media/files/creator-portrait.png');
    expect(plan.beats[3].role).toBe('proof_roi_card');
    expect(plan.beats[3].kind).toBe('ai_visual');
    expect(plan.beats[4].role).toBe('cta_coupon_card');
    expect(plan.beats[4].kind).toBe('data_card');
    expect(plan.beats[4].animateInMotionPro).toBe(false);
    expect(plan.beats[4].cardFields?.coupon).toBe('SOPHIA30');
    expect(plan.beats[4].targetDurationSec).toBeLessThanOrEqual(3.5);
    expect(plan.beats[4].cardFields?.link).not.toContain('/api/track/');
    expect(plan.beats[0].prompt).toContain('strictly NO human face');
    expect(plan.beats[2].prompt).toContain('NO garbled screen text');
    expect(extractShortCaptionHook('Switch workflows fast and clean with no hassle', 4)).not.toContain('…');
  });

  it('uses harvested proofCard.demoVideoUrls[0] for Beat 2 and closes on data_card CTA in motion_pro_i2v', () => {
    const withVideo = planSunTzu4BeatBroll({
      runId: 'run_demo_vid',
      scriptBody: 'Hook. Pain. Solution. CTA.',
      productName: 'Linear',
      productUrl: 'https://linear.app',
      proofCard: {
        title: 'Linear',
        proofBullets: ['Fast issue triage'],
        demoVideoUrls: ['https://cdn.linear.app/hero-demo.mp4'],
      },
      brollMode: 'motion_pro_i2v',
    });

    expect(withVideo.beats[1].kind).toBe('demo_video');
    expect(withVideo.beats[1].directVideoUrl).toBe('https://cdn.linear.app/hero-demo.mp4');
    expect(withVideo.beats.filter((b) => b.kind === 'data_card')).toHaveLength(1);
    expect(withVideo.beats[4].kind).toBe('data_card');

    const withFeatureImg = planSunTzu4BeatBroll({
      runId: 'run_feat_img',
      scriptBody: 'Hook. Pain. Solution. CTA.',
      productName: 'Linear',
      productUrl: 'https://linear.app',
      proofCard: {
        title: 'Linear',
        proofBullets: ['Fast issue triage'],
        featureImageUrls: ['https://linear.app/ui/board.png'],
      },
      brollMode: 'motion_pro_i2v',
    });

    expect(withFeatureImg.beats[1].kind).toBe('ai_visual');
    expect(withFeatureImg.beats[1].animateInMotionPro).toBe(true);
    expect(withFeatureImg.beats[1].cardFields?.type).toBe('ui_showcase');
    expect(withFeatureImg.beats[1].cardFields?.ogImage).toBe('https://linear.app/ui/board.png');
    expect(withFeatureImg.beats.filter((b) => b.kind === 'data_card')).toHaveLength(1);
    expect(withFeatureImg.beats[4].kind).toBe('data_card');
  });

  it('splits standard_4beat ui_showcase into zoom=1 -> zoom=2 progressive cuts, filters raw EN bullets and never pastes spoken script fragments', () => {
    const plan = planSunTzu4BeatBroll({
      runId: 'run_vi_clean',
      scriptBody:
        'Bạn mất hàng giờ lồng tiếng mỗi tuần? Nhìn cách nó xử lý nhiều giọng khác nhau cực mượt. ElevenLabs tạo giọng đọc tự nhiên trong vài giây. Nhập mã VOICE22 ở link ghim bình luận đầu.',
      productName: 'ElevenLabs',
      productUrl: 'https://elevenlabs.io',
      vanityCoupon: 'VOICE22',
      trackedUrl: 'https://aff.mekongmind.com/api/track/trk_vi',
      proofCard: {
        title: 'ElevenLabs',
        pricingTier: '$1',
        proofBullets: [
          'Trusted by leading developers and enterprises',
          'Realistic speech synthesis at global scale',
        ],
        ogImageUrl: 'https://elevenlabs.io/logo-og.png',
        liveScreenshotUrl: 'https://elevenlabs.io/screenshots/live-studio-ui.png',
      },
      locale: 'vi',
      brollMode: 'standard_4beat',
    });

    expect(plan.beats).toHaveLength(5);
    expect(plan.beats[0].prompt).toContain('strictly NO human face');
    expect(plan.beats[1].kind).toBe('data_card');
    expect(plan.beats[1].cardFields?.type).toBe('ui_showcase');
    expect(plan.beats[1].cardFields?.zoom).toBe('1');
    expect(plan.beats[1].cardFields?.ogImage).toBe(
      'https://elevenlabs.io/screenshots/live-studio-ui.png',
    );
    expect(plan.beats[2].kind).toBe('data_card');
    expect(plan.beats[2].cardFields?.type).toBe('ui_showcase');
    expect(plan.beats[2].cardFields?.zoom).toBe('2');
    expect(plan.beats[3].prompt).toContain('strictly NO human face');
    expect(plan.beats[4].role).toBe('cta_coupon_card');
    expect(plan.beats[4].kind).toBe('data_card');

    // Never leaks raw EN marketing bullets or truncated spoken voiceover fragments onto cards
    expect(plan.beats[1].cardFields?.feature1).toBe('Quy trình ElevenLabs tự động tinh gọn');
    expect(plan.beats[1].cardFields?.feature1).not.toContain('Trusted by leading');
    expect(plan.beats[1].cardFields?.feature1).not.toContain('Nhìn cách nó xử lý');
    expect(plan.beats[1].cardFields?.feature2).toBe('Nhập mã VOICE22 tại bình luận đầu');
    expect(plan.beats[1].cardFields?.price).toBe('Ưu đãi mã VOICE22');
    expect(plan.beats.every((b) => typeof b.spokenTextWeight === 'number' && b.spokenTextWeight >= 2)).toBe(true);

    // Valid sub-$2 decimal price ($1.99/mo) is preserved, and EN fallback uses clean structured labels
    const decimalPlan = planSunTzu4BeatBroll({
      runId: 'run_decimal_price',
      scriptBody: 'Hook. Random spoken sentence here. Another spoken sentence. CTA.',
      productName: 'StarterTool',
      proofCard: { title: 'StarterTool', pricingTier: '$1.99/mo', proofBullets: [] },
      locale: 'en',
      brollMode: 'standard_4beat',
    });
    expect(decimalPlan.beats).toHaveLength(4);
    expect(decimalPlan.beats[1].cardFields?.metric1).toBe('Verified StarterTool workflow');
    expect(decimalPlan.beats[1].cardFields?.metric2).toBe('Instant creator automation');
    expect(decimalPlan.beats[1].cardFields?.metric3).toBe('$1.99/mo');
  });

  it('filters logo-only ogImageUrl and still activates 60/40 ui_showcase when creatorAvatarUrl is provided', () => {
    expect(isLikelyLogoOnlyUrl('https://elevenlabs.io/logo-og.png')).toBe(true);
    expect(isLikelyLogoOnlyUrl('https://elevenlabs.io/static/og-logo.png')).toBe(true);
    expect(isLikelyLogoOnlyUrl('https://cdn.example.com/favicon.png')).toBe(true);
    expect(isLikelyLogoOnlyUrl('https://cdn.example.com/brand-mark.jpg')).toBe(true);
    expect(isLikelyLogoOnlyUrl('https://elevenlabs.io/screenshots/studio-dashboard.png')).toBe(false);
    expect(isLikelyLogoOnlyUrl('not-a-valid-url')).toBe(false);

    // Unsafe or whitespace creatorAvatarUrl + logo-only OG must NOT activate 5-beat ui_showcase
    const unsafeAvatarPlan = planSunTzu4BeatBroll({
      runId: 'run_unsafe_avatar',
      scriptBody: 'Hook. Pain. Solution. CTA.',
      productName: 'ElevenLabs',
      creatorAvatarUrl: 'http://127.0.0.1/private.png',
      proofCard: { title: 'ElevenLabs', proofBullets: [], ogImageUrl: 'https://elevenlabs.io/og-logo.png' },
      locale: 'vi',
      brollMode: 'standard_4beat',
    });
    expect(unsafeAvatarPlan.beats).toHaveLength(4);
    expect(unsafeAvatarPlan.beats[1].cardFields?.type).toBe('proof');
    expect(unsafeAvatarPlan.beats[3].cardFields?.avatar).toBeUndefined();

    const plan = planSunTzu4BeatBroll({
      runId: 'run_logo_filter',
      scriptBody: 'Hook. Pain. Solution. CTA.',
      productName: 'ElevenLabs',
      productUrl: 'https://elevenlabs.io',
      creatorAvatarUrl: 'https://v3b.fal.media/files/creator-kol.png',
      proofCard: {
        title: 'ElevenLabs',
        proofBullets: [],
        ogImageUrl: 'https://elevenlabs.io/logo-og.png',
      },
      locale: 'vi',
      brollMode: 'standard_4beat',
    });

    expect(plan.beats).toHaveLength(5);
    expect(plan.beats[1].cardFields?.type).toBe('ui_showcase');
    expect(plan.beats[1].cardFields?.ogImage).toBeUndefined();
    expect(plan.beats[1].cardFields?.avatar).toBe('https://v3b.fal.media/files/creator-kol.png');
    expect(plan.beats[1].cardFields?.zoom).toBe('1');
    expect(plan.beats[2].cardFields?.zoom).toBe('2');
    expect(plan.beats[1].cardFields?.feature2).toBe('Tối ưu thời gian & chi phí vận hành');
  });

  it('propagates aspectRatio=16:9 to widescreen cardFields and horizontal style guide', () => {
    const plan = planSunTzu4BeatBroll({
      runId: 'run_16x9',
      scriptBody: 'Hook. Pain. Solution. CTA.',
      productName: 'Linear App',
      aspectRatio: '16:9',
      brollMode: 'standard_4beat',
    });
    expect(plan.beats[1].cardFields?.aspectRatio).toBe('16:9');
    expect(plan.beats[3].cardFields?.aspectRatio).toBe('16:9');
    expect(plan.beats[3].prompt).toContain('Horizontal 16:9 widescreen');
  });

  it('extractRtkHookOnlyARollScript splits single-sentence scripts at clause boundary or word ratio without dropping B-Roll', () => {
    const clauseSplit = extractRtkHookOnlyARollScript(
      'Stop wasting hours editing voiceovers, ElevenLabs generates studio Vietnamese audio in seconds with code VOICE22',
    );
    expect(clauseSplit.hookSegment).toBe('Stop wasting hours editing voiceovers,');
    expect(clauseSplit.bRollScript).toContain('ElevenLabs generates studio Vietnamese audio');

    const ratioSplit = extractRtkHookOnlyARollScript(
      'Stop wasting ten hours every week recording manual voiceovers when studio AI speech finishes it in seconds',
    );
    expect(ratioSplit.hookSegment.split(/\s+/).length).toBeGreaterThanOrEqual(3);
    expect(ratioSplit.bRollScript.length).toBeGreaterThan(10);
  });
});
