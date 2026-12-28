import { OPTION_A_PILOT_COPY } from '@/seed/config/tiers/option-a-pilot-contract';
import { PUBLIC_PRODUCT_TRUTH } from '@/seed/config/public-product-truth';

const COUNTS = PUBLIC_PRODUCT_TRUTH.counts;

export type M01Locale = 'vi' | 'en';

export interface M01NavLink {
  id: string;
  label: string;
  href: string;
  active?: boolean;
}

export interface M01TopologyNode {
  badge: string;
  icon: string;
  title: string;
  subtitle: string;
  footer: string;
  accent: 'primary' | 'secondary' | 'tertiary' | 'indigo' | 'amber' | 'purple';
  footerIcon?: string;
}

export interface M01StageCard {
  stageLabel: string;
  badge: string;
  icon: string;
  title: string;
  subtitle: string;
  description: string;
  chips: readonly string[];
  snippetHeader: string;
  snippetStatus: string;
  snippetBody: string;
  snippetFooterLabel: string;
  snippetFooterValue: string;
}

export interface M01TrackCard {
  badge: string;
  code: string;
  statusLabel: string;
  icon: string;
  title: string;
  subtitle: string;
  description: string;
  kpis: readonly { value: string; label: string }[];
  checklist: readonly string[];
  chips: readonly string[];
  footerLeft: string;
  footerRight: string;
  previewImage: string;
  previewCaptionLeft: string;
  previewCaptionRight: string;
}

export interface M01SecurityCard {
  icon: string;
  eyebrow: string;
  title: string;
  description: string;
  footer: string;
  footerIcon: string;
}

export interface M01FaqItem {
  question: string;
  answer: string;
}

export interface M01Content {
  locale: M01Locale;
  githubDemoUrl: string;
  studioLoginHref: string;
  docsHref: string;
  brandTitle: string;
  brandVersion: string;
  navLinksLight: readonly M01NavLink[];
  navLinksDark: readonly M01NavLink[];
  heroEyebrowPrimary: string;
  heroEyebrowSecondary: string;
  heroTitleLead: string;
  heroTitleGradient: string;
  heroSubtitle: string;
  heroDescription: string;
  ctaPrimary: string;
  ctaSecondary: string;
  pilotEnabled: boolean;
  pilotScope: string;
  pilotRefund: string;
  deskLightNodes: readonly M01TopologyNode[];
  deskDarkNodes: readonly M01TopologyNode[];
  stages: readonly M01StageCard[];
  tracks: readonly M01TrackCard[];
  securityCards: readonly M01SecurityCard[];
  faqs: readonly M01FaqItem[];
}

export const GITHUB_SECURITY_DEMO_URL =
  'https://github.com/minhlongs/sophia-github-webhook-security-demo';

function pickLocale<T>(locale: M01Locale, vi: T, en: T): T {
  return locale === 'vi' ? vi : en;
}

function buildM01DeskLightNodes(locale: M01Locale): readonly M01TopologyNode[] {
  const t = (vi: string, en: string) => pickLocale(locale, vi, en);
  return [
    {
      badge: t('Nút 01 · 1 Khóa FAL_KEY & ZAi v3 (95.5%)', 'Node 01 · 1-Key FAL_KEY & ZAi v3 (95.5%)'),
      icon: 'radar',
      title: t('1 Khóa $10 FAL_KEY & ZAi Safety Shield v3 (95.5%)', '1-Key $10 FAL_KEY & ZAi Safety Shield v3 (95.5%)'),
      subtitle: t(
        '1 khóa $10 ($0/tháng) + Auto-Tier ($0.00 Probe → ~$0.28 4-Beat → ~$0.65 Motion Pro & V_BE) + ZAi Safety Shield v3 (95.5% bảo vệ, 2-hop www → app OAuth/ITP 7 ngày, lọc ToS bất lợi & zai sentinel 24/7) trên 6 hạ tầng Direct-Brand SaaS (FirstPromoter, Rewardful, Tolt, PromoteKit, Direct, Custom — không sàn trung gian, không cần Shopify).',
        '1 $10 FAL_KEY ($0/mo) + Auto-Tier ($0.00 Probe → ~$0.28 4-Beat → ~$0.65 Motion Pro & V_BE) + ZAi Safety Shield v3 (95.5% Protection, 2-hop www → app OAuth/Safari ITP 7-day cap, predatory ToS filter & 24/7 zai sentinel) across 6 Direct-Brand SaaS stacks (FirstPromoter, Rewardful, Tolt, PromoteKit, Direct, Custom — Zero Intermediary Marketplaces, Zero Shopify Required).',
      ),
      footer: t('95.5% Shield · 6 Direct-Brand · 0% Fee', '95.5% Shield · 6 Direct-Brand · 0% Fee'),
      accent: 'primary',
    },
    {
      badge: t('Nút 02 · Split-Screen 60/40 & Dual-Read GEO Hub', 'Node 02 · Split-Screen 60/40 & Dual-Read GEO Hub'),
      icon: 'record_voice_over',
      title: t('Split-Screen 60/40, 12 Ngôn Ngữ & GEO Hub', 'Split-Screen 60/40, 12 Languages & GEO Hub'),
      subtitle: t(
        'Demo SaaS thật 1.65x + Spring Click Zoom 1.85x + phụ đề 4 từ Seam-Safe + 5 khung chuyển đổi trên 12 ngôn ngữ (vi..ar) + Programmatic Dual-Read GEO Hub (/[locale]/review/[slug], /compare/[slug], /best/[category], /deals/[niche] kèm /md cho AI trích dẫn).',
        '1.65x Live Product Demo + 1.85x Spring Click Zoom + Seam-Safe 4-Word Captions + 5 Conversion Archetypes across 12 native languages (vi..ar) + Programmatic Dual-Read GEO Hub (/[locale]/review/[slug], /compare/[slug], /best/[category], /deals/[niche] + /md AI-citation companions).',
      ),
      footer: t('12 Ngôn Ngữ · Dual-Read GEO Hub', '12 Languages · Dual-Read GEO Hub'),
      accent: 'secondary',
    },
    {
      badge: t('Nút 03 · HyperFrames 60fps & Mastering -14 LUFS', 'Node 03 · HyperFrames 60fps & -14 LUFS Mastering'),
      icon: 'videocam',
      title: t('HyperFrames 60fps, De-AI FX & Broadcast Mastering', 'HyperFrames 60fps, De-AI FX & Broadcast Mastering'),
      subtitle: t(
        'Khối đồ họa HyperFrames 60fps (Apache-2.0) + De-AI Talking-Head FX (cắt khoảng thở, 48kHz procedural foley, né khuôn mặt, 60fps shutter-blur) + Broadcast Mastering (-14 LUFS / -1.0 dBTP, kiểm tra 4-edge safe-zone, C2PA provenance) + cắt 16:9→9:16 & ma trận 3-in-1 (-38%..-55% BYOK).',
        'HyperFrames 60fps (Apache-2.0) motion blocks + De-AI Talking-Head FX (breath-pause trimming, 48kHz procedural foley, face-safe caption dodge, 60fps shutter-blur) + Broadcast Mastering (-14 LUFS / -1.0 dBTP true-peak, 4-edge asymmetric safe-zone, C2PA provenance) + 16:9→9:16 Clipper & 3-in-1 Matrix (-38% to -55% BYOK).',
      ),
      footer: t('-14 LUFS / -1.0 dBTP · C2PA · 60fps', '-14 LUFS / -1.0 dBTP · C2PA · 60fps'),
      accent: 'tertiary',
    },
    {
      badge: t('Nút 04 · 5-Gate Viral & Edge Coupon-Lock', 'Node 04 · 5-Gate Viral & Edge Coupon-Lock'),
      icon: 'cloud_done',
      title: t('5-Gate Viral & Coupon-Lock <4KB → Direct $', '5-Gate Viral & <4KB Coupon-Lock → Direct $'),
      subtitle: t(
        '5-Gate Viral 12 ngôn ngữ (TikTok is_aigc, YouTube containsSyntheticMedia, IG share_to_feed, FTC #ad, Tri-Modal SEO, lệch nhịp +32m/+64m) + Micro-Bridge <4KB (/api/track/[id]) + Tự hạ Dead-Hook (≥30 click/0 đơn) → Zero-Payout đối soát $ trực tiếp (0% phí sàn).',
        '5-Gate 12-Language Viral Distribution (TikTok is_aigc, YouTube containsSyntheticMedia, IG share_to_feed, Hook-First FTC #ad, Tri-Modal SEO, +32m/+64m stagger) + <4KB Edge Coupon-Lock (/api/track/[id]) + Dead-Hook Auto-Demotion (≥30 clicks/0 sales) → Zero-Payout Direct $ Reconciliation (0% platform fee).',
      ),
      footer: t('0 byte media · 0% phí sàn Direct $', '0 Bytes Stored · 0% Fee Direct $'),
      accent: 'primary',
    },
  ];
}

function buildM01DeskDarkNodes(locale: M01Locale): readonly M01TopologyNode[] {
  const t = (vi: string, en: string) => pickLocale(locale, vi, en);
  return [
    {
      badge: t('ZAI SAFETY SHIELD V3 · 95.5%', 'ZAI SAFETY SHIELD V3 · 95.5%'),
      icon: 'radar',
      title: t('1 Khóa FAL_KEY & ZAi Safety Shield v3 (95.5%)', '1-Key FAL_KEY & ZAi Safety Shield v3 (95.5%)'),
      subtitle: t(
        '6 hạ tầng Direct-Brand SaaS (FirstPromoter, Rewardful, Tolt, PromoteKit, Direct, Custom — không cần Shopify), 2-hop www → app OAuth/ITP 7 ngày, lọc ToS bất lợi & zai sentinel 24/7.',
        '6 Direct-Brand SaaS stacks (FirstPromoter, Rewardful, Tolt, PromoteKit, Direct, Custom — Zero Shopify), 2-hop www → app OAuth/Safari ITP 7-day cap, predatory ToS filter & 24/7 zai sentinel.',
      ),
      footer: t('95.5% Shield · 2-Hop & Sentinel', '95.5% Shield · 2-Hop & Sentinel'),
      footerIcon: 'verified_user',
      accent: 'tertiary',
    },
    {
      badge: t('SPLIT-SCREEN 60/40 · GEO HUB', 'SPLIT-SCREEN 60/40 · GEO HUB'),
      icon: 'tune',
      title: t('Demo 1.65x · 12 Ngôn Ngữ · Dual-Read GEO Hub', '1.65x Demo · 12 Locales · Dual-Read GEO Hub'),
      subtitle: t(
        '9:16 Split-Screen 60/40, phụ đề 4 từ Seam-Safe, 12 ngôn ngữ (vi..ar) & Dual-Read GEO Hub (/[locale]/review/[slug], /compare/[slug], /best/[category], /deals/[niche] + /md).',
        '9:16 Split-Screen 60/40, Seam-Safe 4-Word Captions, 12 native locales (vi..ar) & Dual-Read GEO Hub (/[locale]/review/[slug], /compare/[slug], /best/[category], /deals/[niche] + /md).',
      ),
      footer: t('12 Ngôn Ngữ · /review + /md', '12 Native Locales · /review + /md'),
      footerIcon: 'memory',
      accent: 'primary',
    },
    {
      badge: t('HYPERFRAMES 60FPS · -14 LUFS', 'HYPERFRAMES 60FPS · -14 LUFS'),
      icon: 'hub',
      title: t('De-AI FX, Mastering -14 LUFS & 16:9→9:16 Clipper', 'De-AI FX, -14 LUFS Mastering & 16:9→9:16 Clipper'),
      subtitle: t(
        'HyperFrames 60fps (Apache-2.0) + 48kHz procedural foley, né khuôn mặt, 60fps shutter-blur + Broadcast Mastering (-14 LUFS / -1.0 dBTP, C2PA) + SceneTakeLock BYOK Budget Guard & YouTube Retention Correlator (1-Long -> 3-5 Shorts EDL).',
        'HyperFrames 60fps (Apache-2.0) + 48kHz procedural foley, face-safe caption dodge, 60fps shutter-blur + Broadcast Mastering (-14 LUFS / -1.0 dBTP, C2PA) + SceneTakeLock BYOK Budget Guard & YouTube Retention Correlator (1-Long -> 3-5 Shorts EDL).',
      ),
      footer: t('-14 LUFS · SceneTakeLock · C2PA', '-14 LUFS · SceneTakeLock · C2PA'),
      footerIcon: 'sync_alt',
      accent: 'indigo',
    },
    {
      badge: '5-GATE VIRAL · +32M/+64M',
      icon: 'movie',
      title: t('Phân Phối 5-Gate 12 Ngôn Ngữ', '5-Gate 12-Language Viral'),
      subtitle: t(
        'TikTok is_aigc: true, YouTube containsSyntheticMedia: true, IG share_to_feed: true, FTC #ad ngay Hook, Tri-Modal SEO & lệch nhịp Geo-Prime +32m/+64m.',
        'TikTok is_aigc: true, YouTube containsSyntheticMedia: true, IG share_to_feed: true, Hook-First FTC #ad, Tri-Modal SEO & 12-Locale +32m/+64m Stagger.',
      ),
      footer: t('Tuân thủ AIGC & FTC', 'AIGC & FTC Compliant'),
      footerIcon: 'speed',
      accent: 'amber',
    },
    {
      badge: 'COUPON-LOCK <4KB · DIRECT $',
      icon: 'track_changes',
      title: t('Coupon-Lock <4KB & Dead-Hook → Direct $', '<4KB Coupon-Lock & Dead-Hook → Direct $'),
      subtitle: t(
        'Edge Micro-Bridge <4KB (/api/track/[id]) + Tự hạ Dead-Hook (≥30 click/0 đơn) + đối soát HMAC S2S 6 hạ tầng Direct-Brand → Zero-Payout đối soát $ trực tiếp (0% phí sàn).',
        '<4KB Edge Coupon-Lock Micro-Bridge (/api/track/[id]) + Dead-Hook Auto-Demotion (≥30 clicks/0 sales) + Direct-Brand HMAC S2S → Zero-Payout Direct $ Reconciliation (0% fee).',
      ),
      footer: t('Zero-Payout Direct $ (0% Fee)', 'Zero-Payout Direct $ (0% Fee)'),
      footerIcon: 'share',
      accent: 'purple',
    },
  ];
}

function buildM01Stages(locale: M01Locale): readonly M01StageCard[] {
  const t = (vi: string, en: string) => pickLocale(locale, vi, en);
  return [
    {
      stageLabel: t('GIAI ĐOẠN 01', 'STAGE 01'),
      badge: '1-KEY $10 · ZAI SAFETY SHIELD V3 (95.5%)',
      icon: 'radar',
      title: t('1 Khóa $10 FAL_KEY, Auto-Tier & ZAi Safety Shield v3 (95.5%)', '1-Key $10 FAL_KEY, Auto-Tier & ZAi Safety Shield v3 (95.5%)'),
      subtitle: t(
        '$0/tháng thuê bao AI · 6 Hạ Tầng Direct-Brand (FirstPromoter · Rewardful · Tolt · PromoteKit · Direct · Custom) · 2-Hop ITP Guard & 24/7 Sentinel',
        '$0/mo AI Subscriptions · 6 Direct-Brand Stacks (FirstPromoter · Rewardful · Tolt · PromoteKit · Direct · Custom) · 2-Hop ITP Guard & 24/7 Sentinel',
      ),
      description: t(
        'Thay thế $54–$120+/tháng thuê bao AI rời rạc bằng 1 khóa FAL_KEY nạp $10 ($0/tháng) và Thang Vốn Auto-Tier ($0.00 Flow GPU Probe → ~$0.28 4-Beat → ~$0.65 Motion Pro & V_BE). ZAi Safety Shield v3 (95.5% Protection + 2-Hop Cookie/ITP Guard & 24/7 Sentinel) quét 6 hạ tầng Direct-Brand SaaS (FirstPromoter, Rewardful, Tolt, PromoteKit, Direct, Custom — không sàn trung gian, không cần Shopify, 0% phí sàn), kiểm tra 2-hop www → app OAuth/subdomain, giới hạn Safari ITP 7 ngày, lọc ToS bất lợi và giám sát lệch điều khoản / ăn chặn lead 24/7 bằng zai sentinel.',
        'Replace $54–$120+/mo fragmented AI subscriptions with one $10 pay-as-you-go FAL_KEY ($0/mo) and the Auto-Tier Capital Ladder ($0.00 Flow GPU Probe → ~$0.28 4-Beat → ~$0.65 Motion Pro + V_BE). ZAi Safety Shield v3 (95.5% Protection + 2-Hop Cookie/ITP Guard & 24/7 Sentinel) scans 6 Direct-Brand SaaS stacks (FirstPromoter, Rewardful, Tolt, PromoteKit, Direct, Custom — Zero Intermediary Marketplaces, Zero Shopify Required, 0% platform fee), running 2-hop www → app OAuth/subdomain probes, Safari ITP 7-day cap checks, predatory ToS filtering, and 24/7 zai sentinel terms-drift & lead-shaving protection.',
      ),
      chips: ['ZAi Safety Shield v3 (95.5%)', '2-Hop Cookie/ITP Guard', '6 Direct-Brand Stacks', '24/7 zai sentinel'],
      snippetHeader: '1-KEY_FAL + ZAI_SAFETY_SHIELD_V3',
      snippetStatus: t('95.5% BẢO VỆ · 6 DIRECT-BRAND', '95.5% SHIELD · 6 DIRECT-BRAND'),
      snippetBody: 'FAL $10 · 2-Hop www→app · ITP 7d · zai sentinel 24/7',
      snippetFooterLabel: t('Lá chắn an toàn:', 'Safety Shield:'),
      snippetFooterValue: t('95.5% + 2-Hop & Sentinel', '95.5% + 2-Hop & Sentinel'),
    },
    {
      stageLabel: t('GIAI ĐOẠN 02', 'STAGE 02'),
      badge: t('HYPERFRAMES 60FPS · DUAL-READ GEO HUB', 'HYPERFRAMES 60FPS · DUAL-READ GEO HUB'),
      icon: 'account_tree',
      title: t('HyperFrames 60fps, 16:9→9:16 Clipper & Dual-Read GEO Hub', 'HyperFrames 60fps, 16:9→9:16 Clipper & Dual-Read GEO Hub'),
      subtitle: t(
        'Split-Screen 60/40 · HyperFrames 60fps (Apache-2.0) · 3-in-1 (-38%..-55%) · /review · /compare · /best · /deals + /md',
        'Split-Screen 60/40 · HyperFrames 60fps (Apache-2.0) · 3-in-1 (-38%..-55%) · /review · /compare · /best · /deals + /md',
      ),
      description: t(
        'Dựng video 9:16 Split-Screen 60/40 (Demo 1.65x, Click Zoom 1.85x, Seam-Safe 4 từ, De-AI Talking-Head FX với cắt khoảng thở, 48kHz procedural foley, né khuôn mặt & 60fps shutter-blur) kết hợp HyperFrames 60fps (Apache-2.0), Broadcast Mastering (-14 LUFS / -1.0 dBTP true-peak, 4-edge safe-zone, C2PA), SceneTakeLock BYOK Budget Guard (trần xu nguyên, tự sửa cảnh lỗi chọn lọc) & YouTube Retention Correlator (1-Long -> 3-5 Shorts EDL). Đồng thời xuất bản Dual-Read GEO Hub (/[locale]/review/[slug], /compare/[slug], /best/[category], /deals/[niche] + /md GEO 40-word citability).',
        'Ship 9:16 Split-Screen 60/40 videos (1.65x Demo, 1.85x Click Zoom, Seam-Safe 4-Word Captions, De-AI Talking-Head FX with breath-pause trimming, 48kHz procedural foley, face-safe caption dodge & 60fps shutter-blur) with HyperFrames 60fps (Apache-2.0), Broadcast Mastering (-14 LUFS / -1.0 dBTP true-peak, 4-edge asymmetric safe-zone, C2PA provenance), SceneTakeLock BYOK Budget Guard (integer-cent ceiling, selective broken-scene auto-repair), and YouTube Retention Correlator (1-Long -> 3-5 Shorts EDL) paired with Dual-Read GEO Hub (/review, /compare, /best, /deals + /md GEO 40-word citability).',
      ),
      chips: ['HyperFrames 60fps', '16:9→9:16 Clipper', 'Dual-Read GEO Hub', '3-in-1 (-38%..-55%)'],
      snippetHeader: t('HYPERFRAMES 60FPS · DUAL-READ GEO', 'HYPERFRAMES 60FPS · DUAL-READ GEO'),
      snippetStatus: '-38% TO -55% BYOK',
      snippetBody: 'HyperFrames 60fps · /review /compare /best /deals + /md',
      snippetFooterLabel: 'Motion + GEO:',
      snippetFooterValue: t('HyperFrames 60fps + /md AI', 'HyperFrames 60fps + /md AI'),
    },
    {
      stageLabel: t('GIAI ĐOẠN 03', 'STAGE 03'),
      badge: '5-GATE VIRAL · <4KB EDGE · DIRECT $',
      icon: 'shield_with_heart',
      title: t('Phân Phối 5-Gate 12 Ngôn Ngữ, Coupon-Lock <4KB & Dead-Hook', '5-Gate 12-Language Viral, <4KB Coupon-Lock & Dead-Hook'),
      subtitle: t(
        'is_aigc · containsSyntheticMedia · share_to_feed · +32m/+64m · Zero-Payout Direct $',
        'is_aigc · containsSyntheticMedia · share_to_feed · +32m/+64m · Zero-Payout Direct $',
      ),
      description: t(
        '5-Gate 12-Language Viral Distribution tự gắn cờ is_aigc: true (TikTok FYP), containsSyntheticMedia: true (YouTube Shorts), share_to_feed: true (IG Reels Save-Bait), Hook-First FTC #ad, Tri-Modal SEO và lịch lệch nhịp 12-Locale Geo-Prime +32m/+64m. Edge Coupon-Lock Micro-Bridge <4KB (/api/track/[id]) + Tự hạ Dead-Hook (≥30 click / 0 đơn) → Zero-Payout đối soát $ trực tiếp (0% phí sàn; tự rút 100% tại portal hãng SaaS).',
        '5-Gate 12-Language Viral Distribution enforces is_aigc: true (TikTok FYP), containsSyntheticMedia: true (YouTube Shorts), share_to_feed: true (IG Reels Save-Bait), Hook-First FTC #ad, Tri-Modal SEO, and 12-Locale Geo-Prime +32m/+64m stagger. Paired with <4KB Edge Coupon-Lock Micro-Bridge (/api/track/[id]) and Dead-Hook Auto-Demotion (≥30 clicks / 0 sales) → Zero-Payout Direct $ Reconciliation (0% platform fee; self-withdraw 100% from SaaS brand portals).',
      ),
      chips: ['5-Gate Viral', '<4KB /api/track/[id]', 'Dead-Hook ≥30/0', 'Zero-Payout Direct $'],
      snippetHeader: t('5-GATE VIRAL & EDGE BRIDGE', '5-GATE VIRAL & EDGE BRIDGE'),
      snippetStatus: 'FAIL-CLOSED',
      snippetBody: 'is_aigc · SyntheticMedia · +32m/+64m → Direct $',
      snippetFooterLabel: 'Edge Micro-Bridge:',
      snippetFooterValue: '<4KB /api/track/[id]',
    },
  ];
}

function buildM01Tracks(locale: M01Locale): readonly M01TrackCard[] {
  const t = (vi: string, en: string) => pickLocale(locale, vi, en);
  return [
    {
      badge: t('1 KHÓA $10 FAL_KEY · ZAI V3 (95.5%) → 5-GATE VIRAL', '1-KEY $10 FAL_KEY · ZAI V3 (95.5%) → 5-GATE VIRAL'),
      code: 'TRACK A+',
      statusLabel: t('Đang hoạt động', 'Active Workflow'),
      icon: 'bolt',
      title: t('Affiliate Video 9:16 Split-Screen, HyperFrames 60fps & GEO Hub', '9:16 Split-Screen, HyperFrames 60fps & Dual-Read GEO Hub'),
      subtitle: t(
        'Auto-Tier ($0.00 Probe → ~$0.28 4-Beat → ~$0.65 Motion Pro) · ZAi Safety Shield v3 (95.5%) · 5-Gate Viral → Direct $',
        'Auto-Tier ($0.00 Probe → ~$0.28 4-Beat → ~$0.65 Motion Pro) · ZAi Safety Shield v3 (95.5%) · 5-Gate Viral → Direct $',
      ),
      description: t(
        'Vận hành toàn bộ 4-Tab Video Studio trên 1 khóa $10 FAL_KEY ($0/tháng): chọn deal từ ZAi Safety Shield v3 (95.5% bảo vệ, 6 hạ tầng Direct-Brand: FirstPromoter, Rewardful, Tolt, PromoteKit, Direct, Custom, 2-hop ITP Guard & 24/7 zai sentinel), dựng 9:16 Split-Screen 60/40 + HyperFrames 60fps (Apache-2.0) hoặc cắt 16:9→9:16 Hysteresis Clipper, đồng bộ Dual-Read GEO Hub (/review, /compare, /best, /deals + /md) & phát hành 5-Gate Viral → Zero-Payout đối soát $ trực tiếp (0% phí sàn).',
        'Run the full 4-Tab Video Studio on one $10 FAL_KEY ($0/mo): pick verified deals from ZAi Safety Shield v3 (95.5% Protection, 6 Direct-Brand stacks: FirstPromoter, Rewardful, Tolt, PromoteKit, Direct, Custom, 2-hop ITP Guard & 24/7 zai sentinel), render 9:16 Split-Screen 60/40 + HyperFrames 60fps (Apache-2.0) or 16:9→9:16 Hysteresis Clipper, publish Dual-Read GEO Hub pages (/review, /compare, /best, /deals + /md) & ship via 5-Gate Viral → Zero-Payout Direct $ Reconciliation (0% platform fee).',
      ),
      kpis: [
        { value: '95.5%', label: t('Lá chắn ZAi Shield v3', 'ZAi Safety Shield v3') },
        { value: '60fps', label: t('HyperFrames Apache-2.0', 'HyperFrames Apache-2.0') },
        { value: '12', label: t('Ngôn ngữ bản địa', 'Native Buyer Locales') },
      ],
      checklist: pickLocale(
        locale,
        [
          'ZAi Safety Shield v3 (95.5%): 6 hạ tầng Direct-Brand SaaS, 2-hop www → app OAuth/ITP 7 ngày, lọc ToS bất lợi & zai sentinel 24/7',
          '9:16 Split-Screen 60/40 + HyperFrames 60fps (Apache-2.0) + 16:9 → 9:16 Hysteresis Clipper & 3-in-1 Hook Matrix (-38% đến -55%)',
          'Programmatic Dual-Read GEO Hub (/[locale]/review/[slug], /compare/[slug], /best/[category], /deals/[niche] + /md AI citation)',
          '5-Gate 12-Language Viral (TikTok/YT/IG + FTC #ad + +32m/+64m) + <4KB Edge Coupon-Lock (/api/track/[id]) → Direct $ (0% phí sàn)',
        ],
        [
          'ZAi Safety Shield v3 (95.5%): 6 Direct-Brand SaaS stacks, 2-hop www → app OAuth/Safari ITP 7-day cap, predatory ToS filter & 24/7 zai sentinel',
          '9:16 Split-Screen 60/40 + HyperFrames 60fps (Apache-2.0) + 16:9 → 9:16 Hysteresis Clipper & 3-in-1 Hook Matrix (-38% to -55% BYOK)',
          'Programmatic Dual-Read GEO Hub (/[locale]/review/[slug], /compare/[slug], /best/[category], /deals/[niche] + /md AI-citation companions)',
          '5-Gate 12-Language Viral (TikTok/YT/IG + Hook-First FTC #ad + +32m/+64m) + <4KB Edge Coupon-Lock (/api/track/[id]) → Direct $ (0% fee)',
        ],
      ),
      chips: ['ZAi Shield v3 (95.5%)', 'HyperFrames 60fps', 'Dual-Read GEO Hub'],
      footerLeft: t('Auto-Tier $0.00 → ~$0.28 → ~$0.65 ($0 thuê bao AI)', 'Auto-Tier $0.00 → ~$0.28 → ~$0.65 ($0/mo AI subs)'),
      footerRight: t('Đầu ra: MP4 1080x1920 60fps', 'Target Output: MP4 1080x1920 60fps'),
      previewImage: '/stitch/m01/track-a-dark.jpg',
      previewCaptionLeft: 'ZAI SHIELD V3 · HYPERFRAMES 60FPS',
      previewCaptionRight: 'GEO HUB · 5-GATE VIRAL',
    },
    {
      badge: t(
        `ZAI MARKETING KIT · ${COUNTS.zaiCliTopCommands} CLI + ${COUNTS.dualTotalMcpTools} DUAL MCP (MASTER)`,
        `ZAI MARKETING KIT · ${COUNTS.zaiCliTopCommands} CLI + ${COUNTS.dualTotalMcpTools} DUAL MCP (MASTER)`,
      ),
      code: 'TRACK D-ASYNC',
      statusLabel: t('Không gian riêng', 'Private Workspace'),
      icon: 'dynamic_feed',
      title: t('Phủ Sóng 12 Ngôn Ngữ & Trạm ZAi Marketing Kit (MASTER)', '12-Language Scale & ZAi Marketing Kit Workstation'),
      subtitle: t(
        `${COUNTS.zaiCliTopCommands} Lệnh CLI (+ ${COUNTS.zaiMktSubcommands} zai mkt) + ${COUNTS.dualTotalMcpTools} Dual MCP (${COUNTS.zaiLocalMcpTools} zai-local [${COUNTS.zaiCoreProfileMcpTools}-Core] + ${COUNTS.sophiaCloudMcpTools} Sophia /api/mcp) · Black-Box ZAI_MCP_KEY · 127.0.0.1:4310 & BYOS R2`,
        `${COUNTS.zaiCliTopCommands} CLI Commands (+ ${COUNTS.zaiMktSubcommands} zai mkt) + ${COUNTS.dualTotalMcpTools} Dual MCP Tools (${COUNTS.zaiLocalMcpTools} zai-local [${COUNTS.zaiCoreProfileMcpTools}-Core] + ${COUNTS.sophiaCloudMcpTools} Sophia /api/mcp) · Black-Box ZAI_MCP_KEY · 127.0.0.1:4310 & BYOS R2`,
      ),
      description: t(
        `Nhân bản chiến dịch Affiliate SaaS sang 12 ngôn ngữ bản địa (vi..ar) cùng Dual-Read GEO Hub (GEO 40-word citability), kết hợp ZAi Marketing Kit Harness (${COUNTS.zaiCliTopCommands} lệnh CLI + ${COUNTS.zaiMktSubcommands} zai mkt & ${COUNTS.dualTotalMcpTools} Dual MCP: ${COUNTS.zaiLocalMcpTools} zai-local stdio [${COUNTS.zaiCoreProfileMcpTools}-Core] + ${COUNTS.sophiaCloudMcpTools} Sophia /api/mcp HTTP + Black-Box Remote Edge ZAI_MCP_KEY qua RemoteZAiMcpAdapter với 4500ms local fallback), SceneTakeLock BYOK Budget Guard, YouTube Retention Correlator (1-Long -> 3-5 Shorts EDL), Claude Code Director Mode (authoredCreativeOverrides 90+/100 ở $0 token LLM thêm), 24/7 zai sentinel, trạm SQLite WAL 127.0.0.1:4310 và BYOS R2 riêng cho nhà vận hành MASTER.`,
        `Scale SaaS affiliate campaigns across 12 native buyer languages (vi..ar) with the Dual-Read GEO Hub (GEO 40-word citability), powered by the ZAi Marketing Kit Harness (${COUNTS.zaiCliTopCommands} CLI commands + ${COUNTS.zaiMktSubcommands} zai mkt & ${COUNTS.dualTotalMcpTools} Dual Local/Cloud MCP tools: ${COUNTS.zaiLocalMcpTools} zai-local stdio [${COUNTS.zaiCoreProfileMcpTools}-Core] + ${COUNTS.sophiaCloudMcpTools} Sophia /api/mcp HTTP + Black-Box Remote Edge ZAI_MCP_KEY via RemoteZAiMcpAdapter with 4500ms local fallback), SceneTakeLock BYOK Budget Guard, YouTube Retention Correlator (1-Long -> 3-5 Shorts EDL), Claude Code Director Mode (authoredCreativeOverrides Grade-A 90+/100 at $0 extra LLM cost), 24/7 zai sentinel, 127.0.0.1:4310 SQLite WAL workstation, and customer BYOS R2 for MASTER operators.`,
      ),
      kpis: [
        { value: `${COUNTS.zaiCliTopCommands} / ${COUNTS.dualTotalMcpTools}`, label: t('Lệnh CLI / Dual MCP', 'CLI Cmds / Dual MCP') },
        { value: '12', label: t('Ngôn ngữ bản địa', 'Native Languages') },
        { value: 'BYOS', label: t('R2 Của Bạn', 'Your Own R2') },
      ],
      checklist: pickLocale(
        locale,
        [
          `ZAi Marketing Kit Harness: ${COUNTS.zaiCliTopCommands} lệnh CLI (+ ${COUNTS.zaiMktSubcommands} zai mkt) + ${COUNTS.dualTotalMcpTools} công cụ Dual Local/Cloud MCP (${COUNTS.zaiLocalMcpTools} zai-local stdio [${COUNTS.zaiCoreProfileMcpTools}-Core] + ${COUNTS.sophiaCloudMcpTools} Sophia /api/mcp) & Black-Box ZAI_MCP_KEY (RemoteZAiMcpAdapter, 4500ms fallback)`,
          'Broadcast Mastering (-14 LUFS / -1.0 dBTP, C2PA), SceneTakeLock BYOK Budget Guard & YouTube Retention Correlator (1-Long -> 3-5 Shorts EDL)',
          'Claude Code Director Mode (authoredCreativeOverrides 90+/100 ở $0 token thêm, Exit-7 & ${secret:NAME}) + 24/7 zai sentinel & SQLite WAL 127.0.0.1:4310',
          'Lưu trữ vĩnh viễn trên Cloudflare R2 10 GB miễn phí của bạn (0 byte trên R2 Sophia)',
        ],
        [
          `ZAi Marketing Kit Harness: ${COUNTS.zaiCliTopCommands} CLI commands (+ ${COUNTS.zaiMktSubcommands} zai mkt) + ${COUNTS.dualTotalMcpTools} Dual Local/Cloud MCP tools (${COUNTS.zaiLocalMcpTools} zai-local stdio [${COUNTS.zaiCoreProfileMcpTools}-Core] + ${COUNTS.sophiaCloudMcpTools} Sophia /api/mcp) & Black-Box ZAI_MCP_KEY (RemoteZAiMcpAdapter, 4500ms fallback)`,
          'Broadcast Mastering (-14 LUFS / -1.0 dBTP, C2PA), SceneTakeLock BYOK Budget Guard & YouTube Retention Correlator (1-Long -> 3-5 Shorts EDL)',
          'Claude Code Director Mode (authoredCreativeOverrides Grade-A 90+/100 at $0 extra LLM cost, Exit-7 & ${secret:NAME}) + 24/7 zai sentinel & 127.0.0.1:4310 SQLite WAL',
          'Permanent archival on your free 10 GB BYOS Cloudflare R2 (0 bytes on Sophia R2)',
        ],
      ),
      chips: [
        t(`${COUNTS.zaiCliTopCommands} CLI + ${COUNTS.dualTotalMcpTools} Dual MCP`, `${COUNTS.zaiCliTopCommands} CLI + ${COUNTS.dualTotalMcpTools} Dual MCP`),
        'ZAI_MCP_KEY · 12-Core',
        t('BYOS R2 Riêng', 'Customer BYOS R2'),
      ],
      footerLeft: t('Đầu ra: 9:16 + 16:9 · 12 Locales', 'Output: 9:16 + 16:9 · 12 Locales'),
      footerRight: t('Quản trị: Cô lập Tenant', 'Governance: Tenant Isolated'),
      previewImage: '/stitch/m01/track-d-dark.jpg',
      previewCaptionLeft: `ZAI MARKETING KIT · ${COUNTS.zaiCliTopCommands} CLI / ${COUNTS.dualTotalMcpTools} DUAL MCP`,
      previewCaptionRight: 'CUSTOMER BYOS R2',
    },
  ];
}

function buildM01SecurityCards(locale: M01Locale): readonly M01SecurityCard[] {
  const t = (vi: string, en: string) => pickLocale(locale, vi, en);
  return [
    {
      icon: 'key',
      eyebrow: t('Kho mật mã', 'Vault Enclave'),
      title: t('Kho khóa BYOK AES-256', 'AES-256 BYOK Vault'),
      description: t(
        'Khóa FAL_KEY và khóa tùy chọn được mã hóa AES-256-GCM và cô lập theo từng workspace, 0% phụ thu token hay chi phí quét ZAi Safety Shield v3.',
        'FAL_KEY and optional keys are encrypted with AES-256-GCM and isolated per workspace. Zero vendor markup on AI renders or ZAi Safety Shield v3 probes.',
      ),
      footer: 'AES-256-GCM Envelope',
      footerIcon: 'lock_clock',
    },
    {
      icon: 'phonelink_lock',
      eyebrow: t('Kiểm soát truy cập', 'Access Control'),
      title: t('Xác thực Đa yếu tố TOTP', 'TOTP Multi-Factor'),
      description: t(
        'Áp dụng xác thực đa yếu tố TOTP và phân quyền RBAC cho 4-Tab Video Studio, ZAi Safety Shield v3 và thao tác quản trị nhạy cảm.',
        'Multi-factor authentication and role-based access control protecting the 4-Tab Video Studio, ZAi Safety Shield v3, and admin actions.',
      ),
      footer: 'RFC 6238 TOTP',
      footerIcon: 'security',
    },
    {
      icon: 'gavel',
      eyebrow: t('ZAi Sentinel 24/7 & 5-Gate AIGC', '24/7 ZAi Sentinel & 5-Gate AIGC'),
      title: t('Cơ chế Dừng Fail-Closed & 95.5% Shield', 'Fail-Closed Quiescence & 95.5% Shield'),
      description: t(
        'Tạm dừng ngay luồng phát hành, tự gắn cờ is_aigc / containsSyntheticMedia / FTC #ad và chặn kèo vi phạm 2-hop OAuth/ITP 7 ngày hay lệch ToS từ zai sentinel.',
        'Authoritative quiescence halts publishing immediately, enforces is_aigc / containsSyntheticMedia / Hook-First FTC #ad, and blocks offers failing 2-hop OAuth/ITP 7-day or zai sentinel ToS guards.',
      ),
      footer: 'Fail-Closed + 95.5% Shield',
      footerIcon: 'check_circle',
    },
    {
      icon: 'history_edu',
      eyebrow: t('Bằng chứng SHA-256', 'SHA-256 Evidence'),
      title: t('Edge Micro-Bridge & Sổ Cái S2S', 'Edge Micro-Bridge & S2S Ledger'),
      description: t(
        'Micro-Bridge Coupon-Lock <4KB (/api/track/[id]) không lưu PII, tự hạ Dead-Hook (≥30 click/0 đơn) và đối soát HMAC S2S 6 hạ tầng Direct-Brand trên D1.',
        '<4KB Coupon-Lock Micro-Bridge (/api/track/[id]) stores zero PII, auto-demotes Dead-Hooks (≥30 clicks/0 sales), and logs 6 Direct-Brand HMAC S2S digests in D1.',
      ),
      footer: 'D1 SHA-256 & HMAC',
      footerIcon: 'verified',
    },
  ];
}

function buildM01Faqs(locale: M01Locale, vnRailsEnabled: boolean): readonly M01FaqItem[] {
  return pickLocale(
    locale,
    [
      {
        question: '1 Khóa $10 FAL_KEY và Thang Vốn Auto-Tier ($0.00 → ~$0.28 → ~$0.65 & V_BE) hoạt động thế nào?',
        answer:
          'Thay vì kẹt $54–$120+/tháng ở nhiều ví AI, bạn chỉ cần 1 khóa FAL_KEY nạp $10 ($0/tháng, không hết hạn). Thang Vốn Auto-Tier đi từ $0.00 Flow GPU Probe → ~$0.28 4-Beat Split-Screen 60/40 + HyperFrames 60fps (Apache-2.0) → ~$0.65 Motion Pro kèm chỉ số hòa vốn V_BE và ma trận 3-in-1 Shared-Body giảm -38% đến -55% chi phí BYOK.',
      },
      {
        question: 'HyperFrames 60fps, Dual-Read GEO Hub (/review · /compare · /best · /deals) và 16:9→9:16 Clipper mang lại lợi thế gì?',
        answer:
          'Định dạng 9:16 Split-Screen 60/40 kết hợp khối đồ họa HyperFrames 60fps (Apache-2.0) và bộ cắt 16:9→9:16 Hysteresis Anti-Jitter giữ chân người xem trên 12 ngôn ngữ (vi..ar). Song song đó, Programmatic Dual-Read GEO Hub tự tạo trang /[locale]/review/[slug], /compare/[slug], /best/[category], /deals/[niche] kèm bản /md để Google và các công cụ AI trích dẫn trực tiếp.',
      },
      {
        question: 'ZAi Safety Shield v3 (95.5%), 6 hạ tầng Direct-Brand và 5-Gate Viral đối soát hoa hồng ra sao?',
        answer:
          'ZAi Safety Shield v3 (95.5% Protection + 2-Hop Cookie/ITP Guard & 24/7 Sentinel) quét 6 hạ tầng Direct-Brand SaaS (FirstPromoter, Rewardful, Tolt, PromoteKit, Direct, Custom — không qua sàn trung gian, không cần Shopify), kiểm tra 2-hop www → app OAuth/subdomain, giới hạn Safari ITP 7 ngày, lọc ToS bất lợi và giám sát lệch điều khoản / lead-shaving 24/7 bằng zai sentinel. 5-Gate Viral tự gắn cờ TikTok is_aigc: true, YouTube containsSyntheticMedia: true, IG share_to_feed: true, FTC #ad, +32m/+64m kết hợp Edge Coupon-Lock <4KB (/api/track/[id]) → Zero-Payout đối soát $ trực tiếp (0% phí sàn; Apache-2.0 BYOC + ZAi MCP Key chỉ dùng cho gói bản quyền SaaS Sophia).',
      },
      vnRailsEnabled
        ? {
            question: 'Làm cách nào để tham gia đợt Pilot thử nghiệm?',
            answer: 'Đăng nhập Studio hoặc xem mã nguồn demo bảo mật trên GitHub để kiểm chứng kiến trúc webhook và quản trị trước khi triển khai.',
          }
        : {
            question: 'Làm cách nào để bắt đầu sử dụng Sophia AI Factory?',
            answer: 'Đăng nhập Studio, dán duy nhất 1 khóa FAL_KEY ($10 dùng đến đâu trả đó) trong Setup Wizard, chạy ZAi Safety Shield v3 (95.5%) và bấm 1-Click Launch vào 4-Tab Video Studio; hoặc kiểm chứng mã nguồn bảo mật trên GitHub.',
          },
    ],
    [
      {
        question: 'How do 1-Key $10 FAL_KEY and the Auto-Tier Capital Ladder ($0.00 → ~$0.28 → ~$0.65 & V_BE) work?',
        answer:
          'Instead of locking $54–$120+/mo across separate AI wallets, one $10 pay-as-you-go FAL_KEY ($0/mo, never expires) powers the Auto-Tier Capital Ladder: $0.00 Flow GPU Probe → ~$0.28 4-Beat Split-Screen + HyperFrames 60fps (Apache-2.0) → ~$0.65 Motion Pro with V_BE break-even targets, plus the 3-in-1 Shared-Body Multi-Hook Matrix cutting BYOK spend by -38% to -55%.',
      },
      {
        question: 'How do HyperFrames 60fps, Dual-Read GEO Hub (/review · /compare · /best · /deals), and 16:9→9:16 Clipper lift conversions?',
        answer:
          '9:16 Split-Screen 60/40 pairs HyperFrames 60fps (Apache-2.0) motion blocks with the 16:9→9:16 Hysteresis Anti-Jitter Clipper across 12 native buyer languages (vi..ar). In parallel, the Programmatic Dual-Read GEO Hub publishes /[locale]/review/[slug], /compare/[slug], /best/[category], /deals/[niche] plus /md AI-citation companions so both search engines and AI assistants cite your affiliate pages.',
      },
      {
        question: 'How do ZAi Safety Shield v3 (95.5%), 6 Direct-Brand stacks, and 5-Gate Viral reconcile commissions?',
        answer:
          'ZAi Safety Shield v3 (95.5% Protection + 2-Hop Cookie/ITP Guard & 24/7 Sentinel) scans 6 Direct-Brand SaaS stacks (FirstPromoter, Rewardful, Tolt, PromoteKit, Direct, Custom — Zero Intermediary Marketplaces, Zero Shopify Required), runs 2-hop www → app OAuth/subdomain probes, enforces Safari ITP 7-day cap & predatory ToS filters, and monitors terms-drift & lead-shaving 24/7 via zai sentinel. 5-Gate Viral enforces TikTok is_aigc: true, YouTube containsSyntheticMedia: true, IG share_to_feed: true, Hook-First FTC #ad, and +32m/+64m stagger alongside <4KB Edge Coupon-Lock (/api/track/[id]) → Zero-Payout Direct $ Reconciliation (0% platform fee; Apache-2.0 BYOC + ZAi MCP Key is strictly for Sophia SaaS license billing).',
      },
      vnRailsEnabled
        ? {
            question: 'How do I access the Guided Pilot program?',
            answer: 'Sign in to Studio or inspect the public security demo repository on GitHub to review our webhook and governance architecture before onboarding.',
          }
        : {
            question: 'How do I get started with Sophia AI Factory?',
            answer: 'Sign in to Studio, paste a single $10 pay-as-you-go FAL_KEY in the Setup Wizard, run ZAi Safety Shield v3 (95.5%), and 1-Click Launch into the 4-Tab Video Studio — or inspect the public security demo repository on GitHub first.',
          },
    ],
  );
}

export function buildM01Content(locale: M01Locale, vnRailsEnabled = false): M01Content {
  const t = (vi: string, en: string) => pickLocale(locale, vi, en);
  const pilotCopy = OPTION_A_PILOT_COPY[locale];

  return {
    locale,
    githubDemoUrl: GITHUB_SECURITY_DEMO_URL,
    studioLoginHref: '/login',
    docsHref: '/guide',
    brandTitle: 'SOPHIA AI FACTORY',
    brandVersion: 'De-AI Commercial v2.0',
    navLinksLight: [
      { id: 'architecture', label: t('Kiến trúc', 'Architecture'), href: '#architecture', active: true },
      { id: 'pipeline-3-stage', label: t('Quy trình (3 Giai đoạn)', 'Pipeline (3-Stage)'), href: '#pipeline' },
      { id: 'operational-tracks', label: t('Kênh vận hành', 'Operational Tracks'), href: '#tracks' },
      { id: 'security-vault', label: t('Kho khóa bảo mật', 'Security Vault'), href: '#security' },
      ...(vnRailsEnabled
        ? [{ id: 'pilot-access', label: t('Thử nghiệm Pilot', 'Pilot Access'), href: '#pilot' }]
        : []),
    ],
    navLinksDark: [
      { id: 'architecture', label: t('Kiến trúc', 'Architecture'), href: '#architecture' },
      { id: 'tracks', label: t('Kênh', 'Tracks'), href: '#tracks' },
      { id: 'security', label: t('Bảo mật', 'Security'), href: '#security' },
      ...(vnRailsEnabled ? [{ id: 'pilot', label: 'Pilot', href: '#pilot' }] : []),
      { id: 'faq', label: 'FAQ', href: '#faq' },
    ],
    heroEyebrowPrimary: t(
      `5-Layer ZAiKit OS (${COUNTS.zaikitManifestEntries} .claude) · /zai-play ICP Gate · 4K ~$2.17 Pack · ZAi Shield v3 (95.5%)`,
      `5-Layer ZAiKit OS (${COUNTS.zaikitManifestEntries} .claude) · /zai-play ICP Gate · 4K ~$2.17 Pack · ZAi Shield v3 (95.5%)`,
    ),
    heroEyebrowSecondary: 'Sophia AI Factory',
    heroTitleLead: t('1 Khóa $10 FAL_KEY — Studio Video 4K 1-Long + 3-Short (~$2.17) & 5-Gate Viral ', '1-Key $10 FAL_KEY — 4K 1-Long + 3-Short Studio (~$2.17) & 5-Gate Viral '),
    heroTitleGradient: t('$0 Thuê Bao AI', '$0/mo AI Subscriptions'),
    heroSubtitle: t(
      `5-Layer ZAiKit Sovereign OS (${COUNTS.zaikitManifestEntries} .claude Skills/Hooks/Agents, 10Hz War-Room, /zai-play NO_ICP_NO_VIDEO_GATE & Claim Reconciliation ở $0.00), gói 4K UHD 1-Long Corner-PiP + 3-Short (~$2.17 + 7-day $0.00 stem cache, 118 BPM Ducked BGM, @zai-suntzu 1:1 Microscope QA), ZAi Safety Shield v3 (95.5% bảo vệ trên ${COUNTS.verifiedDeepScanDeals} kèo & ${COUNTS.directBrandStacks} hạ tầng Direct-Brand SaaS: FirstPromoter, Rewardful, Tolt, PromoteKit, Direct, Custom — không cần Shopify, 2-hop ITP & 24/7 zai sentinel), Dual-Read GEO Hub (/review, /compare, /best, /deals + /md), HyperFrames 60fps (Apache-2.0) & Chương trình Đối tác Pure USD (30% định kỳ / $499.90 MASTER).`,
      `5-Layer ZAiKit Sovereign OS (${COUNTS.zaikitManifestEntries} .claude Skills/Hooks/Agents, 10Hz War-Room, /zai-play NO_ICP_NO_VIDEO_GATE & Claim Reconciliation at $0.00), 4K UHD 1-Long Corner-PiP + 3-Short Studio Pack (~$2.17 + 7-day $0.00 stem cache, 118 BPM Ducked BGM, @zai-suntzu 1:1 Microscope QA), ZAi Safety Shield v3 (95.5% Protection across ${COUNTS.verifiedDeepScanDeals} verified deals & ${COUNTS.directBrandStacks} Direct-Brand SaaS stacks: FirstPromoter, Rewardful, Tolt, PromoteKit, Direct, Custom — Zero Shopify, 2-Hop ITP & 24/7 zai sentinel), Dual-Read GEO Hub (/review, /compare, /best, /deals + /md), HyperFrames 60fps (Apache-2.0) & Pure-USD Partner Program (30% recurring / $499.90 MASTER).`,
    ),
    heroDescription: t(
      'Vận hành trọn bộ 4-Tab Video Studio trên 1 khóa $10 FAL_KEY ($0/tháng): khóa ICP với /zai-play, xuất gói 4K Corner-PiP (~$2.17), 118 BPM Ducked BGM, HyperFrames 60fps, Dual-Read GEO Hub & Chương trình Đối tác Pure USD 90 ngày cookie.',
      'Run the complete 4-Tab Video Studio on one $10 FAL_KEY ($0/mo): lock ICP via /zai-play, ship ~$2.17 4K Corner-PiP packs, 118 BPM Ducked BGM, HyperFrames 60fps, Dual-Read GEO Hub & 90-day Pure-USD Partner Program.',
    ),
    ctaPrimary: t('Xem Demo Bảo mật (GitHub)', 'Inspect Security Demo (GitHub)'),
    ctaSecondary: t('Đăng nhập Studio', 'Sign In to Studio'),
    pilotEnabled: vnRailsEnabled,
    pilotScope: vnRailsEnabled ? pilotCopy.scope : '',
    pilotRefund: vnRailsEnabled ? pilotCopy.refund : '',
    deskLightNodes: buildM01DeskLightNodes(locale),
    deskDarkNodes: buildM01DeskDarkNodes(locale),
    stages: buildM01Stages(locale),
    tracks: buildM01Tracks(locale),
    securityCards: buildM01SecurityCards(locale),
    faqs: buildM01Faqs(locale, vnRailsEnabled),
  };
}
