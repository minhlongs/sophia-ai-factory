'use client';

/**
 * Individual Optional Pro Video BYOK Provider Card.
 *
 * Strictly semantic Zen Design OS V2 tokens, bilingual VI/EN copy & validation
 * messages, and `min-h-[44px]` touch targets.
 *
 * @module forest/components/byok/form/pro-video-provider-card
 */

import React from 'react';
import { Clapperboard, ExternalLink, Film, Loader2, MonitorPlay, Sparkles, Trash2 } from 'lucide-react';
import {
  PRO_VIDEO_BYOK_CATALOG,
  validateProVideoByokKeyFormat,
  type ProVideoByokKeyValidationErrorCode,
  type ProVideoByokProvider,
} from '@/tree/byok/pro-video-provider-catalog';

const PRO_ICONS: Readonly<Record<ProVideoByokProvider, React.ComponentType<{ className?: string }>>> = {
  screenshotone: MonitorPlay,
  urlbox: Sparkles,
  shotstack: Clapperboard,
  creatomate: Film,
};

const CARD_COPY = {
  vi: {
    configured: 'Đã cấu hình',
    optional: 'Tùy chọn',
    docs: 'Hướng dẫn lấy khóa',
    placeholder: 'Dán khóa API (tối thiểu 12 ký tự)...',
    update: 'Cập nhật khóa',
    save: 'Lưu khóa',
    removePrefix: 'Xóa khóa',
  },
  en: {
    configured: 'Configured',
    optional: 'Optional',
    docs: 'API key docs',
    placeholder: 'Paste API key (min 12 chars)...',
    update: 'Update Key',
    save: 'Save Key',
    removePrefix: 'Remove key',
  },
} as const;

const VALIDATION_ERROR_COPY: Readonly<
  Record<'vi' | 'en', Readonly<Record<ProVideoByokKeyValidationErrorCode, string>>>
> = {
  vi: {
    EMPTY_KEY: 'Vui lòng nhập khóa API.',
    URL_PASTED_INSTEAD_OF_KEY: 'Hãy dán khóa API thay vì đường dẫn URL.',
    KEY_TOO_LONG: 'Khóa API vượt quá độ dài tối đa 512 ký tự.',
    WHITESPACE_OR_CONTROL_CHARS: 'Khóa API không được chứa khoảng trắng hoặc ký tự đặc biệt.',
    KEY_TOO_SHORT: 'Khóa API phải có ít nhất 12 ký tự.',
  },
  en: {
    EMPTY_KEY: 'API key cannot be empty.',
    URL_PASTED_INSTEAD_OF_KEY: 'Paste your API key rather than a web URL.',
    KEY_TOO_LONG: 'API key must not exceed 512 characters.',
    WHITESPACE_OR_CONTROL_CHARS: 'API key must contain only printable ASCII without spaces.',
    KEY_TOO_SHORT: 'API key must be at least 12 characters.',
  },
};

export function getProVideoValidationMessage(
  code: ProVideoByokKeyValidationErrorCode,
  locale: 'vi' | 'en',
): string {
  return VALIDATION_ERROR_COPY[locale][code];
}

export interface ProVideoProviderCardProps {
  readonly provider: ProVideoByokProvider;
  readonly activeLocale: 'vi' | 'en';
  readonly isConfigured: boolean;
  readonly isBusy: boolean;
  readonly value: string;
  readonly onChange: (value: string) => void;
  readonly onSave: (e: React.FormEvent) => void;
  readonly onDelete: () => void;
}

export function ProVideoProviderCard({
  provider,
  activeLocale,
  isConfigured,
  isBusy,
  value,
  onChange,
  onSave,
  onDelete,
}: ProVideoProviderCardProps) {
  const copy = CARD_COPY[activeLocale];
  const spec = PRO_VIDEO_BYOK_CATALOG[provider];
  const Icon = PRO_ICONS[provider];
  const validation = value.trim() ? validateProVideoByokKeyFormat(provider, value) : null;
  const invalidMessage =
    validation && !validation.ok ? getProVideoValidationMessage(validation.code, activeLocale) : null;
  const badgeClass = isConfigured
    ? 'border-primary/40 bg-primary/10 text-primary'
    : 'border-border bg-muted text-muted-foreground';

  return (
    <div className="flex flex-col justify-between gap-4 rounded-xl border border-border bg-background p-4">
      <div className="space-y-2">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="rounded-lg border border-border bg-muted p-2 text-primary">
              <Icon className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-foreground">{spec.label[activeLocale]}</h3>
              <p className="font-mono text-[11px] text-muted-foreground">
                ~{spec.estimatedCustomerCostPerVideoUsd}/video
              </p>
            </div>
          </div>
          <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${badgeClass}`}>
            {isConfigured ? copy.configured : copy.optional}
          </span>
        </div>
        <p className="text-xs text-muted-foreground">{spec.description[activeLocale]}</p>
        <a
          href={spec.docsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
        >
          {copy.docs}
          <ExternalLink className="h-3 w-3" aria-hidden="true" />
        </a>
      </div>

      <form onSubmit={onSave} className="space-y-2.5">
        <label htmlFor={`pro-byok-${provider}`} className="sr-only">
          {spec.label[activeLocale]}
        </label>
        <input
          id={`pro-byok-${provider}`}
          type="password"
          autoComplete="off"
          value={value}
          disabled={isBusy}
          onChange={(e) => onChange(e.target.value)}
          placeholder={copy.placeholder}
          aria-invalid={invalidMessage ? true : undefined}
          className="min-h-[44px] w-full rounded-xl border border-border bg-card px-3 font-mono text-xs text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none"
        />
        {invalidMessage ? (
          <p role="alert" className="text-xs text-destructive">
            {invalidMessage}
          </p>
        ) : null}
        <div className="flex items-center gap-2">
          <button
            type="submit"
            disabled={isBusy || !validation?.ok}
            className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-xs font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-50"
          >
            {isBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : null}
            {isConfigured ? copy.update : copy.save}
          </button>
          {isConfigured ? (
            <button
              type="button"
              disabled={isBusy}
              onClick={onDelete}
              aria-label={`${copy.removePrefix} ${provider}`}
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-border bg-card px-3 text-destructive transition-colors hover:bg-muted disabled:opacity-50"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
            </button>
          ) : null}
        </div>
      </form>
    </div>
  );
}
