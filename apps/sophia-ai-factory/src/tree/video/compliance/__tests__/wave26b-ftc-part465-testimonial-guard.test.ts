/**
 * FTC 16 C.F.R. Part 465 Synthetic Testimonial Guard Vitest Suite
 *
 * Verifies EN & VI fabricated first-person AI testimonial blocking,
 * presenter-mode differentiation (ai_avatar vs real_human_creator vs screen_only_voiceover),
 * and preservation of all 4 pre-existing financial compliance lexical rules.
 *
 * @module tree/video/compliance/__tests__/wave26b-ftc-part465-testimonial-guard.test
 */

import { describe, it, expect } from 'vitest';
import {
  PROHIBITED_LEXICAL_RULES,
  SYNTHETIC_AVATAR_TESTIMONIAL_RULES,
  evaluateFtcPart465AvatarScript,
} from '@/seed/config/compliance-lexical-rules';
import { evaluatePreRenderCompliance } from '@/tree/video/compliance/pre-render-compliance-gate';

describe('FTC 16 C.F.R. Part 465 Synthetic Testimonial Guard', () => {
  it('preserves all 4 original prohibited financial lexical rules alongside Part 465', () => {
    const ruleIds = PROHIBITED_LEXICAL_RULES.map((r) => r.ruleId);
    expect(ruleIds).toContain('GUARANTEED_PROFIT_CLAIM');
    expect(ruleIds).toContain('ZERO_RISK_CLAIM');
    expect(ruleIds).toContain('UNREALISTIC_WIN_RATE_CLAIM');
    expect(ruleIds).toContain('EXTREME_MULTIPLIER_PROMISE');
    expect(ruleIds).toContain('FTC_PART_465_SYNTHETIC_PERSONAL_TESTIMONIAL');
    expect(SYNTHETIC_AVATAR_TESTIMONIAL_RULES.length).toBeGreaterThanOrEqual(1);
  });

  it('blocks English fabricated 1st-person purchase history spoken by an AI avatar', () => {
    const samples = [
      "I've been paying for this with my own money for 6 months and it doubled my workflow.",
      'I bought this 3 months ago with my own card and never looked back.',
      'Speaking as a paying customer for the past year, this CRM is unbeatable.',
      'I paid full price out of pocket to test this software.',
    ];

    for (const scriptText of samples) {
      const result = evaluateFtcPart465AvatarScript({
        scriptText,
        presenterMode: 'ai_avatar',
      });

      expect(result.isAllowed).toBe(false);
      expect(result.requiresSyntheticDisclosure).toBe(true);
      expect(result.violations.length).toBeGreaterThan(0);
      expect(result.violations[0]?.ruleId).toBe('FTC_PART_465_SYNTHETIC_PERSONAL_TESTIMONIAL');
      expect(result.regulatoryRef).toContain('Part 465');
      expect(result.suggestedRewritesEn[0]).toContain('live screen walkthrough');
      expect(result.suggestedRewritesVi[0]).toContain('quay màn hình thực tế');
    }
  });

  it('blocks Vietnamese fabricated 1st-person purchase history spoken by an AI avatar', () => {
    const samples = [
      'Thật sự mình đã bỏ tiền túi mua dùng 6 tháng nay rồi, cực kỳ ổn định.',
      'Em tự mua bằng tiền túi để kiểm chứng tốc độ render của phần mềm này.',
      'Đánh giá với tư cách khách hàng trả phí thật suốt 2 năm qua.',
    ];

    for (const scriptText of samples) {
      const result = evaluateFtcPart465AvatarScript({
        scriptText,
        presenterMode: 'ai_avatar',
      });

      expect(result.isAllowed).toBe(false);
      expect(result.violations[0]?.ruleId).toBe('FTC_PART_465_SYNTHETIC_PERSONAL_TESTIMONIAL');
      expect(result.suggestedRewritesVi[0]).toContain('quay màn hình thực tế');
    }
  });

  it('allows objective demo walkthrough scripts for AI avatars', () => {
    const result = evaluateFtcPart465AvatarScript({
      scriptText:
        'In this live screen walkthrough, here is how the workflow exports a 60-second SaaS demo in under two minutes.',
      presenterMode: 'ai_avatar',
    });

    expect(result.isAllowed).toBe(true);
    expect(result.violations).toHaveLength(0);
    expect(result.requiresSyntheticDisclosure).toBe(true);
  });

  it('permits genuine first-person experience disclosures for verified real human creators', () => {
    const result = evaluateFtcPart465AvatarScript({
      scriptText:
        "I've been paying for this with my own money for 8 months. Affiliate link in bio (#ad).",
      presenterMode: 'real_human_creator',
    });

    expect(result.isAllowed).toBe(true);
    expect(result.violations).toHaveLength(0);
    expect(result.requiresSyntheticDisclosure).toBe(false);
    expect(result.advisoryNote).toContain('§ 255');
  });

  it('enforces Part 465 on synthetic screen-only voiceover by default, and allows human screen-only voiceover', () => {
    const syntheticVo = evaluateFtcPart465AvatarScript({
      scriptText: "I've been using this with my own card for 12 months.",
      presenterMode: 'screen_only_voiceover',
    });
    expect(syntheticVo.isAllowed).toBe(false);
    expect(syntheticVo.requiresSyntheticDisclosure).toBe(true);

    const humanVo = evaluateFtcPart465AvatarScript({
      scriptText: "I've been using this with my own card for 12 months.",
      presenterMode: 'screen_only_voiceover',
      isSyntheticVoice: false,
    });
    expect(humanVo.isAllowed).toBe(true);
    expect(humanVo.requiresSyntheticDisclosure).toBe(false);
  });

  it('integrates with evaluatePreRenderCompliance without breaking existing financial rules', () => {
    const part465Blocked = evaluatePreRenderCompliance({
      niche: 'saas_global',
      targetJurisdiction: 'US',
      scriptText: 'I bought this 6 months ago with my own money and love it.',
    });
    expect(part465Blocked.isAllowed).toBe(false);
    expect(part465Blocked.lexicalViolations[0]?.ruleId).toBe(
      'FTC_PART_465_SYNTHETIC_PERSONAL_TESTIMONIAL',
    );

    const financialBlocked = evaluatePreRenderCompliance({
      niche: 'crypto_global',
      targetJurisdiction: 'US',
      scriptText: 'Join now for guaranteed profit and 100% win rate!',
    });
    expect(financialBlocked.isAllowed).toBe(false);
    expect(financialBlocked.lexicalViolations.map((v) => v.ruleId)).toEqual(
      expect.arrayContaining(['GUARANTEED_PROFIT_CLAIM', 'UNREALISTIC_WIN_RATE_CLAIM']),
    );
  });
});
