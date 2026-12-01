import type { Tier } from '@/seed/types';

export type U29Locale = 'vi' | 'en';

export interface U29CheckoutSummary {
  userEmail: string;
  currentTier: Tier;
  currentTierName: string;
  currentPriceUsd: number;
  currentBillingType: 'monthly' | 'lifetime';
  currentMcuMonthly: number;
  currentCampaignsPerMonth: number;
  currentTeamMembers: number;
  availableTiersCount: number;
  lowestMonthlyPriceUsd: number;
  yearlySavingsPercent: number;
}

export interface U29KpiCard {
  id: string;
  label: string;
  value: string;
  delta: string;
  footnote: string;
  icon: string;
  accent: 'primary' | 'secondary' | 'tertiary';
  progressPercent: number;
}

export interface U29GatewayItem {
  id: 'nowpayments' | 'payos';
  code: string;
  name: string;
  subtitle: string;
  badge: string;
  icon: string;
  accent: 'primary' | 'secondary' | 'tertiary';
}

export interface U29PolicyPillar {
  id: string;
  icon: string;
  title: string;
  description: string;
  badge: string;
  accent: 'primary' | 'secondary' | 'tertiary';
}

export interface U29Content {
  locale: U29Locale;
  eyebrow: string;
  breadcrumbRoot: string;
  breadcrumbCurrent: string;
  statusLabel: string;
  backToDashboardLabel: string;
  manageBillingLabel: string;
  title: string;
  subtitle: string;
  accountBadge: string;
  byokNoticeBadge: string;
  byokNoticeTitle: string;
  byokNoticeBody: string;
  kpis: readonly U29KpiCard[];
  checkoutSectionTitle: string;
  checkoutSectionSubtitle: string;
  gatewaysTitle: string;
  gatewaysBadge: string;
  gateways: readonly U29GatewayItem[];
  guaranteesTitle: string;
  guaranteesBadge: string;
  guarantees: readonly U29PolicyPillar[];
}

function clampPercent(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  if (value >= 100) return 100;
  return Math.round(value);
}

function formatUsd(amount: number, locale: U29Locale): string {
  const intlLocale = locale === 'vi' ? 'vi-VN' : 'en-US';
  return new Intl.NumberFormat(intlLocale, {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(amount);
}

function formatNumber(value: number, locale: U29Locale): string {
  const intlLocale = locale === 'vi' ? 'vi-VN' : 'en-US';
  return new Intl.NumberFormat(intlLocale).format(value);
}

const STATIC_COPY: Record<
  U29Locale,
  {
    eyebrow: string;
    breadcrumbRoot: string;
    breadcrumbCurrent: string;
    statusLabel: string;
    backToDashboardLabel: string;
    manageBillingLabel: string;
    title: string;
    subtitle: string;
    byokNoticeBadge: string;
    byokNoticeTitle: string;
    byokNoticeBody: string;
    checkoutSectionTitle: string;
    checkoutSectionSubtitle: string;
    gatewaysTitle: string;
    gatewaysBadge: string;
    guaranteesTitle: string;
    guaranteesBadge: string;
    gateways: readonly U29GatewayItem[];
    guarantees: readonly U29PolicyPillar[];
  }
> = {
  vi: {
    eyebrow: 'CỔNG THANH TOÁN CHÍNH THỨC',
    breadcrumbRoot: 'Bảng điều khiển',
    breadcrumbCurrent: 'Thanh toán & Gói dịch vụ',
    statusLabel: 'NOWPayments & PayOS sẵn sàng',
    backToDashboardLabel: 'Quay lại Bảng điều khiển',
    manageBillingLabel: 'Quản lý gói cước',
    title: 'Nâng cấp gói dịch vụ & Thanh toán',
    subtitle:
      'Chọn gói phù hợp và hoàn tất thanh toán an toàn qua NOWPayments (USDT) hoặc PayOS (VietQR 24/7). Chi phí sử dụng mô hình AI đi trực tiếp qua khóa riêng của bạn.',
    byokNoticeBadge: 'TÀI KHOẢN AI RIÊNG · 0% PHỤ PHÍ AI',
    byokNoticeTitle: 'Thanh toán minh bạch, không thu thêm phụ phí gọi AI',
    byokNoticeBody:
      'Phí gói chỉ tính cho hạ tầng nền tảng Sophia. Chi phí gọi OpenRouter, ElevenLabs, HeyGen và D-ID được thanh toán trực tiếp cho nhà cung cấp bằng khóa của bạn.',
    checkoutSectionTitle: 'Chọn gói, cổng thanh toán & xác nhận đơn',
    checkoutSectionSubtitle:
      'Mọi thay đổi gói, chu kỳ tháng/năm, mã ưu đãi và cửa sổ thanh toán hoạt động trực tiếp bên dưới.',
    gatewaysTitle: 'Cổng thanh toán được hỗ trợ',
    gatewaysBadge: '2 cổng hoạt động',
    guaranteesTitle: 'Cam kết kích hoạt & Bảo mật',
    guaranteesBadge: 'Xác thực tự động',
    gateways: [
      {
        id: 'nowpayments',
        code: 'NP',
        name: 'NOWPayments (USDT)',
        subtitle: 'Thanh toán quốc tế qua mạng TRC20, Polygon và Arbitrum với phí thấp.',
        badge: 'Đang hoạt động',
        icon: 'currency_bitcoin',
        accent: 'primary',
      },
      {
        id: 'payos',
        code: 'PO',
        name: 'PayOS (VietQR 24/7)',
        subtitle: 'Chuyển khoản ngân hàng Việt Nam Napas 247, quét mã QR xác nhận tức thì.',
        badge: 'Đang hoạt động',
        icon: 'qr_code_2',
        accent: 'secondary',
      },
    ],
    guarantees: [
      {
        id: 'webhook-activation',
        icon: 'verified',
        title: 'Kích hoạt ngay sau xác thực',
        description:
          'Gói dịch vụ được mở khóa tự động ngay khi cổng NOWPayments hoặc PayOS xác nhận giao dịch.',
        badge: 'Tự động 24/7',
        accent: 'primary',
      },
      {
        id: 'byok-isolation',
        icon: 'key',
        title: 'Tách biệt chi phí nhà cung cấp AI',
        description:
          'Không cộng thêm phụ phí trên mỗi lượt tạo video hoặc kịch bản từ tài khoản dịch vụ AI riêng của bạn.',
        badge: '0% phụ phí',
        accent: 'secondary',
      },
      {
        id: 'dual-rail',
        icon: 'shield',
        title: 'Hỗ trợ cả nội địa lẫn quốc tế',
        description:
          'Chuyển đổi linh hoạt giữa chuyển khoản ngân hàng Việt Nam (PayOS) và USDT (NOWPayments).',
        badge: '2 kênh chuẩn',
        accent: 'tertiary',
      },
    ],
  },
  en: {
    eyebrow: 'OFFICIAL CHECKOUT',
    breadcrumbRoot: 'Dashboard',
    breadcrumbCurrent: 'Checkout & Plans',
    statusLabel: 'NOWPayments & PayOS Ready',
    backToDashboardLabel: 'Back to Dashboard',
    manageBillingLabel: 'Manage Billing',
    title: 'Upgrade Plan & Checkout',
    subtitle:
      'Choose your plan and settle securely via NOWPayments (USDT) or PayOS (VietQR 24/7). AI provider usage stays billed directly through your own BYOK keys.',
    byokNoticeBadge: 'BYOK DIRECT MODE · 0% AI MARKUP',
    byokNoticeTitle: 'Transparent billing with zero AI model markup',
    byokNoticeBody:
      'Subscription billing covers Sophia platform infrastructure only. OpenRouter, ElevenLabs, HeyGen, and D-ID usage is billed directly by your own connected provider accounts.',
    checkoutSectionTitle: 'Plan Selection, Payment Rail & Order Confirmation',
    checkoutSectionSubtitle:
      'Select your tier, billing cycle, payment gateway, and promo code directly below.',
    gatewaysTitle: 'Supported Payment Gateways',
    gatewaysBadge: '2 Rails Active',
    guaranteesTitle: 'Activation & Security Guarantees',
    guaranteesBadge: 'Webhook Verified',
    gateways: [
      {
        id: 'nowpayments',
        code: 'NP',
        name: 'NOWPayments (USDT)',
        subtitle: 'Global USDT settlement over TRC20, Polygon, and Arbitrum with low network fees.',
        badge: 'Operational',
        icon: 'currency_bitcoin',
        accent: 'primary',
      },
      {
        id: 'payos',
        code: 'PO',
        name: 'PayOS (VietQR 24/7)',
        subtitle: 'Instant Vietnam Napas 247 domestic bank transfer via VietQR scan.',
        badge: 'Operational',
        icon: 'qr_code_2',
        accent: 'secondary',
      },
    ],
    guarantees: [
      {
        id: 'webhook-activation',
        icon: 'verified',
        title: 'Verified Webhook Activation',
        description:
          'Your tier unlocks automatically as soon as NOWPayments IPN or PayOS webhook confirms settlement.',
        badge: '24/7 Auto',
        accent: 'primary',
      },
      {
        id: 'byok-isolation',
        icon: 'key',
        title: 'BYOK Zero-Markup Isolation',
        description:
          'Zero platform surcharge on video renders or script generation executed with your own API keys.',
        badge: '0% Markup',
        accent: 'secondary',
      },
      {
        id: 'dual-rail',
        icon: 'shield',
        title: 'Global USDT & Domestic VietQR',
        description:
          'Switch seamlessly between international crypto settlement and instant local Vietnamese bank QR.',
        badge: 'Dual Rail',
        accent: 'tertiary',
      },
    ],
  },
};

const TIER_PROGRESS: Record<Tier, number> = {
  BASIC: 25,
  PREMIUM: 55,
  ENTERPRISE: 80,
  MASTER: 100,
};

function formatBillingSuffix(
  billingType: 'monthly' | 'lifetime',
  isVi: boolean,
): string {
  if (billingType === 'lifetime') {
    return isVi ? 'Trọn đời' : 'Lifetime';
  }
  return isVi ? '/ tháng' : '/ month';
}

function formatLimitLabel(
  count: number,
  locale: U29Locale,
  unlimitedVi: string,
  unlimitedEn: string,
  unitVi: string,
  unitEn: string,
): string {
  const isVi = locale === 'vi';
  if (count >= 999) {
    return isVi ? unlimitedVi : unlimitedEn;
  }
  const formatted = formatNumber(count, locale);
  return isVi ? `${formatted} ${unitVi}` : `${formatted} ${unitEn}`;
}

export function buildU29Content(
  locale: U29Locale,
  summary: U29CheckoutSummary,
): U29Content {
  const copy = STATIC_COPY[locale];
  const isVi = locale === 'vi';
  const formattedPrice = formatUsd(summary.currentPriceUsd, locale);
  const formattedLowest = formatUsd(summary.lowestMonthlyPriceUsd, locale);
  const formattedMcu = formatNumber(summary.currentMcuMonthly, locale);

  const billingSuffix = formatBillingSuffix(summary.currentBillingType, isVi);
  const campaignsText = formatLimitLabel(
    summary.currentCampaignsPerMonth,
    locale,
    'Không giới hạn chiến dịch',
    'Unlimited campaigns',
    'chiến dịch/tháng',
    'campaigns/mo',
  );
  const seatsText = formatLimitLabel(
    summary.currentTeamMembers,
    locale,
    'Không giới hạn thành viên',
    'Unlimited seats',
    'thành viên',
    'team seats',
  );

  const kpis: readonly U29KpiCard[] = [
    {
      id: 'active-plan',
      label: isVi ? 'Gói hiện tại' : 'Current Plan',
      value: summary.currentTierName,
      delta: `${formattedPrice} ${billingSuffix}`,
      footnote: isVi
        ? `Mã gói: ${summary.currentTier} · ${seatsText}`
        : `Tier: ${summary.currentTier} · ${seatsText}`,
      icon: 'workspace_premium',
      accent: 'primary',
      progressPercent: TIER_PROGRESS[summary.currentTier] ?? 25,
    },
    {
      id: 'compute-allowance',
      label: isVi ? 'Hạn mức xử lý tháng' : 'Monthly Compute Quota',
      value: `${formattedMcu} MCU`,
      delta: campaignsText,
      footnote: isVi
        ? '0% phụ phí trên tài khoản AI riêng của bạn'
        : '0% markup on your own BYOK keys',
      icon: 'bolt',
      accent: 'secondary',
      progressPercent: clampPercent((summary.currentMcuMonthly / 100000) * 100),
    },
    {
      id: 'payment-rails',
      label: isVi ? 'Kênh thanh toán & Ưu đãi năm' : 'Payment Rails & Annual Savings',
      value: isVi ? '2 cổng' : '2 Rails',
      delta: isVi
        ? `Tiết kiệm ${summary.yearlySavingsPercent}% theo năm`
        : `Save ${summary.yearlySavingsPercent}% yearly`,
      footnote: isVi
        ? `${summary.availableTiersCount} gói từ ${formattedLowest}/tháng · NOWPayments & PayOS`
        : `${summary.availableTiersCount} plans from ${formattedLowest}/mo · NOWPayments & PayOS`,
      icon: 'payments',
      accent: 'tertiary',
      progressPercent: 100,
    },
  ];

  return {
    locale,
    eyebrow: copy.eyebrow,
    breadcrumbRoot: copy.breadcrumbRoot,
    breadcrumbCurrent: copy.breadcrumbCurrent,
    statusLabel: copy.statusLabel,
    backToDashboardLabel: copy.backToDashboardLabel,
    manageBillingLabel: copy.manageBillingLabel,
    title: copy.title,
    subtitle: copy.subtitle,
    accountBadge: summary.userEmail,
    byokNoticeBadge: copy.byokNoticeBadge,
    byokNoticeTitle: copy.byokNoticeTitle,
    byokNoticeBody: copy.byokNoticeBody,
    kpis,
    checkoutSectionTitle: copy.checkoutSectionTitle,
    checkoutSectionSubtitle: copy.checkoutSectionSubtitle,
    gatewaysTitle: copy.gatewaysTitle,
    gatewaysBadge: copy.gatewaysBadge,
    gateways: copy.gateways,
    guaranteesTitle: copy.guaranteesTitle,
    guaranteesBadge: copy.guaranteesBadge,
    guarantees: copy.guarantees,
  };
}
