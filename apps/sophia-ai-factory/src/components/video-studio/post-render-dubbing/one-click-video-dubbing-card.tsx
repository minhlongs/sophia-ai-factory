/**
 * 1-Click Post-Render AI Video Dubbing Card (12 Global Buyer Markets)
 *
 * Lets creators select up to 4 target global buyer markets, lock KOL voice gender,
 * dispatch localized video dubbing + market-isolated tracking links via 1-Key FAL_KEY,
 * and copy each market's `planId` & `/api/track/[id]` link.
 *
 * Zen Design OS V2.1.0: bilingual VI/EN, >= 44px touch targets, 4 async states, 0 raw hex colors.
 * @module components/video-studio/post-render-dubbing/one-click-video-dubbing-card
 */

'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  Globe,
  Loader2,
  Mic,
} from 'lucide-react';
import {
  dispatchLocalizedVideoDubBatchAction,
  type LocalizedDubMarketDispatchItem,
} from '@/forest/actions/post-render-dubbing-actions';
import {
  GLOBAL_VIDEO_LANGUAGE_SPECS,
  type GlobalVideoLocale,
} from '@/seed/i18n/global-video-languages';
import {
  ESTIMATED_DUB_BYOK_COST_USD,
  MAX_DUB_BATCH_MARKETS,
  type DubBrollMode,
  type DubNiche,
  type DubSpeakerGender,
} from '@/tree/video/post-render-dubbing';

export interface OneClickVideoDubbingCardProps {
  readonly basePlanId: string;
  readonly productName: string;
  readonly productUrl: string;
  readonly niche: DubNiche;
  readonly affiliateCode: string;
  readonly vanityCoupon?: string | null;
  readonly sourceLocale?: GlobalVideoLocale;
  readonly personaId?: string;
  readonly brollMode?: DubBrollMode;
  readonly locale: 'vi' | 'en';
}

type DubbingCardState =
  | { readonly status: 'idle' }
  | { readonly status: 'loading' }
  | {
      readonly status: 'success';
      readonly dispatchedCount: number;
      readonly failedCount: number;
      readonly totalEstimatedByokCostUsd: number;
      readonly results: readonly LocalizedDubMarketDispatchItem[];
    }
  | { readonly status: 'error'; readonly message: string };

const MARKET_ORDER: readonly GlobalVideoLocale[] = [
  'en', 'ja', 'ko', 'de', 'es', 'pt', 'fr', 'zh', 'id', 'th', 'hi', 'vi',
];

const DUBBING_COPY = {
  vi: {
    title: 'Lồng Tiếng AI 12 Thị Trường Toàn Cầu (1-Click)',
    subtitle: 'Chọn tối đa 4 thị trường RPM cao để nhân bản video bản địa + link tracking SubID tách riêng trên 1 khóa FAL_KEY ($0/tháng phí thuê bao ngoài).',
    marketLabel: 'Chọn tối đa 4 thị trường đích',
    sourceTag: 'Gốc',
    voiceLabel: 'Khóa giới tính giọng KOL',
    voiceMale: 'Giữ giọng Nam KOL',
    voiceFemale: 'Giữ giọng Nữ KOL',
    cta: '🌍 Lồng Tiếng & Nhân Bản Link Tracking (1-Click)',
    loading: 'Đang khởi chạy lệnh lồng tiếng & tạo link tracking…',
    selectPrompt: 'Chọn ít nhất 1 thị trường để bắt đầu.',
    networkError: 'Không thể kết nối máy chủ lồng tiếng. Vui lòng thử lại.',
    copyLink: 'Chép link',
    copied: 'Đã chép',
    badge: {
      idle: '1-Key FAL Sẵn sàng',
      loading: 'Đang khởi chạy',
      success: 'Đã khởi chạy',
      error: 'Cần xử lý',
    },
  },
  en: {
    title: '1-Click AI Video Dubbing (12 Global Markets)',
    subtitle: 'Select up to 4 high-RPM buyer markets to dub localized audio + mint market-isolated tracking links on your existing 1-Key FAL_KEY ($0/mo extra subscriptions).',
    marketLabel: 'Select up to 4 target markets',
    sourceTag: 'Source',
    voiceLabel: 'Lock KOL voice gender',
    voiceMale: 'Lock Male KOL Voice',
    voiceFemale: 'Lock Female KOL Voice',
    cta: '🌍 Dub Video & Clone Tracking Links (1-Click)',
    loading: 'Dispatching localized dubs & tracking links…',
    selectPrompt: 'Select at least 1 target market to continue.',
    networkError: 'Unable to reach the video dubbing service. Please try again.',
    copyLink: 'Copy link',
    copied: 'Copied',
    badge: {
      idle: '1-Key FAL Ready',
      loading: 'Dispatching',
      success: 'Dispatched',
      error: 'Action needed',
    },
  },
} as const;

function DubbingMarketGrid(props: {
  readonly sourceLocale: GlobalVideoLocale;
  readonly selectedLocales: readonly GlobalVideoLocale[];
  readonly disabled: boolean;
  readonly sourceTag: string;
  readonly onToggle: (code: GlobalVideoLocale) => void;
}) {
  const { sourceLocale, selectedLocales, disabled, sourceTag, onToggle } = props;
  return (
    <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-6">
      {MARKET_ORDER.map((code) => {
        const spec = GLOBAL_VIDEO_LANGUAGE_SPECS[code];
        const isSource = code === sourceLocale;
        const isSelected = selectedLocales.includes(code);
        const atLimit = !isSelected && selectedLocales.length >= MAX_DUB_BATCH_MARKETS;
        return (
          <button
            key={code}
            type="button"
            disabled={isSource || atLimit || disabled}
            aria-pressed={isSelected}
            onClick={() => onToggle(code)}
            className={`inline-flex min-h-[44px] items-center justify-center gap-1 rounded-xl border px-2 py-1.5 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
              isSelected
                ? 'border-primary bg-primary/10 text-primary'
                : 'border-border bg-background text-foreground hover:bg-muted'
            }`}
          >
            <span aria-hidden="true">{spec.flagEmoji}</span>
            <span>{code.toUpperCase()}</span>
            {isSource && (
              <span className="text-[10px] font-normal text-muted-foreground">({sourceTag})</span>
            )}
          </button>
        );
      })}
    </div>
  );
}

function DubbingResultsList(props: {
  readonly state: Extract<DubbingCardState, { status: 'success' }>;
  readonly locale: 'vi' | 'en';
  readonly copiedKey: string | null;
  readonly onCopy: (key: string, value: string) => void;
}) {
  const { state, locale, copiedKey, onCopy } = props;
  const copy = DUBBING_COPY[locale];
  const isVi = locale === 'vi';
  return (
    <div className="mt-3 space-y-2 rounded-xl border border-border bg-muted/40 p-3">
      <p className="text-xs font-semibold text-foreground">
        {isVi
          ? `Đã khởi chạy ${state.dispatchedCount}/${state.results.length} thị trường (~$${state.totalEstimatedByokCostUsd.toFixed(2)} BYOK)`
          : `Dispatched ${state.dispatchedCount}/${state.results.length} markets (~$${state.totalEstimatedByokCostUsd.toFixed(2)} BYOK)`}
      </p>
      <ul className="space-y-2">
        {state.results.map((item) => {
          const spec = GLOBAL_VIDEO_LANGUAGE_SPECS[item.targetLocale];
          const isCopied = copiedKey === item.subId;
          return (
            <li
              key={item.subId}
              className="flex flex-col gap-2 rounded-lg border border-border bg-background p-2.5 text-xs sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0 space-y-0.5">
                <div className="flex items-center gap-1.5 font-semibold text-foreground">
                  <span aria-hidden="true">{spec.flagEmoji}</span>
                  <span>{isVi ? spec.labelVi : spec.labelEn}</span>
                  <span className="font-mono text-[11px] text-muted-foreground">
                    {item.planId ?? item.subId}
                  </span>
                </div>
                {item.success && item.trackedUrl ? (
                  <p className="truncate font-mono text-[11px] text-muted-foreground">
                    {item.trackedUrl}
                  </p>
                ) : (
                  <p className="text-[11px] text-destructive">{item.error}</p>
                )}
              </div>
              {item.success && item.trackedUrl && (
                <button
                  type="button"
                  onClick={() => onCopy(item.subId, item.trackedUrl!)}
                  className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-muted"
                >
                  {isCopied ? (
                    <><Check className="h-3.5 w-3.5 text-primary" aria-hidden="true" />{copy.copied}</>
                  ) : (
                    <><Copy className="h-3.5 w-3.5 text-primary" aria-hidden="true" />{copy.copyLink}</>
                  )}
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function VoiceGenderSelector(props: {
  readonly speakerGender: DubSpeakerGender;
  readonly disabled: boolean;
  readonly label: string;
  readonly maleLabel: string;
  readonly femaleLabel: string;
  readonly onChange: (gender: DubSpeakerGender) => void;
}) {
  const { speakerGender, disabled, label, maleLabel, femaleLabel, onChange } = props;
  const pillClass = (active: boolean) =>
    `inline-flex min-h-[44px] items-center justify-center rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
      active
        ? 'border-primary bg-primary/10 text-primary'
        : 'border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground'
    }`;
  return (
    <div className="mt-3 space-y-1.5">
      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground">
        <Mic className="h-3 w-3 text-primary" aria-hidden="true" />
        {label}
      </span>
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          disabled={disabled}
          aria-pressed={speakerGender === 'male'}
          onClick={() => onChange('male')}
          className={pillClass(speakerGender === 'male')}
        >
          {maleLabel}
        </button>
        <button
          type="button"
          disabled={disabled}
          aria-pressed={speakerGender === 'female'}
          onClick={() => onChange('female')}
          className={pillClass(speakerGender === 'female')}
        >
          {femaleLabel}
        </button>
      </div>
    </div>
  );
}

export function OneClickVideoDubbingCard({
  basePlanId,
  productName,
  productUrl,
  niche,
  affiliateCode,
  vanityCoupon,
  sourceLocale = 'vi',
  personaId,
  brollMode = 'standard_4beat',
  locale,
}: OneClickVideoDubbingCardProps) {
  const isVi = locale === 'vi';
  const copy = DUBBING_COPY[locale];
  const [selectedLocales, setSelectedLocales] = useState<GlobalVideoLocale[]>(() =>
    sourceLocale === 'en' ? ['ja', 'de'] : ['en', 'ja'],
  );
  const [speakerGender, setSpeakerGender] = useState<DubSpeakerGender>('female');
  const [state, setState] = useState<DubbingCardState>({ status: 'idle' });
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const inFlightRef = useRef(false);
  const requestIdRef = useRef(0);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    requestIdRef.current += 1;
    inFlightRef.current = false;
    setState({ status: 'idle' });
    setSelectedLocales((prev) => prev.filter((item) => item !== sourceLocale));
  }, [basePlanId, sourceLocale]);

  useEffect(() => () => {
    if (copyTimerRef.current !== null) clearTimeout(copyTimerRef.current);
  }, []);

  const unitCostUsd = ESTIMATED_DUB_BYOK_COST_USD[brollMode];
  const estimatedTotalUsd = Math.round(selectedLocales.length * unitCostUsd * 100) / 100;

  const toggleMarket = (code: GlobalVideoLocale) => {
    if (code === sourceLocale) return;
    setSelectedLocales((prev) => {
      if (prev.includes(code)) return prev.filter((item) => item !== code);
      if (prev.length >= MAX_DUB_BATCH_MARKETS) return prev;
      return [...prev, code];
    });
  };

  const handleDispatch = async () => {
    if (inFlightRef.current || selectedLocales.length === 0) return;
    inFlightRef.current = true;
    const reqId = ++requestIdRef.current;
    setState({ status: 'loading' });

    try {
      const res = await dispatchLocalizedVideoDubBatchAction({
        basePlanId, productName, productUrl, niche, affiliateCode, vanityCoupon,
        sourceLocale, targetLocales: selectedLocales, speakerGender, personaId, brollMode, uiLocale: locale,
      });
      if (reqId !== requestIdRef.current) return;
      if (!res.success) {
        setState({ status: 'error', message: res.error });
        return;
      }
      setState({
        status: 'success',
        dispatchedCount: res.dispatchedCount,
        failedCount: res.failedCount,
        totalEstimatedByokCostUsd: res.totalEstimatedByokCostUsd,
        results: res.results,
      });
    } catch {
      if (reqId !== requestIdRef.current) return;
      setState({ status: 'error', message: copy.networkError });
    } finally {
      if (reqId === requestIdRef.current) inFlightRef.current = false;
    }
  };

  const handleCopy = async (key: string, value: string) => {
    if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      if (copyTimerRef.current !== null) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => {
        setCopiedKey((current) => (current === key ? null : current));
        copyTimerRef.current = null;
      }, 1800);
    } catch {
      // Ignore clipboard permission denial
    }
  };

  return (
    <section
      aria-label={copy.title}
      className="rounded-2xl border border-border bg-card p-4 text-foreground shadow-sm"
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1">
          <h4 className="flex items-center gap-1.5 text-sm font-semibold tracking-tight text-foreground">
            <Globe className="h-4 w-4 text-primary" aria-hidden="true" />
            {copy.title}
          </h4>
          <p className="text-xs text-muted-foreground">{copy.subtitle}</p>
        </div>
        <span
          role="status"
          aria-live="polite"
          className="inline-flex shrink-0 items-center gap-1 rounded-full border border-border bg-muted px-2.5 py-0.5 text-[11px] font-medium text-foreground"
        >
          {state.status === 'loading' && <Loader2 className="h-3 w-3 animate-spin text-primary" aria-hidden="true" />}
          {state.status === 'success' && <CheckCircle2 className="h-3 w-3 text-primary" aria-hidden="true" />}
          {state.status === 'error' && <AlertCircle className="h-3 w-3 text-destructive" aria-hidden="true" />}
          {copy.badge[state.status]}
        </span>
      </div>

      <div className="mt-3 space-y-2">
        <div className="flex items-center justify-between text-[11px] font-medium text-muted-foreground">
          <span>{copy.marketLabel}</span>
          <span className="tabular-nums text-foreground">
            {selectedLocales.length}/{MAX_DUB_BATCH_MARKETS}
          </span>
        </div>
        <DubbingMarketGrid
          sourceLocale={sourceLocale}
          selectedLocales={selectedLocales}
          disabled={state.status === 'loading'}
          sourceTag={copy.sourceTag}
          onToggle={toggleMarket}
        />
      </div>

      <VoiceGenderSelector
        speakerGender={speakerGender}
        disabled={state.status === 'loading'}
        label={copy.voiceLabel}
        maleLabel={copy.voiceMale}
        femaleLabel={copy.voiceFemale}
        onChange={setSpeakerGender}
      />

      <p className="mt-3 text-[11px] tabular-nums text-muted-foreground">
        {isVi
          ? `Ước tính chi phí BYOK FAL_KEY: ~$${estimatedTotalUsd.toFixed(2)} (${selectedLocales.length} thị trường × $${unitCostUsd.toFixed(2)}).`
          : `Estimated FAL_KEY BYOK cost: ~$${estimatedTotalUsd.toFixed(2)} (${selectedLocales.length} markets × $${unitCostUsd.toFixed(2)}).`}
      </p>

      {state.status === 'error' && (
        <div
          role="alert"
          className="mt-3 flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <p className="font-medium">{state.message}</p>
        </div>
      )}

      <div className="mt-3">
        <button
          type="button"
          disabled={state.status === 'loading' || selectedLocales.length === 0}
          aria-busy={state.status === 'loading'}
          onClick={() => void handleDispatch()}
          className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-xs font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {state.status === 'loading' ? (
            <><Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />{copy.loading}</>
          ) : selectedLocales.length === 0 ? (
            copy.selectPrompt
          ) : (
            copy.cta
          )}
        </button>
      </div>

      {state.status === 'success' && (
        <DubbingResultsList
          state={state}
          locale={locale}
          copiedKey={copiedKey}
          onCopy={(key, value) => void handleCopy(key, value)}
        />
      )}
    </section>
  );
}
