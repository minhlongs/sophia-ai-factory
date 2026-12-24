/**
 * 1-Click S2S Pinned First Comment CTA Card for Shorts/TikTok/Reels Uploads.
 * Zen Design OS V2: semantic tokens only, bilingual VI/EN, >= 44px touch target.
 * @module components/niche-studio/pinned-comment-copy-card
 */

'use client';

import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Copy, MessageSquareQuote } from 'lucide-react';

export interface PinnedCommentCopyCardProps {
  readonly productName: string;
  readonly vanityCoupon?: string | null;
  readonly trackedUrl?: string | null;
  readonly personaSlug?: string | null;
  readonly locale: 'vi' | 'en';
}

type CopyState = 'idle' | 'copied' | 'error';

const CANONICAL_SHORT_BASE = 'https://aff.mekongmind.com/c';

function slugifySegment(raw: string): string {
  return raw.replace(/[đĐ]/g, 'd').normalize('NFKD').replace(/\p{Diacritic}/gu, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 64);
}

function toSafeHttpUrl(raw: string | null | undefined): string | null {
  const trimmed = raw?.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? parsed.toString() : null;
  } catch {
    return null;
  }
}

export function resolvePinnedCommentUrl(params: { readonly trackedUrl?: string | null; readonly personaSlug?: string | null; readonly productName: string }): string {
  const safeTracked = toSafeHttpUrl(params.trackedUrl);
  if (safeTracked) return safeTracked;
  const personaSegment = params.personaSlug ? slugifySegment(params.personaSlug) : '';
  return `${CANONICAL_SHORT_BASE}/${personaSegment || slugifySegment(params.productName) || 'offer'}`;
}

export function buildPinnedCommentText(params: { readonly productName: string; readonly vanityCoupon?: string | null; readonly ctaUrl: string; readonly locale: 'vi' | 'en' }): string {
  const name = params.productName.trim() || 'SaaS';
  const coupon = params.vanityCoupon?.trim();
  if (params.locale === 'vi') {
    return coupon ? `Dùng thử ${name} tại đây: ${params.ctaUrl} | Nhập mã ${coupon} để nhận ưu đãi. #ad` : `Dùng thử ${name} tại đây: ${params.ctaUrl} #ad`;
  }
  return coupon ? `Try ${name} here: ${params.ctaUrl} | Use code ${coupon} for your bonus. #ad` : `Try ${name} here: ${params.ctaUrl} #ad`;
}

function getCardCopy(isVi: boolean, copyState: CopyState) {
  const badgeMap: Record<CopyState, string> = isVi
    ? { idle: 'Chuẩn FTC #ad', copied: 'Đã sao chép', error: 'Sao chép thủ công' }
    : { idle: 'FTC #ad Ready', copied: 'Copied', error: 'Copy manually' };
  return {
    title: isVi ? 'Bình Luận Ghim Chuyển Đổi (S2S CTA)' : 'Pinned First Comment CTA (S2S)',
    subtitle: isVi
      ? 'Dán vào bình luận đầu tiên trên Shorts/TikTok/Reels để người xem bấm trực tiếp link affiliate.'
      : 'Paste as the pinned first comment on Shorts/TikTok/Reels so viewers can tap your tracked link.',
    badge: badgeMap[copyState],
    couponLabel: isVi ? 'Mã ưu đãi:' : 'Coupon:',
    errorHint: isVi
      ? 'Trình duyệt chặn tự động sao chép. Vui lòng bôi đen và sao chép đoạn bình luận ở trên.'
      : 'Clipboard access was blocked. Please select and copy the comment text above.',
    buttonLabel: copyState === 'copied'
      ? (isVi ? 'Đã Sao Chép Bình Luận Ghim' : 'Copied Pinned Comment')
      : (isVi ? 'Sao Chép Bình Luận Ghim (1-Click)' : '1-Click Copy Pinned Comment'),
  };
}

export function PinnedCommentCopyCard({ productName, vanityCoupon, trackedUrl, personaSlug, locale }: PinnedCommentCopyCardProps) {
  const [copyState, setCopyState] = useState<CopyState>('idle');
  const resetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const copySeqRef = useRef(0);
  const ctaUrl = resolvePinnedCommentUrl({ trackedUrl, personaSlug, productName });
  const pinnedComment = buildPinnedCommentText({ productName, vanityCoupon, ctaUrl, locale });
  const trimmedCoupon = vanityCoupon?.trim() || null;
  const copy = getCardCopy(locale === 'vi', copyState);

  useEffect(() => {
    copySeqRef.current += 1;
    setCopyState('idle');
    return () => {
      copySeqRef.current += 1;
      if (resetTimerRef.current) clearTimeout(resetTimerRef.current);
    };
  }, [pinnedComment]);

  const handleCopy = async () => {
    const seq = ++copySeqRef.current;
    if (resetTimerRef.current) clearTimeout(resetTimerRef.current);
    try {
      if (!navigator.clipboard?.writeText) return setCopyState('error');
      await navigator.clipboard.writeText(pinnedComment);
      if (seq !== copySeqRef.current) return;
      setCopyState('copied');
      resetTimerRef.current = setTimeout(() => {
        if (seq === copySeqRef.current) setCopyState('idle');
      }, 2500);
    } catch {
      if (seq === copySeqRef.current) setCopyState('error');
    }
  };

  return (
    <section aria-label={copy.title} className="rounded-2xl border border-border bg-card p-4 text-foreground shadow-sm">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1">
          <h4 className="flex items-center gap-1.5 text-sm font-semibold leading-[1.4] tracking-tight text-foreground">
            <MessageSquareQuote className="h-4 w-4 text-primary" aria-hidden="true" />{copy.title}
          </h4>
          <p className="text-xs leading-relaxed text-muted-foreground">{copy.subtitle}</p>
        </div>
        <span role="status" aria-live="polite" className="inline-flex shrink-0 items-center gap-1 rounded-full border border-border bg-muted px-2.5 py-0.5 text-[11px] font-medium text-foreground">
          {copyState === 'copied' && <CheckCircle2 className="h-3 w-3 text-primary" aria-hidden="true" />}
          {copyState === 'error' && <AlertCircle className="h-3 w-3 text-destructive" aria-hidden="true" />}{copy.badge}
        </span>
      </div>
      <div className="mt-3 rounded-xl border border-border bg-muted/40 p-3">
        <p className="break-words text-xs leading-relaxed text-foreground">{pinnedComment}</p>
        {trimmedCoupon && (
          <div className="mt-2 flex items-center gap-1.5 text-[11px] text-muted-foreground">
            <span>{copy.couponLabel}</span>
            <span className="rounded-md border border-border bg-background px-2 py-0.5 font-mono text-[11px] font-medium text-foreground">{trimmedCoupon}</span>
          </div>
        )}
      </div>
      {copyState === 'error' && (
        <div role="alert" className="mt-2.5 flex items-center gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" /><span>{copy.errorHint}</span>
        </div>
      )}
      <button type="button" onClick={() => void handleCopy()} className="mt-3 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-border bg-background px-4 py-2.5 text-xs font-bold leading-[1.4] text-foreground transition-colors hover:bg-muted">
        {copyState === 'copied' ? <CheckCircle2 className="h-4 w-4 text-primary" aria-hidden="true" /> : <Copy className="h-4 w-4 text-primary" aria-hidden="true" />}{copy.buttonLabel}
      </button>
    </section>
  );
}
