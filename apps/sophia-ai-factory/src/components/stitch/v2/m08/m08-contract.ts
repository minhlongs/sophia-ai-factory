import { UNIFIED_TIERS } from '@/seed/config/tiers/unified-limits';
import {
  OPTION_A_PILOT_COPY,
  formatOptionAPriceVnd,
} from '@/seed/config/tiers/option-a-pilot-contract';
import type { Tier } from '@/seed/types';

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

function buildM08Tiers(locale: M08Locale): M08TierCard[] {
  const t = (vi: string, en: string) => pickLocale(locale, vi, en);
  const pickList = (vi: string[], en: string[]) => pickLocale(locale, vi, en);

  return [
    {
      id: 'BASIC',
      name: UNIFIED_TIERS.BASIC.name,
      tagline: t(
        'Khởi chạy quy trình kịch bản AI & chiến dịch đầu tiên với khóa BYOK của bạn.',
        'Launch your first AI script & campaign workflow with your own BYOK keys.',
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
          '100% BYOK giá gốc (OpenRouter, ElevenLabs)',
          'Điều khiển qua Telegram @Sophia_Bbot',
        ],
        [
          `${UNIFIED_TIERS.BASIC.mcuMonthly.toLocaleString('en-US')} MCU / month`,
          `${UNIFIED_TIERS.BASIC.youtubeChannels} YouTube channel & ${UNIFIED_TIERS.BASIC.campaignsPerMonth} campaigns/mo`,
          '100% wholesale BYOK (OpenRouter, ElevenLabs)',
          'Telegram @Sophia_Bbot command control',
        ],
      ),
      ctaLabel: t('Chọn gói Starter', 'Start with Starter'),
      ctaHref: '/checkout?tier=BASIC',
    },
    {
      id: 'PREMIUM',
      name: UNIFIED_TIERS.PREMIUM.name,
      tagline: t(
        'Mở khóa dựng video Cloud đa kênh, API & phân phối tự động cho đội ngũ tăng trưởng.',
        'Unlock multi-channel Cloud video rendering, APIs & distribution for growth teams.',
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
          'Hỗ trợ dựng video Cloud (D-ID, HeyGen BYOK)',
          'Webhook, API & tối đa 5 thành viên',
        ],
        [
          `${UNIFIED_TIERS.PREMIUM.mcuMonthly.toLocaleString('en-US')} MCU / month`,
          `${UNIFIED_TIERS.PREMIUM.youtubeChannels} YouTube channels & ${UNIFIED_TIERS.PREMIUM.campaignsPerMonth} campaigns/mo`,
          'Cloud video rendering enabled (D-ID, HeyGen BYOK)',
          'Webhooks, API access & up to 5 team members',
        ],
      ),
      ctaLabel: t('Chọn gói Growth', 'Choose Growth'),
      ctaHref: '/checkout?tier=PREMIUM',
    },
    {
      id: 'ENTERPRISE',
      name: UNIFIED_TIERS.ENTERPRISE.name,
      tagline: t(
        'Công suất xưởng nội dung quy mô lớn với tích hợp tùy biến và không giới hạn kênh.',
        'High-volume factory capacity with custom integrations and unlimited channels.',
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
          'Không giới hạn kênh YouTube & chiến dịch',
          'Tích hợp tùy biến & quản trị đa thành viên',
          'Hỗ trợ ưu tiên & tư vấn chiến lược định kỳ',
        ],
        [
          `${UNIFIED_TIERS.ENTERPRISE.mcuMonthly.toLocaleString('en-US')} MCU / month`,
          'Unlimited YouTube channels & campaigns',
          'Custom integrations & unlimited team seats',
          'Priority support & recurring strategy sessions',
        ],
      ),
      ctaLabel: t('Chọn gói Premium', 'Choose Premium'),
      ctaHref: '/checkout?tier=ENTERPRISE',
    },
    {
      id: 'MASTER',
      name: UNIFIED_TIERS.MASTER.name,
      tagline: t(
        'Giấy phép trọn đời kèm White-Label cho agency và hệ thống vận hành độc lập.',
        'Lifetime license with White-Label branding for agencies and independent operators.',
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
          `${UNIFIED_TIERS.MASTER.mcuMonthly.toLocaleString('en-US')} MCU / tháng`,
          'Thanh toán 1 lần trọn đời — không gia hạn',
          'Bao gồm giấy phép White-Label thương hiệu riêng',
          'Toàn quyền API, Webhook & truy cập sớm',
        ],
        [
          `${UNIFIED_TIERS.MASTER.mcuMonthly.toLocaleString('en-US')} MCU / month`,
          'One-time lifetime license — no renewals',
          'Includes White-Label custom branding license',
          'Full API, webhooks & early feature access',
        ],
      ),
      ctaLabel: t('Chọn gói Master', 'Choose Master'),
      ctaHref: '/checkout?tier=MASTER',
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
      feature: t('API & Webhook', 'API & Webhooks'),
      starter: t('Không', 'No'),
      growth: t('Có', 'Included'),
      enterprise: t('Có + Tùy biến', 'Included + Custom'),
      master: t('Toàn quyền', 'Full Access'),
    },
    {
      feature: t('White-Label thương hiệu', 'White-Label License'),
      starter: t('Không', 'No'),
      growth: t('Không', 'No'),
      enterprise: t('Không', 'No'),
      master: t('Bao gồm', 'Included'),
    },
  ];
}

function buildM08Faqs(locale: M08Locale, refundCopy: string): M08FaqItem[] {
  return pickLocale(
    locale,
    [
      {
        question: 'Phí BYOK (OpenRouter, ElevenLabs, D-ID) được thanh toán như thế nào?',
        answer:
          'Bạn tự nhập khóa API trong Setup Wizard và thanh toán trực tiếp theo giá gốc với nhà cung cấp AI. Sophia không cộng thêm biên lợi nhuận lên chi phí API của bạn.',
      },
      {
        question: 'Sophia hỗ trợ những cổng thanh toán nào?',
        answer:
          'Tất cả các gói dịch vụ được thanh toán qua NOWPayments (USDT/Crypto toàn cầu) với xác nhận IPN và kích hoạt tự động.',
      },
      {
        question: 'Chính sách hoàn tiền cho các gói dịch vụ là gì?',
        answer: refundCopy,
      },
    ],
    [
      {
        question: 'How are BYOK provider fees (OpenRouter, ElevenLabs, D-ID) billed?',
        answer:
          'You enter your own API keys in the Setup Wizard and pay AI providers directly at wholesale rates. Sophia never adds markup on top of your API usage.',
      },
      {
        question: 'Which payment methods does Sophia support?',
        answer:
          'All subscription and lifetime tiers are settled via NOWPayments (global USDT/crypto) with automated IPN activation.',
      },
      {
        question: 'What is the refund policy?',
        answer: refundCopy,
      },
    ],
  );
}

export function buildM08Content(locale: M08Locale, vnRailsEnabled = false): M08Content {
  const t = (vi: string, en: string) => pickLocale(locale, vi, en);
  const pilotCopy = OPTION_A_PILOT_COPY[locale];

  return {
    locale,
    brandTitle: 'Sophia AI Factory',
    brandSubtitle: t('BYOK Tự chủ', 'Governed BYOK'),
    eyebrowPrimary: t('BẢNG GIÁ MINH BẠCH', 'TRANSPARENT PRICING'),
    eyebrowSecondary: t('100% BYOK GIÁ GỐC', '100% WHOLESALE BYOK'),
    heroTitleLead: t('Bảng Giá & ', 'Pricing & '),
    heroTitleAccent: t('Hạn Mức Vận Hành BYOK', 'Governed BYOK Capacity'),
    heroSubtitle: t(
      'Chọn gói phù hợp với quy mô kênh của bạn. Khóa API AI do bạn tự quản lý, thanh toán minh bạch qua NOWPayments (USDT).',
      'Choose the tier that matches your channel scale. You own your AI keys, with transparent billing via NOWPayments (USDT).',
    ),
    monthlyLabel: t('Theo tháng', 'Monthly'),
    yearlyLabel: t('Theo năm', 'Annual'),
    yearlySaveBadge: t('Tiết kiệm ~17%', 'Save ~17%'),
    ctaPrimary: t('Bắt đầu với USDT', 'Start with USDT'),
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
      'Triển Khai Quy Trình Video AI Minh Bạch Với USDT',
      'Launch Your AI Video Pipeline Transparently With USDT',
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
    tiers: buildM08Tiers(locale),
    paymentRailsHeading: t('Cổng Thanh Toán Chính Thức', 'Official Payment Rail'),
    paymentRailsBody: t(
      'Kích hoạt gói tự động qua IPN/Webhook tức thì bằng NOWPayments (USDT).',
      'Automated instant tier activation via NOWPayments (USDT) IPN webhooks.',
    ),
    paymentRails: [
      {
        name: 'NOWPayments (USDT)',
        badge: t('Toàn cầu · USDT/Crypto', 'Global · USDT/Crypto'),
        detail: t(
          'Cổng thanh toán duy nhất cho các gói Starter, Growth, Premium và Master với kích hoạt IPN tự động (TRC20, Polygon, Arbitrum).',
          'Sole active global payment rail for Starter, Growth, Premium, and Master with automated IPN activation (TRC20, Polygon, Arbitrum).',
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
      '© 2026 Sophia AI Factory · Tuân thủ Nghị định 13/2023/NĐ-CP · Thanh toán qua NOWPayments (USDT)',
      '© 2026 Sophia AI Factory · Decree 13/2023/ND-CP Aligned · Billing via NOWPayments (USDT)',
    ),
  };
}
