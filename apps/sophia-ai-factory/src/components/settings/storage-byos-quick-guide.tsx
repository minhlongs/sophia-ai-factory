'use client';

/**
 * Pure-Data Mode & 4-Step Free 10 GB Cloudflare R2 (BYOS) Quick Guide
 * Shown inside /dashboard/settings/storage so non-tech CEOs can connect R2 in 3 minutes.
 *
 * @module components/settings/storage-byos-quick-guide
 */

import React from 'react';
import { Cloud, CheckCircle2 } from 'lucide-react';

interface StorageByosQuickGuideProps {
  readonly isVi: boolean;
}

const STEPS_VI = [
  {
    step: '01',
    text: 'Mở Cloudflare Dashboard -> R2 Object Storage -> Tạo bucket mới (ví dụ: my-kol-videos). Cloudflare miễn phí 10 GB/tháng trọn đời + $0 phí egress.',
  },
  {
    step: '02',
    text: 'Trong mục Settings của bucket, bật Public Development URL (https://pub-xxx.r2.dev) hoặc gắn tên miền riêng làm Public Base URL.',
  },
  {
    step: '03',
    text: 'Bấm Manage R2 API Tokens -> Tạo token quyền Object Read & Write cho bucket đó -> Sao chép Access Key ID, Secret Access Key và S3 Endpoint (https://<ACCOUNT_ID>.r2.cloudflarestorage.com).',
  },
  {
    step: '04',
    text: 'Dán các thông số vào biểu mẫu bên dưới, bật công tắc Bật lưu trữ riêng (BYOS) và bấm Lưu — toàn bộ MP4 mới sẽ lưu thẳng vào R2 của bạn.',
  },
] as const;

const STEPS_EN = [
  {
    step: '01',
    text: 'Open Cloudflare Dashboard -> R2 Object Storage -> Create a bucket (e.g. my-kol-videos). Cloudflare includes 10 GB/month FREE forever + $0 egress.',
  },
  {
    step: '02',
    text: 'In bucket Settings, enable a Public Development URL (https://pub-xxx.r2.dev) or connect your custom domain as Public Base URL.',
  },
  {
    step: '03',
    text: 'Click Manage R2 API Tokens -> Create a token with Object Read & Write scoped to that bucket -> Copy Access Key ID, Secret Access Key, and S3 Endpoint (https://<ACCOUNT_ID>.r2.cloudflarestorage.com).',
  },
  {
    step: '04',
    text: 'Paste the credentials below, toggle Enable BYOS Object Storage, and click Save — all future MP4s archive directly into your own R2 bucket.',
  },
] as const;

export function StorageByosQuickGuide({ isVi }: StorageByosQuickGuideProps) {
  const steps = isVi ? STEPS_VI : STEPS_EN;

  return (
    <section
      data-testid="storage-byos-quick-guide"
      className="rounded-xl border border-primary/20 bg-primary/5 p-4 space-y-3"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="space-y-1">
          <p className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-primary">
            <Cloud className="h-3.5 w-3.5" aria-hidden="true" />
            {isVi ? 'Chế Độ Pure-Data · 10 GB R2 Miễn Phí' : 'Pure-Data Mode · Free 10 GB Cloudflare R2'}
          </p>
          <h3 className="text-sm font-semibold leading-snug text-foreground">
            {isVi
              ? 'Hướng dẫn 4 bước gắn Cloudflare R2 miễn phí 10 GB (Tùy chọn lưu MP4 vĩnh viễn)'
              : '4-Step Free 10 GB Cloudflare R2 Setup (Optional Permanent MP4 Vault)'}
          </h3>
          <p className="text-xs leading-relaxed text-muted-foreground">
            {isVi
              ? 'Sophia chỉ lưu dữ liệu văn bản/JSON thuần (~3 KB/chiến dịch trong D1) và không giữ hộ file MP4. Mặc định MP4 hoạt động ~7 ngày trên CDN v3.fal.media (đủ để tự đăng ngay hoặc tải trực tiếp). Bật BYOS R2 bên dưới khi bạn muốn lưu trữ MP4 gốc vĩnh viễn trên tài khoản riêng.'
              : 'Sophia stores only pure text/JSON data (~3 KB/run in D1) and never hoards your MP4 files. By default, MP4s stay live ~7 days on v3.fal.media CDN (ideal for instant publish or Direct Download). Enable BYOS R2 below whenever you want permanent raw MP4 backups in your own account.'}
          </p>
        </div>
        <span className="inline-flex shrink-0 items-center rounded-md border border-primary/20 bg-primary/10 px-2.5 py-1 font-mono text-[11px] font-semibold text-primary">
          10 GB FREE · $0 EGRESS
        </span>
      </div>

      <ol className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {steps.map((item) => (
          <li
            key={item.step}
            className="flex items-start gap-2.5 rounded-lg border border-border bg-card p-3 text-xs leading-relaxed text-muted-foreground"
          >
            <span className="mt-0.5 inline-flex shrink-0 items-center gap-1 font-mono text-[11px] font-bold text-primary">
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              {item.step}
            </span>
            <span>{item.text}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}
