'use client';

import React from 'react';
import { Zap, Shield } from 'lucide-react';
import type { SocialPublisherLocale } from './social-publisher-types';

export function SocialPublisherCockpitHeader({
  locale = 'vi',
}: {
  locale?: SocialPublisherLocale;
}) {
  const isVi = locale === 'vi';

  return (
    <div className="flex flex-col md:flex-row md:items-center justify-between p-4 rounded-xl bg-surface-container border border-outline-variant/25 gap-3 font-body">
      <div className="space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="px-2.5 py-0.5 text-[11px] font-semibold rounded-full bg-primary-container text-on-primary-container uppercase tracking-wide">
            {isVi ? 'Đăng bài trực tiếp' : 'Direct Publisher'}
          </span>
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-secondary-container text-on-secondary-container text-[11px] font-semibold">
            <Zap className="w-3 h-3" aria-hidden="true" />
            {isVi ? 'Điều phối nhịp đăng tự động' : 'Natural Pacing Active'}
          </span>
        </div>
        <h2 className="font-headline text-xl font-bold text-on-surface">
          {isVi ? 'Xuất bản đa kênh trực tiếp' : 'Direct Multi-Channel Publishing'}
        </h2>
        <p className="text-xs text-on-surface-variant">
          {isVi
            ? 'Phân phối video tự động với khoảng cách thời gian tự nhiên giữa các nền tảng.'
            : 'Automated video distribution with natural spacing between platforms.'}
        </p>
      </div>
      <div className="flex items-center gap-2 text-xs">
        <span className="px-3 py-1.5 rounded-full bg-tertiary-container text-on-tertiary-container font-semibold inline-flex items-center gap-1.5">
          <Shield className="w-3.5 h-3.5" aria-hidden="true" />
          {isVi ? 'Bảo vệ tài khoản' : 'Account Protection'}
        </span>
      </div>
    </div>
  );
}
