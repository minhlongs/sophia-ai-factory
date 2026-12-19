'use client';

import React from 'react';
import Link from 'next/link';
import { Sparkles, ArrowUpRight, CheckCircle2 } from 'lucide-react';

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

const PARTNER_TIERS: readonly PartnerTierConfig[] = [
  {
    id: 'silver',
    label: 'SILVER TIER',
    rate: '20%',
    cardClass: 'p-6 rounded-2xl bg-zinc-900/60 border border-zinc-800 space-y-4',
    labelClass: 'text-xs font-bold uppercase tracking-wider text-zinc-400',
    rateClass: 'text-xl font-bold text-zinc-200',
    checkClass: 'w-4 h-4 text-cyan-400',
    title: { vi: 'Đối Tác Khởi Động', en: 'Starter Affiliate' },
    desc: {
      vi: 'Áp dụng cho mọi đối tác mới tham gia từ ngày đầu tiên.',
      en: 'Immediate access for all new partners from day one.',
    },
    features: [
      { vi: 'Hoa hồng 20% định kỳ hàng tháng', en: '20% recurring monthly commission' },
      { vi: 'Cửa sổ ghi nhận 90 ngày', en: '90-day referral attribution window' },
      { vi: 'Rút tiền tự động qua USDT (NOWPayments)', en: 'Automated USDT (NOWPayments) payouts' },
    ],
  },
  {
    id: 'gold',
    label: 'GOLD TIER',
    rate: '28%',
    cardClass: 'p-6 rounded-2xl bg-zinc-900/80 border border-amber-500/30 relative space-y-4',
    labelClass: 'text-xs font-bold uppercase tracking-wider text-amber-400',
    rateClass: 'text-2xl font-black text-amber-400',
    checkClass: 'w-4 h-4 text-amber-400',
    badge: {
      text: 'POPULAR',
      className: 'absolute -top-3 right-6 px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-500/20 text-amber-300 border border-amber-500/40',
    },
    title: { vi: 'Đại Lý Tăng Trưởng', en: 'Growth Agency' },
    desc: {
      vi: 'Điều kiện: 10 khách hàng hoặc $5,000 MRR giới thiệu.',
      en: 'Req: 10 paying customers OR $5,000 referred MRR.',
    },
    features: [
      { vi: 'Hoa hồng tăng vọt lên 28%', en: 'Accelerated 28% recurring rate' },
      { vi: 'Kênh hỗ trợ VIP kỹ thuật', en: 'Priority technical support lane' },
      { vi: 'Thưởng hiệu quả quý', en: 'Quarterly performance bonuses' },
    ],
  },
  {
    id: 'platinum',
    label: 'PLATINUM TIER',
    rate: '35%',
    cardClass: 'p-6 rounded-2xl bg-gradient-to-b from-cyan-950/40 to-zinc-900/80 border border-cyan-500/40 relative space-y-4',
    labelClass: 'text-xs font-bold uppercase tracking-wider text-cyan-400',
    rateClass: 'text-2xl font-black text-cyan-400',
    checkClass: 'w-4 h-4 text-cyan-400',
    badge: {
      text: 'WHITE-LABEL',
      className: 'absolute -top-3 right-6 px-2.5 py-0.5 rounded-full text-xs font-bold bg-cyan-500/20 text-cyan-300 border border-cyan-500/40',
    },
    title: { vi: 'Đế Chế Nhãn Trắng', en: 'Sovereign White-Label' },
    desc: {
      vi: 'Điều kiện: 30 khách hàng hoặc $20,000 MRR giới thiệu.',
      en: 'Req: 30 paying customers OR $20,000 referred MRR.',
    },
    features: [
      { vi: 'Mức hoa hồng tối đa 35%', en: 'Top-tier 35% commission rate' },
      { vi: 'Nhãn trắng toàn diện & Tên miền riêng', en: 'Full White-Label & Custom Domain' },
      { vi: 'Tùy biến CSS, Logo & Thương hiệu', en: 'Custom CSS, Logo & Brand Injection' },
    ],
  },
];

export function PublicLandingView({ locale, isVi }: PublicLandingViewProps) {
  const lang = isVi ? 'vi' : 'en';

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 py-16 px-4 sm:px-6 lg:px-8">
      <div className="max-w-5xl mx-auto space-y-16">
        <div className="text-center space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold bg-cyan-500/10 text-cyan-400 border border-cyan-500/30">
            <Sparkles className="w-3.5 h-3.5" />
            {isVi ? 'Chương Trình Đại Lý & Đối Tác Toàn Cầu' : 'Global Partner & White-Label Agency Program'}
          </div>
          <h1 className="text-4xl sm:text-6xl font-extrabold tracking-tight bg-gradient-to-r from-zinc-100 via-cyan-200 to-blue-400 bg-clip-text text-transparent">
            {isVi ? 'Kiếm Hoa Hồng Lên Đến 35% Trọn Đời' : 'Earn Up To 35% Lifetime Recurring Commissions'}
          </h1>
          <p className="text-lg sm:text-xl text-zinc-400 max-w-2xl mx-auto">
            {isVi
              ? 'Đồng hành cùng Sophia AI Factory xây dựng đế chế sản xuất video AI. Mở khóa nhãn trắng thương hiệu riêng, tên miền tùy biến và chia sẻ doanh thu hàng tháng.'
              : 'Scale your marketing agency with sovereign AI video infrastructure. Unlock full white-label capabilities, custom domains, and recurring revenue splits.'}
          </p>
          <div className="pt-4 flex flex-col sm:flex-row gap-4 justify-center">
            <Link
              href={`/${locale}/login?redirect=/partner`}
              className="inline-flex items-center justify-center gap-2 px-8 py-3.5 rounded-xl font-semibold bg-cyan-500 hover:bg-cyan-400 text-zinc-950 shadow-lg shadow-cyan-500/25 transition-all"
            >
              {isVi ? 'Đăng Ký Làm Đại Lý Ngay' : 'Join Partner Program'}
              <ArrowUpRight className="w-4 h-4" />
            </Link>
          </div>
        </div>

        {/* Tier Breakdown */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {PARTNER_TIERS.map((tier) => (
            <div key={tier.id} className={tier.cardClass}>
              {tier.badge && <div className={tier.badge.className}>{tier.badge.text}</div>}
              <div className="flex justify-between items-center">
                <span className={tier.labelClass}>{tier.label}</span>
                <span className={tier.rateClass}>{tier.rate}</span>
              </div>
              <h3 className="text-xl font-bold text-zinc-100">{tier.title[lang]}</h3>
              <p className="text-sm text-zinc-400">{tier.desc[lang]}</p>
              <ul className="text-sm text-zinc-300 space-y-2 pt-2">
                {tier.features.map((feat) => (
                  <li key={feat.en} className="flex items-center gap-2">
                    <CheckCircle2 className={tier.checkClass} />
                    {feat[lang]}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
