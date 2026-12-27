'use client';

import React from 'react';
import Link from 'next/link';
import { Sparkles, ArrowUpRight, CheckCircle2, Clapperboard } from 'lucide-react';
import { COMMISSION_ROWS } from '@/app/[locale]/affiliate/join/view/commission-table';

interface PublicLandingViewProps {
  locale: string;
  isVi: boolean;
}

interface PartnerTierConfig {
  readonly id: string;
  readonly label: string;
  readonly rate: string;
  readonly cardClass: string;
  readonly labelClass: string;
  readonly rateClass: string;
  readonly checkClass: string;
  readonly badge?: { readonly text: string; readonly className: string };
  readonly title: { readonly vi: string; readonly en: string };
  readonly desc: { readonly vi: string; readonly en: string };
  readonly features: readonly { readonly vi: string; readonly en: string }[];
}

function requireCommissionRow(tier: (typeof COMMISSION_ROWS)[number]['tier']) {
  const row = COMMISSION_ROWS.find((entry) => entry.tier === tier);
  if (!row) {
    throw new Error(`Missing canonical COMMISSION_ROWS entry for tier ${tier}`);
  }
  return row;
}

const BASIC_ROW = requireCommissionRow('BASIC');
const PREMIUM_ROW = requireCommissionRow('PREMIUM');
const ENTERPRISE_ROW = requireCommissionRow('ENTERPRISE');
const MASTER_ROW = requireCommissionRow('MASTER');

const PARTNER_TIERS: readonly PartnerTierConfig[] = [
  {
    id: 'creator-affiliate',
    label: 'CREATOR AFFILIATE',
    rate: `${BASIC_ROW.rate} / ${PREMIUM_ROW.rate}`,
    cardClass: 'p-6 rounded-card bg-surface-container border border-outline-variant/30 space-y-4',
    labelClass: 'font-mono text-xs font-semibold uppercase tracking-wider text-on-surface-variant',
    rateClass: 'font-headline text-xl font-bold tabular-nums text-primary',
    checkClass: 'w-4 h-4 text-primary shrink-0',
    title: { vi: 'Creator Affiliate (Pure USD)', en: 'Creator Affiliate (Pure USD)' },
    desc: {
      vi: `Áp dụng ngay từ ngày đầu theo sổ cái D1 chuẩn: Starter ${BASIC_ROW.rate} (${BASIC_ROW.perReferral}/tháng · ${BASIC_ROW.annualised}) & Growth ${PREMIUM_ROW.rate} (${PREMIUM_ROW.perReferral}/tháng · ${PREMIUM_ROW.annualised}).`,
      en: `Active from day one on the canonical D1 schedule: Starter ${BASIC_ROW.rate} (${BASIC_ROW.perReferral}/mo · ${BASIC_ROW.annualised}) & Growth ${PREMIUM_ROW.rate} (${PREMIUM_ROW.perReferral}/mo · ${PREMIUM_ROW.annualised}).`,
    },
    features: [
      { vi: 'Cookie ghi nhận 90 ngày trên mọi đường dẫn', en: '90-day referral attribution cookie across all routes' },
      { vi: 'Ngưỡng rút $50 USD sau 30 ngày đối soát hoàn tiền', en: '$50 USD minimum payout after 30-day refund clearance' },
      { vi: 'Thanh toán Pure USD qua MoR Partner Split / Payoneer B2B', en: 'Pure-USD settlement via MoR Partner Split / Payoneer B2B' },
    ],
  },
  {
    id: 'b2b-growth-partner',
    label: 'B2B GROWTH PARTNER',
    rate: `${ENTERPRISE_ROW.rate} (${ENTERPRISE_ROW.perReferral}/mo)`,
    cardClass: 'p-6 rounded-card bg-surface-container-high border border-primary/40 relative space-y-4',
    labelClass: 'font-mono text-xs font-semibold uppercase tracking-wider text-primary',
    rateClass: 'font-headline text-xl font-bold tabular-nums text-primary',
    checkClass: 'w-4 h-4 text-primary shrink-0',
    badge: {
      text: 'B2B DEAL DESK',
      className: 'absolute -top-3 right-6 px-3 py-0.5 rounded-pill font-mono text-xs font-semibold bg-primary text-on-primary',
    },
    title: { vi: 'Đối Tác Tăng Trưởng B2B', en: 'B2B Growth Partner' },
    desc: {
      vi: `Giới thiệu doanh nghiệp gói Premium (${ENTERPRISE_ROW.price}) nhận ${ENTERPRISE_ROW.rate} định kỳ 12 tháng (${ENTERPRISE_ROW.annualised} USD) kèm hỗ trợ Deal Desk.`,
      en: `Refer B2B teams to Premium (${ENTERPRISE_ROW.price}) for ${ENTERPRISE_ROW.rate} recurring over 12 months (${ENTERPRISE_ROW.annualised} USD) with priority Deal Desk support.`,
    },
    features: [
      { vi: 'Priority Deal Desk & hỗ trợ báo giá USD B2B', en: 'Priority Deal Desk & B2B USD invoice coordination' },
      { vi: 'Trang so sánh Dual-Read GEO đồng thương hiệu', en: 'Co-branded Dual-Read GEO comparison hubs' },
      { vi: 'Tự động giữ mã ?ref= vào đơn hóa đơn /contact', en: 'Automatic ?ref= attribution into /contact B2B invoices' },
    ],
  },
  {
    id: 'sovereign-whitelabel-master',
    label: 'SOVEREIGN WHITE-LABEL MASTER',
    rate: `${MASTER_ROW.perReferral} USD`,
    cardClass: 'p-6 rounded-card bg-surface-container border border-tertiary/40 relative space-y-4',
    labelClass: 'font-mono text-xs font-semibold uppercase tracking-wider text-tertiary',
    rateClass: 'font-headline text-xl font-bold tabular-nums text-tertiary',
    checkClass: 'w-4 h-4 text-tertiary shrink-0',
    badge: {
      text: 'WHITE-LABEL',
      className: 'absolute -top-3 right-6 px-3 py-0.5 rounded-pill font-mono text-xs font-semibold bg-tertiary text-on-tertiary',
    },
    title: { vi: 'Sovereign White-Label MASTER', en: 'Sovereign White-Label MASTER' },
    desc: {
      vi: `Nhận ${MASTER_ROW.rate} (${MASTER_ROW.perReferral} USD một lần) cho mỗi bàn giao VIP MASTER (${MASTER_ROW.price}) kèm đặc quyền triển khai White-Label.`,
      en: `Earn ${MASTER_ROW.rate} (${MASTER_ROW.perReferral} USD one-time) per VIP MASTER handover referral (${MASTER_ROW.price}) plus full white-label agency capabilities.`,
    },
    features: [
      { vi: `${MASTER_ROW.perReferral} USD cho mỗi hợp đồng bàn giao VIP MASTER`, en: `${MASTER_ROW.perReferral} USD per VIP MASTER handover referral` },
      { vi: 'Tên miền riêng, tùy biến CSS & thương hiệu độc lập', en: 'Custom domain, CSS & brand injection for agencies' },
      { vi: 'Thanh toán B2B USD qua Payoneer ACH / SWIFT', en: 'B2B USD settlement via Payoneer ACH / SWIFT' },
    ],
  },
];

export function PublicLandingView({ locale, isVi }: PublicLandingViewProps) {
  const lang = isVi ? 'vi' : 'en';

  return (
    <div className="min-h-screen bg-surface text-on-surface font-sans py-16 px-4 sm:px-6 lg:px-8">
      <div className="max-w-5xl mx-auto space-y-16">
        <div className="text-center space-y-4">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-pill font-mono text-xs font-semibold bg-surface-container-high text-primary border border-outline-variant/30">
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            {isVi ? 'Chương Trình Đối Tác Pure USD & Agency White-Label' : 'Pure-USD Partner & White-Label Agency Program'}
          </div>
          <h1 className="font-headline text-4xl sm:text-5xl font-bold tracking-tight bg-gradient-to-r from-primary via-indigo-400 to-tertiary bg-clip-text text-transparent">
            {isVi
              ? 'Nhận 30% Định Kỳ & $499.90 USD / Bàn Giao MASTER'
              : 'Earn 30% Recurring & $499.90 USD Per MASTER Handover'}
          </h1>
          <p className="text-lg text-on-surface-variant max-w-2xl mx-auto leading-relaxed">
            {isVi
              ? 'Một bảng hoa hồng Pure USD duy nhất khớp 100% sổ cái D1: 30% Starter ($59.70/tháng), 25% Growth ($99.75/tháng), 20% Premium ($159.80/tháng) trong 12 tháng và 10% VIP MASTER ($499.90 USD một lần). Cookie 90 ngày.'
              : 'One unified D1-verified Pure-USD commission schedule: 30% Starter ($59.70/mo), 25% Growth ($99.75/mo), 20% Premium ($159.80/mo) for 12 months, and 10% VIP MASTER ($499.90 USD one-time). 90-day attribution cookie.'}
          </p>
          <div className="pt-4 flex flex-col sm:flex-row gap-4 justify-center">
            <Link
              href={`/${locale}/login?redirect=/partner`}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 px-8 py-3 rounded-pill font-semibold bg-primary hover:bg-primary-container text-on-primary shadow-sm transition-colors"
            >
              {isVi ? 'Đăng Ký Đối Tác Ngay' : 'Join Partner Program'}
              <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
            </Link>
            <Link
              href={`/${locale}/affiliate`}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 px-8 py-3 rounded-pill font-medium border border-outline-variant/40 bg-surface-container hover:bg-surface-container-high text-on-surface transition-colors"
            >
              {isVi ? 'Xem Bảng Hoa Hồng Chi Tiết' : 'View Full Commission Table'}
            </Link>
          </div>
        </div>

        {/* Verified D1 Commission Tiers & White-Label Perks */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {PARTNER_TIERS.map((tier) => (
            <div key={tier.id} className={tier.cardClass}>
              {tier.badge && <div className={tier.badge.className}>{tier.badge.text}</div>}
              <div className="flex justify-between items-center gap-2">
                <span className={tier.labelClass}>{tier.label}</span>
                <span className={tier.rateClass}>{tier.rate}</span>
              </div>
              <h3 className="font-headline text-xl font-bold text-on-surface">{tier.title[lang]}</h3>
              <p className="text-sm text-on-surface-variant leading-relaxed">{tier.desc[lang]}</p>
              <ul className="text-sm text-on-surface-variant space-y-2.5 pt-2">
                {tier.features.map((feat) => (
                  <li key={feat.en} className="flex items-start gap-2">
                    <CheckCircle2 className={`${tier.checkClass} mt-0.5`} aria-hidden="true" />
                    <span>{feat[lang]}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        {/* 1-Click Self-Selling 4K Pack Block */}
        <section className="rounded-card border border-primary/30 bg-surface-container p-6 sm:p-8 space-y-4">
          <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-primary">
            <Clapperboard className="w-4 h-4" aria-hidden="true" />
            <span>{isVi ? '1-Click Dựng Bộ Video 4K Quảng Bá Sophia' : '1-Click Produce 4K Pack to Promote Sophia'}</span>
          </div>
          <p className="text-sm text-on-surface-variant">
            {isVi
              ? 'Dùng ngay ZAiKit để dựng trọn bộ 1 Video Dài 4K (16:9 Corner-PiP) + 3 Shorts 4K (9:16) giới thiệu Sophia AI Factory với chi phí ~$2.17 BYOK:'
              : 'Use ZAiKit to produce a complete 4K 1-Long (16:9 Corner-PiP) + 3-Short (9:16) walkthrough pack promoting Sophia AI Factory for ~$2.17 BYOK:'}
          </p>
          <div className="rounded-xl border border-outline-variant/30 bg-surface-container-low p-4 font-mono text-xs sm:text-sm text-on-surface overflow-x-auto">
            <code>/zai-atoz aff.mekongmind.com</code>
          </div>
        </section>
      </div>
    </div>
  );
}
