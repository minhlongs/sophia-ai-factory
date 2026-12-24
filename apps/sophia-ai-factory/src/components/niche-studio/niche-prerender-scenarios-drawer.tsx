/**
 * Expandable 4-Scenario Pre-Render Setup Playbook Drawer
 *
 * Inline hand-holding reference inside Video Studio grounded in real Backend
 * gates (1-Key FAL_KEY, Miếu Toán 90-day payback, Crypto jurisdiction allowlist,
 * KOL Persona lock & Motion Pro >= 120 cents).
 *
 * @module components/niche-studio/niche-prerender-scenarios-drawer
 */

'use client';

import React, { useState } from 'react';
import { Link } from '@/navigation';

interface ScenarioCardItem {
  id: string;
  titleVi: string;
  titleEn: string;
  bodyVi: string;
  bodyEn: string;
}

const SCENARIO_CARDS: readonly ScenarioCardItem[] = [
  {
    id: 'th1',
    titleVi: '[TH1] Người mới 1-Key FAL_KEY $10 (Chưa nối YouTube/R2)',
    titleEn: '[S1] Beginner 1-Key FAL_KEY $10 (No YouTube/R2 Yet)',
    bodyVi:
      'Chỉ cần 1 khóa FAL_KEY trong Cài đặt + nhập Mã Tiếp Thị cá nhân + đặt Trần Render 120–250 xu ($1.20–$2.50). Video 9:16 vẫn render đầy đủ để tải MP4 đăng tay YouTube Shorts/TikTok/Reels.',
    bodyEn:
      'Only 1 FAL_KEY in Settings + your personal Affiliate Code + 120–250¢ ($1.20–$2.50) cap are needed. 9:16 MP4 renders cleanly for manual upload to Shorts/TikTok/Reels.',
  },
  {
    id: 'th2',
    titleVi: '[TH2] Kèo SaaS % MRR & Cổng Miếu Toán 90 ngày',
    titleEn: '[S2] SaaS % MRR Deal & 90-Day Miếu Toán Gate',
    bodyVi:
      'Với kèo hoa hồng theo % (VD: 22% hoặc 30% MRR), luôn điền "Hoa Hồng Ước Tính (USD / Đơn)" (VD: $29.00) để cổng Miếu Toán tính đúng điểm hoàn vốn 90 ngày thay vì chặn đỏ (V_BE > 5.000 views).',
    bodyEn:
      'For % recurring deals (e.g. 22% or 30% MRR), always fill "Estimated Commission (USD)" (e.g. $29.00) so the 90-day Miếu Toán gate computes payback accurately instead of red-blocking.',
  },
  {
    id: 'th3',
    titleVi: '[TH3] Kèo Sàn Crypto Global (Chỉ US / EU / JP)',
    titleEn: '[S3] Crypto Global Exchange (US / EU / JP Only)',
    bodyVi:
      'Backend khóa cứng fail-closed với GLOBAL, VN (Nghị định 52/2024) và SG (MAS PSN08). Chọn US (FTC/CFTC 4.41), EU (MiCA) hoặc JP (FSA) để vượt cổng pháp lý ở mức $0.00.',
    bodyEn:
      'Backend fails closed on GLOBAL, VN (Decree 52/2024), and SG (MAS PSN08). Select US (FTC/CFTC 4.41), EU (MiCA), or JP (FSA) to clear compliance at $0.00.',
  },
  {
    id: 'th4',
    titleVi: '[TH4] Khóa KOL Persona, Motion Pro (>= 120 xu) & Capital Ladder 3 video/72h',
    titleEn: '[S4] KOL Persona Lock, Motion Pro (>= 120¢) & Capital Ladder 3 videos/72h',
    bodyVi:
      'KOL Persona bị khóa đúng ngách (SaaS hoặc Crypto). Bật Motion Pro I2V cần trần >= 120 xu ($1.20); giữ nhịp thử nghiệm Capital Ladder tối đa 3 video/72h trước khi tăng ngân sách.',
    bodyEn:
      'KOL Personas are niche-locked (SaaS vs Crypto). Motion Pro I2V needs a >= 120¢ ($1.20) cap; follow the Capital Ladder pace of 3 videos/72h before scaling spend.',
  },
];

export function NichePrerenderScenariosDrawer({ locale }: { locale: 'vi' | 'en' }) {
  const [showScenarios, setShowScenarios] = useState(false);
  const isVi = locale === 'vi';

  return (
    <div className="pt-1 border-t border-border">
      <button
        type="button"
        data-testid="niche-prerender-scenarios-toggle"
        aria-expanded={showScenarios}
        onClick={() => setShowScenarios((prev) => !prev)}
        className="w-full min-h-[44px] flex items-center justify-between gap-2 rounded-lg border border-border bg-card px-3 py-2 text-left text-[11px] font-semibold text-foreground hover:border-primary/40 transition-colors"
      >
        <span>
          {isVi
            ? '📖 Cẩm Nang Cầm Tay Chỉ Việc Theo 4 Tình Huống (Trước Khi Bấm Render)'
            : '📖 4-Scenario Pre-Render Setup Playbook (Before Clicking Render)'}
        </span>
        <span className="font-mono text-muted-foreground">{showScenarios ? '▲' : '▼'}</span>
      </button>

      {showScenarios && (
        <div
          data-testid="niche-prerender-scenarios-drawer"
          className="mt-2.5 space-y-2 rounded-lg border border-border bg-background p-3"
        >
          {SCENARIO_CARDS.map((card) => (
            <div key={card.id} className="rounded-md border border-border bg-card p-2.5 space-y-1">
              <div className="font-semibold text-[11px] text-foreground">
                {isVi ? card.titleVi : card.titleEn}
              </div>
              <p className="text-[11px] leading-relaxed text-muted-foreground">
                {isVi ? card.bodyVi : card.bodyEn}
              </p>
            </div>
          ))}
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <Link
              href="/guide"
              className="inline-flex items-center rounded-md border border-primary/30 bg-primary/10 px-2.5 py-1 text-[11px] font-semibold text-primary-text hover:bg-primary/20 transition-colors"
            >
              {isVi ? 'Xem Hướng Dẫn Toàn Tập ↗' : 'Open Full Guide ↗'}
            </Link>
            <Link
              href="/dashboard/docs/runbooks"
              className="inline-flex items-center rounded-md border border-border bg-card px-2.5 py-1 text-[11px] font-semibold text-foreground hover:border-primary/40 transition-colors"
            >
              {isVi ? 'Mở Runbook Vận Hành ↗' : 'Open Ops Runbooks ↗'}
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
