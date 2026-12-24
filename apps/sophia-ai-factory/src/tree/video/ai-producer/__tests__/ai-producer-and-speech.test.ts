import { describe, expect, it } from 'vitest';
import {
  AI_PRODUCER_PRESETS,
  AI_PRODUCER_PRESET_IDS,
  DEFAULT_VIDEO_BRAND_TEMPLATE,
  SPEECH_ENHANCE_PROFILE_IDS,
  VIDEO_BRAND_TEMPLATE_PRESET_IDS,
  VideoBrandTemplateSchema,
  buildFfmpegEnhanceSpeechFilterGraph,
  compileAiProducerDirective,
  getVideoBrandTemplatePreset,
  isVideoBrandTemplatePresetId,
  masterSpeechPcmFloat32,
  normalizeVideoBrandTemplate,
} from '../index';

function generateNoisyQuietSpeechBuffer(sampleRate: number, durationSec: number): Float32Array {
  const total = Math.floor(sampleRate * durationSec);
  const samples = new Float32Array(total);
  let seed = 1337;
  const nextRand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return (seed / 0xffffffff) * 2 - 1;
  };

  for (let i = 0; i < total; i++) {
    const t = i / sampleRate;
    const isWordSegment = (t >= 0.25 && t <= 0.75) || (t >= 1.15 && t <= 1.75);
    const speech = isWordSegment
      ? 0.03 * Math.sin(2 * Math.PI * 220 * t) + 0.015 * Math.sin(2 * Math.PI * 660 * t)
      : 0;
    // Low-frequency 25Hz rumble + DC offset + quiet -52 dBFS room hiss
    const rumble = 0.08 * Math.sin(2 * Math.PI * 25 * t) + 0.05;
    const hiss = 0.0025 * nextRand();
    samples[i] = speech + rumble + hiss;
  }
  return samples;
}

describe('AI Producer Conversational Edit Director', () => {
  it('compiles natural-language Vietnamese directive with coupon, filler removal, B-Roll, and -14 LUFS', () => {
    const plan = compileAiProducerDirective({
      directiveText:
        'Biến video thô thành bản đăng ngay: cắt bỏ ờ à, bật lọc âm phòng thu -14 LUFS, chèn B-Roll bảng giá thật, đóng phụ đề nổi bật và khóa mã VOICE22',
      locale: 'vi',
    });

    expect(plan.trimDeadAir).toBe(true);
    expect(plan.stripFillerWords).toBe(true);
    expect(plan.speechEnhanceProfile).toBe('studio_podcast_warm');
    expect(plan.brollDensity).toBe('standard_4beat');
    expect(plan.captionStyle).toBe('emerald_bounce');
    expect(plan.lockedCoupon).toBe('VOICE22');
    expect(plan.targetPack).toBe('single_9x16');
    expect(plan.summaryVi).toContain('VOICE22');
    expect(plan.summaryEn).toContain('VOICE22');
  });

  it('compiles English directives for noisy phone rescue, 16:9 widescreen, and defaultCoupon fallback', () => {
    const plan = compileAiProducerDirective({
      directiveText:
        'Fast flash coupon drop with noisy phone rescue, motion pro i2v B-roll, landscape 16:9 export, minimal pill captions, keep pauses',
      locale: 'en',
      defaultCoupon: 'FALLBACK50',
    });

    expect(plan.trimDeadAir).toBe(false);
    expect(plan.maxPauseMs).toBe(220);
    expect(plan.speechEnhanceProfile).toBe('noisy_phone_rescue');
    expect(plan.brollDensity).toBe('motion_pro_i2v');
    expect(plan.captionStyle).toBe('minimal_pill');
    expect(plan.targetPack).toBe('single_16x9');
    expect(plan.lockedCoupon).toBe('FALLBACK50');
  });

  it('supports all 4 quick producer presets (ID, promptVi, promptEn) and avoids regex false positives', () => {
    for (const presetId of AI_PRODUCER_PRESET_IDS) {
      const expected = AI_PRODUCER_PRESETS[presetId].defaults;
      for (const directiveText of [
        presetId,
        AI_PRODUCER_PRESETS[presetId].promptVi,
        AI_PRODUCER_PRESETS[presetId].promptEn,
      ]) {
        const plan = compileAiProducerDirective({ directiveText, locale: 'en' });
        expect(plan).toMatchObject(expected);
      }
    }

    const noFalsePositives = compileAiProducerDirective({
      directiveText:
        'SaaS demo with product pricing and promo text, tồn kho bấm vào link, khóa mã voice22',
      locale: 'vi',
    });
    expect(noFalsePositives.brollDensity).toBe('standard_4beat');
    expect(noFalsePositives.speechEnhanceProfile).toBe('crisp_broadcast_clarity');
    expect(noFalsePositives.lockedCoupon).toBe('VOICE22');

    const keepFillerPlan = compileAiProducerDirective({
      directiveText: 'Preserve filler words and keep natural pacing for clean saas demo split seam',
      defaultCoupon: 'LUFS',
    });
    expect(keepFillerPlan.stripFillerWords).toBe(false);
    expect(keepFillerPlan.captionStyle).toBe('split_seam');
    expect(keepFillerPlan.lockedCoupon).toBeNull();
  });
});

describe('Enhance Speech (-14 LUFS Studio Audio Mastering)', () => {
  it('normalizes quiet noisy PCM toward -14 LUFS, caps peak <= -1.0 dBFS, and attenuates DC/rumble', () => {
    const sampleRate = 48000;
    const raw = generateNoisyQuietSpeechBuffer(sampleRate, 2.0);
    const result = masterSpeechPcmFloat32(raw, sampleRate, 'studio_podcast_warm');

    expect(result.samples.length).toBe(raw.length);
    expect(result.outputApproxLufs).toBeGreaterThan(-16.5);
    expect(result.outputApproxLufs).toBeLessThan(-11.5);
    expect(result.peakDbfs).toBeLessThanOrEqual(-0.99);
    expect(result.noiseFloorReducedDb).toBeGreaterThan(0);

    // Verify DC offset is removed (mean near 0 vs input +0.05)
    let mean = 0;
    for (let i = 0; i < result.samples.length; i++) {
      mean += result.samples[i] ?? 0;
    }
    mean /= result.samples.length;
    expect(Math.abs(mean)).toBeLessThan(0.01);
  });

  it('handles empty buffers, near-silent buffers, and hot clipping buffers safely', () => {
    const empty = masterSpeechPcmFloat32(new Float32Array(0), 48000);
    expect(empty.samples.length).toBe(0);
    expect(empty.outputApproxLufs).toBe(-96);
    expect(empty.noiseFloorReducedDb).toBe(0);

    const silent = masterSpeechPcmFloat32(new Float32Array(1024), 48000, 'noisy_phone_rescue');
    expect(silent.peakDbfs).toBe(-96);

    const hot = new Float32Array(4800);
    for (let i = 0; i < hot.length; i++) {
      hot[i] = 1.5 * Math.sin((2 * Math.PI * 440 * i) / 48000);
    }
    const limited = masterSpeechPcmFloat32(hot, 48000, 'crisp_broadcast_clarity');
    expect(limited.peakDbfs).toBeLessThanOrEqual(-0.99);

    const tiny = masterSpeechPcmFloat32(new Float32Array([0.1, -0.1, 0.05]), 0);
    expect(tiny.samples.length).toBe(3);
    expect(tiny.peakDbfs).toBeLessThanOrEqual(-0.99);

    const poisoned = generateNoisyQuietSpeechBuffer(48000, 0.5);
    poisoned[10] = Number.NaN;
    poisoned[100] = Number.POSITIVE_INFINITY;
    poisoned[200] = Number.NEGATIVE_INFINITY;
    const sanitized = masterSpeechPcmFloat32(poisoned, 48000, 'studio_podcast_warm');
    expect(Number.isFinite(sanitized.inputApproxLufs)).toBe(true);
    expect(Number.isFinite(sanitized.outputApproxLufs)).toBe(true);
    expect(Number.isFinite(sanitized.peakDbfs)).toBe(true);
    expect(sanitized.peakDbfs).toBeLessThanOrEqual(-0.99);
    for (let i = 0; i < sanitized.samples.length; i++) {
      expect(Number.isFinite(sanitized.samples[i])).toBe(true);
    }
  });

  it('builds validated FFmpeg enhance speech filter graphs for all 3 profiles', () => {
    const defaultGraph = buildFfmpegEnhanceSpeechFilterGraph();
    expect(defaultGraph).toBe(
      'highpass=f=85,afftdn=nf=-25,acompressor=threshold=-18dB:ratio=2.5:attack=10:release=120,loudnorm=I=-14:TP=-1.0:LRA=9',
    );

    for (const profileId of SPEECH_ENHANCE_PROFILE_IDS) {
      const graph = buildFfmpegEnhanceSpeechFilterGraph(profileId);
      expect(graph).toContain('highpass=f=');
      expect(graph).toContain('afftdn=nf=');
      expect(graph).toContain('acompressor=');
      expect(graph).toContain('loudnorm=I=-14:TP=-1.0');
    }
  });
});

describe('Video Brand Template Schema & Normalization', () => {
  it('validates all 4 built-in presets with VideoBrandTemplateSchema', () => {
    expect(VIDEO_BRAND_TEMPLATE_PRESET_IDS).toHaveLength(4);
    for (const presetId of VIDEO_BRAND_TEMPLATE_PRESET_IDS) {
      expect(isVideoBrandTemplatePresetId(presetId)).toBe(true);
      const preset = getVideoBrandTemplatePreset(presetId);
      const parsed = VideoBrandTemplateSchema.safeParse(preset);
      expect(parsed.success).toBe(true);
    }
    expect(isVideoBrandTemplatePresetId('unknown_preset')).toBe(false);
  });

  it('normalizes partial, corrupt, or null inputs safely to valid VideoBrandTemplate', () => {
    expect(normalizeVideoBrandTemplate(null)).toEqual(DEFAULT_VIDEO_BRAND_TEMPLATE);
    expect(normalizeVideoBrandTemplate('not-an-object')).toEqual(DEFAULT_VIDEO_BRAND_TEMPLATE);

    const normalized = normalizeVideoBrandTemplate({
      templateId: 'suntzu_imperial_gold',
      brandName: '  My Affiliate Brand  ',
      fontFamily: 'Invalid Font',
      accentToken: 'neon_pink',
      watermarkPosition: 'bottom_center',
      couponBadgeStyle: 'unknown',
      defaultSpeakerGender: 'other',
      defaultEnhanceSpeech: false,
    });

    expect(normalized).toEqual({
      templateId: 'suntzu_imperial_gold',
      brandName: 'My Affiliate Brand',
      fontFamily: 'Google Sans Flex',
      accentToken: 'amber',
      watermarkPosition: 'top_left',
      couponBadgeStyle: 'dashed_ticket',
      defaultSpeakerGender: 'male',
      defaultEnhanceSpeech: false,
    });

    const customValid = normalizeVideoBrandTemplate({
      templateId: 'custom_brand_01',
      brandName: 'Custom Brand',
      fontFamily: 'JetBrains Mono',
      accentToken: 'sky',
      watermarkPosition: 'none',
      couponBadgeStyle: 'solid_pill',
      defaultSpeakerGender: 'female',
      defaultEnhanceSpeech: true,
    });
    expect(customValid.templateId).toBe('custom_brand_01');
    expect(customValid.fontFamily).toBe('JetBrains Mono');
    expect(customValid.accentToken).toBe('sky');
    expect(customValid.watermarkPosition).toBe('none');
  });
});
