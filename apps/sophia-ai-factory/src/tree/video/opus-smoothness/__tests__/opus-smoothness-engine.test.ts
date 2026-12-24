import { describe, expect, it } from 'vitest';
import {
  compileOpusAnimatedCaptionPhrases,
  evaluateOpusConversionScore99,
  OPUS_CAPTION_PRESETS,
  trimDeadAirAndFillerWords,
  type TimedSpeechToken,
} from '../index';

describe('evaluateOpusConversionScore99', () => {
  it('awards Tier S+ (90-99) and zero auto-fixes for a sharp 24s conversion script', () => {
    const transcript =
      'Dừng đốt $200/tháng chỉ để làm video chậm! Xem màn hình demo chạy thật trên dashboard này: chỉ mất 45 giây để tự động tạo clip ROI 3x với bảng giá tối ưu chi phí. Đây là kết quả thực tế giúp đội ngũ tiết kiệm mười lăm giờ mỗi tuần mà không cần thuê dựng phim chuyên nghiệp nữa. Nhấn link ghim bên dưới và dùng mã SOPHIA20 ngay hôm nay để nhận ưu đãi!';

    const res = evaluateOpusConversionScore99({
      hookText: 'Dừng đốt $200/tháng chỉ để làm video chậm!',
      fullTranscript: transcript,
      durationSec: 24,
      cutIntervalsSec: [2.4, 2.8, 3.1, 2.5],
      maxPauseMs: 260,
      fillerWordCount: 0,
      hasLiveUiProof: true,
      vanityCoupon: 'SOPHIA20',
      clipPrompt: 'demo bảng giá ROI chạy thật',
      locale: 'vi',
    });

    expect(res.score).toBeGreaterThanOrEqual(90);
    expect(res.score).toBeLessThanOrEqual(99);
    expect(res.tier).toBe('S+');
    expect(res.axes.hookPower).toBeGreaterThanOrEqual(90);
    expect(res.axes.narrativeFlow).toBeGreaterThanOrEqual(90);
    expect(res.axes.pacingSmoothness).toBeGreaterThanOrEqual(90);
    expect(res.axes.valueAndCouponClarity).toBeGreaterThanOrEqual(90);
    expect(res.axes.promptRelevance).toBeGreaterThanOrEqual(85);
    expect(res.autoFixes).toEqual([]);
    expect(res.summaryVi).toContain('S+');
    expect(res.summaryEn).toContain('S+');
  });

  it('penalizes slow greetings, long pauses, fillers, missing coupon, and mid-clause truncation (Tier C)', () => {
    const res = evaluateOpusConversionScore99({
      hookText: 'Xin chào các bạn hôm nay mình sẽ nói chuyện rất dài về một chủ đề bình thường thôi nhưng',
      fullTranscript: 'Xin chào các bạn hôm nay mình sẽ nói chuyện một chút về công cụ mới nhưng',
      durationSec: 52,
      cutIntervalsSec: [6.5, 7.2],
      maxPauseMs: 920,
      fillerWordCount: 5,
      hasLiveUiProof: false,
      vanityCoupon: 'VIP50',
      clipPrompt: 'pricing demo roi dashboard',
      locale: 'en',
    });

    expect(res.tier).toBe('C');
    expect(res.score).toBeLessThan(70);
    expect(res.autoFixes).toContain('trim_dead_air');
    expect(res.autoFixes).toContain('strip_filler_words');
    expect(res.autoFixes).toContain('sharpen_opening_hook');
    expect(res.autoFixes).toContain('inject_broll_jumpcut_bridge');
    expect(res.autoFixes).toContain('lock_coupon_cta');
  });

  it('defaults promptRelevance to 88 when clipPrompt is empty or stop-words only and covers A/B tiers', () => {
    const midTranscript = Array.from({ length: 42 }, (_, i) =>
      i === 0 ? 'Why' : i === 5 ? 'save' : i === 20 ? 'dashboard' : i === 40 ? 'SAVE10' : 'word',
    ).join(' ');

    const resA = evaluateOpusConversionScore99({
      hookText: 'Why pay $99 when you can automate in 30s?',
      fullTranscript: midTranscript,
      durationSec: 16,
      cutIntervalsSec: [1.5, 4.5],
      maxPauseMs: 420,
      fillerWordCount: 1,
      hasLiveUiProof: true,
      vanityCoupon: 'SAVE10',
      clipPrompt: '   ',
    });

    expect(resA.axes.promptRelevance).toBe(88);
    expect(['A', 'B']).toContain(resA.tier);

    const resEarlyCoupon = evaluateOpusConversionScore99({
      hookText: 'Stop wasting budget',
      fullTranscript: `Use code EARLY20 right away ${'alpha '.repeat(45)} done.`,
      durationSec: 32,
      vanityCoupon: 'EARLY20',
      clipPrompt: 'the and for',
    });
    expect(resEarlyCoupon.axes.promptRelevance).toBe(88);
    expect(resEarlyCoupon.axes.valueAndCouponClarity).toBeGreaterThan(50);
  });

  it('handles empty inputs, invalid duration, omitted optionals, and low prompt relevance fallback', () => {
    const emptyRes = evaluateOpusConversionScore99({
      hookText: '',
      fullTranscript: '',
      durationSec: Number.NaN,
    });
    expect(emptyRes.score).toBeGreaterThanOrEqual(0);
    expect(emptyRes.wordsPerMinute).toBe(0);
    expect(emptyRes.tier).toBe('C');

    const promptMismatch = evaluateOpusConversionScore99({
      hookText: 'Stop burning $500 every week in 10 seconds!',
      fullTranscript:
        'Stop burning $500 every week in 10 seconds! Watch this live screen dashboard result with 3x ROI pricing workflow and claim code FAST25 pinned below now! ' +
        'Watch this live screen dashboard result with 3x ROI pricing workflow and claim code FAST25 pinned below now!',
      durationSec: 20,
      cutIntervalsSec: [2.5, 3.0],
      maxPauseMs: 200,
      fillerWordCount: 0,
      hasLiveUiProof: true,
      vanityCoupon: 'FAST25',
      clipPrompt: 'kubernetes terraform helm chart',
    });
    expect(promptMismatch.axes.promptRelevance).toBeLessThan(40);
    expect(promptMismatch.autoFixes).toContain('sharpen_opening_hook');
  });

  it('matches diacritic-bounded Vietnamese keywords without ASCII \\b failures', () => {
    const slowGreeting = evaluateOpusConversionScore99({
      hookText: 'Hôm nay mình sẽ kể chuyện',
      fullTranscript: 'Hôm nay mình sẽ kể chuyện dài',
      durationSec: 20,
    });
    const sharpDiacritic = evaluateOpusConversionScore99({
      hookText: 'Đừng trả 2 tỷ chi phí thay vì tối ưu',
      fullTranscript:
        'Đừng trả 2 tỷ chi phí thay vì tối ưu bảng giá thực tế và kết quả dùng mã riêng cho đội ngũ của bạn.',
      durationSec: 22,
    });
    expect(slowGreeting.axes.hookPower).toBeLessThan(50);
    expect(sharpDiacritic.axes.hookPower).toBeGreaterThanOrEqual(90);
    expect(sharpDiacritic.axes.valueAndCouponClarity).toBeGreaterThanOrEqual(66);
  });
});

describe('trimDeadAirAndFillerWords', () => {
  it('strips standalone VI/EN fillers while preserving Vietnamese grammar words (ở, ạ, à?)', () => {
    const tokens: TimedSpeechToken[] = [
      { text: 'À,', startMs: 0, endMs: 180 },
      { text: 'Mình', startMs: 220, endMs: 420 },
      { text: 'ở', startMs: 440, endMs: 620 },
      { text: 'Hà Nội', startMs: 640, endMs: 920 },
      { text: 'ạ.', startMs: 940, endMs: 1120 },
      { text: 'ờm', startMs: 1200, endMs: 1450 },
      { text: 'kiểu', startMs: 1500, endMs: 1700 },
      { text: 'như', startMs: 1720, endMs: 1900 },
      { text: 'Thật', startMs: 1950, endMs: 2200 },
      { text: 'à?', startMs: 2230, endMs: 2450 },
      { text: 'uh', startMs: 2600, endMs: 2800 },
      { text: 'xem', startMs: 2900, endMs: 3200 },
      { text: 'ngay', startMs: 3240, endMs: 3500 },
    ];

    const res = trimDeadAirAndFillerWords(tokens, { locale: 'vi' });

    expect(res.removedFillerCount).toBe(4); // À, + ờm + kiểu như + uh
    expect(res.keepWindows.length).toBeGreaterThanOrEqual(2);
    expect(res.polishedDurationMs).toBeLessThan(res.originalDurationMs);
    expect(res.removedSilenceMs).toBe(res.originalDurationMs - res.polishedDurationMs);
  });

  it('compresses pauses > 350ms to 120ms breath with >= 40ms consonant padding and emits B-Roll bridge markers >= 600ms', () => {
    const tokens: TimedSpeechToken[] = [
      { text: 'Dừng', startMs: 0, endMs: 300 },
      { text: 'lại', startMs: 350, endMs: 700 },
      // 1400ms dead-air gap -> compressed to 120ms -> 1280ms removed (>= 600ms => B-Roll bridge!)
      { text: 'xem', startMs: 2100, endMs: 2450 },
      { text: 'demo', startMs: 2500, endMs: 2900 },
      // 420ms moderate gap -> compressed to 120ms -> 300ms removed (< 600ms => no B-Roll marker)
      { text: 'nhé', startMs: 3320, endMs: 3700 },
    ];

    const res = trimDeadAirAndFillerWords(tokens, {
      maxPauseMs: 350,
      compressedBreathMs: 120,
      consonantPadMs: 40,
    });

    expect(res.keepWindows).toHaveLength(3);
    // First window ends at 700 + 60 = 760 (>= 40ms consonant pad)
    expect(res.keepWindows[0].sourceEndMs - 700).toBeGreaterThanOrEqual(40);
    // Second window starts at 2100 - 60 = 2040 (>= 40ms lead-in pad)
    expect(2100 - res.keepWindows[1].sourceStartMs).toBeGreaterThanOrEqual(40);
    // Contiguous timeline EDL
    expect(res.keepWindows[1].timelineStartMs).toBe(res.keepWindows[0].timelineEndMs);
    expect(res.keepWindows[2].timelineStartMs).toBe(res.keepWindows[1].timelineEndMs);
    // Exactly 1 B-Roll jump-cut marker at the first jump-cut boundary
    expect(res.brollBridgeMarkersMs).toEqual([res.keepWindows[0].timelineEndMs]);
  });

  it('handles empty input, all-filler input, stripFillers=false, and inline non-hesitation "à"', () => {
    expect(trimDeadAirAndFillerWords([])).toEqual({
      keepWindows: [],
      brollBridgeMarkersMs: [],
      removedSilenceMs: 0,
      removedFillerCount: 0,
      originalDurationMs: 0,
      polishedDurationMs: 0,
    });

    const allFillers = trimDeadAirAndFillerWords([
      { text: 'uh', startMs: 0, endMs: 300 },
      { text: 'umm', startMs: 400, endMs: 700 },
    ]);
    expect(allFillers.keepWindows).toEqual([]);
    expect(allFillers.removedFillerCount).toBe(2);
    expect(allFillers.removedSilenceMs).toBe(700);

    const noStrip = trimDeadAirAndFillerWords(
      [
        { text: 'uh', startMs: 0, endMs: 250 },
        { text: 'hello', startMs: 300, endMs: 600 },
      ],
      { stripFillers: false },
    );
    expect(noStrip.removedFillerCount).toBe(0);
    expect(noStrip.keepWindows).toHaveLength(1);

    // Inline Vietnamese "à" without pause or hesitation punctuation is preserved
    const inlineA = trimDeadAirAndFillerWords([
      { text: 'Vâng', startMs: 0, endMs: 250 },
      { text: 'à', startMs: 290, endMs: 420 },
      { text: 'nha', startMs: 460, endMs: 700 },
    ]);
    expect(inlineA.removedFillerCount).toBe(0);

    // Cross-sentence "kiểu. Như..." is NOT stripped as a filler bigram
    const crossSentence = trimDeadAirAndFillerWords([
      { text: 'Có', startMs: 0, endMs: 150 },
      { text: 'kiểu.', startMs: 170, endMs: 400 },
      { text: 'Như', startMs: 450, endMs: 650 },
      { text: 'bạn', startMs: 670, endMs: 850 },
    ]);
    expect(crossSentence.removedFillerCount).toBe(0);

    // Negative timestamps are discarded and overlapping ASR words do not clip earlier audio
    const overlapping = trimDeadAirAndFillerWords([
      { text: 'bad', startMs: -500, endMs: -100 },
      { text: 'first', startMs: 0, endMs: 900 },
      { text: 'overlap', startMs: 500, endMs: 700 },
      { text: 'after', startMs: 2000, endMs: 2400 },
    ]);
    expect(overlapping.keepWindows).toHaveLength(2);
    expect(overlapping.keepWindows[0].sourceEndMs).toBeGreaterThanOrEqual(900);
  });
});

describe('compileOpusAnimatedCaptionPhrases', () => {
  const sampleTokens: TimedSpeechToken[] = [
    { text: 'Dừng', startMs: 0, endMs: 220 },
    { text: 'đốt', startMs: 240, endMs: 460 },
    { text: '$200', startMs: 480, endMs: 760 },
    { text: 'mỗi', startMs: 780, endMs: 960 },
    { text: 'tháng!', startMs: 980, endMs: 1240 },
    { text: 'Xem', startMs: 1300, endMs: 1520 },
    { text: 'ROI', startMs: 1540, endMs: 1800 },
    { text: '300%', startMs: 1820, endMs: 2120 },
    { text: 'chạy', startMs: 2140, endMs: 2360 },
    { text: 'trong', startMs: 2380, endMs: 2560 },
    { text: '15', startMs: 2580, endMs: 2780 },
    { text: 'giây.', startMs: 2800, endMs: 3050 },
    { text: 'Dùng', startMs: 3700, endMs: 3920 },
    { text: 'mã', startMs: 3940, endMs: 4120 },
    { text: 'SOPHIA20', startMs: 4140, endMs: 4520 },
    { text: 'ghim', startMs: 4540, endMs: 4800 },
    { text: 'ngay', startMs: 4820, endMs: 5050 },
    { text: 'xong', startMs: 5100, endMs: 5400 },
  ];

  it('exposes all 4 clean-room presets and compiles <= 24-char phrases with strict <= 1 emoji per 2 phrases cap', () => {
    expect(Object.keys(OPUS_CAPTION_PRESETS)).toEqual([
      'opus_emerald_bounce',
      'hormozi_gold_punch',
      'split_seam_cinema',
      'minimal_founder_pill',
    ]);

    const track = compileOpusAnimatedCaptionPhrases(sampleTokens, {
      preset: 'hormozi_gold_punch',
      vanityCoupon: 'SOPHIA20',
    });

    expect(track.preset.id).toBe('hormozi_gold_punch');
    expect(track.phrases.length).toBeGreaterThanOrEqual(4);
    for (const phrase of track.phrases) {
      expect(phrase.text.length).toBeLessThanOrEqual(24);
      expect(phrase.tokens.length).toBeLessThanOrEqual(3);
    }

    const allTokens = track.phrases.flatMap((p) => p.tokens);
    expect(allTokens.find((t) => t.text === 'Dừng')?.salience).toBe('pain_stop');
    expect(allTokens.find((t) => t.text === '$200')?.salience).toBe('metric_money');
    expect(allTokens.find((t) => t.text === 'SOPHIA20')?.salience).toBe('action_coupon');

    // Strict emoji cap: <= 1 emoji per 2 phrases, never adjacent
    expect(track.emojiCount).toBeLessThanOrEqual(Math.floor(track.phrases.length / 2));
    for (let i = 1; i < track.phrases.length; i += 1) {
      expect(track.phrases[i].microEmoji && track.phrases[i - 1].microEmoji).toBeFalsy();
    }
  });

  it('disables micro-emojis when enableAutoEmoji is false and handles single-phrase tracks', () => {
    const noEmoji = compileOpusAnimatedCaptionPhrases(sampleTokens, {
      preset: 'split_seam_cinema',
      enableAutoEmoji: false,
    });
    expect(noEmoji.emojiCount).toBe(0);
    expect(noEmoji.phrases.every((p) => p.microEmoji === null)).toBe(true);

    const single = compileOpusAnimatedCaptionPhrases([
      { text: 'Verified', startMs: 0, endMs: 300 },
      { text: 'proof', startMs: 320, endMs: 600 },
    ]);
    expect(single.phrases).toHaveLength(1);
    expect(single.emojiCount).toBe(0);

    // Diacritic-bounded Vietnamese salience tokens & no false-positive substring emojis
    const diacriticTrack = compileOpusAnimatedCaptionPhrases([
      { text: 'Đừng', startMs: 0, endMs: 200 },
      { text: 'đốt', startMs: 220, endMs: 400 },
      { text: 'lỗ', startMs: 420, endMs: 600 },
      { text: 'tỷ', startMs: 620, endMs: 800 },
      { text: 'mã.', startMs: 820, endMs: 1000 },
      { text: 'secret', startMs: 1100, endMs: 1300 },
      { text: 'minimal', startMs: 1320, endMs: 1500 },
      { text: 'mãi', startMs: 1520, endMs: 1700 },
    ]);
    const flat = diacriticTrack.phrases.flatMap((p) => p.tokens);
    expect(flat.find((t) => t.text === 'Đừng')?.salience).toBe('pain_stop');
    expect(flat.find((t) => t.text === 'đốt')?.salience).toBe('pain_stop');
    expect(flat.find((t) => t.text === 'lỗ')?.salience).toBe('pain_stop');
    expect(flat.find((t) => t.text === 'tỷ')?.salience).toBe('metric_money');
    expect(flat.find((t) => t.text === 'mã.')?.salience).toBe('action_coupon');
    expect(diacriticTrack.phrases[diacriticTrack.phrases.length - 1].microEmoji).toBeNull();
  });
});
