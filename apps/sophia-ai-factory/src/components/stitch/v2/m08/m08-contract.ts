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
  roiCalculatorSlot?: React.ReactNode;
  beforeFooterSlot?: React.ReactNode;
}

function formatLimit(value: number, isVi: boolean): string {
  if (value >= 999) {
    return isVi ? 'Không giới hạn' : 'Unlimited';
  }
  return value.toLocaleString('en-US');
}

export function buildM08Content(locale: M08Locale): M08Content {
  const isVi = locale === 'vi';
  const pilotCopy = OPTION_A_PILOT_COPY[locale];

  const tiers: M08TierCard[] = [
    {
      id: 'BASIC',
      name: UNIFIED_TIERS.BASIC.name,
      tagline: isVi
        ? 'Khởi chạy quy trình kịch bản AI & chiến dịch đầu tiên với khóa BYOK của bạn.'
        : 'Launch your first AI script & campaign workflow with your own BYOK keys.',
      monthlyPrice: UNIFIED_TIERS.BASIC.price,
      yearlyPrice: UNIFIED_TIERS.BASIC.yearlyPrice,
      yearlySavingsPercent: UNIFIED_TIERS.BASIC.yearlySavingsPercent,
      billingType: UNIFIED_TIERS.BASIC.billingType,
      mcuMonthly: UNIFIED_TIERS.BASIC.mcuMonthly,
      youtubeChannels: UNIFIED_TIERS.BASIC.youtubeChannels,
      campaignsPerMonth: UNIFIED_TIERS.BASIC.campaignsPerMonth,
      teamMembers: UNIFIED_TIERS.BASIC.teamMembers,
      features: isVi
        ? [
            `${UNIFIED_TIERS.BASIC.mcuMonthly.toLocaleString('en-US')} MCU / tháng`,
            `${UNIFIED_TIERS.BASIC.youtubeChannels} kênh YouTube & ${UNIFIED_TIERS.BASIC.campaignsPerMonth} chiến dịch/tháng`,
            '100% BYOK giá gốc (OpenRouter, ElevenLabs)',
            'Điều khiển qua Telegram @Sophia_Bbot',
          ]
        : [
            `${UNIFIED_TIERS.BASIC.mcuMonthly.toLocaleString('en-US')} MCU / month`,
            `${UNIFIED_TIERS.BASIC.youtubeChannels} YouTube channel & ${UNIFIED_TIERS.BASIC.campaignsPerMonth} campaigns/mo`,
            '100% wholesale BYOK (OpenRouter, ElevenLabs)',
            'Telegram @Sophia_Bbot command control',
          ],
      ctaLabel: isVi ? 'Chọn gói Starter' : 'Start with Starter',
      ctaHref: '/register?tier=BASIC',
    },
    {
      id: 'PREMIUM',
      name: UNIFIED_TIERS.PREMIUM.name,
      tagline: isVi
        ? 'Mở khóa dựng video Cloud đa kênh, API & phân phối tự động cho đội ngũ tăng trưởng.'
        : 'Unlock multi-channel Cloud video rendering, APIs & distribution for growth teams.',
      monthlyPrice: UNIFIED_TIERS.PREMIUM.price,
      yearlyPrice: UNIFIED_TIERS.PREMIUM.yearlyPrice,
      yearlySavingsPercent: UNIFIED_TIERS.PREMIUM.yearlySavingsPercent,
      billingType: UNIFIED_TIERS.PREMIUM.billingType,
      recommended: true,
      mcuMonthly: UNIFIED_TIERS.PREMIUM.mcuMonthly,
      youtubeChannels: UNIFIED_TIERS.PREMIUM.youtubeChannels,
      campaignsPerMonth: UNIFIED_TIERS.PREMIUM.campaignsPerMonth,
      teamMembers: UNIFIED_TIERS.PREMIUM.teamMembers,
      features: isVi
        ? [
            `${UNIFIED_TIERS.PREMIUM.mcuMonthly.toLocaleString('en-US')} MCU / tháng`,
            `${UNIFIED_TIERS.PREMIUM.youtubeChannels} kênh YouTube & ${UNIFIED_TIERS.PREMIUM.campaignsPerMonth} chiến dịch/tháng`,
            'Hỗ trợ dựng video Cloud (D-ID, HeyGen BYOK)',
            'Webhook, API & tối đa 5 thành viên',
          ]
        : [
            `${UNIFIED_TIERS.PREMIUM.mcuMonthly.toLocaleString('en-US')} MCU / month`,
            `${UNIFIED_TIERS.PREMIUM.youtubeChannels} YouTube channels & ${UNIFIED_TIERS.PREMIUM.campaignsPerMonth} campaigns/mo`,
            'Cloud video rendering enabled (D-ID, HeyGen BYOK)',
            'Webhooks, API access & up to 5 team members',
          ],
      ctaLabel: isVi ? 'Chọn gói Growth' : 'Choose Growth',
      ctaHref: '/register?tier=PREMIUM',
    },
    {
      id: 'ENTERPRISE',
      name: UNIFIED_TIERS.ENTERPRISE.name,
      tagline: isVi
        ? 'Công suất xưởng nội dung quy mô lớn với tích hợp tùy biến và không giới hạn kênh.'
        : 'High-volume factory capacity with custom integrations and unlimited channels.',
      monthlyPrice: UNIFIED_TIERS.ENTERPRISE.price,
      yearlyPrice: UNIFIED_TIERS.ENTERPRISE.yearlyPrice,
      yearlySavingsPercent: UNIFIED_TIERS.ENTERPRISE.yearlySavingsPercent,
      billingType: UNIFIED_TIERS.ENTERPRISE.billingType,
      mcuMonthly: UNIFIED_TIERS.ENTERPRISE.mcuMonthly,
      youtubeChannels: UNIFIED_TIERS.ENTERPRISE.youtubeChannels,
      campaignsPerMonth: UNIFIED_TIERS.ENTERPRISE.campaignsPerMonth,
      teamMembers: UNIFIED_TIERS.ENTERPRISE.teamMembers,
      features: isVi
        ? [
            `${UNIFIED_TIERS.ENTERPRISE.mcuMonthly.toLocaleString('en-US')} MCU / tháng`,
            'Không giới hạn kênh YouTube & chiến dịch',
            'Tích hợp tùy biến & quản trị đa thành viên',
            'Hỗ trợ ưu tiên & tư vấn chiến lược định kỳ',
          ]
        : [
            `${UNIFIED_TIERS.ENTERPRISE.mcuMonthly.toLocaleString('en-US')} MCU / month`,
            'Unlimited YouTube channels & campaigns',
            'Custom integrations & unlimited team seats',
            'Priority support & recurring strategy sessions',
          ],
      ctaLabel: isVi ? 'Chọn gói Premium' : 'Choose Premium',
      ctaHref: '/register?tier=ENTERPRISE',
    },
    {
      id: 'MASTER',
      name: UNIFIED_TIERS.MASTER.name,
      tagline: isVi
        ? 'Giấy phép trọn đời kèm White-Label cho agency và hệ thống vận hành độc lập.'
        : 'Lifetime license with White-Label branding for agencies and independent operators.',
      monthlyPrice: UNIFIED_TIERS.MASTER.price,
      yearlyPrice: UNIFIED_TIERS.MASTER.yearlyPrice,
      yearlySavingsPercent: UNIFIED_TIERS.MASTER.yearlySavingsPercent,
      billingType: UNIFIED_TIERS.MASTER.billingType,
      mcuMonthly: UNIFIED_TIERS.MASTER.mcuMonthly,
      youtubeChannels: UNIFIED_TIERS.MASTER.youtubeChannels,
      campaignsPerMonth: UNIFIED_TIERS.MASTER.campaignsPerMonth,
      teamMembers: UNIFIED_TIERS.MASTER.teamMembers,
      features: isVi
        ? [
            `${UNIFIED_TIERS.MASTER.mcuMonthly.toLocaleString('en-US')} MCU / tháng`,
            'Thanh toán 1 lần trọn đời — không gia hạn',
            'Bao gồm giấy phép White-Label thương hiệu riêng',
            'Toàn quyền API, Webhook & truy cập sớm',
          ]
        : [
            `${UNIFIED_TIERS.MASTER.mcuMonthly.toLocaleString('en-US')} MCU / month`,
            'One-time lifetime license — no renewals',
            'Includes White-Label custom branding license',
            'Full API, webhooks & early feature access',
          ],
      ctaLabel: isVi ? 'Liên hệ gói Master' : 'Contact for Master',
      ctaHref: '/contact?tier=MASTER',
    },
  ];

  const matrixRows: M08ComparisonRow[] = [
    {
      feature: isVi ? 'Hạn mức MCU / tháng' : 'Monthly MCU Allowance',
      starter: UNIFIED_TIERS.BASIC.mcuMonthly.toLocaleString('en-US'),
      growth: UNIFIED_TIERS.PREMIUM.mcuMonthly.toLocaleString('en-US'),
      enterprise: UNIFIED_TIERS.ENTERPRISE.mcuMonthly.toLocaleString('en-US'),
      master: UNIFIED_TIERS.MASTER.mcuMonthly.toLocaleString('en-US'),
    },
    {
      feature: isVi ? 'Kênh YouTube kết nối' : 'YouTube Channels',
      starter: formatLimit(UNIFIED_TIERS.BASIC.youtubeChannels, isVi),
      growth: formatLimit(UNIFIED_TIERS.PREMIUM.youtubeChannels, isVi),
      enterprise: formatLimit(UNIFIED_TIERS.ENTERPRISE.youtubeChannels, isVi),
      master: formatLimit(UNIFIED_TIERS.MASTER.youtubeChannels, isVi),
    },
    {
      feature: isVi ? 'Chiến dịch / tháng' : 'Campaigns / Month',
      starter: formatLimit(UNIFIED_TIERS.BASIC.campaignsPerMonth, isVi),
      growth: formatLimit(UNIFIED_TIERS.PREMIUM.campaignsPerMonth, isVi),
      enterprise: formatLimit(UNIFIED_TIERS.ENTERPRISE.campaignsPerMonth, isVi),
      master: formatLimit(UNIFIED_TIERS.MASTER.campaignsPerMonth, isVi),
    },
    {
      feature: isVi ? 'Thành viên nhóm' : 'Team Members',
      starter: formatLimit(UNIFIED_TIERS.BASIC.teamMembers, isVi),
      growth: formatLimit(UNIFIED_TIERS.PREMIUM.teamMembers, isVi),
      enterprise: formatLimit(UNIFIED_TIERS.ENTERPRISE.teamMembers, isVi),
      master: formatLimit(UNIFIED_TIERS.MASTER.teamMembers, isVi),
    },
    {
      feature: isVi ? 'API & Webhook' : 'API & Webhooks',
      starter: isVi ? 'Không' : 'No',
      growth: isVi ? 'Có' : 'Included',
      enterprise: isVi ? 'Có + Tùy biến' : 'Included + Custom',
      master: isVi ? 'Toàn quyền' : 'Full Access',
    },
    {
      feature: isVi ? 'White-Label thương hiệu' : 'White-Label License',
      starter: isVi ? 'Không' : 'No',
      growth: isVi ? 'Không' : 'No',
      enterprise: isVi ? 'Không' : 'No',
      master: isVi ? 'Bao gồm' : 'Included',
    },
  ];

  const faqs: M08FaqItem[] = isVi
    ? [
        {
          question: 'Phí BYOK (OpenRouter, ElevenLabs, D-ID) được thanh toán như thế nào?',
          answer:
            'Bạn tự nhập khóa API trong Setup Wizard và thanh toán trực tiếp theo giá gốc với nhà cung cấp AI. Sophia không cộng thêm biên lợi nhuận lên chi phí API của bạn.',
        },
        {
          question: 'Sophia hỗ trợ những cổng thanh toán nào?',
          answer:
            'Các gói định kỳ hỗ trợ NOWPayments (USDT/Crypto toàn cầu) và PayOS (VietQR nội địa Việt Nam). Riêng gói Pilot 14 ngày (Option A) áp dụng chuyển khoản ngân hàng thủ công.',
        },
        {
          question: 'Chính sách hoàn tiền cho gói Pilot 14 ngày là gì?',
          answer: pilotCopy.refund,
        },
      ]
    : [
        {
          question: 'How are BYOK provider fees (OpenRouter, ElevenLabs, D-ID) billed?',
          answer:
            'You enter your own API keys in the Setup Wizard and pay AI providers directly at wholesale rates. Sophia never adds markup on top of your API usage.',
        },
        {
          question: 'Which payment methods does Sophia support?',
          answer:
            'Subscription tiers support NOWPayments (global USDT/crypto) and PayOS (Vietnam domestic VietQR). The 14-Day Paid Pilot (Option A) uses manual offline bank transfer.',
        },
        {
          question: 'What is the refund policy for the 14-Day Paid Pilot?',
          answer: pilotCopy.refund,
        },
      ];

  return {
    locale,
    brandTitle: 'Sophia AI Factory',
    brandSubtitle: isVi ? 'BYOK Tự chủ' : 'Governed BYOK',
    eyebrowPrimary: isVi ? 'BẢNG GIÁ MINH BẠCH' : 'TRANSPARENT PRICING',
    eyebrowSecondary: isVi ? '100% BYOK GIÁ GỐC' : '100% WHOLESALE BYOK',
    heroTitleLead: isVi ? 'Bảng Giá & ' : 'Pricing & ',
    heroTitleAccent: isVi
      ? 'Hạn Mức Vận Hành BYOK'
      : 'Governed BYOK Capacity',
    heroSubtitle: isVi
      ? 'Chọn gói phù hợp với quy mô kênh của bạn hoặc bắt đầu với Pilot 14 ngày. Khóa API AI do bạn tự quản lý, thanh toán minh bạch qua NOWPayments và PayOS.'
      : 'Choose the tier that matches your channel scale or start with our 14-Day Paid Pilot. You own your AI keys, with transparent billing via NOWPayments and PayOS.',
    monthlyLabel: isVi ? 'Theo tháng' : 'Monthly',
    yearlyLabel: isVi ? 'Theo năm' : 'Annual',
    yearlySaveBadge: isVi ? 'Tiết kiệm ~17%' : 'Save ~17%',
    ctaPrimary: isVi ? 'Bắt đầu Pilot 14 ngày' : 'Start 14-Day Pilot',
    ctaSecondary: isVi ? 'Đăng nhập Studio' : 'Studio Login',
    studioLoginHref: '/login',
    navLinks: [
      { id: 'overview', label: isVi ? 'Tổng quan' : 'Overview', href: '/' },
      { id: 'features', label: isVi ? 'Tính năng' : 'Features', href: '/features' },
      { id: 'benchmarks', label: isVi ? 'Hiệu suất' : 'Benchmarks', href: '/benchmarks' },
      { id: 'pricing', label: isVi ? 'Bảng giá' : 'Pricing', href: '/pricing', active: true },
      { id: 'guide', label: isVi ? 'Tài liệu' : 'Docs', href: '/guide' },
    ],
    pilotEyebrow: isVi ? 'OPTION A · PILOT 14 NGÀY' : 'OPTION A · 14-DAY PAID PILOT',
    pilotTitle: isVi
      ? 'Trải Nghiệm Thực Tế 14 Ngày Trước Khi Nâng Cấp'
      : 'Validate Your Pipeline in 14 Days Before Scaling',
    pilotPriceDisplay: `${formatOptionAPriceVnd(locale)} ($79)`,
    pilotScopeCopy: pilotCopy.scope,
    pilotRefundCopy: pilotCopy.refund,
    pilotChannelCopy: pilotCopy.channel,
    tiersHeading: isVi ? '4 Gói Vận Hành Xưởng Nội Dung' : '4 Factory Operating Tiers',
    tiersSubheading: isVi
      ? 'Mọi gói đều dùng khóa BYOK riêng và tuân thủ hạn mức MCU minh bạch.'
      : 'Every tier uses your own BYOK keys with transparent monthly MCU quotas.',
    popularBadge: isVi ? 'Phổ biến nhất' : 'Most Popular',
    perMonthSuffix: isVi ? '/tháng' : '/mo',
    perYearSuffix: isVi ? '/năm' : '/yr',
    oneTimeSuffix: isVi ? 'trọn đời' : 'lifetime',
    tiers,
    paymentRailsHeading: isVi ? 'Cổng Thanh Toán Chính Thức' : 'Official Payment Rails',
    paymentRailsBody: isVi
      ? 'Kích hoạt gói tự động qua IPN/Webhook hoặc xác nhận chuyển khoản thủ công cho Pilot.'
      : 'Automated tier activation via IPN/webhooks or manual bank verification for Paid Pilot.',
    paymentRails: [
      {
        name: 'NOWPayments',
        badge: isVi ? 'Toàn cầu · USDT/Crypto' : 'Global · USDT/Crypto',
        detail: isVi
          ? 'Cổng thanh toán chính cho các gói Starter, Growth, Premium và Master với kích hoạt IPN tự động.'
          : 'Primary global payment rail for Starter, Growth, Premium, and Master with automated IPN activation.',
      },
      {
        name: 'PayOS (VietQR)',
        badge: isVi ? 'Nội địa Việt Nam' : 'Vietnam Domestic',
        detail: isVi
          ? 'Hỗ trợ chuyển khoản VietQR nội địa cho doanh nghiệp và nhà sáng tạo tại Việt Nam.'
          : 'Domestic VietQR bank transfer rail for businesses and creators operating in Vietnam.',
      },
      {
        name: isVi ? 'Chuyển khoản Pilot (Option A)' : 'Offline Bank Transfer (Pilot)',
        badge: formatOptionAPriceVnd(locale),
        detail: pilotCopy.channel,
      },
    ],
    matrixHeading: isVi ? 'So Sánh Chi Tiết Hạn Mức' : 'Detailed Capacity Matrix',
    matrixSubheading: isVi
      ? 'Đối chiếu trực tiếp từ cấu hình hạn mức hệ thống (UNIFIED_TIERS).'
      : 'Sourced directly from canonical platform tier limits (UNIFIED_TIERS).',
    matrixRows,
    faqHeading: isVi ? 'Câu Hỏi Thường Gặp Về Thanh Toán' : 'Billing & BYOK FAQ',
    faqs,
    footerNote: isVi
      ? '© 2026 Sophia AI Factory · Tuân thủ Nghị định 13/2023/NĐ-CP · Thanh toán qua NOWPayments & PayOS'
      : '© 2026 Sophia AI Factory · Decree 13/2023/ND-CP Aligned · Billing via NOWPayments & PayOS',
  };
}
