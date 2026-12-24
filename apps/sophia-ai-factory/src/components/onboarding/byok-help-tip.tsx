'use client';

/**
 * ByokHelpTip — inline collapsible guide for non-tech users.
 * Shown below each API key input in the Setup Wizard.
 * Props: provider ('fal-ai' | 'openrouter' | 'elevenlabs' | 'd-id' | 'nowpayments')
 *
 * Screenshot images are OPTIONAL placeholders — if the PNG doesn't exist
 * the img element simply fails silently (hidden via onError state).
 */

import React, { useState } from 'react';
import { ChevronDown, ChevronUp, ExternalLink } from 'lucide-react';
import { useTranslations } from 'next-intl';

export type ByokProvider = 'fal-ai' | 'openrouter' | 'elevenlabs' | 'd-id' | 'nowpayments';

interface ByokHelpTipProps {
  provider: ByokProvider;
  defaultOpen?: boolean;
}

/** Returns the i18n sub-key for a given provider (d-id → dId for JSON key). */
function providerKey(provider: Exclude<ByokProvider, 'fal-ai'>): string {
  if (provider === 'd-id') return 'dId';
  return provider;
}

type HelpKeys = 'openrouter.title' | 'openrouter.step1' | 'openrouter.step2' | 'openrouter.step3' | 'openrouter.signupUrl'
  | 'elevenlabs.title' | 'elevenlabs.step1' | 'elevenlabs.step2' | 'elevenlabs.step3' | 'elevenlabs.signupUrl'
  | 'dId.title' | 'dId.step1' | 'dId.step2' | 'dId.step3' | 'dId.signupUrl'
  | 'nowpayments.title' | 'nowpayments.step1' | 'nowpayments.step2' | 'nowpayments.step3' | 'nowpayments.signupUrl'
  | 'toggleShow' | 'toggleHide';

function FalAiBuyingGuide({ open, onToggle }: { open: boolean; onToggle: () => void }) {
  return (
    <div
      data-testid="fal-ai-buying-guide"
      className="mt-1 rounded-lg border border-primary/25 bg-card text-sm"
    >
      <button
        type="button"
        onClick={onToggle}
        className="flex w-full min-h-[44px] items-center justify-between gap-2 px-3 py-2 text-left text-foreground hover:bg-muted/40 transition-colors rounded-lg"
        aria-expanded={open}
      >
        <span className="font-semibold text-xs text-primary-text">
          {open
            ? 'Ẩn hướng dẫn 60 giây mua & nạp $10 FAL_KEY / Hide 60s FAL_KEY Guide'
            : 'Hướng dẫn 60 giây: Mua & Nạp $10 Ví Đơn FAL_KEY ($0/tháng) / 60s 1-Key FAL_KEY Buying Guide'}
        </span>
        {open ? (
          <ChevronUp className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        ) : (
          <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        )}
      </button>

      {open && (
        <div className="border-t border-border px-3 pb-3 pt-2.5 space-y-2.5">
          <p className="font-semibold text-xs text-foreground">
            Hướng dẫn Mua &amp; Nạp $10 Không Đọng Vốn (Không Cần Thuê Bao HeyGen / ElevenLabs / TopView)
          </p>
          <ol className="space-y-1.5 text-xs text-muted-foreground list-decimal list-inside leading-relaxed">
            <li>
              Đăng nhập <span className="font-medium text-foreground">fal.ai</span> bằng Google hoặc GitHub (miễn phí tạo tài khoản, $0 phí tháng).
            </li>
            <li>
              Vào{' '}
              <a
                href="https://fal.ai/dashboard/billing"
                target="_blank"
                rel="noopener noreferrer"
                className="font-mono text-primary-text hover:underline"
              >
                fal.ai/dashboard/billing
              </a>{' '}
              nạp đúng <span className="font-semibold text-foreground">$10 Pay-As-You-Go</span> &amp;{' '}
              <span className="font-semibold text-foreground">TẮT Auto-Topup</span> để không bị trừ tiền tự động.
            </li>
            <li>
              Vào{' '}
              <a
                href="https://fal.ai/dashboard/keys"
                target="_blank"
                rel="noopener noreferrer"
                className="font-mono text-primary-text hover:underline"
              >
                fal.ai/dashboard/keys
              </a>{' '}
              bấm <span className="font-semibold text-foreground">Add Key</span> (chọn{' '}
              <span className="font-mono text-foreground">Scope: API</span>) và copy chuỗi{' '}
              <span className="font-mono text-foreground">key_id:key_secret</span>.
            </li>
            <li>
              Dán chuỗi <span className="font-mono text-foreground">key_id:key_secret</span> vào ô trên — chạy trọn bộ{' '}
              <span className="font-medium text-foreground">
                Kịch bản + Giọng đọc + KOL Trung Quốc Kling Avatar v2 / OmniHuman v2 + B-Roll
              </span>{' '}
              (~$0.33/video = ~28–30 video/$10, $0 phí tháng!).
            </li>
          </ol>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <a
              href="https://fal.ai/dashboard/billing"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs text-primary-text hover:underline font-medium"
            >
              1. fal.ai/dashboard/billing ($10 Top-up)
              <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </a>
            <a
              href="https://fal.ai/dashboard/keys"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs text-primary-text hover:underline font-medium"
            >
              2. fal.ai/dashboard/keys (Add Key · API)
              <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </a>
          </div>
        </div>
      )}
    </div>
  );
}

export function ByokHelpTip({ provider, defaultOpen = false }: ByokHelpTipProps) {
  const t = useTranslations('onboarding.byok.help');
  const [open, setOpen] = useState(defaultOpen);
  const [imgError, setImgError] = useState(false);

  if (provider === 'fal-ai') {
    return <FalAiBuyingGuide open={open} onToggle={() => setOpen((prev) => !prev)} />;
  }

  const pKey = providerKey(provider);
  const imageSrc = `/byok-guide/${provider}.png`;

  return (
    <div className="mt-1 rounded-lg border border-border bg-muted/30 text-sm">
      {/* Toggle button */}
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="flex w-full min-h-[44px] items-center justify-between px-3 py-2 text-muted-foreground hover:text-foreground transition-colors"
        aria-expanded={open}
      >
        <span className="font-medium text-xs">
          {open ? t('toggleHide' as HelpKeys) : t('toggleShow' as HelpKeys)}
        </span>
        {open ? (
          <ChevronUp className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        ) : (
          <ChevronDown className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        )}
      </button>

      {/* Accordion content */}
      {open && (
        <div className="border-t border-border px-3 pb-3 pt-2 space-y-2">
          <p className="font-semibold text-xs text-foreground">
            {t(`${pKey}.title` as HelpKeys)}
          </p>

          {/* 3-step guide */}
          <ol className="space-y-1 text-xs text-muted-foreground list-decimal list-inside">
            <li>{t(`${pKey}.step1` as HelpKeys)}</li>
            <li>{t(`${pKey}.step2` as HelpKeys)}</li>
            <li>{t(`${pKey}.step3` as HelpKeys)}</li>
          </ol>

          {/* Official signup link */}
          <a
            href={t(`${pKey}.signupUrl` as HelpKeys)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-xs text-primary hover:underline font-medium"
          >
            {t(`${pKey}.signupUrl` as HelpKeys)}
            <ExternalLink className="h-3 w-3" aria-hidden="true" />
          </a>

          {/* Screenshot — hidden if PNG not yet uploaded */}
          {!imgError && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={imageSrc}
              alt={`${provider} key screenshot guide`}
              className="mt-2 w-full max-h-28 object-cover object-top rounded-md border border-border"
              onError={() => setImgError(true)}
              loading="lazy"
            />
          )}
        </div>
      )}
    </div>
  );
}
