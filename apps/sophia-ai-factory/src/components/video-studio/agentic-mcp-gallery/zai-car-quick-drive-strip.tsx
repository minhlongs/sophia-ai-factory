'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Check, Copy, Gauge, ShieldCheck } from 'lucide-react';

export interface ZaiCarQuickDriveStripProps {
  readonly locale: 'vi' | 'en';
}

interface QuickDriveGear {
  readonly gear: 'P' | 'D' | 'S' | 'R';
  readonly command: string;
  readonly label: readonly [string, string];
  readonly badge: readonly [string, string];
  readonly prompt: readonly [string, string];
}

const GEARS: readonly QuickDriveGear[] = [
  {
    gear: 'P',
    command: '/zai-play',
    label: ['Số P · Chọn Kèo & Khách Mua', 'Gear P · Pick Offer & Buyer'],
    badge: ['$0.00', '$0.00'],
    prompt: [
      '/zai-play "Gợi ý 3 kèo phần mềm B2B hoa hồng trọn đời dễ làm nhất hôm nay"',
      '/zai-play "Suggest the 3 easiest recurring B2B SaaS deals to promote today"',
    ],
  },
  {
    gear: 'D',
    command: '/zai-atoz',
    label: ['Số D · Đúc Gói 4 Video 4K', 'Gear D · Produce 4K Pack'],
    badge: ['Nháp $0.00 → Option+A', '$0.00 Draft → Option+A'],
    prompt: [
      '/zai-atoz "Làm trọn bộ 1 video dài + 3 video ngắn 4K tiếng Anh cho cometly.com"',
      '/zai-atoz "Create a 1 Long + 3 Shorts 4K English pack for cometly.com"',
    ],
  },
  {
    gear: 'S',
    command: '/zai-opc',
    label: ['Số S · Giao Ban & Tuần Tra', 'Gear S · Brief & Patrol'],
    badge: ['$0.00', '$0.00'],
    prompt: [
      '/zai-opc "Giao ban sáng: kiểm tra video đã đăng, link ghim & khách B2B mới"',
      '/zai-opc "Morning brief: check published videos, pinned links & new B2B leads"',
    ],
  },
  {
    gear: 'R',
    command: '/zai-fix',
    label: ['Số R · Sửa Nhanh Miễn Phí', 'Gear R · Zero-Cost Fix'],
    badge: ['$0.00', '$0.00'],
    prompt: [
      '/zai-fix "Giữ nguyên video vừa xuất, đổi tiêu đề video ngắn số 1 với $0"',
      '/zai-fix "Keep rendered footage, punch up Short #1 headline at $0 cost"',
    ],
  },
];

type GearCopyState = { readonly gear: string; readonly status: 'copying' | 'copied' | 'error' } | null;

export function ZaiCarQuickDriveStrip({ locale }: ZaiCarQuickDriveStripProps) {
  const isVi = locale === 'vi';
  const idx = isVi ? 0 : 1;
  const [copyState, setCopyState] = useState<GearCopyState>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => () => { if (timerRef.current !== null) window.clearTimeout(timerRef.current); }, []);

  const handleCopy = async (gear: string, text: string) => {
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    setCopyState({ gear, status: 'copying' });
    try {
      if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) {
        setCopyState({ gear, status: 'error' });
        return;
      }
      await navigator.clipboard.writeText(text);
      setCopyState({ gear, status: 'copied' });
      timerRef.current = window.setTimeout(() => setCopyState(null), 2000);
    } catch {
      setCopyState({ gear, status: 'error' });
    }
  };

  return (
    <section
      data-testid="zai-car-quick-drive-strip"
      aria-label={isVi ? 'Buồng Lái 4 Số Tự Động' : '4-Gear Automatic Cockpit'}
      className="rounded-xl border border-primary/30 bg-card p-5 space-y-4"
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-primary">
            <Gauge className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="font-sans text-xs font-semibold uppercase tracking-wide">
              {isVi ? 'Hộp Số Tự Động 4 Số (P · D · S · R)' : '4-Gear Automatic Cockpit (P · D · S · R)'}
            </span>
          </div>
          <h3 className="font-sans text-base font-bold text-foreground">
            {isVi
              ? 'Chỉ cần mở zai cockpit và nói Tiếng Việt tự nhiên — không cần học 18 hàm MCP bên dưới'
              : 'Open zai cockpit and speak naturally — no need to memorize the 18 MCP tools below'}
          </h3>
        </div>
        <div className="inline-flex items-center gap-1.5 rounded-lg border border-primary/30 bg-primary/10 px-3 py-1.5 font-sans text-xs font-semibold text-primary shrink-0">
          <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{isVi ? 'Phanh Tay Option+A ($0.00)' : 'Option+A Handbrake ($0.00)'}</span>
        </div>
      </div>

      <ol className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-4">
        {GEARS.map((item) => {
          const prompt = item.prompt[idx];
          const active = copyState?.gear === item.gear ? copyState.status : 'idle';
          return (
            <li key={item.gear} className="flex flex-col justify-between gap-3 rounded-lg border border-border bg-background p-3.5">
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <span className="inline-flex h-6 w-6 items-center justify-center rounded bg-primary font-mono text-xs font-bold text-primary-foreground">
                      {item.gear}
                    </span>
                    <code className="font-mono text-xs font-semibold text-primary">{item.command}</code>
                  </div>
                  <span className="rounded bg-muted px-1.5 py-0.5 font-sans text-[11px] font-medium tabular-nums text-muted-foreground">
                    {item.badge[idx]}
                  </span>
                </div>
                <p className="font-sans text-xs font-semibold text-foreground">{item.label[idx]}</p>
                <p className="rounded border border-border bg-muted p-2 font-mono text-[11px] text-foreground break-words">{prompt}</p>
              </div>
              <div className="space-y-1">
                <button
                  type="button"
                  disabled={active === 'copying'}
                  aria-busy={active === 'copying'}
                  onClick={() => void handleCopy(item.gear, prompt)}
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-lg border border-border bg-card px-3 py-2 font-sans text-xs font-semibold text-foreground transition-colors hover:border-primary hover:text-primary disabled:opacity-60"
                >
                  {active === 'copied' ? <Check className="h-3.5 w-3.5 text-primary" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
                  <span>{active === 'copying' ? (isVi ? 'Đang chép...' : 'Copying...') : isVi ? `Chép Số ${item.gear}` : `Copy Gear ${item.gear}`}</span>
                </button>
                {active === 'copied' ? <p role="status" className="font-sans text-[11px] text-primary">{isVi ? 'Đã sao chép câu lệnh.' : 'Prompt copied.'}</p> : null}
                {active === 'error' ? <p role="alert" className="font-sans text-[11px] text-destructive">{isVi ? 'Không thể sao chép tự động.' : 'Clipboard copy blocked.'}</p> : null}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
