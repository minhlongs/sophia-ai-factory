import React from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GeoDeterministicRoiCalculator } from '@/components/geo/geo-deterministic-roi-calculator';
import {
  buildComparisonMarkdown,
  buildReviewMarkdown,
  computeDeterministicComparisonRoi,
  computeDeterministicSaasRoi,
  computeReviewPageRoi,
  formatUsdFromCents,
  resolveGeoComparisonPage,
  resolveGeoReviewPage,
  resolveSaasRoiPreset,
} from '../index';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('Deterministic Integer-Cent SaaS ROI Calculator Engine', () => {
  it('computes exact integer-cent outputs across all 4 presets and comparison pairs', () => {
    const presetCases = [
      { slug: 'cometly', expectedPreset: 'ad_attribution_roas_leak' },
      { slug: 'submagic', expectedPreset: 'ai_short_video_repurposing' },
      { slug: 'tweethunter', expectedPreset: 'b2b_social_and_partner_funnel' },
      { slug: 'heygen', expectedPreset: 'byok_vs_credit_video_stack' },
    ] as const;

    for (const tc of presetCases) {
      const review = resolveGeoReviewPage(tc.slug, { locale: 'en' });
      const preset = resolveSaasRoiPreset(tc.slug);
      expect(preset.id).toBe(tc.expectedPreset);

      const res = computeReviewPageRoi(review);
      expect(res.presetId).toBe(tc.expectedPreset);
      expect(res.isUnverified).toBe(false);
      expect(res.evidenceState).toBe('ESTIMATED');
      expect(res.policyRuleId).toBe('ZAI-POL-001');
      expect(res.adParamInvariant).toBe(true);
      expect(Number.isInteger(res.startingPriceCents)).toBe(true);
      expect(Number.isInteger(res.estimatedSaasSpendMonthlyCents)).toBe(true);
      expect(Number.isInteger(res.manualBaselineMonthlyCents)).toBe(true);
      expect(Number.isInteger(res.estimatedNetMonthlySavingsCents)).toBe(true);
      expect(Number.isInteger(res.recurringRateBps)).toBe(true);
      expect(Number.isInteger(res.modeledPartnerCommissionMonthlyCents)).toBe(true);
      expect(Number.isInteger(res.leadScore)).toBe(true);
      expect(res.breakEvenDays).not.toBeNull();
      expect(Number.isInteger(res.breakEvenDays)).toBe(true);
      expect(formatUsdFromCents(res.estimatedSaasSpendMonthlyCents)).toMatch(/^\$[\d,]+\.\d{2}$/);
    }

    for (const pairSlug of ['submagic-vs-opusclip', 'sophia-vs-heygen-saas', 'heygen-vs-synthesia']) {
      const cmp = resolveGeoComparisonPage(pairSlug, { locale: 'en' });
      const pairRoi = computeDeterministicComparisonRoi(cmp);
      expect(Number.isInteger(pairRoi.monthlySpendDeltaCents)).toBe(true);
      expect(Number.isInteger(pairRoi.monthlySavingsDeltaCents)).toBe(true);
      expect(Number.isInteger(pairRoi.leftResult.estimatedSaasSpendMonthlyCents)).toBe(true);
      expect(Number.isInteger(pairRoi.rightResult.estimatedSaasSpendMonthlyCents)).toBe(true);
    }
  });

  it('enforces B2B Lead-Tier boundaries and one_off penalty vs recurring bonuses', () => {
    const baseInput = {
      slug: 'submagic',
      brandName: 'Submagic',
      network: 'firstpromoter',
      startingPriceUsd: 19,
      recurringPct: 30,
      verifiedAtIso: '2026-12-24T00:00:00.000Z',
      evidenceDigestSha256: '14c225c5677f40ccdd2799f8cf4690aa906e510781e909fe47e7a82cbea78095',
    };

    const hobby = computeDeterministicSaasRoi({
      ...baseInput,
      monthlyUnits: 2,
      teamSeats: 1,
      hourlyLaborRateCents: 1_000,
      usageMode: 'one_off',
    });
    expect(hobby.leadTier).toBe('tier_c_hobby');
    expect(hobby.leadScore).toBeLessThan(35);

    const pro = computeDeterministicSaasRoi({
      ...baseInput,
      monthlyUnits: 40,
      teamSeats: 1,
      hourlyLaborRateCents: 3_500,
      usageMode: 'scheduled_recurring',
    });
    expect(pro.leadTier).toBe('tier_b_pro');
    expect(pro.leadScore).toBeGreaterThanOrEqual(35);
    expect(pro.leadScore).toBeLessThan(65);

    const whale = computeDeterministicSaasRoi({
      ...baseInput,
      monthlyUnits: 200,
      teamSeats: 10,
      hourlyLaborRateCents: 6_500,
      usageMode: 'ai_automation_continuous',
    });
    expect(whale.leadTier).toBe('tier_a_whale');
    expect(whale.leadScore).toBeGreaterThanOrEqual(65);

    // Same workload: one_off gets -15 penalty vs scheduled_recurring (+20) vs ai_automation_continuous (+25)
    const oneOffMid = computeDeterministicSaasRoi({
      ...baseInput,
      monthlyUnits: 40,
      teamSeats: 1,
      hourlyLaborRateCents: 3_500,
      usageMode: 'one_off',
    });
    const recurringMid = computeDeterministicSaasRoi({
      ...baseInput,
      monthlyUnits: 40,
      teamSeats: 1,
      hourlyLaborRateCents: 3_500,
      usageMode: 'scheduled_recurring',
    });
    const autoMid = computeDeterministicSaasRoi({
      ...baseInput,
      monthlyUnits: 40,
      teamSeats: 1,
      hourlyLaborRateCents: 3_500,
      usageMode: 'ai_automation_continuous',
    });
    expect(recurringMid.leadScore - oneOffMid.leadScore).toBe(35);
    expect(autoMid.leadScore - recurringMid.leadScore).toBe(5);
  });

  it('fails closed under ZAI-POL-001 on partnerstack, impact, and ref=sophia', () => {
    const valid = {
      slug: 'submagic',
      brandName: 'Submagic',
      network: 'firstpromoter',
      startingPriceUsd: 19,
      recurringPct: 30,
      verifiedAtIso: '2026-12-24T00:00:00.000Z',
      evidenceDigestSha256: '14c225c5677f40ccdd2799f8cf4690aa906e510781e909fe47e7a82cbea78095',
    };

    expect(() => computeDeterministicSaasRoi({ ...valid, network: 'partnerstack' })).toThrow(
      /ZAI-POL-001/,
    );
    expect(() => computeDeterministicSaasRoi({ ...valid, network: ' partnerstack ' })).toThrow(
      /ZAI-POL-001/,
    );
    expect(() => computeDeterministicSaasRoi({ ...valid, network: 'impact' })).toThrow(
      /ZAI-POL-001/,
    );
    expect(() =>
      computeDeterministicSaasRoi({
        ...valid,
        ctaHref: 'https://www.submagic.co/?ref=sophia',
      }),
    ).toThrow(/ZAI-POL-001/);
    expect(() =>
      computeDeterministicSaasRoi({
        ...valid,
        ctaHref: 'https://www.submagic.co/?ref=sophia#pricing',
      }),
    ).toThrow(/ZAI-POL-001/);
  });

  it('appends deterministic ESTIMATED ROI tables to /md Markdown companions', () => {
    const reviewMd = buildReviewMarkdown(resolveGeoReviewPage('cometly', { locale: 'en' }));
    expect(reviewMd).toContain('Deterministic ROI & Break-Even Benchmark (ESTIMATED)');
    expect(reviewMd).toContain('ZAI-POL-001');
    expect(reviewMd).toContain('ad_attribution_roas_leak');

    const compareMd = buildComparisonMarkdown(
      resolveGeoComparisonPage('submagic-vs-opusclip', { locale: 'vi' }),
    );
    expect(compareMd).toContain('Bảng Ước Tính ROI & Hòa Vốn Tất Định (ESTIMATED)');
    expect(compareMd).toContain('Submagic');
    expect(compareMd).toContain('OpusClip');
  });
});

describe('GeoDeterministicRoiCalculator UI (Zen Design OS V2.1.0)', () => {
  it('renders UNAVAILABLE fail-closed notice with — on unverified review and comparison slugs (zero fake $0.00 savings)', () => {
    const unverifiedModel = resolveGeoReviewPage('unknown-unverified-tool', { locale: 'en' });
    render(<GeoDeterministicRoiCalculator mode="review" model={unverifiedModel} />);

    expect(screen.getByText(/UNAVAILABLE • Pending Pricing Audit/)).toBeTruthy();
    expect(screen.getAllByText('—').length).toBeGreaterThanOrEqual(3);
    expect(screen.queryByText('$0.00')).toBeNull();

    cleanup();
    const bothUnverified = resolveGeoComparisonPage('unknown-a-vs-unknown-b', { locale: 'en' });
    render(<GeoDeterministicRoiCalculator mode="compare" model={bothUnverified} />);
    expect(screen.getByText(/UNAVAILABLE • Pending Pricing Audit/)).toBeTruthy();
    expect(screen.queryByText(/Tier C/)).toBeNull();
    expect(buildComparisonMarkdown(bothUnverified)).toContain('UNAVAILABLE');

    cleanup();
    const leftUnverified = resolveGeoComparisonPage('unknown-a-vs-heygen', { locale: 'en' });
    render(<GeoDeterministicRoiCalculator mode="compare" model={leftUnverified} />);
    expect(screen.getByText('HeyGen')).toBeTruthy();
    expect(buildComparisonMarkdown(leftUnverified)).toContain('— (UNAVAILABLE)');
  });

  it('maintains Ad-Param Anti-Cloaking Invariance across gclid and utm_medium=cpc', () => {
    const model = resolveGeoReviewPage('submagic', { locale: 'en' });

    window.history.replaceState({}, '', '/en/review/submagic');
    const cleanRender = render(<GeoDeterministicRoiCalculator mode="review" model={model} />);
    const cleanHtml = cleanRender.container.innerHTML;
    cleanRender.unmount();

    window.history.replaceState({}, '', '/en/review/submagic?gclid=EAIaIQobChMI&utm_medium=cpc');
    const adRender = render(<GeoDeterministicRoiCalculator mode="review" model={model} />);
    const adHtml = adRender.container.innerHTML;

    expect(adHtml).toBe(cleanHtml);
  });

  it('updates tabular-nums USD figures interactively in vi & en and handles Markdown clipboard copy', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });

    const viModel = resolveGeoReviewPage('cometly', { locale: 'vi' });
    render(<GeoDeterministicRoiCalculator mode="review" model={viModel} />);

    expect(screen.getByText(/ESTIMATED • Ước tính mô hình tất định/)).toBeTruthy();
    const initialSpend = formatUsdFromCents(computeReviewPageRoi(viModel).estimatedSaasSpendMonthlyCents);
    expect(screen.getByText(initialSpend)).toBeTruthy();

    // Switch workload preset to 200 and verify >=44px target class & recomputed value
    const btn200 = screen.getByRole('button', { name: '200' });
    expect(btn200.className).toContain('min-h-[44px]');
    fireEvent.click(btn200);

    const updatedSpend = formatUsdFromCents(
      computeReviewPageRoi(viModel, { monthlyUnits: 200 }).estimatedSaasSpendMonthlyCents,
    );
    expect(screen.getByText(updatedSpend)).toBeTruthy();

    // Copy Markdown report
    const copyBtn = screen.getByRole('button', { name: /Sao chép Báo cáo ROI/ });
    fireEvent.click(copyBtn);
    await waitFor(() => {
      expect(screen.getByRole('status').textContent).toContain('Đã sao chép Markdown');
    });
    expect(writeText).toHaveBeenCalledTimes(1);
    expect(writeText.mock.calls[0]?.[0]).toContain('#ad');
    expect(writeText.mock.calls[0]?.[0]).toContain('ZAI-POL-001');

    // Verify EN comparison table mode + keyboard-focusable overflow container + clipboard error alert
    cleanup();
    const failingWrite = vi.fn().mockRejectedValue(new Error('denied'));
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: failingWrite },
      configurable: true,
    });

    const enCompare = resolveGeoComparisonPage('submagic-vs-opusclip', { locale: 'en' });
    const { container } = render(<GeoDeterministicRoiCalculator mode="compare" model={enCompare} />);
    expect(container.querySelector('.overflow-x-auto[tabindex="0"]')).not.toBeNull();
    expect(screen.getByText('Submagic')).toBeTruthy();
    expect(screen.getByText('OpusClip')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Copy ROI Report/ }));
    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toContain('Clipboard unavailable');
    });
  });
});
