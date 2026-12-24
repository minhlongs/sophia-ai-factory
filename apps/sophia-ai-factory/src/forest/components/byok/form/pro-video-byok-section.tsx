'use client';

/**
 * Optional Pro Video BYOK Enhancers Section (ScreenshotOne, Urlbox, Shotstack, Creatomate).
 *
 * Zero-COGS ($0.00 Sophia spend) customer-owned keys saved via `/api/user/byok`.
 * Uses Zen Design OS V2 semantic tokens, bilingual VI/EN copy, `min-h-[44px]`
 * touch targets, and per-provider async state without SSR hydration drift.
 *
 * @module forest/components/byok/form/pro-video-byok-section
 */

import React, { useEffect, useState } from 'react';
import { getCsrfHeaders } from '@/seed/security/use-csrf-token';
import {
  PRO_VIDEO_BYOK_PROVIDERS,
  validateProVideoByokKeyFormat,
  type ProVideoByokProvider,
} from '@/tree/byok/pro-video-provider-catalog';
import {
  ProVideoProviderCard,
  getProVideoValidationMessage,
} from './pro-video-provider-card';

export interface ProVideoByokSectionProps {
  readonly initialConfigured: readonly ProVideoByokProvider[];
  readonly locale?: 'vi' | 'en';
}

export function ProVideoByokSection({ initialConfigured, locale }: ProVideoByokSectionProps) {
  const [detectedLocale, setDetectedLocale] = useState<'vi' | 'en'>(locale ?? 'vi');
  const activeLocale = locale ?? detectedLocale;
  const isVi = activeLocale === 'vi';

  const [configured, setConfigured] = useState<ProVideoByokProvider[]>([...initialConfigured]);
  const [inputs, setInputs] = useState<Partial<Record<ProVideoByokProvider, string>>>({});
  const [busyMap, setBusyMap] = useState<Partial<Record<ProVideoByokProvider, boolean>>>({});
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    if (locale) return;
    if (typeof document !== 'undefined' && document.documentElement.lang?.startsWith('en')) {
      setDetectedLocale('en');
    }
  }, [locale]);

  const setProviderBusy = (provider: ProVideoByokProvider, busy: boolean) => {
    setBusyMap((prev) => ({ ...prev, [provider]: busy }));
  };

  async function handleSave(e: React.FormEvent, provider: ProVideoByokProvider) {
    e.preventDefault();
    const check = validateProVideoByokKeyFormat(provider, inputs[provider] ?? '');
    if (!check.ok) {
      setFeedback({ kind: 'err', text: getProVideoValidationMessage(check.code, activeLocale) });
      return;
    }
    setProviderBusy(provider, true);
    setFeedback(null);
    try {
      const res = await fetch('/api/user/byok', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getCsrfHeaders() },
        body: JSON.stringify({ provider, key: check.trimmedKey }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        setFeedback({ kind: 'err', text: body.error ?? (isVi ? 'Lưu khóa thất bại' : 'Failed to save key') });
        return;
      }
      setConfigured((prev) => (prev.includes(provider) ? prev : [...prev, provider]));
      setInputs((prev) => ({ ...prev, [provider]: '' }));
      setFeedback({ kind: 'ok', text: isVi ? `Đã lưu khóa ${provider}` : `Saved ${provider} key` });
    } catch {
      setFeedback({ kind: 'err', text: isVi ? 'Lỗi kết nối mạng' : 'Network error' });
    } finally {
      setProviderBusy(provider, false);
    }
  }

  async function handleDelete(provider: ProVideoByokProvider) {
    setProviderBusy(provider, true);
    setFeedback(null);
    try {
      const res = await fetch('/api/user/byok', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json', ...getCsrfHeaders() },
        body: JSON.stringify({ provider }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        setFeedback({ kind: 'err', text: body.error ?? (isVi ? 'Xóa khóa thất bại' : 'Failed to remove key') });
        return;
      }
      setConfigured((prev) => prev.filter((item) => item !== provider));
      setFeedback({ kind: 'ok', text: isVi ? `Đã xóa khóa ${provider}` : `Removed ${provider} key` });
    } catch {
      setFeedback({ kind: 'err', text: isVi ? 'Lỗi kết nối mạng' : 'Network error' });
    } finally {
      setProviderBusy(provider, false);
    }
  }

  return (
    <section
      aria-label={isVi ? 'Nâng Cấp Pro Video BYOK (Tùy Chọn)' : 'Optional Pro Video BYOK Enhancers'}
      className="space-y-4 rounded-2xl border border-border bg-card p-5 text-foreground"
    >
      <div className="space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-base font-semibold tracking-tight text-foreground">
            {isVi ? 'Nâng Cấp Pro Video BYOK (Tùy Chọn)' : 'Optional Pro Video BYOK Enhancers'}
          </h2>
          <span className="rounded-full border border-border bg-primary/10 px-2.5 py-0.5 font-mono text-[11px] font-medium text-primary">
            $0.00 Sophia COGS
          </span>
        </div>
        <p className="text-xs text-muted-foreground">
          {isVi
            ? 'Không bắt buộc. Nhập khóa riêng nếu bạn muốn quay cuộn trang SaaS 60fps hoặc dựng đa lớp trên cloud cho Telegram Bot.'
            : 'Optional enhancers. Add your own keys to unlock 60fps live SaaS scroll capture or headless cloud multi-layer NLE.'}
        </p>
      </div>

      {feedback ? (
        <div
          role={feedback.kind === 'err' ? 'alert' : 'status'}
          className={`rounded-xl border px-3.5 py-2.5 text-xs ${
            feedback.kind === 'err'
              ? 'border-destructive/30 bg-destructive/10 text-destructive'
              : 'border-border bg-primary/10 text-primary'
          }`}
        >
          {feedback.text}
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        {PRO_VIDEO_BYOK_PROVIDERS.map((provider) => (
          <ProVideoProviderCard
            key={provider}
            provider={provider}
            activeLocale={activeLocale}
            isConfigured={configured.includes(provider)}
            isBusy={Boolean(busyMap[provider])}
            value={inputs[provider] ?? ''}
            onChange={(val) => setInputs((prev) => ({ ...prev, [provider]: val }))}
            onSave={(e) => void handleSave(e, provider)}
            onDelete={() => void handleDelete(provider)}
          />
        ))}
      </div>
    </section>
  );
}
