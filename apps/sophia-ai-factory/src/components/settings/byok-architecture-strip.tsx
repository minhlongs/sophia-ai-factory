'use client';

import React, { useState } from 'react';
import { ChevronDown, ChevronUp, ShieldCheck, Sparkles, Zap } from 'lucide-react';

export interface ByokArchitectureStripProps {
  configuredProviders: string[];
  isVi: boolean;
}

function FalBuyingGuideDrawer({
  open,
  onToggle,
  isVi,
}: {
  open: boolean;
  onToggle: () => void;
  isVi: boolean;
}) {
  return (
    <div className="rounded-lg border border-primary/20 bg-card">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="flex w-full min-h-[44px] items-center justify-between gap-2 px-3.5 py-2 text-left text-xs font-semibold text-primary-text hover:bg-muted/40 rounded-lg transition-colors"
      >
        <span>
          {isVi
            ? 'Hướng dẫn 60 giây: Mua & Nạp $10 Ví Đơn fal.ai (1 Key Chạy Trọn Bộ, $0 Phí Tháng)'
            : '60-Second Guide: Top up $10 Pay-As-You-Go on fal.ai (1-Key All-in-One, $0/mo)'}
        </span>
        {open ? (
          <ChevronUp className="w-4 h-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        ) : (
          <ChevronDown className="w-4 h-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        )}
      </button>

      {open && (
        <ol className="border-t border-border px-3.5 pb-3 pt-2.5 space-y-1.5 text-xs text-muted-foreground list-decimal list-inside leading-relaxed">
          <li>
            <a
              href="https://fal.ai/dashboard/billing"
              target="_blank"
              rel="noopener noreferrer"
              className="font-mono text-primary-text hover:underline"
            >
              fal.ai/dashboard/billing
            </a>{' '}
            {isVi
              ? '→ Nạp đúng $10 Pay-As-You-Go và TẮT Auto-Topup ($0 phí tháng).'
              : '→ Add $10 Pay-As-You-Go credit and turn OFF Auto-Topup ($0/month).'}
          </li>
          <li>
            <a
              href="https://fal.ai/dashboard/keys"
              target="_blank"
              rel="noopener noreferrer"
              className="font-mono text-primary-text hover:underline"
            >
              fal.ai/dashboard/keys
            </a>{' '}
            {isVi
              ? '→ Chọn Add Key (Scope: API) rồi sao chép chuỗi key_id:key_secret.'
              : '→ Click Add Key (Scope: API) and copy the key_id:key_secret token.'}
          </li>
          <li>
            {isVi
              ? 'Dán vào ô fal.ai bên dưới để chạy trọn bộ Kịch bản + Giọng đọc + KOL Trung Quốc Kling Avatar v2 / OmniHuman v2 (~28–30 video / $10).'
              : 'Paste into fal.ai below to unlock LLM Scripts + Voice + Chinese KOL Kling Avatar v2 / OmniHuman v2 (~28–30 videos per $10).'}
          </li>
        </ol>
      )}
    </div>
  );
}

export function ByokArchitectureStrip({
  configuredProviders,
  isVi,
}: ByokArchitectureStripProps) {
  const [guideOpen, setGuideOpen] = useState(false);

  const hasFal = configuredProviders.includes('fal-ai');
  const activePillars = ['fal-ai', 'wavespeed', 'replicate'].filter((p) =>
    configuredProviders.includes(p),
  ).length;

  const falStatusText = hasFal
    ? isVi
      ? 'Đã kích hoạt · Trụ cột #1'
      : 'Active · Pillar #1'
    : isVi
      ? 'Chưa kết nối ($10 Pay-As-You-Go)'
      : 'Not connected ($10 Pay-As-You-Go)';

  return (
    <div
      data-testid="byok-architecture-strip"
      className="mb-6 rounded-xl border border-primary/25 bg-primary/5 p-4 space-y-3"
    >
      <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
        <div className="rounded-lg border border-border bg-card px-3 py-2.5 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold text-muted-foreground flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-primary shrink-0" aria-hidden="true" />
              1-Key All-in-One (fal.ai)
            </p>
            <p className="text-xs font-bold text-foreground mt-0.5 truncate">{falStatusText}</p>
          </div>
          <span
            className={`w-2.5 h-2.5 rounded-full shrink-0 ${
              hasFal ? 'bg-primary' : 'bg-muted-foreground/40'
            }`}
            aria-hidden="true"
          />
        </div>

        <div className="rounded-lg border border-border bg-card px-3 py-2.5 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold text-muted-foreground flex items-center gap-1.5">
              <Zap className="w-3.5 h-3.5 text-primary shrink-0" aria-hidden="true" />
              {isVi ? 'Chuẩn nén tiết kiệm FAL-RTK' : 'FAL-RTK Cost-Saver Compiler'}
            </p>
            <p className="text-xs font-bold text-foreground mt-0.5 truncate">
              {isVi ? 'Đang bật · Tối ưu prompt & thời lượng' : 'Active · Prompt & duration guard'}
            </p>
          </div>
          <span className="inline-flex items-center rounded-md border border-primary/30 bg-primary/10 px-2 py-0.5 font-mono text-[10px] font-bold text-primary-text shrink-0">
            {isVi ? 'Đang bật' : 'Active'}
          </span>
        </div>

        <div className="rounded-lg border border-border bg-card px-3 py-2.5 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold text-muted-foreground flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-primary shrink-0" aria-hidden="true" />
              {isVi
                ? 'Đường lui 3 Đám mây (fal.ai → WaveSpeedAI → Replicate)'
                : '3-Pillar Cloud Failover (fal.ai → WaveSpeedAI → Replicate)'}
            </p>
            <p className="text-xs font-bold text-foreground mt-0.5 font-mono">
              {isVi ? `${activePillars}/3 trụ cột sẵn sàng` : `${activePillars}/3 pillars ready`}
            </p>
          </div>
        </div>
      </div>

      <FalBuyingGuideDrawer
        open={guideOpen}
        onToggle={() => setGuideOpen((prev) => !prev)}
        isVi={isVi}
      />
    </div>
  );
}
