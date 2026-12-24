import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import {
  evaluateOpusConversionScore99,
  type OpusAutoFixAction,
  type OpusCaptionPresetId,
} from '@/tree/video/opus-smoothness';
import { OpusClipAnythingBar, OpusViralityScoreCard } from '../index';

afterEach(() => {
  cleanup();
});

describe('OpusViralityScoreCard', () => {
  it('renders 0-99 score, tier badge, 5 progressbars, and 1-click auto-fix pills in Vietnamese', () => {
    const onApplyAutoFix = vi.fn<(action: OpusAutoFixAction) => void>();
    const result = evaluateOpusConversionScore99({
      hookText: 'Xin chào các bạn',
      fullTranscript: 'Xin chào các bạn hôm nay mình nói về công cụ mới nhưng',
      durationSec: 48,
      maxPauseMs: 800,
      fillerWordCount: 3,
      hasLiveUiProof: false,
      vanityCoupon: 'SAVE20',
      locale: 'vi',
    });

    render(
      <OpusViralityScoreCard
        result={result}
        locale="vi"
        onApplyAutoFix={onApplyAutoFix}
      />,
    );

    expect(screen.getByTestId('opus-score-value').textContent).toContain(`${result.score}/99`);
    expect(screen.getByTestId('opus-score-tier').textContent).toBe(result.tier);
    expect(screen.getAllByRole('progressbar')).toHaveLength(5);
    expect(screen.getByTestId('opus-score-summary').textContent).toBe(result.summaryVi);

    const trimBtn = screen.getByTestId('opus-autofix-trim_dead_air');
    expect(trimBtn.className).toContain('min-h-[44px]');
    fireEvent.click(trimBtn);
    expect(onApplyAutoFix).toHaveBeenCalledWith('trim_dead_air');
  });

  it('renders clean S+ state in English with zero auto-fix buttons and disables applyingAction when busy', () => {
    const cleanResult = evaluateOpusConversionScore99({
      hookText: 'Stop wasting $200/mo on slow edits in 15s!',
      fullTranscript:
        'Stop wasting $200/mo on slow edits in 15s! Watch this live screen dashboard demo output with 3x ROI pricing workflow so you save 12 hours every single week without hiring editors or waiting days for renders. Everything runs automatically right inside your studio with verified conversion tracking. Click the pinned link below and lock code SOPHIA20 right now to start!',
      durationSec: 22,
      cutIntervalsSec: [2.5, 2.9, 3.0],
      maxPauseMs: 220,
      fillerWordCount: 0,
      hasLiveUiProof: true,
      vanityCoupon: 'SOPHIA20',
      clipPrompt: 'live screen pricing demo',
      locale: 'en',
    });

    const { rerender } = render(
      <OpusViralityScoreCard result={cleanResult} locale="en" />,
    );

    expect(screen.getByTestId('opus-score-tier').textContent).toBe('S+');
    expect(screen.getByTestId('opus-autofix-clean').textContent).toContain('Ready to publish');

    const tierBResult = {
      ...cleanResult,
      score: 74,
      tier: 'B' as const,
      axes: { ...cleanResult.axes, hookPower: 72, narrativeFlow: 62 },
      autoFixes: ['sharpen_opening_hook'] as const,
    };
    rerender(
      <OpusViralityScoreCard
        result={tierBResult}
        locale="en"
        applyingAction="sharpen_opening_hook"
      />,
    );
    expect(screen.getByTestId('opus-score-tier').textContent).toBe('B');
    expect(
      (screen.getByTestId('opus-autofix-sharpen_opening_hook') as HTMLButtonElement).disabled,
    ).toBe(true);

    rerender(
      <OpusViralityScoreCard
        result={{ ...cleanResult, score: 84, tier: 'A' }}
        locale="en"
      />,
    );
    expect(screen.getByTestId('opus-score-tier').textContent).toBe('A');
  });
});

describe('OpusClipAnythingBar', () => {
  it('renders localized placeholder, 4 quick-filter chips, dead-air toggle, and 4 caption presets in vi and en', () => {
    const onChange = vi.fn<(val: string) => void>();
    const onPresetSelect = vi.fn<(preset: OpusCaptionPresetId) => void>();
    const onToggleDeadAirTrim = vi.fn<(enabled: boolean) => void>();

    const { rerender } = render(
      <OpusClipAnythingBar
        locale="vi"
        value=""
        onChange={onChange}
        onPresetSelect={onPresetSelect}
        selectedPreset="opus_emerald_bounce"
        deadAirTrimEnabled={true}
        onToggleDeadAirTrim={onToggleDeadAirTrim}
      />,
    );

    const input = screen.getByTestId('opus-clip-prompt-input') as HTMLInputElement;
    expect(input.placeholder).toContain('Ví dụ: Cắt đoạn demo bảng giá');
    expect(input.className).toContain('min-h-[44px]');

    fireEvent.change(input, { target: { value: 'Cắt đoạn bảng giá' } });
    expect(onChange).toHaveBeenCalledWith('Cắt đoạn bảng giá');

    const pricingChip = screen.getByTestId('opus-chip-pricing_roi');
    expect(pricingChip.className).toContain('min-h-[44px]');
    fireEvent.click(pricingChip);
    expect(onChange).toHaveBeenLastCalledWith(
      'Cắt đoạn so sánh bảng giá, chi phí tiết kiệm và ROI thực tế',
    );

    const deadAirToggle = screen.getByTestId('opus-deadair-toggle');
    expect(deadAirToggle.getAttribute('aria-checked')).toBe('true');
    fireEvent.click(deadAirToggle);
    expect(onToggleDeadAirTrim).toHaveBeenCalledWith(false);

    const goldPreset = screen.getByTestId('opus-preset-hormozi_gold_punch');
    expect(goldPreset.getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(goldPreset);
    expect(onPresetSelect).toHaveBeenCalledWith('hormozi_gold_punch');

    rerender(
      <OpusClipAnythingBar
        locale="en"
        value="Extract pricing demo"
        onChange={onChange}
        onPresetSelect={onPresetSelect}
        selectedPreset="hormozi_gold_punch"
        deadAirTrimEnabled={false}
        onToggleDeadAirTrim={onToggleDeadAirTrim}
      />,
    );

    const enInput = screen.getByTestId('opus-clip-prompt-input') as HTMLInputElement;
    expect(enInput.placeholder).toContain('E.g. Extract pricing demo');
    expect(screen.getByTestId('opus-deadair-toggle').getAttribute('aria-checked')).toBe('false');
    expect(screen.getByTestId('opus-preset-hormozi_gold_punch').getAttribute('aria-pressed')).toBe('true');

    fireEvent.click(screen.getByTestId('opus-chip-coupon_cta'));
    expect(onChange).toHaveBeenLastCalledWith(
      'Extract closing CTA, exclusive coupon code, and pinned link callout',
    );
  });
});
