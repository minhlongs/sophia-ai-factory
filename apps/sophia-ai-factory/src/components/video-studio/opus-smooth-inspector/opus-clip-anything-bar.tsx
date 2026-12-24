/**
 * Zen Design OS V2.1.0 Natural-Language Clip-Anything Bar & Smoothness Controls (`Tree-14A`).
 * Uses semantic Tailwind tokens exclusively (zero raw hex literals) with >= 44px touch targets.
 *
 * @module components/video-studio/opus-smooth-inspector/opus-clip-anything-bar
 */

'use client';

import React, { useId } from 'react';
import { Scissors, SlidersHorizontal, Type } from 'lucide-react';
import {
  OPUS_CAPTION_PRESETS,
  type OpusCaptionPresetId,
  type OpusScoreLocale,
} from '@/tree/video/opus-smoothness';

export interface OpusClipAnythingBarProps {
  locale: OpusScoreLocale;
  value: string;
  onChange: (nextPrompt: string) => void;
  onPresetSelect?: (preset: OpusCaptionPresetId) => void;
  selectedPreset?: OpusCaptionPresetId;
  deadAirTrimEnabled?: boolean;
  onToggleDeadAirTrim?: (enabled: boolean) => void;
}

interface QuickFilterChip {
  readonly id: string;
  readonly labelVi: string;
  readonly labelEn: string;
  readonly promptVi: string;
  readonly promptEn: string;
}

const QUICK_FILTER_CHIPS: readonly QuickFilterChip[] = [
  {
    id: 'pricing_roi',
    labelVi: '💰 Bảng giá & ROI',
    labelEn: '💰 Pricing & ROI',
    promptVi: 'Cắt đoạn so sánh bảng giá, chi phí tiết kiệm và ROI thực tế',
    promptEn: 'Extract pricing breakdown, cost savings, and real ROI proof',
  },
  {
    id: 'live_ui_demo',
    labelVi: '⚡ Demo UI chạy thật',
    labelEn: '⚡ Live UI Demo',
    promptVi: 'Cắt đoạn demo màn hình UI chạy thật và kết quả đầu ra trực tiếp',
    promptEn: 'Extract live UI screen walkthrough and real output moments',
  },
  {
    id: 'pain_hook',
    labelVi: '🔥 Hook nỗi đau & phản trực giác',
    labelEn: '🔥 Pain & Contrarian Hook',
    promptVi: 'Cắt đoạn hook nỗi đau, sai lầm tốn tiền và góc nhìn phản trực giác',
    promptEn: 'Extract pain-point hook, costly mistake, and contrarian angle',
  },
  {
    id: 'coupon_cta',
    labelVi: '🎁 Mã giảm giá & CTA',
    labelEn: '🎁 Coupon & CTA',
    promptVi: 'Cắt đoạn chốt CTA, mã giảm giá độc quyền và hướng dẫn link ghim',
    promptEn: 'Extract closing CTA, exclusive coupon code, and pinned link callout',
  },
];

const PRESET_LIST: readonly OpusCaptionPresetId[] = [
  'opus_emerald_bounce',
  'hormozi_gold_punch',
  'split_seam_cinema',
  'minimal_founder_pill',
];

export function OpusClipAnythingBar({
  locale,
  value,
  onChange,
  onPresetSelect,
  selectedPreset = 'opus_emerald_bounce',
  deadAirTrimEnabled = true,
  onToggleDeadAirTrim,
}: OpusClipAnythingBarProps) {
  const inputId = useId();
  const isVi = locale === 'vi';

  return (
    <section
      data-testid="opus-clip-anything-bar"
      aria-label={isVi ? 'Thanh lọc khoảnh khắc & làm mượt video' : 'Clip-Anything & Smoothness Bar'}
      className="rounded-2xl border border-border bg-card p-4 shadow-sm space-y-4"
    >
      <div className="space-y-1.5">
        <label
          htmlFor={inputId}
          className="flex items-center gap-2 text-xs font-semibold text-foreground"
        >
          <SlidersHorizontal className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
          <span>
            {isVi
              ? 'Mô tả khoảnh khắc muốn cắt (Clip Anything)'
              : 'Describe moments to extract (Clip Anything)'}
          </span>
        </label>
        <input
          id={inputId}
          type="text"
          data-testid="opus-clip-prompt-input"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={
            isVi
              ? 'Ví dụ: Cắt đoạn demo bảng giá & kết quả chạy thật...'
              : 'E.g. Extract pricing demo & live output moments...'
          }
          className="w-full min-h-[44px] rounded-xl border border-border bg-background px-3.5 py-2 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        />
      </div>

      <div className="flex flex-wrap gap-2" role="group" aria-label={isVi ? 'Bộ lọc nhanh' : 'Quick Filters'}>
        {QUICK_FILTER_CHIPS.map((chip) => (
          <button
            key={chip.id}
            type="button"
            data-testid={`opus-chip-${chip.id}`}
            onClick={() => onChange(isVi ? chip.promptVi : chip.promptEn)}
            className="inline-flex min-h-[44px] items-center rounded-xl border border-border bg-background px-3 py-2 text-xs font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            {isVi ? chip.labelVi : chip.labelEn}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
        <button
          type="button"
          role="switch"
          aria-checked={deadAirTrimEnabled}
          data-testid="opus-deadair-toggle"
          onClick={() => onToggleDeadAirTrim?.(!deadAirTrimEnabled)}
          className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
            deadAirTrimEnabled
              ? 'border-emerald-500/30 bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
              : 'border-border bg-background text-muted-foreground hover:bg-muted'
          }`}
        >
          <Scissors className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{isVi ? 'Tự động cắt Dead-Air & từ đệm' : 'Dead-Air Auto-Trim'}</span>
          <span className="rounded-md bg-background/70 px-1.5 py-0.5 text-[11px] font-bold">
            {deadAirTrimEnabled ? (isVi ? 'BẬT' : 'ON') : isVi ? 'TẮT' : 'OFF'}
          </span>
        </button>

        <div
          className="flex flex-wrap items-center gap-1.5"
          role="group"
          aria-label={isVi ? 'Kiểu phụ đề động' : 'Kinetic Caption Style'}
        >
          <span className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground pr-1">
            <Type className="h-3.5 w-3.5" aria-hidden="true" />
            {isVi ? 'Phụ đề:' : 'Caption:'}
          </span>
          {PRESET_LIST.map((presetId) => {
            const spec = OPUS_CAPTION_PRESETS[presetId];
            const isSelected = selectedPreset === presetId;
            return (
              <button
                key={presetId}
                type="button"
                aria-pressed={isSelected}
                data-testid={`opus-preset-${presetId}`}
                onClick={() => onPresetSelect?.(presetId)}
                className={`inline-flex min-h-[44px] items-center rounded-xl border px-3 py-2 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                  isSelected
                    ? spec.badgeClassName
                    : 'border-border bg-background text-muted-foreground hover:bg-muted'
                }`}
              >
                {isVi ? spec.labelVi : spec.labelEn}
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
