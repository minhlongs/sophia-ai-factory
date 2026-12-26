import { describe, expect, it } from 'vitest';
import { VERIFIED_ISO_DATE } from '@/seed/aeo';
import { buildBrandContextMarkdown } from '@/tree/aeo';
import {
  DEFAULT_MAX_COMPARISON_STALENESS_DAYS,
  evaluateVideoNeverSayAndComparisonGate,
  parseVendorContextMarkdown,
} from '../video-never-say-fact-gate';

describe('Pre-Spend Video Never-Say & SaaS Comparison Freshness Fact Gate (Sophia)', () => {
  it('round-trips buildBrandContextMarkdown() through parseVendorContextMarkdown() and passes clean scripts', () => {
    const contextMd = buildBrandContextMarkdown();
    const parsed = parseVendorContextMarkdown(contextMd);

    expect(parsed.verifiedAsOfDate).toBe(VERIFIED_ISO_DATE);
    expect(parsed.verifiedFacts.length).toBeGreaterThanOrEqual(4);
    expect(parsed.neverSayRules.length).toBeGreaterThanOrEqual(4);

    const result = evaluateVideoNeverSayAndComparisonGate({
      scriptSegments: [
        'Start with one $10 FAL_KEY and zero Sophia markup on your BYOK renders.',
        'Creators self-withdraw recurring SaaS commissions directly from brand portals.',
      ],
      onScreenOverlays: ['1-Key $10 FAL_KEY · NOWPayments (USDT)'],
      videoArchetype: 'standard_review',
      vendorContextMarkdown: contextMd,
    });

    expect(result.passed).toBe(true);
    expect(result.violations).toHaveLength(0);
    expect(result.checkedSegmentCount).toBe(3);
    expect(result.effectiveVerifiedAsOfDate).toBe(VERIFIED_ISO_DATE);
    expect(result.requiredOnScreenDisclosure).toBeNull();
  });

  it('flags FTC_GUARANTEED_INCOME_CLAIM in spoken scripts and on-screen overlays', () => {
    const result = evaluateVideoNeverSayAndComparisonGate({
      scriptSegments: ['Launch this funnel for guaranteed passive income every week.'],
      onScreenOverlays: ['Get rich overnight with AI clips!'],
    });

    expect(result.passed).toBe(false);
    const ftcViolations = result.violations.filter(
      (v) => v.code === 'FTC_GUARANTEED_INCOME_CLAIM',
    );
    expect(ftcViolations).toHaveLength(2);
    expect(ftcViolations[0]?.source).toBe('script');
    expect(ftcViolations[1]?.source).toBe('overlay');
  });

  it('flags CUSTODIAL_PAYOUT_MISSTATEMENT when claiming Sophia pays out affiliate commissions', () => {
    const result = evaluateVideoNeverSayAndComparisonGate({
      scriptSegments: [
        'Sophia pays out your affiliate commissions every Friday straight to your wallet.',
      ],
    });

    expect(result.passed).toBe(false);
    expect(result.violations.some((v) => v.code === 'CUSTODIAL_PAYOUT_MISSTATEMENT')).toBe(true);
  });

  it('flags VENDOR_NEVER_SAY_VIOLATION from both explicit phrases and vendor context.md rules', () => {
    const vendorContext = [
      '---',
      'verified_as_of: "2026-12-20"',
      '---',
      '## Verified Facts',
      '- Plans start at $49/mo.',
      '## Never-Say Guardrails',
      '- Never claim "unlimited free credits" on starter plans.',
      '- Never say lifetime free plan.',
    ].join('\n');

    const result = evaluateVideoNeverSayAndComparisonGate({
      scriptSegments: ['Sign up today for UNLIMITED   FREE CREDITS on starter!'],
      onScreenOverlays: ['Includes lifetime free plan + zero API costs'],
      vendorNeverSayPhrases: ['zero API costs'],
      vendorContextMarkdown: vendorContext,
    });

    expect(result.passed).toBe(false);
    const vendorViolations = result.violations.filter(
      (v) => v.code === 'VENDOR_NEVER_SAY_VIOLATION',
    );
    expect(vendorViolations.map((v) => v.matchedText)).toEqual(
      expect.arrayContaining(['unlimited free credits', 'lifetime free plan', 'zero API costs']),
    );
  });

  it('enforces COMPARISON_MISSING_VERIFIED_AS_OF_DATE and COMPARISON_STALE_VERIFIED_DATE on saas_comparison', () => {
    const missing = evaluateVideoNeverSayAndComparisonGate({
      scriptSegments: ['Cometly vs Hyros pricing breakdown for SaaS founders.'],
      videoArchetype: 'saas_comparison',
      nowIsoDate: '2026-12-26',
    });
    expect(missing.passed).toBe(false);
    expect(missing.violations).toHaveLength(1);
    expect(missing.violations[0]?.code).toBe('COMPARISON_MISSING_VERIFIED_AS_OF_DATE');
    expect(missing.requiredOnScreenDisclosure).toBeNull();

    const invalidDate = evaluateVideoNeverSayAndComparisonGate({
      scriptSegments: ['Submagic vs OpusClip pricing breakdown.'],
      isComparisonVideo: true,
      verifiedAsOfDate: '2026-02-30',
      nowIsoDate: '2026-12-26',
    });
    expect(invalidDate.passed).toBe(false);
    expect(invalidDate.violations[0]?.code).toBe('COMPARISON_MISSING_VERIFIED_AS_OF_DATE');

    const stale = evaluateVideoNeverSayAndComparisonGate({
      scriptSegments: ['Submagic vs OpusClip pricing breakdown.'],
      videoArchetype: 'saas_comparison',
      verifiedAsOfDate: '2026-06-01',
      nowIsoDate: '2026-12-26',
    });
    expect(DEFAULT_MAX_COMPARISON_STALENESS_DAYS).toBe(90);
    expect(stale.passed).toBe(false);
    expect(stale.violations.some((v) => v.code === 'COMPARISON_STALE_VERIFIED_DATE')).toBe(true);
    expect(stale.requiredOnScreenDisclosure).toBe('Pricing & terms verified as of 2026-06-01');
  });

  it('passes fresh saas_comparison and emits requiredOnScreenDisclosure from verifiedAsOfDate or context.md', () => {
    const fresh = evaluateVideoNeverSayAndComparisonGate({
      scriptSegments: ['Submagic vs OpusClip feature & pricing walkthrough for creators.'],
      onScreenOverlays: ['Pricing & terms verified as of 2026-12-23'],
      videoArchetype: 'saas_comparison',
      vendorContextMarkdown: buildBrandContextMarkdown(),
      nowIsoDate: '2026-12-26',
    });

    expect(fresh.passed).toBe(true);
    expect(fresh.violations).toHaveLength(0);
    expect(fresh.effectiveVerifiedAsOfDate).toBe(VERIFIED_ISO_DATE);
    expect(fresh.requiredOnScreenDisclosure).toBe(
      `Pricing & terms verified as of ${VERIFIED_ISO_DATE}`,
    );
  });

  it('rejects future verifiedAsOfDate, avoids substring false positives, normalizes hyphens/curly quotes, and handles contractions in rules', () => {
    const future = evaluateVideoNeverSayAndComparisonGate({
      scriptSegments: ['Submagic vs OpusClip comparison.'],
      videoArchetype: 'saas_comparison',
      verifiedAsOfDate: '2027-01-15',
      nowIsoDate: '2026-12-26',
    });
    expect(future.passed).toBe(false);
    expect(future.violations[0]?.code).toBe('COMPARISON_MISSING_VERIFIED_AS_OF_DATE');
    expect(future.requiredOnScreenDisclosure).toBeNull();

    const boundaryClean = evaluateVideoNeverSayAndComparisonGate({
      scriptSegments: ['Creators enjoy creative freedom with product workflows.'],
      vendorNeverSayPhrases: ['free', 'pro'],
    });
    expect(boundaryClean.passed).toBe(true);

    const multiWordBoundaryClean = evaluateVideoNeverSayAndComparisonGate({
      scriptSegments: ['Hands-free planning workflows save teams hours each week.'],
      vendorNeverSayPhrases: ['free plan'],
    });
    expect(multiWordBoundaryClean.passed).toBe(true);

    const hyphenAndCurly = evaluateVideoNeverSayAndComparisonGate({
      scriptSegments: ['Try this risk-free offer — don’t wait!'],
      vendorNeverSayPhrases: ['risk free', "don't wait"],
    });
    expect(hyphenAndCurly.passed).toBe(false);
    expect(hyphenAndCurly.violations.map((v) => v.matchedText)).toEqual(
      expect.arrayContaining(['risk free', "don't wait"]),
    );

    const contractionRuleMd = [
      '## Never-Say Guardrails',
      "- Don't claim we're cheaper than every competitor.",
      "- Never say 'zero churn guaranteed' in ads.",
    ].join('\n');
    const contractionClean = evaluateVideoNeverSayAndComparisonGate({
      scriptSegments: ['We show transparent pricing tiers with real walkthroughs.'],
      vendorContextMarkdown: contractionRuleMd,
    });
    expect(contractionClean.passed).toBe(true);

    const contractionHit = evaluateVideoNeverSayAndComparisonGate({
      scriptSegments: ['Our software comes with zero churn guaranteed!'],
      vendorContextMarkdown: contractionRuleMd,
    });
    expect(contractionHit.passed).toBe(false);
    expect(contractionHit.violations[0]?.matchedText).toBe('zero churn guaranteed');
  });
});
