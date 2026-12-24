/**
 * 1-Click Viral Cover Thumbnail Finisher Card (9:16 Shorts + 16:9 YouTube CTR).
 * Uses Flux BYOK (`fal.ai`), 0 Bytes stored on Sophia R2.
 * Zen Design OS V2.1.0: all 4 visible async CTA states, >= 44px touch targets, semantic tokens only.
 * @module components/niche-studio/viral-cover-thumbnail-card
 */

'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Image as ImageIcon,
  Link2,
  Loader2,
  Monitor,
  RefreshCw,
  Smartphone,
} from 'lucide-react';
import {
  generateViralCoverThumbnailAction,
  type GenerateViralCoverThumbnailErrorCode,
  type GenerateViralCoverThumbnailInput,
  type ViralCoverThumbnailFormat,
} from '@/forest/actions/viral-thumbnail-actions';

export interface ViralCoverThumbnailCardProps {
  readonly productName: string;
  readonly productDomain?: string;
  readonly vanityCoupon?: string | null;
  readonly locale: 'vi' | 'en';
  readonly defaultFormat?: ViralCoverThumbnailFormat;
  readonly defaultProductUrl?: string;
  readonly defaultCtrHeadline?: string;
}

type ThumbnailCardState =
  | { readonly status: 'idle' }
  | { readonly status: 'loading' }
  | {
      readonly status: 'success';
      readonly imageUrl: string;
      readonly provider: string;
      readonly format: ViralCoverThumbnailFormat;
      readonly ctrHeadline?: string;
    }
  | { readonly status: 'error'; readonly message: string; readonly code?: GenerateViralCoverThumbnailErrorCode };

interface CardCopy {
  readonly title: string;
  readonly subtitle: string;
  readonly formatShorts: string;
  readonly formatYoutube: string;
  readonly productUrlLabel: string;
  readonly productUrlPlaceholder: string;
  readonly ctrHeadlineLabel: string;
  readonly ctrHeadlinePlaceholder: string;
  readonly cta: string;
  readonly loading: string;
  readonly invalidUrl: string;
  readonly networkError: string;
  readonly settingsHint: string;
  readonly openFullRes: string;
  readonly regenerate: string;
  readonly formatGroupLabel: string;
  readonly badge: Readonly<Record<ThumbnailCardState['status'], string>>;
}

const SHARED_LOCALE_COPY = {
  vi: {
    formatShorts: '📱 Ảnh Bìa Shorts 9:16',
    formatYoutube: '🖥️ Thumbnail YouTube 16:9 (CTR Cao)',
    productUrlLabel: 'Dán Link Sản Phẩm (https://...)',
    productUrlPlaceholder: 'https://product-domain.com/offer',
    ctrHeadlineLabel: 'Tiêu đề CTR xem trước (tối đa 64 ký tự — không vẽ chữ hỏng lên ảnh)',
    ctrHeadlinePlaceholder: 'VD: Tiết kiệm 3 giờ/ngày với AI',
    invalidUrl: 'URL ảnh bìa trả về không hợp lệ.',
    networkError: 'Không thể kết nối máy chủ tạo ảnh bìa. Vui lòng thử lại.',
    settingsHint: 'Mở Cài đặt -> BYOK Keys để thêm khóa fal.ai của bạn.',
    openFullRes: 'Mở / Tải Ảnh Bìa Full-Res',
    regenerate: 'Tạo mẫu khác',
    formatGroupLabel: 'Chọn tỷ lệ ảnh bìa',
    idleBadge: 'BYOK Sẵn sàng',
    loadingBadge: 'Đang tạo',
    errorBadge: 'Cần xử lý',
  },
  en: {
    formatShorts: '📱 9:16 Shorts Cover',
    formatYoutube: '🖥️ YouTube 16:9 Thumbnail (High CTR)',
    productUrlLabel: 'Paste Product Link (https://...)',
    productUrlPlaceholder: 'https://product-domain.com/offer',
    ctrHeadlineLabel: 'Optional CTR Badge Preview (max 64 chars — kept out of Flux prompt)',
    ctrHeadlinePlaceholder: 'e.g. Save 3 Hours/Day With AI',
    invalidUrl: 'Returned cover thumbnail URL is invalid.',
    networkError: 'Unable to reach the cover thumbnail generator. Please try again.',
    settingsHint: 'Open Settings -> BYOK Keys to add your fal.ai key.',
    openFullRes: 'Open / Download Full-Res Cover',
    regenerate: 'Regenerate',
    formatGroupLabel: 'Select thumbnail aspect ratio',
    idleBadge: 'BYOK Ready',
    loadingBadge: 'Generating',
    errorBadge: 'Action needed',
  },
} as const;

const FORMAT_SPECIFIC_COPY = {
  vi: {
    shorts_9x16: {
      title: 'Ảnh Bìa Viral 9:16 (Flux BYOK)',
      subtitle: 'Tạo ảnh bìa chuẩn Shorts/TikTok/Reels bằng ánh sáng tự nhiên 5400K trực tiếp từ fal.ai BYOK (0 byte lưu trên Sophia).',
      cta: 'Tạo Ảnh Bìa Viral 9:16 (Flux BYOK)',
      loading: 'Đang tạo ảnh bìa 9:16 bằng Flux BYOK…',
      successBadge: 'Sẵn sàng 9:16',
    },
    youtube_16x9: {
      title: 'Thumbnail YouTube 16:9 CTR Cao (Flux BYOK)',
      subtitle: 'Dán link sản phẩm để tạo thumbnail ngang 16:9 (1792×1024) ánh sáng tự nhiên 5400K trực tiếp từ fal.ai BYOK (0 byte lưu trên Sophia).',
      cta: 'Tạo Thumbnail YouTube 16:9 (Flux BYOK)',
      loading: 'Đang tạo thumbnail YouTube 16:9 bằng Flux BYOK…',
      successBadge: 'Sẵn sàng 16:9',
    },
  },
  en: {
    shorts_9x16: {
      title: '9:16 Viral Cover Thumbnail (Flux BYOK)',
      subtitle: 'Generate a 5400K daylight Shorts/TikTok/Reels cover directly via your fal.ai BYOK key (0 bytes stored on Sophia).',
      cta: 'Generate 9:16 Viral Cover (Flux BYOK)',
      loading: 'Generating 9:16 cover via Flux BYOK…',
      successBadge: '9:16 Ready',
    },
    youtube_16x9: {
      title: 'YouTube 16:9 High-CTR Thumbnail (Flux BYOK)',
      subtitle: 'Drop a product link to generate a 16:9 widescreen (1792×1024) 5400K daylight YouTube thumbnail directly via your fal.ai BYOK key.',
      cta: 'Generate YouTube 16:9 Thumbnail (Flux BYOK)',
      loading: 'Generating 16:9 YouTube thumbnail via Flux BYOK…',
      successBadge: '16:9 Ready',
    },
  },
} as const;

function getCardCopy(locale: 'vi' | 'en', format: ViralCoverThumbnailFormat): CardCopy {
  const shared = SHARED_LOCALE_COPY[locale];
  const specific = FORMAT_SPECIFIC_COPY[locale][format];
  return {
    ...shared,
    title: specific.title,
    subtitle: specific.subtitle,
    cta: specific.cta,
    loading: specific.loading,
    badge: {
      idle: shared.idleBadge,
      loading: shared.loadingBadge,
      success: specific.successBadge,
      error: shared.errorBadge,
    },
  };
}

function isSafeDisplayHttpsUrl(raw: string): boolean {
  try {
    return new URL(raw).protocol === 'https:';
  } catch {
    return false;
  }
}

function StatusBadgeIcon({ status }: { readonly status: ThumbnailCardState['status'] }) {
  if (status === 'loading') return <Loader2 className="h-3 w-3 animate-spin text-primary" aria-hidden="true" />;
  if (status === 'success') return <CheckCircle2 className="h-3 w-3 text-primary" aria-hidden="true" />;
  if (status === 'error') return <AlertCircle className="h-3 w-3 text-destructive" aria-hidden="true" />;
  return null;
}

function ThumbnailSuccessPreview(props: {
  readonly state: Extract<ThumbnailCardState, { status: 'success' }>;
  readonly productName: string;
  readonly locale: 'vi' | 'en';
  readonly copy: CardCopy;
  readonly onRegenerate: () => void;
}) {
  const { state, productName, locale, copy, onRegenerate } = props;
  const isYoutube = state.format === 'youtube_16x9';
  const altByFormat = {
    vi: isYoutube ? `Thumbnail YouTube 16:9 cho ${productName}` : `Ảnh bìa viral 9:16 cho ${productName}`,
    en: isYoutube ? `YouTube 16:9 thumbnail for ${productName}` : `9:16 viral cover thumbnail for ${productName}`,
  };
  return (
    <div className="mt-3 space-y-3">
      <div
        className={`relative mx-auto w-full overflow-hidden rounded-xl border border-border bg-muted ${
          isYoutube ? 'max-w-md' : 'max-w-[220px]'
        }`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={state.imageUrl}
          alt={altByFormat[locale]}
          className={isYoutube ? 'aspect-[16/9] w-full object-cover' : 'aspect-[9/16] w-full object-cover'}
          loading="lazy"
        />
        {state.ctrHeadline && (
          <div className="pointer-events-none absolute bottom-2 left-2 max-w-[85%] rounded-lg border border-border bg-background/90 px-2.5 py-1 text-xs font-bold tracking-tight text-foreground shadow-sm backdrop-blur-sm">
            {state.ctrHeadline}
          </div>
        )}
      </div>
      <div className="flex flex-col gap-2 sm:flex-row">
        <a
          href={state.imageUrl}
          target="_blank"
          rel="noopener noreferrer"
          download
          className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-xs font-semibold text-primary-foreground transition-opacity hover:opacity-90"
        >
          <ExternalLink className="h-4 w-4" aria-hidden="true" />
          {copy.openFullRes}
        </a>
        <button
          type="button"
          onClick={onRegenerate}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-border bg-background px-4 py-2.5 text-xs font-semibold text-foreground transition-colors hover:bg-muted"
        >
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          {copy.regenerate}
        </button>
      </div>
    </div>
  );
}

export function ViralCoverThumbnailCard({
  productName,
  productDomain,
  vanityCoupon,
  locale,
  defaultFormat = 'shorts_9x16',
  defaultProductUrl = '',
  defaultCtrHeadline = '',
}: ViralCoverThumbnailCardProps) {
  const [format, setFormat] = useState<ViralCoverThumbnailFormat>(defaultFormat);
  const [productUrlInput, setProductUrlInput] = useState(defaultProductUrl);
  const [ctrHeadlineInput, setCtrHeadlineInput] = useState(defaultCtrHeadline);
  const [state, setState] = useState<ThumbnailCardState>({ status: 'idle' });
  const inFlightRef = useRef(false);
  const requestIdRef = useRef(0);
  const copy = getCardCopy(locale, format);

  useEffect(() => {
    requestIdRef.current += 1;
    inFlightRef.current = false;
    setState({ status: 'idle' });
  }, [productName, productDomain, vanityCoupon]);

  const handleFormatChange = (nextFormat: ViralCoverThumbnailFormat) => {
    if (nextFormat === format) return;
    requestIdRef.current += 1;
    inFlightRef.current = false;
    setFormat(nextFormat);
    setState({ status: 'idle' });
  };

  const handleGenerate = async () => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    const reqId = ++requestIdRef.current;
    const activeFormat = format;
    const trimmedUrl = productUrlInput.trim();
    const trimmedHeadline = activeFormat === 'youtube_16x9' ? ctrHeadlineInput.trim() : '';
    setState({ status: 'loading' });

    const payload: GenerateViralCoverThumbnailInput = {
      productName,
      productDomain,
      vanityCoupon,
      locale,
      ...(activeFormat === 'youtube_16x9' ? { format: 'youtube_16x9' } : {}),
      ...(trimmedUrl ? { productUrl: trimmedUrl } : {}),
      ...(trimmedHeadline ? { ctrHeadline: trimmedHeadline } : {}),
    };

    try {
      const res = await generateViralCoverThumbnailAction(payload);
      if (reqId !== requestIdRef.current) return;
      if (!res.success) {
        setState({ status: 'error', message: res.error, code: res.code });
        return;
      }
      if (!isSafeDisplayHttpsUrl(res.imageUrl)) {
        setState({ status: 'error', message: copy.invalidUrl, code: 'UNSAFE_IMAGE_URL' });
        return;
      }
      setState({
        status: 'success',
        imageUrl: res.imageUrl,
        provider: res.provider,
        format: res.format ?? activeFormat,
        ...(trimmedHeadline ? { ctrHeadline: trimmedHeadline } : {}),
      });
    } catch {
      if (reqId !== requestIdRef.current) return;
      setState({ status: 'error', message: copy.networkError });
    } finally {
      if (reqId === requestIdRef.current) inFlightRef.current = false;
    }
  };

  const showDropLinkInput = !productDomain || Boolean(productUrlInput) || format === 'youtube_16x9';

  return (
    <section aria-label={copy.title} className="rounded-2xl border border-border bg-card p-4 text-foreground shadow-sm">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1">
          <h4 className="flex items-center gap-1.5 text-sm font-semibold tracking-tight text-foreground">
            <ImageIcon className="h-4 w-4 text-primary" aria-hidden="true" />
            {copy.title}
          </h4>
          <p className="text-xs text-muted-foreground">{copy.subtitle}</p>
        </div>
        <span
          role="status"
          aria-live="polite"
          className="inline-flex shrink-0 items-center gap-1 rounded-full border border-border bg-muted px-2.5 py-0.5 text-[11px] font-medium text-foreground"
        >
          <StatusBadgeIcon status={state.status} />
          {copy.badge[state.status]}
        </span>
      </div>

      <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2" role="group" aria-label={copy.formatGroupLabel}>
        <button
          type="button"
          aria-pressed={format === 'shorts_9x16'}
          onClick={() => handleFormatChange('shorts_9x16')}
          className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
            format === 'shorts_9x16'
              ? 'border-primary bg-primary/10 text-primary'
              : 'border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground'
          }`}
        >
          <Smartphone className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          {copy.formatShorts}
        </button>
        <button
          type="button"
          aria-pressed={format === 'youtube_16x9'}
          onClick={() => handleFormatChange('youtube_16x9')}
          className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
            format === 'youtube_16x9'
              ? 'border-primary bg-primary/10 text-primary'
              : 'border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground'
          }`}
        >
          <Monitor className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          {copy.formatYoutube}
        </button>
      </div>

      {showDropLinkInput && (
        <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
          <label className="block space-y-1 text-[11px] font-medium text-muted-foreground">
            <span className="inline-flex items-center gap-1">
              <Link2 className="h-3 w-3 text-primary" aria-hidden="true" />
              {copy.productUrlLabel}
            </span>
            <input
              type="url"
              value={productUrlInput}
              onChange={(e) => setProductUrlInput(e.target.value)}
              placeholder={copy.productUrlPlaceholder}
              className="min-h-[44px] w-full rounded-xl border border-border bg-background px-3 py-2 text-xs text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none"
            />
          </label>
          {format === 'youtube_16x9' && (
            <label className="block space-y-1 text-[11px] font-medium text-muted-foreground">
              <span>{copy.ctrHeadlineLabel}</span>
              <input
                type="text"
                maxLength={64}
                value={ctrHeadlineInput}
                onChange={(e) => setCtrHeadlineInput(e.target.value)}
                placeholder={copy.ctrHeadlinePlaceholder}
                className="min-h-[44px] w-full rounded-xl border border-border bg-background px-3 py-2 text-xs text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none"
              />
            </label>
          )}
        </div>
      )}

      {state.status === 'error' && (
        <div
          role="alert"
          className="mt-3 flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <div className="space-y-1">
            <p className="font-medium">{state.message}</p>
            {state.code === 'BYOK_FAL_KEY_REQUIRED' && <p className="text-muted-foreground">{copy.settingsHint}</p>}
          </div>
        </div>
      )}

      {state.status === 'success' ? (
        <ThumbnailSuccessPreview
          state={state}
          productName={productName}
          locale={locale}
          copy={copy}
          onRegenerate={() => void handleGenerate()}
        />
      ) : (
        <div className="mt-3">
          <button
            type="button"
            disabled={state.status === 'loading'}
            aria-busy={state.status === 'loading'}
            onClick={() => void handleGenerate()}
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-border bg-background px-4 py-2.5 text-xs font-bold text-foreground transition-colors hover:bg-muted disabled:cursor-not-allowed disabled:opacity-60"
          >
            {state.status === 'loading' ? (
              <><Loader2 className="h-4 w-4 animate-spin text-primary" aria-hidden="true" />{copy.loading}</>
            ) : (
              <><ImageIcon className="h-4 w-4 text-primary" aria-hidden="true" />{copy.cta}</>
            )}
          </button>
        </div>
      )}
    </section>
  );
}
