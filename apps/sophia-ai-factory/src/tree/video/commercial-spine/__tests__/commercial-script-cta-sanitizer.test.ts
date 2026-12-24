/**
 * @vitest-environment node
 */
import { describe, it, expect } from 'vitest';
import {
  GLOBAL_VIDEO_LOCALES,
  getGlobalVideoLanguageSpec,
} from '@/seed/i18n/global-video-languages';
import {
  MAX_VISUAL_TOAST_CHARS,
  POST_METADATA_DISCLOSURE,
  enforceExactSpokenCouponCode,
  normalizeVanityCouponCode,
  sanitizeCommercialNarrationAndCta,
} from '../commercial-script-cta-sanitizer';

describe('commercial-script-cta-sanitizer — 12-language native support', () => {
  it('replaces raw tracking URLs with native spokenLinkPhrase and clamps CTA toast for all 12 locales', () => {
    for (const locale of GLOBAL_VIDEO_LOCALES) {
      const spec = getGlobalVideoLanguageSpec(locale);
      const res = sanitizeCommercialNarrationAndCta({
        rawScript: `Check Sophia at https://aff.mekongmind.com/api/track/xyz123! #ad Commission possible.`,
        productName: 'Sophia AI',
        vanityCoupon: null,
        locale,
      });

      expect(res.spokenScript).toContain(spec.spokenLinkPhrase);
      expect(res.spokenScript).not.toMatch(/https?:\/\/|\/api\/track\/|#ad|commission possible/i);
      expect(res.visualToastHeadline).toBe(spec.toastHeadline);
      expect(res.visualToastSubline).toBe(spec.toastSubline);
      expect(res.visualToastHeadline.length).toBeLessThanOrEqual(MAX_VISUAL_TOAST_CHARS);
      expect(res.visualToastSubline.length).toBeLessThanOrEqual(MAX_VISUAL_TOAST_CHARS);
      expect(res.postMetadataDisclosure).toBe(POST_METADATA_DISCLOSURE);
      expect(res.strippedUrls).toEqual(['https://aff.mekongmind.com/api/track/xyz123']);
    }
  });

  it('uses German and Japanese native CTA phrases accurately when vanityCoupon is provided', () => {
    const deRes = sanitizeCommercialNarrationAndCta({
      rawScript: 'Hol dir das Tool auf https://aff.mekongmind.com/api/track/de99.',
      productName: 'Linear',
      vanityCoupon: 'BERLIN20',
      locale: 'de',
    });
    expect(deRes.spokenScript).toContain('über den Link im angepinnten Kommentar');
    expect(deRes.visualToastHeadline).toBe('Code: BERLIN20');
    expect(deRes.visualToastSubline).toBe('Link im angepinnten Kommentar & Bio');

    const jaRes = sanitizeCommercialNarrationAndCta({
      rawScript: '詳細は https://aff.mekongmind.com/api/track/jp88 から。',
      productName: 'Linear',
      vanityCoupon: null,
      locale: 'ja',
    });
    expect(jaRes.spokenScript).toContain('固定コメントのリンクから');
    expect(jaRes.visualToastHeadline).toBe('パートナー無料トライアル');
  });
});

describe('enforceExactSpokenCouponCode — deterministic coupon lock', () => {
  it('corrects hallucinated spoken coupon code Voice25 to exact VOICE22 in VI and EN scripts', () => {
    expect(
      enforceExactSpokenCouponCode(
        'Thử ngay với mã Voice25 ở phần bình luận nhé.',
        'VOICE22',
      ),
    ).toBe('Thử ngay với mã VOICE22 ở phần bình luận nhé.');

    expect(
      enforceExactSpokenCouponCode(
        'Grab ElevenLabs now with code SAVE99 or promo code "Voice25" in the pinned comment.',
        'VOICE22',
      ),
    ).toBe('Grab ElevenLabs now with code VOICE22 or promo code "VOICE22" in the pinned comment.');

    expect(
      enforceExactSpokenCouponCode('Nhập mã ưu đãi: voice22 ngay hôm nay.', 'VOICE22'),
    ).toBe('Nhập mã ưu đãi: VOICE22 ngay hôm nay.');

    expect(
      enforceExactSpokenCouponCode('Dùng mã BLACKFRIDAY ở bình luận đầu.', 'VOICE22'),
    ).toBe('Dùng mã VOICE22 ở bình luận đầu.');
  });

  it('normalizes standalone wrong-cased mentions of the configured coupon and strips Code: prefix', () => {
    expect(
      enforceExactSpokenCouponCode('Nhớ nhập voice22 khi thanh toán nhé.', 'Code: VOICE22'),
    ).toBe('Nhớ nhập VOICE22 khi thanh toán nhé.');
    expect(
      enforceExactSpokenCouponCode('Use save$20 at checkout.', 'SAVE$20'),
    ).toBe('Use SAVE$20 at checkout.');
    expect(normalizeVanityCouponCode('Code: https://aff.example.com/p VOICE22')).toBe('VOICE22');
    expect(normalizeVanityCouponCode('https://aff.example.com/promo')).toBe('');
  });

  it('normalizes global locale coupon callouts (ja, es, ko) to the exact configured coupon', () => {
    expect(
      enforceExactSpokenCouponCode('固定コメントのコード VOICE25 を使ってね。', 'VOICE22'),
    ).toBe('固定コメントのコード VOICE22 を使ってね。');
    expect(
      enforceExactSpokenCouponCode('Usa el código SAVE99 en el comentario fijado.', 'VOICE22'),
    ).toBe('Usa el código VOICE22 en el comentario fijado.');
  });

  it('never falsely overwrites ordinary Vietnamese/English words, voucher amounts, or tech acronyms', () => {
    const safePhrases = [
      'Hệ thống mã hóa dữ liệu đầu cuối rất an toàn.',
      'Dự án mã nguồn mở chạy nhanh trên máy cá nhân.',
      'Quét mã QR tại quầy để kiểm tra.',
      'Nhận mã giảm giá 50k và mã ưu đãi 100k hôm nay.',
      'This speeds up code review and handles JSON responses cleanly.',
      'Nhập mã ở ngay bình luận đầu để xem chi tiết.',
    ];
    for (const phrase of safePhrases) {
      expect(enforceExactSpokenCouponCode(phrase, 'VOICE22')).toBe(phrase);
    }
  });

  it('returns spokenText unchanged when vanityCoupon is null, empty, or spokenText is empty', () => {
    expect(enforceExactSpokenCouponCode('Thử với mã Voice25 nhé.', null)).toBe(
      'Thử với mã Voice25 nhé.',
    );
    expect(enforceExactSpokenCouponCode('Thử với mã Voice25 nhé.', '   ')).toBe(
      'Thử với mã Voice25 nhé.',
    );
    expect(enforceExactSpokenCouponCode('', 'VOICE22')).toBe('');
  });

  it('enforces exact coupon lock automatically inside sanitizeCommercialNarrationAndCta', () => {
    const res = sanitizeCommercialNarrationAndCta({
      rawScript:
        'Thử ngay tại https://aff.mekongmind.com/api/track/v1 với mã Voice25 nhé — có thể nhận hoa hồng, #ad.',
      productName: 'ElevenLabs',
      vanityCoupon: 'VOICE22',
      locale: 'vi',
    });

    expect(res.spokenScript).toContain('VOICE22');
    expect(res.spokenScript).not.toContain('Voice25');
    expect(res.spokenScript).not.toContain('#ad');
    expect(res.spokenScript).not.toContain('https://');
    expect(res.visualToastHeadline).toBe('Code: VOICE22');
  });
});
