import { describe, it, expect } from 'vitest';
import { createNicheVideoCampaignPlan } from '@/tree/video/blueprints/niche-video-service';
import { synthesizeNicheScript, isTextCompatibleWithLocale } from '../niche-script-synthesizer';
import {
  containsAiSlopCliche,
  pickNaturalUgcTemplate,
  buildNaturalSceneNarration,
  countAsciiEnglishWords,
  hasConsecutiveAsciiEnglishWords,
} from '@/tree/video/ugc-authenticity';

function makePlan(productName: string, locale: 'en' | 'vi' = 'en') {
  const res = createNicheVideoCampaignPlan({
    niche: 'saas_global',
    blueprintId: 'saas_problem_agitation_solution',
    productName,
    productUrl: 'https://example.com',
    jurisdiction: 'GLOBAL',
    affiliateCode: 'AFF10',
    locale,
  });
  if (!res.ok) throw new Error('Plan creation failed');
  return res.value;
}

describe('synthesizeNicheScript — De-AI natural cadence & cleanSpokenCta', () => {
  it('avoids all banned AI clichés across diverse products in EN & VI when deAiNaturalCadence=true', () => {
    const products = ['Linear', 'Notion', 'Figma', 'Framer', 'Loom', 'Stripe', 'Vercel', 'Supabase', 'Raycast'];
    const uniqueHooks = new Set<string>();

    for (const product of products) {
      const enScript = synthesizeNicheScript(makePlan(product, 'en'), 'en', {
        deAiNaturalCadence: true,
        cleanSpokenCta: true,
        vanityCoupon: 'CODE10',
        proofCard: {
          title: product,
          pricingTier: '$12/mo',
          proofBullets: ['Automates weekly sprint triage in two clicks'],
        },
      });
      uniqueHooks.add(enScript.scenes[0]!.narrationText.replace(product, 'PRODUCT'));
      expect(containsAiSlopCliche(enScript.fullNarration)).toBe(false);
      expect(enScript.fullNarration.toLowerCase()).not.toContain('commission possible');
      expect(enScript.fullNarration.toLowerCase()).not.toContain('#ad');
      expect(enScript.fullNarration).toContain('CODE10');

      const viScript = synthesizeNicheScript(makePlan(product, 'vi'), 'vi', {
        naturalCreatorVariant: true,
        cleanSpokenCta: true,
      });
      expect(containsAiSlopCliche(viScript.fullNarration)).toBe(false);
      expect(viScript.fullNarration).not.toContain('#ad');
      expect(viScript.fullNarration).not.toContain('hoa hồng');
    }

    expect(uniqueHooks.size).toBeGreaterThanOrEqual(4);
  });

  it('strips spoken disclosure when cleanSpokenCta=true even without deAiNaturalCadence', () => {
    const script = synthesizeNicheScript(makePlan('Linear', 'en'), 'en', {
      cleanSpokenCta: true,
      vanityCoupon: 'CLEAN5',
    });
    const cta = script.scenes[script.scenes.length - 1]!;
    expect(cta.narrationText).toContain('CLEAN5');
    expect(cta.narrationText.toLowerCase()).not.toContain('commission possible');
    expect(cta.narrationText.toLowerCase()).not.toContain('#ad');

    const viNoCoupon = synthesizeNicheScript(makePlan('Linear', 'vi'), 'vi', {
      cleanSpokenCta: true,
    });
    expect(viNoCoupon.fullNarration).not.toContain('#ad');

    const naturalWithDisclosure = synthesizeNicheScript(makePlan('Linear', 'en'), 'en', {
      deAiNaturalCadence: true,
      cleanSpokenCta: false,
    });
    expect(naturalWithDisclosure.fullNarration.toLowerCase()).toContain('commission possible');
  });

  it('exercises all 8 EN and 8 VI natural templates with and without proof/tier/coupon', () => {
    const seeds = Array.from({ length: 40 }, (_, i) => `seed_product_${i}`);
    for (const locale of ['en', 'vi'] as const) {
      for (const seed of seeds) {
        const tpl = pickNaturalUgcTemplate(seed, locale);
        for (const role of ['hook', 'agitation', 'solution', 'cta'] as const) {
          const withAll = buildNaturalSceneNarration({
            role,
            template: tpl,
            productName: 'AcmeApp',
            proofStep: 'exports in 3 seconds',
            pricingTier: '$15/mo',
            vanityCoupon: 'ACME15',
          });
          const withProofOnly = buildNaturalSceneNarration({
            role,
            template: tpl,
            productName: 'AcmeApp',
            proofStep: 'exports in 3 seconds',
          });
          const minimal = buildNaturalSceneNarration({
            role,
            template: tpl,
            productName: 'AcmeApp',
          });
          expect(containsAiSlopCliche(withAll)).toBe(false);
          expect(containsAiSlopCliche(withProofOnly)).toBe(false);
          expect(containsAiSlopCliche(minimal)).toBe(false);
        }
      }
    }
  });

  it('blocks English contrarianThesis, English proofBullets, and long English pricingTier from leaking into Vietnamese scripts', () => {
    const viScript = synthesizeNicheScript(makePlan('ElevenLabs', 'vi'), 'vi', {
      deAiNaturalCadence: true,
      cleanSpokenCta: true,
      vanityCoupon: 'VOICE22',
      persona: {
        displayName: 'Sophia Stack',
        contrarianThesis:
          'Most solo operators burn $500+/month on disconnected AI tools without attribution.',
      },
      proofCard: {
        title: 'ElevenLabs',
        pricingTier: 'Start free then upgrade to enterprise custom pricing plan',
        proofBullets: [
          'Trusted by leading developers and enterprises',
          'Realistic AI voice generation in 29 languages',
        ],
      },
    });

    expect(viScript.fullNarration).not.toContain('Most solo operators');
    expect(viScript.fullNarration).not.toContain('Trusted by leading');
    expect(viScript.fullNarration).not.toContain('enterprise custom pricing');
    expect(viScript.fullNarration).toContain('VOICE22');
    for (const scene of viScript.scenes) {
      expect(
        isTextCompatibleWithLocale(scene.narrationText, 'vi', ['ElevenLabs', 'VOICE22']),
      ).toBe(true);
    }
  });

  it('accepts pure Vietnamese winningHook, Vietnamese proofBullets, and concise pricingTier on locale=vi', () => {
    const viScript = synthesizeNicheScript(makePlan('ElevenLabs', 'vi'), 'vi', {
      deAiNaturalCadence: true,
      cleanSpokenCta: true,
      vanityCoupon: 'VOICE22',
      winningHook: '[skeptical] Tốn năm triệu thuê lồng tiếng mỗi tháng? Xem ElevenLabs chạy ba phút.',
      proofCard: {
        title: 'ElevenLabs',
        pricingTier: '$22/mo Creator',
        proofBullets: ['nhân bản giọng nói tiếng Việt tự nhiên trong ba mươi giây'],
      },
    });

    expect(viScript.scenes[0]?.narrationText).toContain('Tốn năm triệu thuê lồng tiếng');
    expect(viScript.fullNarration).toContain('nhân bản giọng nói tiếng Việt tự nhiên');
    expect(viScript.fullNarration).toContain('$22/mo Creator');
    expect(viScript.fullNarration).toContain('VOICE22');
  });

  it('falls through to localized persona.contrarianThesis when winningHook is English and drops 4-word English pricingTier', () => {
    const viScript = synthesizeNicheScript(makePlan('ElevenLabs', 'vi'), 'vi', {
      deAiNaturalCadence: true,
      cleanSpokenCta: true,
      vanityCoupon: 'VOICE22',
      winningHook: 'Most solo operators burn $500+ a month on disconnected AI tools.',
      persona: {
        contrarianThesis: '[skeptical] Đừng tốn năm triệu mỗi tháng khi ElevenLabs xử lý xong ba phút.',
      },
      proofCard: {
        title: 'ElevenLabs',
        pricingTier: 'Free trial for teams',
        proofBullets: ['tạo giọng đọc tự nhiên trong ba mươi giây'],
      },
    });

    expect(viScript.scenes[0]?.narrationText).toContain('Đừng tốn năm triệu mỗi tháng');
    expect(viScript.fullNarration).not.toContain('Free trial for teams');
  });

  it('accepts natural Vietnamese level-tone (thanh ngang) phrases and NFD-decomposed diacritics', () => {
    const naturalViSentences = [
      'Cho anh em xem nhanh cách dùng ElevenLabs trên màn hình nhé.',
      'Ra clip nhanh trong ba phút mà không cần ngồi chỉnh tay.',
      'Ai hay quay video cho team chắc chắn thấy cảnh này quen.',
      'Tiếng Việt thực tế chạy mượt trên màn hình.'.normalize('NFD'),
    ];
    for (const sentence of naturalViSentences) {
      expect(isTextCompatibleWithLocale(sentence, 'vi', ['ElevenLabs'])).toBe(true);
    }
  });

  it('validates isTextCompatibleWithLocale across Vietnamese, non-Latin, and Latin locales', () => {
    expect(
      isTextCompatibleWithLocale(
        'Most solo operators burn $500+/month on disconnected AI tools without attribution.',
        'vi',
      ),
    ).toBe(false);
    expect(
      isTextCompatibleWithLocale(
        'Dùng ba tuần rồi, ElevenLabs vẫn ở lại nhờ trusted by leading developers and enterprises.',
        'vi',
        ['ElevenLabs'],
      ),
    ).toBe(false);
    expect(
      isTextCompatibleWithLocale(
        '[skeptical] Hai tiếng làm tay mỗi sáng, giờ ElevenLabs xong ba phút.',
        'vi',
        ['ElevenLabs'],
      ),
    ).toBe(true);
    expect(isTextCompatibleWithLocale('', 'vi')).toBe(false);
    expect(isTextCompatibleWithLocale('[curious]', 'vi')).toBe(false);
    expect(isTextCompatibleWithLocale('実際のダッシュボードを見て。', 'ja')).toBe(true);
    expect(isTextCompatibleWithLocale('This is pure English text.', 'ja')).toBe(false);
    expect(isTextCompatibleWithLocale('実際の画面 trusted by leading developers and enterprises', 'ja')).toBe(false);
    expect(isTextCompatibleWithLocale('실제 화면을 바로 확인해 보세요.', 'ko')).toBe(true);
    expect(isTextCompatibleWithLocale('ลองดูหน้าจอจริงด้านบนได้เลย', 'th')).toBe(true);
    expect(isTextCompatibleWithLocale('Look at the live dashboard right above me.', 'en')).toBe(true);
    expect(countAsciiEnglishWords('$22/mo Creator')).toBe(1);
    expect(countAsciiEnglishWords('   ')).toBe(0);
    expect(hasConsecutiveAsciiEnglishWords('trusted by leading developers and enterprises', 4)).toBe(true);
    expect(hasConsecutiveAsciiEnglishWords('Nhìn thẳng màn hình thực tế phía trên này.', 4)).toBe(false);
  });

  it('rejects weak Vietnamese and English brochure clichés via containsAiSlopCliche', () => {
    const bannedSamples = [
      'Bạn có tin không? Giọng nói AI có thể tự nhiên hơn bạn nghĩ.',
      'Công cụ này thực sự hữu ích cho công việc hàng ngày.',
      'Kết quả xuất ra cực kỳ ấn tượng ngay từ lần đầu.',
      'Bạn không cần lo lắng về chi phí thuê ngoài nữa.',
      'Did you know that AI voices can sound realistic?',
      'It is more natural than you think for daily videos.',
    ];
    for (const sample of bannedSamples) {
      expect(containsAiSlopCliche(sample)).toBe(true);
    }
  });
});
