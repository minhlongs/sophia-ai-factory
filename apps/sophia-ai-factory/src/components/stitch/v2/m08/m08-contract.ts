import { UNIFIED_TIERS } from '@/seed/config/tiers/unified-limits';
import {
  OPTION_A_PILOT_COPY,
  formatOptionAPriceVnd,
} from '@/seed/config/tiers/option-a-pilot-contract';
import { NON_VN_USDT_JURISDICTION_NOTICE } from '@/seed/config/legal-brand-firewall';
import { isNoSaasModeActive } from '@/seed/config/no-saas-mode';
import { PUBLIC_PRODUCT_TRUTH } from '@/seed/config/public-product-truth';
import type { Tier } from '@/seed/types';

const COUNTS = PUBLIC_PRODUCT_TRUTH.counts;

export type M08Locale = 'vi' | 'en';
export type M08BillingPeriod = 'monthly' | 'yearly';

export interface M08NavLink {
  id: string;
  label: string;
  href: string;
  active?: boolean;
}

export interface M08TierCard {
  id: Tier;
  name: string;
  tagline: string;
  monthlyPrice: number;
  yearlyPrice: number;
  yearlySavingsPercent: number;
  billingType: 'monthly' | 'lifetime';
  recommended?: boolean;
  mcuMonthly: number;
  youtubeChannels: number;
  campaignsPerMonth: number;
  teamMembers: number;
  features: string[];
  ctaLabel: string;
  ctaHref: string;
}

export interface M08ComparisonRow {
  feature: string;
  starter: string;
  growth: string;
  enterprise: string;
  master: string;
}

export interface M08FaqItem {
  question: string;
  answer: string;
}

export interface M08Content {
  locale: M08Locale;
  brandTitle: string;
  brandSubtitle: string;
  eyebrowPrimary: string;
  eyebrowSecondary: string;
  heroTitleLead: string;
  heroTitleAccent: string;
  heroSubtitle: string;
  monthlyLabel: string;
  yearlyLabel: string;
  yearlySaveBadge: string;
  ctaPrimary: string;
  ctaSecondary: string;
  studioLoginHref: string;
  navLinks: M08NavLink[];
  pilotEyebrow: string;
  pilotTitle: string;
  pilotPriceDisplay: string;
  pilotScopeCopy: string;
  pilotRefundCopy: string;
  pilotChannelCopy: string;
  tiersHeading: string;
  tiersSubheading: string;
  popularBadge: string;
  perMonthSuffix: string;
  perYearSuffix: string;
  oneTimeSuffix: string;
  tiers: M08TierCard[];
  paymentRailsHeading: string;
  paymentRailsBody: string;
  paymentRails: { name: string; badge: string; detail: string }[];
  matrixHeading: string;
  matrixSubheading: string;
  matrixRows: M08ComparisonRow[];
  faqHeading: string;
  faqs: M08FaqItem[];
  footerNote: string;
}

export interface M08GoldenViewProps {
  content: M08Content;
  billing: M08BillingPeriod;
  onBillingChange: (next: M08BillingPeriod) => void;
  selectedTier: string;
  onSelectTier: (tierId: string) => void;
  openFaq: number | null;
  onToggleFaq: (index: number) => void;
  onSwitchLocale: (next: M08Locale) => void;
  onToggleTheme: () => void;
  vnRailsEnabled?: boolean;
  roiCalculatorSlot?: React.ReactNode;
  beforeFooterSlot?: React.ReactNode;
}

function formatLimit(value: number, isVi: boolean): string {
  if (value >= 999) {
    return isVi ? 'Không giới hạn' : 'Unlimited';
  }
  return value.toLocaleString('en-US');
}

function pickLocale<T>(locale: M08Locale, vi: T, en: T): T {
  return locale === 'vi' ? vi : en;
}

function buildM08Tiers(locale: M08Locale, noSaasMode: boolean): M08TierCard[] {
  const t = (vi: string, en: string) => pickLocale(locale, vi, en);
  const pickList = (vi: string[], en: string[]) => pickLocale(locale, vi, en);
  const turnkeyHref = '/contact?intent=turnkey-zai-key';
  const turnkeyLabel = t('Nhận Bàn Giao Turnkey & ZAi Key', 'Request Turnkey & ZAi MCP Key');

  return [
    {
      id: 'BASIC',
      name: UNIFIED_TIERS.BASIC.name,
      tagline: t(
        'Khởi chạy 4-Tab Video Studio với 1 khóa $10 FAL_KEY ($0/tháng), ZAi Safety Shield v3 (95.5% Direct-Brand Guard) & Dual-Read GEO Hub (/review · /compare · /best · /deals — không cần Shopify).',
        'Launch the 4-Tab Video Studio with 1-Key $10 FAL_KEY ($0/mo), ZAi Safety Shield v3 (95.5% Direct-Brand Guard) & Dual-Read GEO Hub (/review · /compare · /best · /deals — Zero Shopify).',
      ),
      monthlyPrice: UNIFIED_TIERS.BASIC.price,
      yearlyPrice: UNIFIED_TIERS.BASIC.yearlyPrice,
      yearlySavingsPercent: UNIFIED_TIERS.BASIC.yearlySavingsPercent,
      billingType: UNIFIED_TIERS.BASIC.billingType,
      mcuMonthly: UNIFIED_TIERS.BASIC.mcuMonthly,
      youtubeChannels: UNIFIED_TIERS.BASIC.youtubeChannels,
      campaignsPerMonth: UNIFIED_TIERS.BASIC.campaignsPerMonth,
      teamMembers: UNIFIED_TIERS.BASIC.teamMembers,
      features: pickList(
        [
          `${UNIFIED_TIERS.BASIC.mcuMonthly.toLocaleString('en-US')} MCU / tháng`,
          `${UNIFIED_TIERS.BASIC.youtubeChannels} kênh YouTube & ${UNIFIED_TIERS.BASIC.campaignsPerMonth} chiến dịch/tháng`,
          '1 Khóa $10 FAL_KEY · ZAi Safety Shield v3 (95.5% Direct-Brand Guard, 2-hop ITP) & Dual-Read GEO Hub (/review · /compare · /best · /deals)',
          'HyperFrames 60fps (Apache-2.0), Broadcast Mastering (-14 LUFS / -1.0 dBTP, C2PA), Edge Coupon-Lock <4KB (/api/track/[id]) & @Sophia_Bbot',
        ],
        [
          `${UNIFIED_TIERS.BASIC.mcuMonthly.toLocaleString('en-US')} MCU / month`,
          `${UNIFIED_TIERS.BASIC.youtubeChannels} YouTube channel & ${UNIFIED_TIERS.BASIC.campaignsPerMonth} campaigns/mo`,
          '1-Key $10 FAL_KEY · ZAi Safety Shield v3 (95.5% Direct-Brand Guard, 2-hop ITP) & Dual-Read GEO Hub (/review · /compare · /best · /deals)',
          'HyperFrames 60fps (Apache-2.0), Broadcast Mastering (-14 LUFS / -1.0 dBTP, C2PA), <4KB Edge Coupon-Lock (/api/track/[id]) & @Sophia_Bbot',
        ],
      ),
      ctaLabel: noSaasMode
        ? t('Tự Cài Apache-2.0 ($0)', 'Self-Host Apache-2.0 ($0)')
        : t('Chọn gói Starter', 'Start with Starter'),
      ctaHref: noSaasMode ? '/guide' : '/checkout?tier=BASIC',
    },
    {
      id: 'PREMIUM',
      name: UNIFIED_TIERS.PREMIUM.name,
      tagline: t(
        'Mở khóa ZAi Safety Shield v3 (95.5%), Dual-Read GEO Hub (/review · /compare · /best · /deals — không cần Shopify), Motion Pro (~$0.65, Veo 3.1 / Kling v2), De-AI Talking-Head FX (48kHz foley, 60fps shutter-blur), SceneTakeLock Budget Guard & 5-Gate Viral.',
        'Unlock ZAi Safety Shield v3 (95.5% Direct-Brand Guard), Dual-Read GEO Hub (/review · /compare · /best · /deals — Zero Shopify), Motion Pro (~$0.65, Veo 3.1 / Kling v2), De-AI Talking-Head FX (48kHz procedural foley, 60fps shutter-blur), SceneTakeLock Budget Guard & 5-Gate Viral.',
      ),
      monthlyPrice: UNIFIED_TIERS.PREMIUM.price,
      yearlyPrice: UNIFIED_TIERS.PREMIUM.yearlyPrice,
      yearlySavingsPercent: UNIFIED_TIERS.PREMIUM.yearlySavingsPercent,
      billingType: UNIFIED_TIERS.PREMIUM.billingType,
      recommended: true,
      mcuMonthly: UNIFIED_TIERS.PREMIUM.mcuMonthly,
      youtubeChannels: UNIFIED_TIERS.PREMIUM.youtubeChannels,
      campaignsPerMonth: UNIFIED_TIERS.PREMIUM.campaignsPerMonth,
      teamMembers: UNIFIED_TIERS.PREMIUM.teamMembers,
      features: pickList(
        [
          `${UNIFIED_TIERS.PREMIUM.mcuMonthly.toLocaleString('en-US')} MCU / tháng`,
          `${UNIFIED_TIERS.PREMIUM.youtubeChannels} kênh YouTube & ${UNIFIED_TIERS.PREMIUM.campaignsPerMonth} chiến dịch/tháng`,
          'ZAi Safety Shield v3 (95.5% Direct-Brand Guard) & Dual-Read GEO Hub (/review · /compare · /best · /deals + /md, GEO 40-word citability)',
          'HyperFrames 60fps, Broadcast Mastering (-14 LUFS / -1.0 dBTP), SceneTakeLock BYOK Guard, Motion Pro (Veo 3.1 / Kling v2), 5-Gate 12 Ngôn Ngữ & 5 thành viên',
        ],
        [
          `${UNIFIED_TIERS.PREMIUM.mcuMonthly.toLocaleString('en-US')} MCU / month`,
          `${UNIFIED_TIERS.PREMIUM.youtubeChannels} YouTube channels & ${UNIFIED_TIERS.PREMIUM.campaignsPerMonth} campaigns/mo`,
          'ZAi Safety Shield v3 (95.5% Direct-Brand Guard) & Dual-Read GEO Hub (/review · /compare · /best · /deals + /md, GEO 40-word citability)',
          'HyperFrames 60fps, Broadcast Mastering (-14 LUFS / -1.0 dBTP), SceneTakeLock BYOK Guard, Motion Pro (Veo 3.1 / Kling v2), 5-Gate 12 Languages & 5 seats',
        ],
      ),
      ctaLabel: noSaasMode ? turnkeyLabel : t('Chọn gói Growth', 'Choose Growth'),
      ctaHref: noSaasMode ? turnkeyHref : '/checkout?tier=PREMIUM',
    },
    {
      id: 'ENTERPRISE',
      name: UNIFIED_TIERS.ENTERPRISE.name,
      tagline: t(
        'Xưởng Affiliate Video 12 ngôn ngữ quy mô lớn với ZAi Safety Shield v3 (95.5% Direct-Brand Guard), Dual-Read GEO Hub (/review · /compare · /best · /deals — không cần Shopify), YouTube Retention Correlator (1-Long -> 3-5 Shorts EDL) & không giới hạn kênh.',
        'High-volume 12-language Affiliate Video factory with ZAi Safety Shield v3 (95.5% Direct-Brand Guard), Dual-Read GEO Hub (/review · /compare · /best · /deals — Zero Shopify), YouTube Retention Correlator (1-Long -> 3-5 Shorts EDL) & unlimited channels.',
      ),
      monthlyPrice: UNIFIED_TIERS.ENTERPRISE.price,
      yearlyPrice: UNIFIED_TIERS.ENTERPRISE.yearlyPrice,
      yearlySavingsPercent: UNIFIED_TIERS.ENTERPRISE.yearlySavingsPercent,
      billingType: UNIFIED_TIERS.ENTERPRISE.billingType,
      mcuMonthly: UNIFIED_TIERS.ENTERPRISE.mcuMonthly,
      youtubeChannels: UNIFIED_TIERS.ENTERPRISE.youtubeChannels,
      campaignsPerMonth: UNIFIED_TIERS.ENTERPRISE.campaignsPerMonth,
      teamMembers: UNIFIED_TIERS.ENTERPRISE.teamMembers,
      features: pickList(
        [
          `${UNIFIED_TIERS.ENTERPRISE.mcuMonthly.toLocaleString('en-US')} MCU / tháng`,
          'Không giới hạn kênh YouTube & chiến dịch 4-Tab Studio + ZAi Safety Shield v3 (95.5%)',
          'Dual-Read GEO Hub (/review · /compare · /best · /deals + /md), HyperFrames 60fps, YouTube Retention Correlator (1-Long -> 3-5 Shorts EDL) & Direct-Brand S2S $ Ledger',
          'Tích hợp tùy biến, không giới hạn thành viên & hỗ trợ ưu tiên',
        ],
        [
          `${UNIFIED_TIERS.ENTERPRISE.mcuMonthly.toLocaleString('en-US')} MCU / month`,
          'Unlimited YouTube channels & 4-Tab Studio + ZAi Safety Shield v3 (95.5%) campaigns',
          'Dual-Read GEO Hub (/review · /compare · /best · /deals + /md), HyperFrames 60fps, YouTube Retention Correlator (1-Long -> 3-5 Shorts EDL) & Direct-Brand S2S $ Ledger',
          'Custom integrations, unlimited seats & priority support',
        ],
      ),
      ctaLabel: noSaasMode ? turnkeyLabel : t('Chọn gói Premium', 'Choose Premium'),
      ctaHref: noSaasMode ? turnkeyHref : '/checkout?tier=ENTERPRISE',
    },
    {
      id: 'MASTER',
      name: UNIFIED_TIERS.MASTER.name,
      tagline: t(
        `VIP MASTER (Bàn giao White-Label Trọn Đời — hoàn tiền 100% trong 14 ngày · 1-Key $10 FAL_KEY BYOK · 0% phí trung gian): ZAi Marketing Kit Harness (${COUNTS.zaiCliTopCommands} CLI + ${COUNTS.zaiMktSubcommands} zai mkt & ${COUNTS.dualTotalMcpTools} Dual MCP), Black-Box ZAI_MCP_KEY (RemoteZAiMcpAdapter 4500ms fallback), Claude Code Director Mode ($0 token LLM thêm), 24/7 zai sentinel, SQLite WAL 127.0.0.1:4310, Pure-Data Zero-COGS BYOS R2 & Sovereign White-Label.`,
        `VIP MASTER (One-Time Lifetime White-Label Handover — 14-day full refund · 1-Key $10 FAL_KEY BYOK · 0% intermediary fees): ZAi Marketing Kit Harness (${COUNTS.zaiCliTopCommands} CLI + ${COUNTS.zaiMktSubcommands} zai mkt & ${COUNTS.dualTotalMcpTools} Dual MCP), Black-Box ZAI_MCP_KEY (RemoteZAiMcpAdapter 4500ms fallback), Claude Code Director Mode ($0 extra LLM cost), 24/7 zai sentinel, 127.0.0.1:4310 Local SQLite WAL, Pure-Data Zero-COGS BYOS R2 & Sovereign White-Label.`,
      ),
      monthlyPrice: UNIFIED_TIERS.MASTER.price,
      yearlyPrice: UNIFIED_TIERS.MASTER.yearlyPrice,
      yearlySavingsPercent: UNIFIED_TIERS.MASTER.yearlySavingsPercent,
      billingType: UNIFIED_TIERS.MASTER.billingType,
      mcuMonthly: UNIFIED_TIERS.MASTER.mcuMonthly,
      youtubeChannels: UNIFIED_TIERS.MASTER.youtubeChannels,
      campaignsPerMonth: UNIFIED_TIERS.MASTER.campaignsPerMonth,
      teamMembers: UNIFIED_TIERS.MASTER.teamMembers,
      features: pickList(
        [
          `${UNIFIED_TIERS.MASTER.mcuMonthly.toLocaleString('en-US')} MCU / tháng · Bàn giao White-Label trọn đời (hoàn tiền 100% trong 14 ngày — không gia hạn)`,
          `ZAi Marketing Kit Harness: ${COUNTS.zaiCliTopCommands} lệnh CLI (+ ${COUNTS.zaiMktSubcommands} zai mkt) + ${COUNTS.dualTotalMcpTools} công cụ Dual Local/Cloud MCP (${COUNTS.zaiLocalMcpTools} zai-local stdio [${COUNTS.zaiCoreProfileMcpTools}-Core] + ${COUNTS.sophiaCloudMcpTools} Sophia /api/mcp) & Black-Box ZAI_MCP_KEY (RemoteZAiMcpAdapter, 4500ms local fallback)`,
          'Claude Code Director Mode: authoredCreativeOverrides đa lượt Grade-A 90+/100 ở $0 token LLM thêm, cổng duyệt Exit-7 & thực thi an toàn ${secret:NAME}',
          '24/7 zai sentinel SHA-256 chống lệch ToS & Binomial Lead-Shaving + Broadcast Mastering (-14 LUFS / -1.0 dBTP, C2PA) + SceneTakeLock BYOK Guard + Trạm SQLite WAL 127.0.0.1:4310 + Pure-Data Zero-COGS BYOS R2 & Sovereign White-Label',
        ],
        [
          `${UNIFIED_TIERS.MASTER.mcuMonthly.toLocaleString('en-US')} MCU / month · One-Time Lifetime White-Label Handover (14-day full refund, no renewals)`,
          `ZAi Marketing Kit Harness: ${COUNTS.zaiCliTopCommands} CLI Commands (+ ${COUNTS.zaiMktSubcommands} zai mkt) + ${COUNTS.dualTotalMcpTools} Dual Local/Cloud MCP Tools (${COUNTS.zaiLocalMcpTools} zai-local stdio [${COUNTS.zaiCoreProfileMcpTools}-Core] + ${COUNTS.sophiaCloudMcpTools} Sophia /api/mcp) & Black-Box ZAI_MCP_KEY (RemoteZAiMcpAdapter, 4500ms local fallback)`,
          'Claude Code Director Mode: authoredCreativeOverrides multi-turn Grade-A 90+/100 script & visual passthrough at $0 extra LLM token cost, Exit-7 human terminal approval gate & ${secret:NAME} vault-safe execution',
          '24/7 zai sentinel SHA-256 Terms-Drift & Binomial Lead-Shaving Guard + Broadcast Mastering (-14 LUFS / -1.0 dBTP, C2PA) + SceneTakeLock BYOK Guard + 127.0.0.1:4310 Local SQLite WAL Workstation + Pure-Data Zero-COGS BYOS R2 & Sovereign White-Label',
        ],
      ),
      ctaLabel: noSaasMode ? turnkeyLabel : t('Chọn gói Master', 'Choose Master'),
      ctaHref: noSaasMode ? turnkeyHref : '/checkout?tier=MASTER',
    },
  ];
}

function buildM08MatrixRows(locale: M08Locale): M08ComparisonRow[] {
  const isVi = locale === 'vi';
  const t = (vi: string, en: string) => pickLocale(locale, vi, en);

  return [
    {
      feature: t('Hạn mức MCU / tháng', 'Monthly MCU Allowance'),
      starter: UNIFIED_TIERS.BASIC.mcuMonthly.toLocaleString('en-US'),
      growth: UNIFIED_TIERS.PREMIUM.mcuMonthly.toLocaleString('en-US'),
      enterprise: UNIFIED_TIERS.ENTERPRISE.mcuMonthly.toLocaleString('en-US'),
      master: UNIFIED_TIERS.MASTER.mcuMonthly.toLocaleString('en-US'),
    },
    {
      feature: t('Kênh YouTube kết nối', 'YouTube Channels'),
      starter: formatLimit(UNIFIED_TIERS.BASIC.youtubeChannels, isVi),
      growth: formatLimit(UNIFIED_TIERS.PREMIUM.youtubeChannels, isVi),
      enterprise: formatLimit(UNIFIED_TIERS.ENTERPRISE.youtubeChannels, isVi),
      master: formatLimit(UNIFIED_TIERS.MASTER.youtubeChannels, isVi),
    },
    {
      feature: t('Chiến dịch / tháng', 'Campaigns / Month'),
      starter: formatLimit(UNIFIED_TIERS.BASIC.campaignsPerMonth, isVi),
      growth: formatLimit(UNIFIED_TIERS.PREMIUM.campaignsPerMonth, isVi),
      enterprise: formatLimit(UNIFIED_TIERS.ENTERPRISE.campaignsPerMonth, isVi),
      master: formatLimit(UNIFIED_TIERS.MASTER.campaignsPerMonth, isVi),
    },
    {
      feature: t('Thành viên nhóm', 'Team Members'),
      starter: formatLimit(UNIFIED_TIERS.BASIC.teamMembers, isVi),
      growth: formatLimit(UNIFIED_TIERS.PREMIUM.teamMembers, isVi),
      enterprise: formatLimit(UNIFIED_TIERS.ENTERPRISE.teamMembers, isVi),
      master: formatLimit(UNIFIED_TIERS.MASTER.teamMembers, isVi),
    },
    {
      feature: t('ZAi Safety Shield v3 (95.5%) & Dual-Read GEO Hub', 'ZAi Safety Shield v3 (95.5%) & Dual-Read GEO Hub'),
      starter: t('Bao gồm (6 Direct-Brand)', 'Included (6 Direct-Brand)'),
      growth: t('Bao gồm + 5-Gate Viral', 'Included + 5-Gate Viral'),
      enterprise: t('Đầy đủ + Fleet 12 ngôn ngữ', 'Full + 12-Locale Fleet'),
      master: t('Đầy đủ + 24/7 zai sentinel', 'Full + 24/7 zai sentinel'),
    },
    {
      feature: t('API & Webhook', 'API & Webhooks'),
      starter: t('Không', 'No'),
      growth: t('Có', 'Included'),
      enterprise: t('Có + Tùy biến', 'Included + Custom'),
      master: t('Toàn quyền', 'Full Access'),
    },
    {
      feature: t(
        `ZAi Marketing Kit (${COUNTS.zaiCliTopCommands} CLI + ${COUNTS.dualTotalMcpTools} Dual MCP) & Director Mode`,
        `ZAi Marketing Kit (${COUNTS.zaiCliTopCommands} CLI + ${COUNTS.dualTotalMcpTools} Dual MCP) & Director Mode`,
      ),
      starter: t('Không', 'No'),
      growth: t('Không', 'No'),
      enterprise: t('Không', 'No'),
      master: t(
        `${COUNTS.zaiCliTopCommands} CLI + ${COUNTS.dualTotalMcpTools} Dual MCP · ZAI_MCP_KEY · Exit-7`,
        `${COUNTS.zaiCliTopCommands} CLI + ${COUNTS.dualTotalMcpTools} Dual MCP · ZAI_MCP_KEY · Exit-7`,
      ),
    },
    {
      feature: t('Trạm SQLite WAL 127.0.0.1:4310 & White-Label BYOS R2', '127.0.0.1:4310 SQLite WAL & Sovereign White-Label BYOS R2'),
      starter: t('Không', 'No'),
      growth: t('Không', 'No'),
      enterprise: t('Không', 'No'),
      master: t('Bao gồm trọn đời (White-Label VIP)', 'Included Lifetime (VIP White-Label)'),
    },
  ];
}

function buildM08Faqs(locale: M08Locale, refundCopy: string): M08FaqItem[] {
  return pickLocale(
    locale,
    [
      {
        question: '1 Khóa $10 FAL_KEY, ZAi Safety Shield v3 (95.5%) và Dual-Read GEO Hub tính phí thế nào?',
        answer:
          'Bạn chỉ cần dán duy nhất 1 khóa FAL_KEY nạp $10 ($0/tháng thuê bao AI, không hết hạn) để chạy 4-Tab Video Studio theo Auto-Tier ($0.00 Flow GPU Probe → ~$0.28 4-Beat + HyperFrames 60fps → ~$0.65 Motion Pro Veo 3.1 / Kling v2) và 3-in-1 Matrix (-38% đến -55% BYOK). ZAi Safety Shield v3 (95.5% bảo vệ trên 6 hạ tầng Direct-Brand SaaS, 2-hop OAuth/ITP Guard, không cần Shopify) cùng Dual-Read GEO Hub (/review, /compare, /best, /deals + /md) có $0.00 phụ thu từ Sophia.',
      },
      {
        question: 'Gói VIP MASTER (Bàn giao White-Label Trọn Đời) có thêm giá trị trạm vận hành nào?',
        answer:
          `Gói VIP MASTER (Bàn giao White-Label Trọn Đời — hoàn tiền 100% trong 14 ngày qua Apache-2.0 BYOC + ZAi MCP Key, vận hành 1-Key $10 FAL_KEY BYOK & 0% phí trung gian) mở khóa toàn bộ ZAi Marketing Kit Harness (${COUNTS.zaiCliTopCommands} lệnh CLI + ${COUNTS.zaiMktSubcommands} zai mkt & ${COUNTS.dualTotalMcpTools} công cụ Dual Local/Cloud MCP: ${COUNTS.zaiLocalMcpTools} zai-local stdio [${COUNTS.zaiCoreProfileMcpTools}-Core] + ${COUNTS.sophiaCloudMcpTools} Sophia /api/mcp, Black-Box ZAI_MCP_KEY qua RemoteZAiMcpAdapter 4500ms fallback), Claude Code Director Mode (authoredCreativeOverrides Grade-A 90+/100 ở $0 token LLM thêm, cổng duyệt Exit-7 & \${secret:NAME}), 24/7 zai sentinel SHA-256 chống lệch ToS & Binomial Lead-Shaving, Broadcast Mastering (-14 LUFS / -1.0 dBTP, C2PA), SceneTakeLock BYOK Guard, trạm Local SQLite WAL 127.0.0.1:4310, Pure-Data Zero-COGS BYOS R2 và Sovereign White-Label.`,
      },
      {
        question: 'Sophia hỗ trợ những cổng thanh toán và chính sách hoàn tiền nào?',
        answer: `Tất cả các gói bản quyền phần mềm B2B được thanh toán bằng Pure Fiat USD qua MoR (Card/ACH cho gói định kỳ) hoặc Hóa đơn Xuất khẩu Phần mềm B2B USD (Payoneer ACH/Card/SWIFT USD), song song bản Apache-2.0 BYOC ($0). ${refundCopy} ${NON_VN_USDT_JURISDICTION_NOTICE.vi}`,
      },
    ],
    [
      {
        question: 'How do 1-Key $10 FAL_KEY, ZAi Safety Shield v3 (95.5%), and Dual-Read GEO Hub billing work?',
        answer:
          'Paste a single $10 pay-as-you-go FAL_KEY ($0/mo AI subscriptions, never expires) to power the 4-Tab Video Studio across the Auto-Tier Capital Ladder ($0.00 Flow GPU Probe → ~$0.28 4-Beat + HyperFrames 60fps → ~$0.65 Motion Pro Veo 3.1 / Kling v2) plus 4K 1-Long + 3-Short (~$2.17 + 7-day $0.00 stem cache). ZAi Safety Shield v3 (95.5% Protection across 347 verified deals & 6 Direct-Brand SaaS stacks, 2-hop OAuth/ITP Guard, Zero Shopify) and the Dual-Read GEO Hub (/review, /compare, /best, /deals + /md) carry $0.00 Sophia markup.',
      },
      {
        question: 'What full workstation stack is included in the VIP MASTER (Lifetime White-Label Handover) tier?',
        answer:
          `VIP MASTER (One-Time Lifetime White-Label Handover — 14-day full USD refund via B2B Commercial Software Export Invoice, paired with 1-Key $10 FAL_KEY BYOK & 0% intermediary fees) unlocks the 5-Layer ZAiKit Sovereign OS (${COUNTS.zaikitManifestEntries} .claude rules/hooks/agents/skills, 10Hz War-Room, /zai-play ICP Gate), ZAi Marketing Kit Harness (${COUNTS.zaiCliTopCommands} CLI Commands + ${COUNTS.zaiMktSubcommands} zai mkt & ${COUNTS.dualTotalMcpTools} Dual Local/Cloud MCP Tools: ${COUNTS.zaiLocalMcpTools} zai-local stdio [${COUNTS.zaiCoreProfileMcpTools}-Core] + ${COUNTS.sophiaCloudMcpTools} Sophia /api/mcp, Black-Box ZAI_MCP_KEY via RemoteZAiMcpAdapter 4500ms fallback), Claude Code Director Mode (authoredCreativeOverrides multi-turn Grade-A 90+/100 script & visual passthrough at $0 extra LLM token cost, Exit-7 human terminal approval gate & \${secret:NAME} vault-safe execution), 24/7 zai sentinel SHA-256 Terms-Drift & Binomial Lead-Shaving Guard, Broadcast Mastering (-14 LUFS / -1.0 dBTP, C2PA), SceneTakeLock BYOK Guard, 127.0.0.1:4310 Local SQLite WAL Workstation, Pure-Data Zero-COGS BYOS R2, and Sovereign White-Label.`,
      },
      {
        question: 'Which payment methods and refund policy does Sophia support?',
        answer: `All commercial B2B software licenses settle in Pure Fiat USD via Merchant of Record (Card/ACH for recurring plans) or B2B Software Export USD Invoices (Payoneer ACH/Card/SWIFT USD), alongside free Apache-2.0 BYOC ($0 platform fee). ${refundCopy} ${NON_VN_USDT_JURISDICTION_NOTICE.en}`,
      },
    ],
  );
}

export interface BuildM08Options {
  noSaasMode?: boolean;
}

export function buildM08Content(
  locale: M08Locale,
  vnRailsEnabled = false,
  options?: BuildM08Options,
): M08Content {
  const t = (vi: string, en: string) => pickLocale(locale, vi, en);
  const pilotCopy = OPTION_A_PILOT_COPY[locale];
  const noSaasMode = options?.noSaasMode ?? isNoSaasModeActive();

  return {
    locale,
    brandTitle: 'Sophia AI Factory',
    brandSubtitle: t('BYOK Tự chủ', 'Governed BYOK'),
    eyebrowPrimary: t('BẢNG GIÁ MINH BẠCH · VIP MASTER WHITE-LABEL', 'TRANSPARENT PRICING · VIP MASTER WHITE-LABEL'),
    eyebrowSecondary: t(
      `ZAI SAFETY SHIELD V3 (95.5%) · ${COUNTS.zaiCliTopCommands} CLI + ${COUNTS.dualTotalMcpTools} DUAL MCP`,
      `ZAI SAFETY SHIELD V3 (95.5%) · ${COUNTS.zaiCliTopCommands} CLI + ${COUNTS.dualTotalMcpTools} DUAL MCP`,
    ),
    heroTitleLead: t('Bảng Giá & ', 'Pricing & '),
    heroTitleAccent: t('Hạn Mức Vận Hành 1-Key BYOK', 'Governed 1-Key BYOK Capacity'),
    heroSubtitle: t(
      `1 khóa $10 FAL_KEY ($0/tháng thuê bao AI, 0% phí trung gian) vận hành ZAi Safety Shield v3 (95.5% Direct-Brand Guard), Dual-Read GEO Hub (/review · /compare · /best · /deals — không cần Shopify), HyperFrames 60fps, Broadcast Mastering (-14 LUFS / -1.0 dBTP, C2PA), 5-Gate Viral & VIP MASTER Bàn giao White-Label Trọn Đời (ZAi Marketing Kit ${COUNTS.zaiCliTopCommands} CLI + ${COUNTS.dualTotalMcpTools} Dual MCP, Black-Box ZAI_MCP_KEY, Claude Code Director Mode & 24/7 zai sentinel) — triển khai qua Apache-2.0 BYOC + Turnkey SOPs & ZAi MCP Key.`,
      `One $10 FAL_KEY ($0/mo AI subscriptions, 0% intermediary fees) powers ZAi Safety Shield v3 (95.5% Direct-Brand Guard), Dual-Read GEO Hub (/review · /compare · /best · /deals — Zero Shopify), HyperFrames 60fps, Broadcast Mastering (-14 LUFS / -1.0 dBTP, C2PA), 5-Gate Viral & VIP MASTER Lifetime White-Label Handover (ZAi Marketing Kit ${COUNTS.zaiCliTopCommands} CLI + ${COUNTS.dualTotalMcpTools} Dual MCP, Black-Box ZAI_MCP_KEY, Claude Code Director Mode & 24/7 zai sentinel) — delivered via Apache-2.0 BYOC + Turnkey SOPs & ZAi MCP Key.`,
    ),
    monthlyLabel: t('Theo tháng', 'Monthly'),
    yearlyLabel: t('Theo năm', 'Annual'),
    yearlySaveBadge: t('Tiết kiệm ~17%', 'Save ~17%'),
    ctaPrimary: noSaasMode
      ? t('Tự Cài Apache-2.0 ($0)', 'Self-Host Apache-2.0 ($0)')
      : t('Bắt đầu với Pure USD', 'Start in Pure USD'),
    ctaSecondary: t('Đăng nhập Studio', 'Studio Login'),
    studioLoginHref: '/login',
    navLinks: [
      { id: 'overview', label: t('Tổng quan', 'Overview'), href: '/' },
      { id: 'features', label: t('Tính năng', 'Features'), href: '/features' },
      { id: 'benchmarks', label: t('Hiệu suất', 'Benchmarks'), href: '/benchmarks' },
      { id: 'pricing', label: t('Bảng giá', 'Pricing'), href: '/pricing', active: true },
      { id: 'guide', label: t('Tài liệu', 'Docs'), href: '/guide' },
    ],
    pilotEyebrow: t('GÓI KHỞI ĐIỂM · BYOK', 'STARTER ACCESS · BYOK'),
    pilotTitle: t(
      'Triển Khai Quy Trình Video AI Minh Bạch Với BYOC',
      'Launch Your AI Video Pipeline Transparently With BYOC',
    ),
    pilotPriceDisplay: vnRailsEnabled ? `${formatOptionAPriceVnd(locale)} ($79)` : '$199 / mo',
    pilotScopeCopy: pilotCopy.scope,
    pilotRefundCopy: pilotCopy.refund,
    pilotChannelCopy: pilotCopy.channel,
    tiersHeading: t('4 Gói Vận Hành Xưởng Nội Dung', '4 Factory Operating Tiers'),
    tiersSubheading: t(
      'Mọi gói đều dùng khóa BYOK riêng và tuân thủ hạn mức MCU minh bạch.',
      'Every tier uses your own BYOK keys with transparent monthly MCU quotas.',
    ),
    popularBadge: t('Phổ biến nhất', 'Most Popular'),
    perMonthSuffix: t('/tháng', '/mo'),
    perYearSuffix: t('/năm', '/yr'),
    oneTimeSuffix: t('trọn đời', 'lifetime'),
    tiers: buildM08Tiers(locale, noSaasMode),
    paymentRailsHeading: t('Kênh Thanh Toán Chính Thức (Pure Fiat USD)', 'Official Payment Rails (Pure Fiat USD)'),
    paymentRailsBody: t(
      `Apache-2.0 BYOC ($0) + Bản quyền phần mềm B2B Pure Fiat USD — MoR Card/ACH cho gói định kỳ & Hóa đơn Xuất khẩu Phần mềm B2B USD (Payoneer ACH/Card/SWIFT USD) kèm bảo đảm hoàn tiền 14 ngày (MASTER) / 30 ngày (Gói định kỳ). ${NON_VN_USDT_JURISDICTION_NOTICE.vi}`,
      `Apache-2.0 BYOC ($0) + Commercial USD Software Licenses — MoR Card/ACH & B2B USD Export Invoice (Payoneer ACH/Card/SWIFT USD) with 14-Day MASTER / 30-Day Subscription USD Refund Guarantee. ${NON_VN_USDT_JURISDICTION_NOTICE.en}`,
    ),
    paymentRails: [
      {
        name: 'Apache-2.0 BYOC ($0) + Commercial Pure-USD Software Licenses',
        badge: t('Pure Fiat USD · MoR & B2B Invoice', 'Pure Fiat USD · MoR & B2B Invoice'),
        detail: t(
          'Thanh toán USD thuần cho gói Starter, Growth, Premium (MoR Card/ACH) và VIP MASTER (Hóa đơn Xuất khẩu Phần mềm B2B USD qua Payoneer ACH 1% / Card / SWIFT USD; hoàn tiền 14 ngày MASTER / 30 ngày gói định kỳ).',
          'Pure Fiat USD settlement for Starter, Growth, Premium (MoR Card/ACH) and VIP MASTER (B2B Commercial Software Export USD Invoice via Payoneer ACH 1% / Card / SWIFT USD; 14-Day MASTER / 30-Day Subscription Refund Guarantee).',
        ),
      },
      ...(vnRailsEnabled
        ? [
            {
              name: t('Chuyển khoản Pilot (Option A)', 'Offline Bank Transfer (Pilot)'),
              badge: formatOptionAPriceVnd(locale),
              detail: pilotCopy.channel,
            },
          ]
        : []),
    ],
    matrixHeading: t('So Sánh Chi Tiết Hạn Mức', 'Detailed Capacity Matrix'),
    matrixSubheading: t(
      'Đối chiếu trực tiếp từ cấu hình hạn mức hệ thống (UNIFIED_TIERS).',
      'Sourced directly from canonical platform tier limits (UNIFIED_TIERS).',
    ),
    matrixRows: buildM08MatrixRows(locale),
    faqHeading: t('Câu Hỏi Thường Gặp Về Thanh Toán', 'Billing & BYOK FAQ'),
    faqs: buildM08Faqs(
      locale,
      vnRailsEnabled
        ? pilotCopy.refund
        : t(
            'Các gói BASIC, PREMIUM và ENTERPRISE áp dụng cửa sổ yêu cầu hoàn tiền 30 ngày; gói MASTER áp dụng 14 ngày. Chi phí API BYOK trả trực tiếp cho nhà cung cấp AI không thuộc phạm vi hoàn tiền của Sophia.',
            'BASIC, PREMIUM, and ENTERPRISE tiers retain a 30-day refund request window; MASTER retains a 14-day window. Direct third-party BYOK AI provider charges are excluded.',
          ),
    ),
    footerNote: t(
      '© 2026 Sophia AI Factory · Tuân thủ Nghị định 13/2023/NĐ-CP · Thanh toán qua Apache-2.0 BYOC + Turnkey SOPs & ZAi MCP Key',
      '© 2026 Sophia AI Factory · Decree 13/2023/ND-CP Aligned · Billing via Apache-2.0 BYOC + Turnkey SOPs & ZAi MCP Key',
    ),
  };
}
