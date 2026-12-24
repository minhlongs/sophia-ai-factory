/**
 * Inline 1-Click Multi-Platform Viral Distribution Pack drawer for PublishApprovalCard.
 * Displays the 5-Check Pre-Publish Viral Readiness Score (0-100), staggered +0m/+30m/+60m
 * cadence, and native copy templates for YouTube Shorts, TikTok FYP, and IG Reels Save-Bait.
 * Self-contained bilingual VI/EN copy; DS-MKT-01 semantic tokens only.
 * @module components/approval-queue/viral-distribution-pack-card
 */

'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, CheckCircle2, ChevronDown, ChevronUp, Copy, Sparkles } from 'lucide-react';
import {
  compileMultiPlatformViralPack,
  evaluatePrePublishViralReadiness,
} from '@/tree/publishing/viral-distribution';
import { normalizeGlobalVideoLocale } from '@/seed/i18n/global-video-languages';

export interface ViralDistributionPackCardProps {
  platform: string;
  channelId: string;
  mediaRef: string;
  locale: string;
}

type PackPlatformKey = 'youtube' | 'tiktok' | 'instagram';

interface PlatformPackItem {
  key: PackPlatformKey;
  tabLabel: string;
  cadenceOffset: string;
  checklistNote: string;
  nativeCopy: string;
}

function extractMediaSlug(mediaRef: string): string {
  const cleaned = (mediaRef ?? '').split('?')[0] ?? '';
  const segments = cleaned.split('/').filter(Boolean);
  const candidate = segments.length >= 2 ? segments[segments.length - 2] : segments[0];
  return (candidate || 'affiliate-short').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 24) || 'affiliate-short';
}

function formatCompiledHashtags(tags: readonly string[]): string {
  const prefixed = tags
    .filter((tag) => tag.length > 0 && tag.toLowerCase() !== 'ad')
    .map((tag) => (tag.startsWith('#') ? tag : `#${tag}`));
  return [...prefixed, '#ad'].join(' ');
}

function buildCopyDictionary(
  isVi: boolean,
  channelId: string,
  mediaSlug: string,
  compiledTags: { youtube: string; tiktok: string; instagram: string },
) {
  const checks = isVi
    ? [
        'Hook-First: mở đầu bằng giá trị, không đặt #ad ở đầu',
        'Tri-Modal Niche SEO Tags: 3–5 thẻ ngách + #shorts #ad',
        'Nhãn AIGC / Synthetic Media chính thức của nền tảng',
        'Không chèn link thô (Zero Raw URL) trên TikTok & Reels',
        'Lịch đăng giãn cách đa nền tảng (+0m / +30m / +60m)',
      ]
    : [
        'Hook-First No-#ad-Prefix: lead with the hook, trailing #ad',
        'Tri-Modal Niche SEO Tags: 3–5 niche tokens + #shorts #ad',
        'Official AIGC / Synthetic Media disclosure flag enabled',
        'Zero Raw URL Penalty on TikTok FYP & IG Reels captions',
        'Staggered +0m / +30m / +60m Multi-Platform Cadence',
      ];

  const platforms: PlatformPackItem[] = [
    {
      key: 'youtube',
      tabLabel: 'YouTube Shorts',
      cadenceOffset: '+0m',
      checklistNote: isVi
        ? 'Tiêu đề Hook-First kèm #Shorts · Link affiliate đặt cuối mô tả · Bật Synthetic Media'
        : 'Hook-First #Shorts title · Affiliate link in description footer · Synthetic Media on',
      nativeCopy: isVi
        ? `3 điểm thực chiến đáng giá nhất (${mediaSlug}) #Shorts\n\nXem đánh giá chi tiết & công cụ gốc ở phần mô tả. Kênh: ${channelId}\n${compiledTags.youtube}`
        : `3 real workflow takeaways in 30s (${mediaSlug}) #Shorts\n\nFull breakdown & verified toolkit link below. Channel: ${channelId}\n${compiledTags.youtube}`,
    },
    {
      key: 'tiktok',
      tabLabel: 'TikTok FYP',
      cadenceOffset: '+30m',
      checklistNote: isVi
        ? 'Không chèn URL thô · Bật nhãn is_aigc · Dẫn về link ở Bio / mã ưu đãi'
        : 'Zero raw URLs · Enable is_aigc flag · Route traffic via bio / coupon pointer',
      nativeCopy: isVi
        ? `Cắt 80% thao tác lặp lại chỉ với 1 quy trình (${mediaSlug}). Xem link chính thức ở đầu trang Bio! [is_aigc=true] ${compiledTags.tiktok}`
        : `Cut 80% of manual setup with one repeatable flow (${mediaSlug}). Link in bio for full details! [is_aigc=true] ${compiledTags.tiktok}`,
    },
    {
      key: 'instagram',
      tabLabel: 'IG Reels Save-Bait',
      cadenceOffset: '+60m',
      checklistNote: isVi
        ? 'Không chèn URL thô · Kêu gọi Lưu (Save) checklist · Bình luận nhận link Bio'
        : 'Zero raw URLs · Save-Bait checklist CTA · Prompt saves + bio link',
      nativeCopy: isVi
        ? `Lưu ngay checklist 3 bước triển khai (${mediaSlug}):\n1. Kiểm tra hook 2 giây đầu\n2. Giữ nhịp chuyển cảnh nhanh\n3. Mở link ở Bio để nhận bản đầy đủ ${compiledTags.instagram}`
        : `Save this 3-step launch checklist (${mediaSlug}):\n1. Lock the 2-second visual hook\n2. Keep rapid scene pacing\n3. Check link in bio for the full kit ${compiledTags.instagram}`,
    },
  ];

  return {
    title: isVi ? 'Chuẩn Viral Đa Nền Tảng' : 'Multi-Platform Viral Pack',
    scoreLabel: isVi ? 'Điểm Viral' : 'Viral Readiness',
    checklistHeading: isVi ? '5 tiêu chí thuật toán trước khi đăng' : '5-Check Algorithm Readiness',
    copyButton: isVi ? 'Sao chép metadata chuẩn' : 'Copy native metadata',
    copiedFeedback: isVi ? 'Đã sao chép!' : 'Copied!',
    copyErrorFeedback: isVi ? 'Không thể sao chép tự động.' : 'Clipboard copy unavailable.',
    checks,
    platforms,
  };
}

function buildCompiledPack(mediaSlug: string, locale: string) {
  const videoLocale = normalizeGlobalVideoLocale(locale ?? 'en');
  const scriptBody = `3 real workflow takeaways for ${mediaSlug} product review and creator automation checklist.`;
  const compiledPack = compileMultiPlatformViralPack({
    productName: mediaSlug.replace(/[_-]+/g, ' '),
    niche: 'saas workflow',
    scriptBody,
    videoLocale,
  });
  return {
    scriptBody,
    compiledPack,
    compiledTags: {
      youtube: formatCompiledHashtags(compiledPack.youtube.hashtags),
      tiktok: formatCompiledHashtags(compiledPack.tiktok.hashtags),
      instagram: formatCompiledHashtags(compiledPack.instagram.hashtags),
    },
  };
}

function scorePackReadiness(
  compiledPack: ReturnType<typeof compileMultiPlatformViralPack>,
  scriptBody: string,
  activeTab: PackPlatformKey,
): number {
  const title =
    activeTab === 'youtube'
      ? compiledPack.youtube.title
      : activeTab === 'tiktok'
        ? compiledPack.tiktok.title
        : (compiledPack.instagram.caption.split('\n')[0] ?? compiledPack.youtube.title);
  const caption =
    activeTab === 'youtube'
      ? compiledPack.youtube.description
      : activeTab === 'tiktok'
        ? compiledPack.tiktok.caption
        : compiledPack.instagram.caption;
  const hashtags =
    activeTab === 'youtube'
      ? compiledPack.youtube.hashtags
      : activeTab === 'tiktok'
        ? compiledPack.tiktok.hashtags
        : compiledPack.instagram.hashtags;
  return evaluatePrePublishViralReadiness({
    platform: activeTab,
    width: 1080,
    height: 1920,
    durationSec: 28,
    tailSilenceSec: 0.1,
    spokenTranscript: scriptBody,
    title,
    caption,
    hashtags,
    containsSyntheticMedia: true,
    isAigc: true,
    brandContentToggle: true,
    recentChannelPublishTimestampsSec: [],
    targetPublishAtSec: 1_800_000_000,
  }).score;
}

export function ViralDistributionPackCard({
  platform,
  channelId,
  mediaRef,
  locale,
}: ViralDistributionPackCardProps): React.ReactElement {
  const normalizedLocale = locale ?? 'en';
  const normalizedPlatform = (platform ?? '').toLowerCase();
  const isVi = normalizedLocale.toLowerCase().startsWith('vi');
  const [expanded, setExpanded] = useState(false);
  const initialTab: PackPlatformKey =
    normalizedPlatform === 'tiktok'
      ? 'tiktok'
      : normalizedPlatform === 'instagram'
        ? 'instagram'
        : 'youtube';
  const [activeTab, setActiveTab] = useState<PackPlatformKey>(initialTab);
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'error'>('idle');
  const copyTimerRef = useRef<number | null>(null);

  const clearCopyTimer = () => {
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = null;
    }
  };

  useEffect(() => clearCopyTimer, []);

  const mediaSlug = useMemo(() => extractMediaSlug(mediaRef), [mediaRef]);
  const { scriptBody, compiledPack, compiledTags } = useMemo(
    () => buildCompiledPack(mediaSlug, normalizedLocale),
    [mediaSlug, normalizedLocale],
  );
  const readinessScore = useMemo(
    () => scorePackReadiness(compiledPack, scriptBody, activeTab),
    [compiledPack, scriptBody, activeTab],
  );
  const dict = useMemo(
    () => buildCopyDictionary(isVi, channelId, mediaSlug, compiledTags),
    [isVi, channelId, mediaSlug, compiledTags],
  );
  const activePack = dict.platforms.find((p) => p.key === activeTab) ?? dict.platforms[0];

  const handleCopy = async (text: string) => {
    clearCopyTimer();
    try {
      if (!navigator.clipboard?.writeText) {
        setCopyStatus('error');
        return;
      }
      await navigator.clipboard.writeText(text);
      setCopyStatus('copied');
      copyTimerRef.current = window.setTimeout(() => {
        copyTimerRef.current = null;
        setCopyStatus('idle');
      }, 2000);
    } catch {
      setCopyStatus('error');
    }
  };

  return (
    <section
      data-testid="viral-distribution-pack-card"
      className="mb-4 rounded-lg border border-border bg-muted/40 text-xs"
    >
      <button
        type="button"
        data-testid="viral-distribution-pack-toggle"
        aria-expanded={expanded}
        onClick={() => setExpanded((prev) => !prev)}
        className="flex min-h-[44px] w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left transition-colors hover:bg-muted/60"
      >
        <div className="flex min-w-0 items-center gap-2">
          <Sparkles className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
          <div className="min-w-0">
            <p className="font-semibold text-foreground leading-relaxed">{dict.title}</p>
            <p className="truncate text-[11px] text-muted-foreground">
              YT Shorts (<span className="font-mono">+0m</span>) · TikTok FYP (<span className="font-mono">+30m</span>) · IG Reels (<span className="font-mono">+60m</span>)
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <span
            data-testid="viral-readiness-score"
            className="inline-flex items-center rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-semibold tabular-nums text-primary"
          >
            {dict.scoreLabel}: {readinessScore}/100
          </span>
          {expanded ? (
            <ChevronUp className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
          )}
        </div>
      </button>

      {expanded && (
        <div className="space-y-3 border-t border-border p-3">
          <div className="rounded-md border border-border bg-card p-3">
            <p className="mb-2 font-semibold text-foreground leading-relaxed">{dict.checklistHeading}</p>
            <ul className="space-y-1.5">
              {dict.checks.map((label) => (
                <li key={label} className="flex items-start gap-2 text-muted-foreground leading-relaxed">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                  <span>{label}</span>
                </li>
              ))}
            </ul>
          </div>

          <div role="tablist" aria-label={dict.title} className="grid grid-cols-3 gap-2">
            {dict.platforms.map((item) => {
              const selected = item.key === activeTab;
              return (
                <button
                  key={item.key}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  data-testid={`viral-pack-tab-${item.key}`}
                  onClick={() => {
                    clearCopyTimer();
                    setActiveTab(item.key);
                    setCopyStatus('idle');
                  }}
                  className={`flex min-h-[44px] flex-col items-center justify-center rounded-md border px-2 py-1.5 text-center transition-colors ${
                    selected
                      ? 'border-primary bg-primary text-primary-foreground'
                      : 'border-border bg-card text-foreground hover:bg-muted/60'
                  }`}
                >
                  <span className="font-semibold leading-tight">{item.tabLabel}</span>
                  <span
                    className={`font-mono text-[11px] ${
                      selected ? 'text-primary-foreground/90' : 'text-muted-foreground'
                    }`}
                  >
                    {item.cadenceOffset}
                  </span>
                </button>
              );
            })}
          </div>

          <div
            role="tabpanel"
            data-testid={`viral-pack-panel-${activePack.key}`}
            className="rounded-md border border-border bg-card p-3"
          >
            <p className="mb-2 text-muted-foreground leading-relaxed">{activePack.checklistNote}</p>
            <pre className="mb-3 whitespace-pre-wrap rounded-md border border-border bg-background p-2.5 font-sans text-xs text-foreground leading-relaxed">
              {activePack.nativeCopy}
            </pre>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                data-testid={`viral-pack-copy-${activePack.key}`}
                onClick={() => {
                  void handleCopy(activePack.nativeCopy);
                }}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-md border border-border bg-background px-3 py-2 text-xs font-medium text-foreground transition-colors hover:bg-muted/60"
              >
                {copyStatus === 'copied' ? (
                  <Check className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                ) : (
                  <Copy className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
                )}
                <span>{copyStatus === 'copied' ? dict.copiedFeedback : dict.copyButton}</span>
              </button>
              <span
                role="status"
                aria-live="polite"
                className={`text-xs font-medium ${copyStatus === 'error' ? 'text-destructive' : 'text-primary'}`}
              >
                {copyStatus === 'copied'
                  ? dict.copiedFeedback
                  : copyStatus === 'error'
                    ? dict.copyErrorFeedback
                    : ''}
              </span>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
