import { PUBLIC_PRODUCT_TRUTH } from '@/seed/config/public-product-truth';

const COUNTS = PUBLIC_PRODUCT_TRUTH.counts;

export type M02Locale = 'vi' | 'en';

export interface M02Stage {
  step: string;
  count: string;
  icon: string;
  title: string;
  description: string;
}

export interface M02Guarantee {
  icon: string;
  title: string;
  description: string;
}

export interface M02WorkflowStep {
  step: string;
  icon: string;
  title: string;
  description: string;
  codeHint: string;
}

export interface M02TopologyNode {
  id: string;
  badge: string;
  icon: string;
  title: string;
  summary: string;
  detail: string;
}

export interface M02Track {
  id: 'A' | 'D';
  code: string;
  title: string;
  format: string;
  description: string;
  bullets: readonly string[];
}

export interface M02Content {
  locale: M02Locale;
  logoAlt: string;
  navAria: string;
  langAria: string;
  themeAria: string;
  eyebrow: string;
  headlineLead: string;
  headlineAccent: string;
  subtitle: string;
  nodesHeading: string;
  nodes: readonly M02TopologyNode[];
  stages: readonly M02Stage[];
  tracksHeading: string;
  tracks: readonly M02Track[];
  guaranteesHeading: string;
  guaranteesSubheading: string;
  guarantees: readonly M02Guarantee[];
  workflowEyebrow: string;
  workflowTitle: string;
  workflowSteps: readonly M02WorkflowStep[];
  ctaPrimary: string;
  ctaSecondary: string;
  ctaPricing: string;
}

function pickLocale<T>(locale: M02Locale, vi: T, en: T): T {
  return locale === 'vi' ? vi : en;
}

export function buildM02Content(locale: M02Locale): M02Content {
  const t = (vi: string, en: string) => pickLocale(locale, vi, en);
  return {
    locale,
    logoAlt: t('Biểu trưng Sophia AI Factory', 'Sophia AI Factory logo'),
    navAria: t('Điều hướng chính', 'Primary navigation'),
    langAria: t('Chọn ngôn ngữ', 'Language selector'),
    themeAria: t('Đổi giao diện Sáng/Tối', 'Toggle theme'),
    eyebrow: t('5-LAYER ZAIKIT OS • 4K ~$2.17 PACK • ZAI SHIELD V3 (95.5%) • DUAL-READ GEO HUB', '5-LAYER ZAIKIT OS • 4K ~$2.17 PACK • ZAI SHIELD V3 (95.5%) • DUAL-READ GEO HUB'),
    headlineLead: t('1 Khóa $10 FAL_KEY. ', '1-Key $10 FAL_KEY. '),
    headlineAccent: t('4K 1-Long + 3-Short (~$2.17), /zai-play & ZAi Shield v3 (95.5%).', '4K 1-Long + 3-Short (~$2.17), /zai-play & ZAi Shield v3 (95.5%).'),
    subtitle: t(
      `5-Layer ZAiKit OS (${COUNTS.zaikitManifestEntries} .claude Skills/Hooks/Agents, 10Hz War-Room, /zai-play NO_ICP_NO_VIDEO_GATE & Claim Reconciliation), gói 4K Corner-PiP (~$2.17 + 7-day $0.00 cache, 118 BPM Ducked BGM, @zai-suntzu Microscope QA), ZAi Safety Shield v3 (95.5% bảo vệ trên ${COUNTS.verifiedDeepScanDeals} kèo & ${COUNTS.directBrandStacks} hạ tầng Direct-Brand SaaS: FirstPromoter, Rewardful, Tolt, PromoteKit, Direct, Custom — không cần Shopify, 2-hop ITP & 24/7 zai sentinel), Dual-Read GEO Hub (/review, /compare, /best, /deals + /md) & HyperFrames 60fps (Apache-2.0).`,
      `5-Layer ZAiKit OS (${COUNTS.zaikitManifestEntries} .claude Skills/Hooks/Agents, 10Hz War-Room, /zai-play NO_ICP_NO_VIDEO_GATE & Claim Reconciliation), 4K Corner-PiP Studio Pack (~$2.17 + 7-day $0.00 stem cache, 118 BPM Ducked BGM, @zai-suntzu Microscope QA), ZAi Safety Shield v3 (95.5% Protection across ${COUNTS.verifiedDeepScanDeals} verified deals & ${COUNTS.directBrandStacks} Direct-Brand SaaS stacks: FirstPromoter, Rewardful, Tolt, PromoteKit, Direct, Custom — Zero Shopify, 2-hop ITP & 24/7 zai sentinel), Dual-Read GEO Hub (/review, /compare, /best, /deals + /md) & HyperFrames 60fps (Apache-2.0).`,
    ),
    nodesHeading: t('Cấu Trúc 4-Tab Video Studio & Hạ Tầng Edge', '4-Tab Video Studio & Edge Infrastructure Topology'),
    nodes: buildM02Nodes(locale),
    stages: [
      {
        step: '01',
        count: t('95.5% Shield', '95.5% Shield'),
        icon: 'radar',
        title: t('1 Khóa $10 FAL_KEY & ZAi Safety Shield v3 (95.5%)', '1-Key $10 FAL_KEY & ZAi Safety Shield v3 (95.5%)'),
        description: t(
          'Auto-Tier ($0.00 Probe → ~$0.28 4-Beat → ~$0.65 Motion Pro & V_BE) + ZAi Safety Shield v3 trên 6 hạ tầng Direct-Brand SaaS (FirstPromoter, Rewardful, Tolt, PromoteKit, Direct, Custom), 2-hop www → app OAuth/ITP 7 ngày, lọc ToS bất lợi & zai sentinel 24/7.',
          'Auto-Tier ($0.00 Probe → ~$0.28 4-Beat → ~$0.65 Motion Pro & V_BE) + ZAi Safety Shield v3 across 6 Direct-Brand SaaS stacks (FirstPromoter, Rewardful, Tolt, PromoteKit, Direct, Custom), 2-hop www → app OAuth/Safari ITP 7-day cap, predatory ToS filter & 24/7 zai sentinel.',
        ),
      },
      {
        step: '02',
        count: t('60fps · -14 LUFS', '60fps · -14 LUFS'),
        icon: 'movie',
        title: t('HyperFrames 60fps, De-AI FX & Broadcast Mastering', 'HyperFrames 60fps, De-AI FX & Broadcast Mastering'),
        description: t(
          'HyperFrames 60fps (Apache-2.0) + De-AI Talking-Head FX (cắt khoảng thở, 48kHz procedural foley, né khuôn mặt, 60fps shutter-blur) + Broadcast Mastering (-14 LUFS / -1.0 dBTP, 4-edge safe-zone, C2PA) + 16:9→9:16 Hysteresis Clipper.',
          'HyperFrames 60fps (Apache-2.0) + De-AI Talking-Head FX (breath-pause trimming, 48kHz procedural foley, face-safe caption dodge, 60fps shutter-blur) + Broadcast Mastering (-14 LUFS / -1.0 dBTP true-peak, 4-edge asymmetric safe-zone, C2PA) + 16:9→9:16 Hysteresis Clipper.',
        ),
      },
      {
        step: '03',
        count: t('GEO · 1-Long→Shorts', 'GEO · 1-Long→Shorts'),
        icon: 'verified_user',
        title: t('Dual-Read GEO Hub (40-Word Citability) & Retention Correlator', 'Dual-Read GEO Hub (40-Word Citability) & Retention Correlator'),
        description: t(
          'Programmatic Dual-Read GEO Hub (/[locale]/review/[slug], /compare/[slug], /best/[category], /deals/[niche] + /md GEO 40-word citability) kết hợp SceneTakeLock BYOK Budget Guard (trần xu nguyên, tự sửa cảnh lỗi chọn lọc) & YouTube Retention Correlator (1-Long -> 3-5 Shorts EDL) trên 12 ngôn ngữ.',
          'Programmatic Dual-Read GEO Hub (/[locale]/review/[slug], /compare/[slug], /best/[category], /deals/[niche] + /md GEO 40-word citability) paired with SceneTakeLock BYOK Budget Guard (integer-cent ceiling, selective broken-scene auto-repair) & YouTube Retention Correlator (1-Long -> 3-5 Shorts EDL) across 12 native languages.',
        ),
      },
      {
        step: '04',
        count: t('5-Gate Viral', '5-Gate Viral'),
        icon: 'trending_up',
        title: t('5-Gate 12-Language Viral & +32m/+64m', '5-Gate 12-Language Viral & +32m/+64m'),
        description: t(
          'TikTok is_aigc: true, YouTube containsSyntheticMedia: true, IG share_to_feed: true, Hook-First FTC #ad, Tri-Modal SEO & lệch nhịp Geo-Prime +32m/+64m.',
          'TikTok is_aigc: true, YouTube containsSyntheticMedia: true, IG share_to_feed: true, Hook-First FTC #ad, Tri-Modal SEO & 12-Locale Geo-Prime +32m/+64m stagger.',
        ),
      },
      {
        step: '05',
        count: t('<4KB · Direct $', '<4KB · Direct $'),
        icon: 'account_balance',
        title: t('Edge Coupon-Lock <4KB & Dead-Hook → Direct $', '<4KB Edge Coupon-Lock & Dead-Hook → Direct $'),
        description: t(
          'Micro-Bridge /api/track/[id] (<4KB) giữ mã giảm giá, tự hạ Dead-Hook (≥30 click/0 đơn) & đối soát HMAC S2S 6 hạ tầng Direct-Brand → Zero-Payout đối soát $ trực tiếp (0% phí sàn).',
          '<4KB /api/track/[id] Micro-Bridge locks coupons, auto-demotes Dead-Hooks (≥30 clicks/0 sales) & reconciles 6 Direct-Brand HMAC S2S → Zero-Payout Direct $ Reconciliation (0% platform fee).',
        ),
      },
    ],
    tracksHeading: t('Hai Chế Độ Sản Xuất Video Affiliate Chuyên Biệt', 'Dual Affiliate Video Production Modalities'),
    tracks: [
      {
        id: 'A',
        code: 'Track A+',
        title: t('9:16 Split-Screen 60/40, HyperFrames 60fps & Dual-Read GEO Hub', '9:16 Split-Screen 60/40, HyperFrames 60fps & Dual-Read GEO Hub'),
        format: '1080×1920 • HyperFrames 60fps (Apache-2.0) • ZAi Shield v3 (95.5%)',
        description: t(
          'Khép kín trong 4-Tab Video Studio: ZAi Safety Shield v3 (95.5%, 6 hạ tầng Direct-Brand) → Split-Screen 60/40 + HyperFrames 60fps (Apache-2.0) hoặc 16:9→9:16 Hysteresis Clipper → Dual-Read GEO Hub (/review, /compare, /best, /deals + /md) → 5-Gate Viral & Edge Coupon-Lock <4KB.',
          'Closed loop inside the 4-Tab Video Studio: ZAi Safety Shield v3 (95.5%, 6 Direct-Brand stacks) → Split-Screen 60/40 + HyperFrames 60fps (Apache-2.0) or 16:9→9:16 Hysteresis Clipper → Dual-Read GEO Hub (/review, /compare, /best, /deals + /md) → 5-Gate Viral & <4KB Edge Coupon-Lock.',
        ),
        bullets: pickLocale(
          locale,
          [
            'ZAi Safety Shield v3 (95.5%): 6 hạ tầng Direct-Brand (FirstPromoter, Rewardful, Tolt, PromoteKit, Direct, Custom), 2-hop ITP Guard & 24/7 zai sentinel',
            'HyperFrames 60fps (Apache-2.0) + Split-Screen 60/40 + 16:9→9:16 Hysteresis Clipper + 3-in-1 Matrix (-38% đến -55%)',
            'Dual-Read GEO Hub (/review, /compare, /best, /deals + /md) & 5-Gate 12-Language Viral → Zero-Payout Direct $ (0% phí sàn)',
          ],
          [
            'ZAi Safety Shield v3 (95.5%): 6 Direct-Brand stacks (FirstPromoter, Rewardful, Tolt, PromoteKit, Direct, Custom), 2-hop ITP Guard & 24/7 zai sentinel',
            'HyperFrames 60fps (Apache-2.0) + Split-Screen 60/40 + 16:9→9:16 Hysteresis Clipper + 3-in-1 Matrix (-38% to -55%)',
            'Dual-Read GEO Hub (/review, /compare, /best, /deals + /md) & 5-Gate 12-Language Viral → Zero-Payout Direct $ (0% platform fee)',
          ],
        ),
      },
      {
        id: 'D',
        code: 'Track D-Async',
        title: t('Nhân Bản 12 Ngôn Ngữ & Trạm ZAi Marketing Kit (MASTER)', '12-Language Global Scale & ZAi Marketing Kit (MASTER)'),
        format: `${COUNTS.zaiCliTopCommands} CLI (+ ${COUNTS.zaiMktSubcommands} zai mkt) + ${COUNTS.dualTotalMcpTools} Dual MCP • ZAI_MCP_KEY • BYOS R2 • 127.0.0.1:4310`,
        description: t(
          `Mở rộng chiến dịch Affiliate SaaS sang 12 ngôn ngữ mua hàng (vi..ar) bằng Live Geo-Traffic Radar, Dual-Read GEO Hub (GEO 40-word citability), YouTube Retention Correlator (1-Long -> 3-5 Shorts EDL) và ZAi Marketing Kit Harness (${COUNTS.zaiCliTopCommands} lệnh CLI + ${COUNTS.zaiMktSubcommands} zai mkt & ${COUNTS.dualTotalMcpTools} Dual MCP: ${COUNTS.zaiLocalMcpTools} zai-local [${COUNTS.zaiCoreProfileMcpTools}-Core] + ${COUNTS.sophiaCloudMcpTools} Sophia /api/mcp, Black-Box ZAI_MCP_KEY qua RemoteZAiMcpAdapter 4500ms fallback, Claude Code Director Mode, 24/7 zai sentinel & SQLite WAL 127.0.0.1:4310).`,
          `Expand SaaS affiliate campaigns across 12 native buyer languages (vi..ar) using Live Geo-Traffic Radar, Dual-Read GEO Hub (GEO 40-word citability), YouTube Retention Correlator (1-Long -> 3-5 Shorts EDL), and the ZAi Marketing Kit Harness (${COUNTS.zaiCliTopCommands} CLI commands + ${COUNTS.zaiMktSubcommands} zai mkt & ${COUNTS.dualTotalMcpTools} Dual MCP tools: ${COUNTS.zaiLocalMcpTools} zai-local [${COUNTS.zaiCoreProfileMcpTools}-Core] + ${COUNTS.sophiaCloudMcpTools} Sophia /api/mcp, Black-Box ZAI_MCP_KEY via RemoteZAiMcpAdapter 4500ms local fallback, Claude Code Director Mode, 24/7 zai sentinel & 127.0.0.1:4310 SQLite WAL workstation).`,
        ),
        bullets: pickLocale(
          locale,
          [
            `ZAi Marketing Kit Harness: ${COUNTS.zaiCliTopCommands} lệnh CLI (+ ${COUNTS.zaiMktSubcommands} zai mkt) + ${COUNTS.dualTotalMcpTools} công cụ Dual Local/Cloud MCP (${COUNTS.zaiLocalMcpTools} zai-local stdio [${COUNTS.zaiCoreProfileMcpTools}-Core] + ${COUNTS.sophiaCloudMcpTools} Sophia /api/mcp) & Black-Box ZAI_MCP_KEY (RemoteZAiMcpAdapter, 4500ms fallback)`,
            'SceneTakeLock BYOK Budget Guard, Broadcast Mastering (-14 LUFS / -1.0 dBTP, C2PA) & Claude Code Director Mode (authoredCreativeOverrides 90+/100 ở $0 token LLM thêm, Exit-7 & ${secret:NAME})',
            'Trạm SQLite WAL 127.0.0.1:4310 & BYOS R2 10 GB miễn phí của bạn (0 byte trên R2 Sophia)',
          ],
          [
            `ZAi Marketing Kit Harness: ${COUNTS.zaiCliTopCommands} CLI commands (+ ${COUNTS.zaiMktSubcommands} zai mkt) + ${COUNTS.dualTotalMcpTools} Dual Local/Cloud MCP tools (${COUNTS.zaiLocalMcpTools} zai-local stdio [${COUNTS.zaiCoreProfileMcpTools}-Core] + ${COUNTS.sophiaCloudMcpTools} Sophia /api/mcp) & Black-Box ZAI_MCP_KEY (RemoteZAiMcpAdapter, 4500ms fallback)`,
            'SceneTakeLock BYOK Budget Guard, Broadcast Mastering (-14 LUFS / -1.0 dBTP, C2PA) & Claude Code Director Mode (authoredCreativeOverrides Grade-A 90+/100 at $0 extra LLM cost, Exit-7 & ${secret:NAME})',
            '127.0.0.1:4310 Local SQLite WAL workstation & customer-owned 10 GB BYOS R2 (0 bytes on Sophia R2)',
          ],
        ),
      },
    ],
    guaranteesHeading: t('CAM KẾT SỞ HỮU 100%', '100% OWNERSHIP'),
    guaranteesSubheading: t('Khởi chạy trong 10 phút', 'Launch in 10 minutes'),
    guarantees: [
      {
        icon: 'vpn_key',
        title: t('1 Khóa $10 FAL_KEY · ZAi Shield v3', '1-Key $10 FAL_KEY · ZAi Shield v3'),
        description: t('95.5% Shield · $0.00 Probe → ~$0.28 4-Beat · 3-in-1 (-38%..-55%).', '95.5% Shield · $0.00 Probe → ~$0.28 4-Beat · 3-in-1 (-38%..-55%).'),
      },
      {
        icon: 'send',
        title: t('Điều khiển @Sophia_Bbot', 'Telegram @Sophia_Bbot'),
        description: t('Gõ /campaign, /status, /results.', 'Run /campaign, /status, /results.'),
      },
      {
        icon: 'auto_awesome',
        title: t('0% Cắt Phế Hoa Hồng', '0% Commission Cut'),
        description: t('6 hạ tầng Direct-Brand S2S & <4KB Bridge → Zero-Payout Direct $.', '6 Direct-Brand S2S & <4KB Bridge → Zero-Payout Direct $.'),
      },
    ],
    workflowEyebrow: t('QUY TRÌNH VẬN HÀNH 4 BƯỚC', 'HOW SOPHIA WORKS'),
    workflowTitle: t(
      'Từ 1 Khóa $10 FAL_KEY & ZAi Safety Shield v3 Đến 5-Gate Viral Trong 4 Bước',
      'From 1-Key $10 FAL_KEY & ZAi Safety Shield v3 to 5-Gate Viral in 4 Steps',
    ),
    workflowSteps: buildM02WorkflowSteps(locale),
    ctaPrimary: t('Bắt đầu Hành trình Đầu tiên', 'Start First-Value Journey'),
    ctaSecondary: t('Đăng nhập Studio', 'Sign In to Studio'),
    ctaPricing: t('Xem Bảng giá', 'View Pricing'),
  };
}

function buildM02Nodes(locale: M02Locale): readonly M02TopologyNode[] {
  const t = (vi: string, en: string) => pickLocale(locale, vi, en);
  return [
    {
      id: 'llm',
      badge: t('Tab 01 · Shield v3 (95.5%)', 'Tab 01 · Shield v3 (95.5%)'),
      icon: 'radar',
      title: '1-Key $10 FAL_KEY · ZAi Safety Shield v3 (95.5%)',
      summary: t(
        '6 hạ tầng Direct-Brand (FirstPromoter, Rewardful, Tolt, PromoteKit, Direct, Custom — không cần Shopify), 2-hop www → app OAuth/ITP 7 ngày & 24/7 zai sentinel',
        '6 Direct-Brand stacks (FirstPromoter, Rewardful, Tolt, PromoteKit, Direct, Custom — Zero Shopify), 2-hop www → app OAuth/Safari ITP 7-day cap & 24/7 zai sentinel',
      ),
      detail: t(
        'Lọc ToS bất lợi, kiểm tra 2-hop cookie/ITP, giám sát lệch điều khoản & ăn chặn lead 24/7 trước khi tiêu API — đẩy 1 chạm sang 4-Tab Video Studio.',
        'Filters predatory ToS, verifies 2-hop cookie/ITP survival, and monitors terms-drift & lead-shaving 24/7 before API spend with 1-Click Launch into the 4-Tab Video Studio.',
      ),
    },
    {
      id: 'voice',
      badge: t('Tab 02 · GEO Hub & 12 Locales', 'Tab 02 · GEO Hub & 12 Locales'),
      icon: 'record_voice_over',
      title: 'Dual-Read GEO Hub & 12 Global Native Languages',
      summary: t(
        '/[locale]/review/[slug], /compare/[slug], /best/[category], /deals/[niche] + /md AI citation & 12 ngôn ngữ bản địa (vi..ar)',
        '/[locale]/review/[slug], /compare/[slug], /best/[category], /deals/[niche] + /md AI-citation companions & 12 native languages (vi..ar)',
      ),
      detail: t(
        'Tự động đồng bộ giọng đọc ElevenLabs-on-Fal / MiniMax Speech-02, Tri-Modal SEO và trang Dual-Read GEO Hub trên cùng 1 khóa FAL_KEY.',
        'Syncs ElevenLabs-on-Fal / MiniMax Speech-02 voiceovers, Tri-Modal SEO, and Programmatic Dual-Read GEO Hub pages on one FAL_KEY.',
      ),
    },
    {
      id: 'video',
      badge: t('Tab 03 · HyperFrames & Clipper', 'Tab 03 · HyperFrames & Clipper'),
      icon: 'videocam',
      title: 'HyperFrames 60fps · 60/40 · 16:9→9:16 Clipper',
      summary: t(
        'HyperFrames 60fps (Apache-2.0) + Demo 1.65x + Spring Click Zoom 1.85x + Hysteresis Anti-Jitter Clipper + 3-in-1 Shared-Body (-38%..-55% BYOK)',
        'HyperFrames 60fps (Apache-2.0) + 1.65x Demo + 1.85x Spring Click Zoom + Hysteresis Anti-Jitter Clipper + 3-in-1 Shared-Body (-38%..-55% BYOK)',
      ),
      detail: t(
        'Xuất MP4 60fps bằng HyperFrames & WebCodecs tại trình duyệt ($0 GPU), kết hợp Kling Avatar v2 / OmniHuman v2 / Veo 3.1 khi nâng cấp lên Motion Pro (~$0.65).',
        'Renders 60fps HyperFrames & browser WebCodecs MP4 ($0 GPU), scaling seamlessly to Kling Avatar v2 / OmniHuman v2 / Veo 3.1 when graduating to Motion Pro (~$0.65).',
      ),
    },
    {
      id: 'edge',
      badge: t('Tab 04 · 5-Gate Viral', 'Tab 04 · 5-Gate Viral'),
      icon: 'cloud_done',
      title: '5-Gate 12-Language Viral · <4KB Coupon-Lock · Direct $',
      summary: t(
        'TikTok is_aigc, YouTube SyntheticMedia, IG share_to_feed, FTC #ad, +32m/+64m & /api/track/[id] (<4KB) → Direct $',
        'TikTok is_aigc, YouTube SyntheticMedia, IG share_to_feed, FTC #ad, +32m/+64m & <4KB /api/track/[id] → Direct $',
      ),
      detail: t(
        'Tự hạ Dead-Hook khi đạt ≥30 click / 0 đơn, khóa mã giảm giá tức thì dưới 4KB tại Cloudflare Edge và đối soát S2S 6 hạ tầng Direct-Brand → Zero-Payout đối soát $ trực tiếp (0% phí sàn).',
        'Auto-demotes Dead-Hooks at ≥30 clicks / 0 sales, locks coupons under 4KB at Cloudflare Edge, and reconciles 6 Direct-Brand S2S → Zero-Payout Direct $ Reconciliation (0% platform fee).',
      ),
    },
  ];
}

function buildM02WorkflowSteps(locale: M02Locale): M02WorkflowStep[] {
  const t = (vi: string, en: string) => pickLocale(locale, vi, en);
  return [
    {
      step: '01',
      icon: 'radar',
      title: t('Dán 1 Khóa $10 FAL_KEY & Quét ZAi Safety Shield v3 (95.5%)', 'Paste 1-Key $10 FAL_KEY & Run ZAi Safety Shield v3 (95.5%)'),
      description: t(
        'Chỉ cần 1 khóa FAL_KEY ($0/tháng) mã hóa AES-256-GCM; ZAi Safety Shield v3 quét 6 hạ tầng Direct-Brand (FirstPromoter, Rewardful, Tolt, PromoteKit, Direct, Custom), kiểm tra 2-hop www → app OAuth/ITP 7 ngày, lọc ToS bất lợi & bật 24/7 zai sentinel.',
        'Paste one $10 FAL_KEY ($0/mo) encrypted with AES-256-GCM; ZAi Safety Shield v3 scans 6 Direct-Brand stacks (FirstPromoter, Rewardful, Tolt, PromoteKit, Direct, Custom), runs 2-hop www → app OAuth/Safari ITP 7-day probes, filters predatory ToS & activates 24/7 zai sentinel.',
      ),
      codeHint: '1-KEY FAL · ZAI_SHIELD_V3 (95.5%)',
    },
    {
      step: '02',
      icon: 'send',
      title: t('Chọn Auto-Tier, Dual-Read GEO Hub & 12 Ngôn Ngữ', 'Pick Auto-Tier, Dual-Read GEO Hub & 12 Languages'),
      description: t(
        'Khởi động $0.00 Flow GPU Probe rồi nâng lên ~$0.28 4-Beat / ~$0.65 Motion Pro theo V_BE; xuất bản trang /review, /compare, /best, /deals + /md & giám sát qua @Sophia_Bbot.',
        'Start at $0.00 Flow GPU Probe and scale to ~$0.28 4-Beat / ~$0.65 Motion Pro via V_BE; publish /review, /compare, /best, /deals + /md pages & monitor via @Sophia_Bbot.',
      ),
      codeHint: '/review /compare /best /deals + /md',
    },
    {
      step: '03',
      icon: 'video_settings',
      title: t('HyperFrames 60fps, Split-Screen 60/40 & 16:9→9:16 Clipper', 'HyperFrames 60fps, Split-Screen 60/40 & 16:9→9:16 Clipper'),
      description: t(
        'Dựng 9:16 Split-Screen kèm khối chuyển động HyperFrames 60fps (Apache-2.0) hoặc cắt 16:9→9:16 Hysteresis Anti-Jitter và chạy 3-in-1 Matrix (-38% đến -55% BYOK).',
        'Build 9:16 Split-Screen with HyperFrames 60fps (Apache-2.0) motion blocks or 16:9→9:16 Hysteresis Anti-Jitter clips and batch 3-in-1 Matrix (-38% to -55% BYOK).',
      ),
      codeHint: 'HYPERFRAMES 60fps · 3-IN-1',
    },
    {
      step: '04',
      icon: 'shield_lock',
      title: t('5-Gate 12-Language Viral, Coupon-Lock <4KB → Direct $', '5-Gate 12-Language Viral, <4KB Coupon-Lock → Direct $'),
      description: t(
        'Đăng 5-Gate Viral (is_aigc / containsSyntheticMedia / share_to_feed / FTC #ad / +32m/+64m), giữ mã qua /api/track/[id] (<4KB), tự hạ Dead-Hook (≥30 click/0 đơn) → Zero-Payout đối soát $ trực tiếp (0% phí sàn).',
        'Publish via 5-Gate 12-Language Viral (is_aigc / containsSyntheticMedia / share_to_feed / FTC #ad / +32m/+64m), lock coupons at <4KB /api/track/[id], auto-demote Dead-Hooks (≥30 clicks/0 sales) → Zero-Payout Direct $ Reconciliation (0% fee).',
      ),
      codeHint: '/api/track/[id] · 5-GATE',
    },
  ];
}
